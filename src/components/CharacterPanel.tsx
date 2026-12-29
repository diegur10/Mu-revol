import { CLASS_META, computeDerivedStats, getRecommendedStatWeights, RESET_STAT_POINTS } from '../data/classes';
import { BASE_INVENTORY_SLOTS, FRAGMENT_META, getEffectiveItemStats, getMaxInventorySlots, MAX_JEWEL_STACK, sortInventoryByCategory } from '../data/world';
import { drawHeroPixelSprite } from '../engine/pixelSprites';
import { CharacterState, CharacterStats, EquipmentItem, ItemSlot, JewelType } from '../types/game';
import { ArrowUpCircle, Backpack, Check, Crown, Gem, PackageOpen, Palette, Shield, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PixelItemIcon } from './PixelItemIcon';

type PotionKind = 'hp' | 'mp' | 'antidote' | 'eliteHp' | 'eliteMp';

const POTION_DEFS: {
  kind: PotionKind;
  name: string;
  short: string;
  color: string;
  borderClass: string;
  desc: string;
  hotkey: string;
}[] = [
  {
    kind: 'hp',
    name: 'Poción de Vida (HP)',
    short: 'HP',
    color: '#ef4444',
    borderClass: 'border-red-500/65 bg-red-950/25 hover:border-red-300',
    desc: 'Restaura +45% de tu HP máximo al instante.',
    hotkey: 'Tecla Q',
  },
  {
    kind: 'mp',
    name: 'Poción de Maná (MP)',
    short: 'MP',
    color: '#0ea5e9',
    borderClass: 'border-sky-500/65 bg-sky-950/25 hover:border-sky-300',
    desc: 'Restaura +45% de tu Maná máximo al instante.',
    hotkey: 'Tecla E',
  },
  {
    kind: 'antidote',
    name: 'Antídoto',
    short: 'Ant.',
    color: '#10b981',
    borderClass: 'border-emerald-500/65 bg-emerald-950/25 hover:border-emerald-300',
    desc: 'Purifica y elimina efectos de veneno activos.',
    hotkey: 'Consumible',
  },
  {
    kind: 'eliteHp',
    name: 'Poción Elite de HP',
    short: 'E-HP',
    color: '#e11d48',
    borderClass: 'border-amber-400/80 bg-rose-950/40 hover:border-yellow-300',
    desc: 'Poción Elite: restaura 100% de tu HP máximo al instante.',
    hotkey: 'Consumible Elite',
  },
  {
    kind: 'eliteMp',
    name: 'Poción Elite de Maná',
    short: 'E-MP',
    color: '#2563eb',
    borderClass: 'border-amber-400/80 bg-blue-950/40 hover:border-yellow-300',
    desc: 'Poción Elite: restaura 100% de tu Maná máximo al instante.',
    hotkey: 'Consumible Elite',
  },
];

interface CharacterPanelProps {
  char: CharacterState;
  initialTab?: 'stats' | 'gear' | 'custom';
  onAddStat: (stat: keyof CharacterStats, amount: number) => void;
  onAutoAllocateStats: () => void;
  onEquipItem: (item: EquipmentItem, targetSlot?: ItemSlot) => void;
  onUnequipItem: (slot: ItemSlot) => void;
  onSellItem: (itemId: string) => void;
  onSellMultipleItems: (itemIds: string[]) => void;
  onUpgradeItem: (source: 'equipped' | 'inventory', keyOrId: string, jewel: JewelType) => void;
  onOpenKundunBox: (itemId: string) => void;
  onMergeJewelStacks?: (sourceId: string, targetId: string) => void;
  onDepositFragments?: () => void;
  onUsePotion?: (kind: PotionKind) => void;
  onCustomizeClass: (patch: {
    subclassSpec?: string;
    armorTint?: string;
    hairTint?: string;
    auraStyle?: CharacterState['appearance']['auraStyle'];
  }) => void;
  onEvolveClass: () => void;
  onResetChar: () => void;
  onClose: () => void;
}

const SLOT_LABELS: Record<ItemSlot, string> = {
  helm: 'Cabeza',
  armor: 'Pecho',
  weapon: 'Arma',
  gloves: 'Brazos',
  boots: 'Piernas',
  wings: 'Alas',
  pet: 'Mascota',
  horse: 'Caballo',
  ring: 'Anillo',
  pendant: 'Colgante',
  bag: 'Bolsa Extra 1',
  bag2: 'Bolsa Extra 2',
  abyssal: 'Bolsa Abisal',
  fragment: 'Fragmento',
  jewel: 'Joya',
  box: 'Caja Kundun',
};

const COMMON_GEAR_SLOTS = new Set<ItemSlot>([
  'weapon',
  'armor',
  'helm',
  'gloves',
  'boots',
  'ring',
  'pendant',
]);

function isProtectedFromQuickDelete(item: EquipmentItem): boolean {
  if (item.rarity === 'excellent' || item.rarity === 'ancient') return true;
  if (item.excellentOpts && item.excellentOpts.length > 0) return true;
  if (item.isChaosWeapon) return true;
  const raw = item as EquipmentItem & { socketCount?: number; sockets?: unknown[]; isSocket?: boolean };
  if (raw.isSocket || (raw.socketCount && raw.socketCount > 0) || (Array.isArray(raw.sockets) && raw.sockets.length > 0)) {
    return true;
  }
  if (/socket/i.test(item.name)) return true;
  return false;
}

function getQuickDeleteIds(char: CharacterState): string[] {
  const ids: string[] = [];

  for (const item of char.inventory) {
    if (COMMON_GEAR_SLOTS.has(item.slot) && !isProtectedFromQuickDelete(item)) {
      ids.push(item.id);
    }
  }

  const emptyBagSlots = (char.equipped.bag ? 0 : 1) + (char.equipped.bag2 ? 0 : 1);
  const invBags = char.inventory
    .filter((i) => i.slot === 'bag' || i.slot === 'bag2')
    .sort((a, b) => (b.extraSlots || 0) - (a.extraSlots || 0));
  for (let i = emptyBagSlots; i < invBags.length; i++) {
    ids.push(invBags[i].id);
  }

  const invAbyssal = char.inventory
    .filter((i) => i.slot === 'abyssal')
    .sort((a, b) => (b.abyssalSlots?.length || 0) - (a.abyssalSlots?.length || 0));
  const abyssalKeep = char.equipped.abyssal ? 0 : 1;
  for (let i = abyssalKeep; i < invAbyssal.length; i++) {
    const ab = invAbyssal[i];
    if (!ab.abyssalSlots || ab.abyssalSlots.length === 0) {
      ids.push(ab.id);
    }
  }

  return ids;
}

const SLOT_SHORT: Record<ItemSlot, string> = {
  helm: 'Cab.',
  armor: 'Pecho',
  weapon: 'Arma',
  gloves: 'Braz.',
  boots: 'Pier.',
  wings: 'Alas',
  pet: 'Masc.',
  horse: 'Cab.',
  ring: 'Anil.',
  pendant: 'Colg.',
  bag: 'Bolsa',
  bag2: 'Bolsa',
  abyssal: 'Abisal',
  fragment: 'Frag.',
  jewel: 'Joya',
  box: 'Caja',
};

function getItemSellPrice(item: EquipmentItem): number {
  if (item.slot === 'box') return (item.kundunTier || item.level || 1) * 450;
  if (item.slot === 'jewel') return (item.stackCount || 1) * 400;
  if (item.slot === 'abyssal') return 1200;
  if (item.slot === 'fragment') return 150;
  return 180 + item.level * 90 + (item.rarity === 'excellent' ? 350 : 0) + (item.extraSlots ? item.extraSlots * 150 : 0);
}

type DragPayload =
  | { source: 'bag'; item: EquipmentItem }
  | { source: 'equipped'; slot: ItemSlot; item: EquipmentItem };

export function CharacterPanel({
  char,
  initialTab = 'stats',
  onAddStat,
  onAutoAllocateStats,
  onEquipItem,
  onUnequipItem,
  onSellItem,
  onSellMultipleItems,
  onUpgradeItem,
  onOpenKundunBox,
  onMergeJewelStacks,
  onDepositFragments,
  onUsePotion,
  onCustomizeClass,
  onEvolveClass,
  onResetChar,
  onClose,
}: CharacterPanelProps) {
  const [tab, setTab] = useState<'stats' | 'gear' | 'custom'>(initialTab);
  const [dragData, setDragData] = useState<DragPayload | null>(null);
  const [hoverSlot, setHoverSlot] = useState<ItemSlot | null>(null);
  const [hoverBag, setHoverBag] = useState<boolean>(false);
  const [selectedInspect, setSelectedInspect] = useState<{ item: EquipmentItem; isEquipped: boolean; equippedSlot?: ItemSlot } | null>(null);
  const [selectedPotion, setSelectedPotion] = useState<PotionKind | null>(null);
  const [heldItemInfo, setHeldItemInfo] = useState<{ item: EquipmentItem; isEquipped: boolean; equippedSlot?: ItemSlot } | null>(null);
  const [heldPotionInfo, setHeldPotionInfo] = useState<PotionKind | null>(null);
  const [dragHint, setDragHint] = useState<string | null>(null);
  const [bulkModeActive, setBulkModeActive] = useState<boolean>(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const holdTimerRef = useRef<number | null>(null);
  const holdOriginRef = useRef<{ x: number; y: number } | null>(null);
  const justTriggeredHoldInfoRef = useRef<boolean>(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const maxSlots = getMaxInventorySlots(char);
  const extraBagSlots =
    Math.min(20, char.equipped.bag?.extraSlots || 0) +
    Math.min(20, char.equipped.bag2?.extraSlots || 0);
  const bulkMode = bulkModeActive || selectedBulkIds.length > 0;
  const sortedInventory = sortInventoryByCategory(char.inventory);
  const ownedPotions = POTION_DEFS.filter((p) => (char.potions[p.kind] || 0) > 0);

  const startHoldInfo = (
    e: React.PointerEvent,
    payload: { item: EquipmentItem; isEquipped: boolean; equippedSlot?: ItemSlot }
  ) => {
    holdOriginRef.current = { x: e.clientX, y: e.clientY };
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      justTriggeredHoldInfoRef.current = true;
      setHeldPotionInfo(null);
      setHeldItemInfo(payload);
      setSelectedPotion(null);
      setSelectedInspect(payload);
    }, 280);
  };

  const startHoldPotionInfo = (e: React.PointerEvent, kind: PotionKind) => {
    holdOriginRef.current = { x: e.clientX, y: e.clientY };
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      justTriggeredHoldInfoRef.current = true;
      setHeldItemInfo(null);
      setHeldPotionInfo(kind);
      setSelectedInspect(null);
      setSelectedPotion(kind);
    }, 280);
  };

  const moveHoldInfo = (e: React.PointerEvent) => {
    if (!holdOriginRef.current || !holdTimerRef.current) return;
    const d = Math.hypot(e.clientX - holdOriginRef.current.x, e.clientY - holdOriginRef.current.y);
    if (d > 8) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const cancelHoldInfo = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdOriginRef.current = null;
  };

  const getCapacityWithoutBagSlot = (slot: ItemSlot) => {
    const b1 = slot === 'bag' ? 0 : Math.min(20, char.equipped.bag?.extraSlots || 0);
    const b2 = slot === 'bag2' ? 0 : Math.min(20, char.equipped.bag2?.extraSlots || 0);
    return BASE_INVENTORY_SLOTS + b1 + b2;
  };

  // Keep inspected item live-synced with char state after jewel upgrades or equips
  const liveInspect = (() => {
    if (!selectedInspect) return null;
    if (selectedInspect.equippedSlot && char.equipped[selectedInspect.equippedSlot]?.id === selectedInspect.item.id) {
      return { item: char.equipped[selectedInspect.equippedSlot]!, isEquipped: true, equippedSlot: selectedInspect.equippedSlot };
    }
    const eqMatch = char.equipped[selectedInspect.item.slot];
    if (eqMatch && eqMatch.id === selectedInspect.item.id) {
      return { item: eqMatch, isEquipped: true, equippedSlot: selectedInspect.item.slot };
    }
    if (selectedInspect.item.slot === 'bag' && char.equipped.bag2?.id === selectedInspect.item.id) {
      return { item: char.equipped.bag2, isEquipped: true, equippedSlot: 'bag2' as ItemSlot };
    }
    const invMatch = char.inventory.find((i) => i.id === selectedInspect.item.id);
    if (invMatch) {
      return { item: invMatch, isEquipped: false };
    }
    return null;
  })();

  const liveHeldItem = (() => {
    if (!heldItemInfo) return null;
    if (heldItemInfo.equippedSlot && char.equipped[heldItemInfo.equippedSlot]?.id === heldItemInfo.item.id) {
      return { item: char.equipped[heldItemInfo.equippedSlot]!, isEquipped: true, equippedSlot: heldItemInfo.equippedSlot };
    }
    const eqMatch = char.equipped[heldItemInfo.item.slot];
    if (eqMatch && eqMatch.id === heldItemInfo.item.id) {
      return { item: eqMatch, isEquipped: true, equippedSlot: heldItemInfo.item.slot };
    }
    if (heldItemInfo.item.slot === 'bag' && char.equipped.bag2?.id === heldItemInfo.item.id) {
      return { item: char.equipped.bag2, isEquipped: true, equippedSlot: 'bag2' as ItemSlot };
    }
    const invMatch = char.inventory.find((i) => i.id === heldItemInfo.item.id);
    if (invMatch) {
      return { item: invMatch, isEquipped: false };
    }
    return heldItemInfo;
  })();

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Animate live 8-bit character in the center of the Paperdoll
  useEffect(() => {
    if (tab !== 'gear' || char.classId === 'fe') return;
    let rafId = 0;
    const draw = (now: number) => {
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Pedestal floor glow
          ctx.fillStyle = '#15121d';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
          ctx.beginPath();
          ctx.ellipse(canvas.width / 2, canvas.height - 22, 34, 10, 0, 0, Math.PI * 2);
          ctx.fill();

          const maxGearLv = Math.max(
            char.equipped.weapon?.level || 0,
            char.equipped.armor?.level || 0,
            char.equipped.helm?.level || 0
          );

          ctx.save();
          ctx.translate(canvas.width / 2, canvas.height / 2 + 16);
          ctx.scale(2.15, 2.15);
          drawHeroPixelSprite(ctx, {
            x: 0,
            y: 0,
            classId: char.classId,
            armorTint: char.appearance.armorTint,
            hairTint: char.appearance.hairTint,
            hasWings: Boolean(char.equipped.wings),
            wingColor: char.equipped.wings?.iconColor,
            wingTier: char.equipped.wings?.wingTier,
            gearLevel: maxGearLv,
            walkPhase: 0,
            attackAnim: 0,
            facing: 0,
            name: char.name,
            isSelf: true,
            hasRaven: char.classId === 'dl' && (!char.equipped.pet || char.equipped.pet.ravenDmgBonus !== undefined),
            hasHorse: char.classId === 'dl' && Boolean(char.equipped.horse),
            horseColor: char.equipped.horse?.iconColor,
            time: now,
          });
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [tab, char]);

  const meta = CLASS_META[char.classId];
  const derived = computeDerivedStats(char);

  const renderPaperdollSlot = (slot: ItemSlot) => {
    const eq = char.equipped[slot];
    const isBagSlot = slot === 'bag' || slot === 'bag2';
    const isAbyssalSlot = slot === 'abyssal';
    const isHorseSlot = slot === 'horse';
    const isPendantSlot = slot === 'pendant';
    const isMgNoHelm = slot === 'helm' && char.classId === 'mg';
    const isDraggingFromBag = dragData?.source === 'bag';
    const isTargetMatch =
      isDraggingFromBag &&
      (dragData.item.slot === slot || (dragData.item.slot === 'bag' && isBagSlot));
    const canClassEquip = isDraggingFromBag ? dragData.item.allowedClasses.includes(char.classId) : true;
    const isHovered = hoverSlot === slot;

    let borderStyle = 'border-[#5a492b] bg-[#12101a]';
    if (eq?.rarity === 'ancient') borderStyle = 'border-cyan-400/85 bg-cyan-950/25';
    else if (eq?.rarity === 'excellent') borderStyle = 'border-emerald-400/80 bg-emerald-950/25';
    else if (eq && eq.level >= 7) borderStyle = 'border-amber-400/80 bg-amber-950/25';

    if (isTargetMatch) {
      borderStyle = canClassEquip
        ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-400/60'
        : 'border-rose-400 bg-rose-500/20';
    } else if (isHovered && isDraggingFromBag) {
      borderStyle = 'border-rose-500/70 bg-rose-950/20';
    }

    return (
      <div
        key={slot}
        draggable={Boolean(eq)}
        onPointerDown={(e) => {
          if (eq) startHoldInfo(e, { item: eq, isEquipped: true, equippedSlot: slot });
        }}
        onPointerMove={moveHoldInfo}
        onPointerUp={cancelHoldInfo}
        onPointerCancel={cancelHoldInfo}
        onDragStart={(e) => {
          cancelHoldInfo();
          if (!eq) return;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', eq.id);
          setDragData({ source: 'equipped', slot, item: eq });
          setDragHint(null);
        }}
        onDragEnd={() => {
          setDragData(null);
          setHoverSlot(null);
          setHoverBag(false);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (hoverSlot !== slot) setHoverSlot(slot);
        }}
        onDragLeave={() => {
          if (hoverSlot === slot) setHoverSlot(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setHoverSlot(null);
          if (!dragData || dragData.source !== 'bag') return;
          if (isMgNoHelm) {
            setDragHint('El Magic Gladiator no utiliza yelmo en MU Online.');
            setDragData(null);
            return;
          }
          const dropped = dragData.item;
          if (dropped.slot === 'box' || dropped.slot === 'jewel' || dropped.slot === 'fragment') {
            setDragHint(
              dropped.slot === 'box'
                ? 'Haz clic o doble clic en la Caja de Kundun para abrirla.'
                : dropped.slot === 'jewel'
                ? 'Las joyas se apilan en tu mochila (hasta 100) y se usan al inspeccionar equipo.'
                : 'Los fragmentos se guardan automáticamente en la Bolsa Abisal equipada.'
            );
            setDragData(null);
            return;
          }
          const slotMatches = dropped.slot === slot || (dropped.slot === 'bag' && isBagSlot);
          if (!slotMatches) {
            setDragHint(`Ese ítem va en el espacio: ${SLOT_LABELS[dropped.slot]}`);
            setDragData(null);
            return;
          }
          if (!dropped.allowedClasses.includes(char.classId)) {
            setDragHint('Tu clase no puede equipar este ítem.');
            setDragData(null);
            return;
          }
          onEquipItem(dropped, slot);
          setSelectedInspect({ item: dropped, isEquipped: true, equippedSlot: slot });
          setDragHint(null);
          setDragData(null);
        }}
        onClick={() => {
          if (justTriggeredHoldInfoRef.current) {
            justTriggeredHoldInfoRef.current = false;
            return;
          }
          if (eq) setSelectedInspect({ item: eq, isEquipped: true, equippedSlot: slot });
        }}
        onDoubleClick={() => {
          if (eq) {
            if (isBagSlot && char.inventory.length >= getCapacityWithoutBagSlot(slot)) {
              setDragHint('Libera espacios en la bolsa antes de quitar esta Bolsa Extra.');
              return;
            }
            if (char.inventory.length >= maxSlots) {
              setDragHint('Tu bolsa está llena.');
              return;
            }
            onUnequipItem(slot);
            setSelectedInspect(null);
          }
        }}
        title={
          isMgNoHelm
            ? 'Magic Gladiator no usa Yelmo'
            : eq
            ? `${eq.name}${eq.extraSlots ? ` (+${eq.extraSlots} espacios)` : isAbyssalSlot ? ` (${(eq.abyssalSlots || []).length}/4 espacios)` : ` +${eq.level}`} (Arrastra a la bolsa o doble clic para quitar)`
            : `Espacio ${SLOT_LABELS[slot]} · Arrastra aquí desde la bolsa`
        }
        className={`relative flex ${
          isBagSlot || isAbyssalSlot || isHorseSlot || isPendantSlot
            ? 'h-[58px] flex-row gap-2 px-2.5 justify-start'
            : 'h-[74px] flex-col justify-center p-1'
        } w-full items-center border-2 transition-all select-none ${
          eq ? 'cursor-grab active:cursor-grabbing' : ''
        } ${isMgNoHelm ? 'opacity-50 border-stone-800 bg-[#0b0a10]' : borderStyle}`}
      >
        {isMgNoHelm ? (
          <div className="flex flex-col items-center justify-center text-center">
            <span className="font-pixel text-[10px] text-purple-300">Sin Yelmo</span>
            <span className="text-[9px] text-stone-500">Regla MG</span>
          </div>
        ) : isHorseSlot ? (
          <>
            <div className={eq ? 'shrink-0' : 'shrink-0 opacity-30'}>
              <PixelItemIcon slot="horse" color={eq ? eq.iconColor : '#78716c'} rarity={eq?.rarity} size={30} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-pixel text-[11px] font-bold text-amber-300 truncate">
                  Montura Dark Horse
                </span>
                {eq && (
                  <span className="font-mono-tabular text-[10px] font-bold text-emerald-400 shrink-0">
                    +{eq.level} · Abs {derived.horseAbsorbPct || eq.damageAbsorbPct || 12}%
                  </span>
                )}
              </div>
              <div className="truncate text-[10px] text-stone-300">
                {eq ? `${eq.name} (DEF +${getEffectiveItemStats(eq).defense})` : 'Arrastra Caballo Oscuro aquí'}
              </div>
            </div>
          </>
        ) : isPendantSlot ? (
          <>
            <div className={eq ? 'shrink-0' : 'shrink-0 opacity-30'}>
              <PixelItemIcon
                slot="pendant"
                color={eq ? eq.iconColor : '#78716c'}
                rarity={eq?.rarity}
                accessoryKind={eq?.accessoryKind}
                itemName={eq?.name}
                size={30}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-pixel text-[11px] font-bold text-sky-300 truncate">
                  Colgante (Pendant)
                </span>
                {eq && (
                  <span className="font-mono-tabular text-[10px] font-bold text-amber-300 shrink-0">
                    +{eq.level}
                  </span>
                )}
              </div>
              <div className="truncate text-[10px] text-stone-300">
                {eq ? eq.name : 'Arrastra Colgante aquí'}
              </div>
            </div>
          </>
        ) : isBagSlot ? (
          <>
            <div className={eq ? 'shrink-0' : 'shrink-0 opacity-30'}>
              <PixelItemIcon slot="bag" color={eq ? eq.iconColor : '#78716c'} rarity={eq?.rarity} size={28} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-pixel text-[11px] font-bold text-amber-300 truncate">
                  {slot === 'bag' ? 'Bolsa Extra 1' : 'Bolsa Extra 2'}
                </span>
                {eq && (
                  <span className="font-mono-tabular text-[10px] font-bold text-emerald-400 shrink-0">
                    +{eq.extraSlots}
                  </span>
                )}
              </div>
              <div className="truncate text-[10px] text-stone-300">
                {eq ? eq.name : 'Arrastra bolsa (+6/+12/+20)'}
              </div>
            </div>
          </>
        ) : isAbyssalSlot ? (
          <>
            <div className={eq ? 'shrink-0' : 'shrink-0 opacity-30'}>
              <PixelItemIcon slot="abyssal" color={eq ? eq.iconColor : '#78716c'} rarity={eq?.rarity} size={28} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-pixel text-[11px] font-bold text-purple-300 truncate">
                  Bolsa Abisal (Exclusiva Fragmentos)
                </span>
                {eq && (
                  <span className="font-mono-tabular text-[10px] font-bold text-amber-300 shrink-0">
                    {(eq.abyssalSlots || []).reduce((acc, s) => acc + s.count, 0)} frag.
                  </span>
                )}
              </div>
              <div className="truncate text-[10px] text-stone-300">
                {eq
                  ? `4 espacios · máx 99 c/u (${(eq.abyssalSlots || []).length}/4 ocupados)`
                  : 'Arrastra Bolsa Abisal (Blood Castle & Devil Square)'}
              </div>
            </div>
          </>
        ) : (
          <>
            <span className="absolute left-1 top-0.5 font-pixel text-[10px] leading-none text-stone-400">
              {SLOT_LABELS[slot]}
            </span>

            {eq ? (
              <>
                <span className="absolute right-1 top-0.5 font-mono-tabular text-[10px] font-bold leading-none text-amber-300">
                  +{eq.level}
                </span>
                <div className="mt-2">
                  <PixelItemIcon
                    slot={slot}
                    color={eq.iconColor}
                    rarity={eq.rarity}
                    wingTier={eq.wingTier}
                    accessoryKind={eq.accessoryKind}
                    itemName={eq.name}
                    size={30}
                  />
                </div>
                <span
                  className={`mt-0.5 w-full truncate text-center font-pixel text-[10px] leading-none ${
                    eq.rarity === 'ancient'
                      ? 'text-cyan-300'
                      : eq.rarity === 'excellent'
                      ? 'text-emerald-300'
                      : 'text-stone-200'
                  }`}
                >
                  {eq.name}
                </span>
              </>
            ) : (
              <div className="mt-2 flex flex-col items-center opacity-25">
                <PixelItemIcon slot={slot} color="#78716c" size={26} />
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const canEvolve1 = char.evolutionTier === 0 && char.level >= 150 && char.zen >= 5000;
  const canEvolve2 = char.evolutionTier === 1 && char.level >= 400 && char.zen >= 25000;
  const canReset = char.level >= 350;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <img
              src={meta.portraitUrl}
              alt={char.name}
              referrerPolicy="no-referrer"
              className="pixelated h-12 w-12 border border-amber-500/50 bg-black object-contain"
            />
            <div>
              <h2 className="font-pixel text-xl font-bold text-white">
                {char.name} · {meta.evolutions[char.evolutionTier]}
              </h2>
              <p className="text-xs text-stone-400 font-mono-tabular">
                Nivel {char.level} · Renacimientos {char.resets} (+{char.resets * RESET_STAT_POINTS} pts) · {char.subclassSpec}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 ${
                tab === 'stats' ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-stone-800 text-stone-400 hover:text-white'
              }`}
            >
              Atributos ({char.statPoints})
            </button>
            <button
              type="button"
              onClick={() => setTab('gear')}
              className={`px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 ${
                tab === 'gear' ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-stone-800 text-stone-400 hover:text-white'
              }`}
            >
              Equipo y Mochila ({char.inventory.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('custom')}
              className={`px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 ${
                tab === 'custom' ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-stone-800 text-stone-400 hover:text-white'
              }`}
            >
              Personalización
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn ml-1 flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 whitespace-nowrap shrink-0"
              aria-label="Cerrar menú"
            >
              <X className="h-4 w-4" />
              Cerrar
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'stats' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Stat Allocation */}
              <div className="border border-stone-800 bg-[#0d0d13] p-4">
                <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2">
                  <span className="font-pixel text-lg font-bold text-amber-300">Puntos de Atributo</span>
                  <span className="font-mono-tabular text-sm font-bold text-emerald-400">
                    Disponibles: {char.statPoints}
                  </span>
                </div>

                {/* Auto-Subir Puntos Recomendados por Clase */}
                <div className="mb-3 flex flex-col gap-1.5 border border-amber-500/35 bg-amber-950/20 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-amber-200/90">
                      {getRecommendedStatWeights(char.classId, char.stats).label}
                    </div>
                    <button
                      type="button"
                      disabled={char.statPoints < 1}
                      onClick={onAutoAllocateStats}
                      className="pixel-btn flex items-center gap-1.5 border-amber-400 px-3 py-1.5 font-pixel text-xs font-bold text-amber-300 disabled:opacity-40 shrink-0"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Auto-Subir Recomendado ({char.statPoints})
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {(
                    [
                      { key: 'str', label: 'Fuerza (STR)', desc: 'Aumenta daño físico y poder de armas' },
                      { key: 'agi', label: 'Agilidad (AGI)', desc: 'Aumenta defensa, vel. ataque y daño de arco' },
                      { key: 'vit', label: 'Vitalidad (VIT)', desc: 'Aumenta Vida Máxima (HP) y aguante' },
                      { key: 'ene', label: 'Energía (ENE)', desc: 'Aumenta Maná, daño mágico y poder de buffs' },
                      ...(char.classId === 'dl'
                        ? [{ key: 'cmd' as const, label: 'Comando (CMD)', desc: 'Exclusivo Dark Lord: Cuervo Oscuro y daño imperial' }]
                        : []),
                    ] as { key: keyof CharacterStats; label: string; desc: string }[]
                  ).map((row) => (
                    <div key={row.key} className="flex items-center justify-between gap-2 border border-stone-800/80 bg-[#13131b] px-3 py-2">
                      <div>
                        <div className="text-xs font-semibold text-white">{row.label}</div>
                        <div className="text-[11px] text-stone-400">{row.desc}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="w-12 text-right font-mono-tabular text-sm font-bold text-amber-300">
                          {char.stats[row.key]}
                        </span>
                        <button
                          type="button"
                          disabled={char.statPoints < 1}
                          onClick={() => onAddStat(row.key, 1)}
                          className="pixel-btn px-2 py-1 font-mono-tabular text-xs text-white disabled:opacity-35"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={char.statPoints < 10}
                          onClick={() => onAddStat(row.key, 10)}
                          className="pixel-btn px-2 py-1 font-mono-tabular text-xs text-amber-300 disabled:opacity-35"
                        >
                          +10
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Evolution & Reset */}
                <div className="mt-4 space-y-2 border-t border-stone-800 pt-3">
                  {char.evolutionTier < 2 && (
                    <button
                      type="button"
                      disabled={!(canEvolve1 || canEvolve2)}
                      onClick={onEvolveClass}
                      className="pixel-btn flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-sky-300 disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <Crown className="h-4 w-4" />
                        Evolucionar a {meta.evolutions[char.evolutionTier + 1]}
                      </span>
                      <span className="font-mono-tabular">
                        {char.evolutionTier === 0 ? 'Req: Nv.150 + 5,000 Zen' : 'Req: Nv.400 + 25,000 Zen'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canReset}
                    onClick={onResetChar}
                    className="pixel-btn flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-amber-300 disabled:opacity-45"
                  >
                    <span className="flex items-center gap-2">
                      <ArrowUpCircle className="h-4 w-4" />
                      Renacimiento ({char.resets} realizados)
                    </span>
                    <span className="font-mono-tabular">
                      Req: Nv.350 · Lorencia · {(char.resets + 1) * RESET_STAT_POINTS} pts
                    </span>
                  </button>
                </div>
              </div>

              {/* Derived Combat Stats */}
              <div className="border border-stone-800 bg-[#0d0d13] p-4">
                <div className="mb-3 border-b border-stone-800 pb-2 font-pixel text-lg font-bold text-amber-300">
                  Estadísticas de Combate
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-tabular">
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Daño Físico</div>
                    <div className="mt-0.5 text-sm font-bold text-white">
                      {derived.minDmg} ~ {derived.maxDmg}
                    </div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Daño Mágico (Wiz)</div>
                    <div className="mt-0.5 text-sm font-bold text-sky-300">
                      {derived.wizMin} ~ {derived.wizMax}
                    </div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Defensa Total</div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-300">{derived.defense}</div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Velocidad de Ataque</div>
                    <div className="mt-0.5 text-sm font-bold text-amber-300">{derived.attackSpeed}</div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Prob. Crítico</div>
                    <div className="mt-0.5 text-sm font-bold text-yellow-300">{derived.critChance}%</div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Daño Excelente</div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-400">{derived.excChance}%</div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Daño Doble</div>
                    <div className="mt-0.5 text-sm font-bold text-purple-300">{derived.doubleDmgChance}%</div>
                  </div>
                  <div className="border border-stone-800/80 bg-[#13131b] p-2.5">
                    <div className="text-stone-400">Robo de Vida / Reflejo</div>
                    <div className="mt-0.5 text-sm font-bold text-rose-300">
                      {derived.lifeStealPct}% / {derived.reflectPct}%
                    </div>
                  </div>
                  {(derived.wingDmgBonusPct || derived.wingAbsorbPct) && (
                    <div className="border border-cyan-500/40 bg-cyan-950/20 p-2.5">
                      <div className="text-stone-400">Alas (Daño / Absorción)</div>
                      <div className="mt-0.5 text-sm font-bold text-cyan-300">
                        +{derived.wingDmgBonusPct || 0}% / {derived.wingAbsorbPct || 0}%
                      </div>
                    </div>
                  )}
                  {(derived.ignoreDefChance || 0) > 0 && (
                    <div className="border border-amber-500/40 bg-amber-950/20 p-2.5">
                      <div className="text-stone-400">Ignorar Defensa</div>
                      <div className="mt-0.5 text-sm font-bold text-amber-300">
                        {derived.ignoreDefChance}%
                      </div>
                    </div>
                  )}
                  {char.classId === 'mg' && (
                    <div className="col-span-2 border border-purple-500/40 bg-purple-950/20 p-2.5">
                      <div className="text-purple-300 font-semibold">
                        Orientación Híbrida MG:{' '}
                        {derived.mgBuildMode === 'str'
                          ? 'Guerrero de Fuerza (+12% Físico · +5% Crítico)'
                          : derived.mgBuildMode === 'ene'
                          ? 'Mago de Energía (+14% Mágico · -10% Maná)'
                          : 'Híbrido Equilibrado (+8% Físico/Mágico · +5% Doble)'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-400">
                        Sube STR para espadas/Power Slash o ENE para hechizos/báculos.
                      </div>
                    </div>
                  )}
                  {char.classId === 'dl' && (
                    <>
                      <div className="border border-amber-500/40 bg-amber-950/20 p-2.5">
                        <div className="text-stone-400">Cuervo Oscuro (CMD)</div>
                        <div className="mt-0.5 text-sm font-bold text-amber-300">
                          {derived.ravenDmg || 0} Daño
                        </div>
                      </div>
                      <div className="border border-amber-500/40 bg-amber-950/20 p-2.5">
                        <div className="text-stone-400">Caballo Oscuro</div>
                        <div className="mt-0.5 text-sm font-bold text-emerald-300">
                          {char.equipped.horse ? `${derived.horseAbsorbPct || 12}% Absorción` : 'Desmontado'}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'gear' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* LEFT: MU Online Paperdoll (Hero in center + Head, Arms, Legs, Chest, Wings, etc.) */}
              <div className="lg:col-span-6 flex flex-col justify-between border-2 border-[#5a492b] bg-[#0b0a11] p-3.5">
                <div>
                  <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2">
                    <h3 className="flex items-center gap-2 font-pixel text-base font-bold text-amber-300">
                      <Shield className="h-4 w-4" />
                      Equipo del Héroe
                    </h3>
                    <span className="text-[11px] text-stone-400">
                      Arrastra ítems a cada espacio
                    </span>
                  </div>

                  {/* 3-Column Anatomical MU Paperdoll */}
                  <div className="mx-auto grid max-w-[360px] grid-cols-3 gap-2">
                    {/* Row 1: Mascota | Cabeza | Alas */}
                    {renderPaperdollSlot('pet')}
                    {renderPaperdollSlot('helm')}
                    {renderPaperdollSlot('wings')}

                    {/* Row 2: Arma | PERSONAJE EN EL CENTRO | Brazos */}
                    <div className="flex flex-col justify-center">
                      {renderPaperdollSlot('weapon')}
                    </div>

                    <div className="relative flex flex-col items-center justify-center border-2 border-[#7b6136] bg-[#13101b] p-1">
                      {char.classId === 'fe' ? (
                        <div className="relative flex h-[128px] w-[110px] items-center justify-center overflow-hidden bg-[#15121d]">
                          <div className="pointer-events-none absolute bottom-[12px] h-[20px] w-[68px] rounded-[50%] bg-[#facc15]/[0.08]" />
                          <img
                            src="/assets/aistudio/Idle_rotations_8dir_ec8de032.gif"
                            alt={char.name}
                            draggable={false}
                            className="pixelated pointer-events-none relative h-[96px] w-[96px] translate-y-[4px] select-none object-contain"
                          />
                        </div>
                      ) : (
                        <canvas
                          ref={previewCanvasRef}
                          width={110}
                          height={128}
                          className="pixelated h-[128px] w-[110px]"
                        />
                      )}
                      <span className="mt-0.5 font-pixel text-[10px] font-bold text-amber-300">
                        Nv.{char.level} · DEF {derived.defense}
                      </span>
                    </div>

                    <div className="flex flex-col justify-center">
                      {renderPaperdollSlot('gloves')}
                    </div>

                    {/* Row 3: Pecho (Armadura) | Piernas (Botas) | Anillo */}
                    {renderPaperdollSlot('armor')}
                    {renderPaperdollSlot('boots')}
                    {renderPaperdollSlot('ring')}
                  </div>

                  {/* Pendant Slot (Colgante) */}
                  <div className="mx-auto mt-2.5 max-w-[360px]">
                    {renderPaperdollSlot('pendant')}
                  </div>

                  {/* Dark Lord Dedicated Mount Slot (Caballo Oscuro) */}
                  {char.classId === 'dl' && (
                    <div className="mx-auto mt-2.5 max-w-[360px]">
                      {renderPaperdollSlot('horse')}
                    </div>
                  )}

                  {/* 2 Extra Bag Expansion Slots (+6 to +20 slots each = up to +40 extra) */}
                  <div className="mx-auto mt-2.5 grid max-w-[360px] grid-cols-2 gap-2">
                    {renderPaperdollSlot('bag')}
                    {renderPaperdollSlot('bag2')}
                  </div>

                  {/* Exclusive Fragments Bag Slot (Bolsa Abisal: 4 slots x 99) */}
                  <div className="mx-auto mt-2 max-w-[360px]">
                    {renderPaperdollSlot('abyssal')}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 pt-2.5 text-[11px] text-stone-400">
                  <span>
                    {dragHint ? (
                      <span className="font-semibold text-amber-300">{dragHint}</span>
                    ) : (
                      'Cabeza · Brazos · Piernas · 2 Bolsas Extras'
                    )}
                  </span>
                  <span className="font-mono-tabular text-stone-300">
                    DMG {derived.minDmg}~{derived.maxDmg}
                  </span>
                </div>
              </div>

              {/* RIGHT: MU Online Dynamic Grid Bag (24 base + up to 40 extra slots across 2 bags) */}
              <div
                onDragOver={(e) => {
                  if (dragData?.source === 'equipped') {
                    e.preventDefault();
                    setHoverBag(true);
                  }
                }}
                onDragLeave={() => setHoverBag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setHoverBag(false);
                  if (dragData?.source === 'equipped') {
                    if (
                      (dragData.slot === 'bag' || dragData.slot === 'bag2') &&
                      char.inventory.length >= getCapacityWithoutBagSlot(dragData.slot)
                    ) {
                      setDragHint('Libera espacios en la bolsa antes de quitar esa Bolsa Extra.');
                      setDragData(null);
                      return;
                    }
                    onUnequipItem(dragData.slot);
                    setSelectedInspect({ item: dragData.item, isEquipped: false });
                    setDragData(null);
                  }
                }}
                className={`lg:col-span-6 flex flex-col justify-between border-2 bg-[#0b0a11] p-3.5 transition-colors ${
                  hoverBag ? 'border-emerald-400 bg-emerald-950/15' : 'border-[#5a492b]'
                }`}
              >
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                    <h3 className="flex items-center gap-2 font-pixel text-base font-bold text-amber-300">
                      <Backpack className="h-4 w-4" />
                      Bolsa ({char.inventory.length}/{maxSlots})
                      {extraBagSlots > 0 && (
                        <span className="text-xs font-mono-tabular text-emerald-400">
                          (+{extraBagSlots})
                        </span>
                      )}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span className="hidden sm:inline text-[11px] text-stone-400">
                        {bulkMode ? 'Toca ítems para marcar' : 'Auto: Pots · Joyas · Cajas · Equipo'}
                      </span>
                      {(() => {
                        const quickIds = getQuickDeleteIds(char);
                        return (
                          <button
                            type="button"
                            disabled={quickIds.length === 0}
                            onClick={() => {
                              if (quickIds.length === 0) return;
                              onSellMultipleItems(quickIds);
                              if (selectedInspect && quickIds.includes(selectedInspect.item.id)) {
                                setSelectedInspect(null);
                              }
                              setSelectedBulkIds((prev) => prev.filter((id) => !quickIds.includes(id)));
                              setDragHint(`Borrado rápido: ${quickIds.length} ítem(s) común/extra eliminado(s).`);
                            }}
                            title="Borrar rápido: elimina equipo común (no exe, no socket, no ancient) y sacos extra/abisales de más"
                            className={`flex items-center gap-1 border px-2 py-0.5 font-pixel text-[11px] font-bold transition-colors whitespace-nowrap ${
                              quickIds.length > 0
                                ? 'border-rose-500/80 bg-rose-950/45 text-rose-200 hover:border-rose-300 hover:bg-rose-900/55'
                                : 'border-stone-800 bg-[#101018] text-stone-600 cursor-not-allowed'
                            }`}
                          >
                            <Trash2 className="h-3 w-3 shrink-0" />
                            <span>Borrar{quickIds.length > 0 ? ` (${quickIds.length})` : ''}</span>
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => {
                          if (bulkMode) {
                            setBulkModeActive(false);
                            setSelectedBulkIds([]);
                            setDragHint(null);
                          } else {
                            setBulkModeActive(true);
                            setSelectedPotion(null);
                            setDragHint('Toca los ítems que quieras vender juntos.');
                          }
                        }}
                        className={`border px-2 py-0.5 font-pixel text-[11px] font-bold transition-colors whitespace-nowrap ${
                          bulkMode
                            ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                            : 'border-stone-700 bg-[#14131c] text-stone-300 hover:border-amber-400'
                        }`}
                      >
                        {bulkMode ? 'Salir Venta' : 'Vender Varios'}
                      </button>
                    </div>
                  </div>

                  {/* Exclusive Bolsa Abisal 4x99 Fragment Container */}
                  {(() => {
                    const abyssal = char.equipped.abyssal;
                    const slots = abyssal?.abyssalSlots || [];
                    const looseFragCount = char.inventory.filter((i) => i.slot === 'fragment').length;
                    return (
                      <div className="mb-2.5 border border-purple-500/45 bg-[#120d1c] p-2">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-pixel text-xs font-bold text-purple-300">
                            Bolsa Abisal (4 espacios · máx 99/cuadro)
                          </span>
                          <div className="flex items-center gap-2">
                            {abyssal && looseFragCount > 0 && onDepositFragments && (
                              <button
                                type="button"
                                onClick={onDepositFragments}
                                className="border border-purple-400/70 bg-purple-900/50 px-2 py-0.5 font-pixel text-[10px] font-bold text-purple-100 hover:bg-purple-800/60"
                              >
                                Guardar {looseFragCount} frag.
                              </button>
                            )}
                            <span className="font-mono-tabular text-[10px] text-stone-400">
                              {abyssal ? `${slots.length}/4 cuadros` : 'Sin equipar'}
                            </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[0, 1, 2, 3].map((slotIdx) => {
                            const entry = abyssal ? slots[slotIdx] : undefined;
                            const metaFrag = entry ? FRAGMENT_META[entry.fragmentType] : null;
                            return (
                              <div
                                key={`abyssal_slot_${slotIdx}`}
                                title={
                                  entry && metaFrag
                                    ? `${metaFrag.name} (${entry.count}/99) · ${metaFrag.eventLabel}`
                                    : abyssal
                                    ? 'Espacio vacío de Bolsa Abisal (máx 99 fragmentos)'
                                    : 'Equipa una Bolsa Abisal para acumular fragmentos aquí'
                                }
                                className={`relative flex h-12 items-center gap-1.5 border px-1.5 ${
                                  entry
                                    ? 'border-purple-400/65 bg-[#1a112a]'
                                    : abyssal
                                    ? 'border-purple-900/60 bg-[#0b0812]'
                                    : 'border-stone-800 bg-[#08070c] opacity-50'
                                }`}
                              >
                                {entry && metaFrag ? (
                                  <>
                                    <PixelItemIcon
                                      slot="fragment"
                                      fragmentType={entry.fragmentType}
                                      color={metaFrag.color}
                                      size={22}
                                    />
                                    <div className="min-w-0 flex-1 leading-tight">
                                      <div className="truncate font-pixel text-[10px] text-purple-100">
                                        {metaFrag.short}
                                      </div>
                                      <div className="font-mono-tabular text-[10px] font-bold text-amber-300">
                                        {entry.count}/99
                                      </div>
                                    </div>
                                  </>
                                ) : (
                                  <span className="w-full text-center font-mono-tabular text-[10px] text-stone-600">
                                    {abyssal ? '0/99' : 'Bloq.'}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* 6-col Scrollable MU Grid (Potions first, then auto-sorted categories across 24..64 slots) */}
                  <div className="max-h-[220px] overflow-y-auto pr-1">
                    <div className="grid grid-cols-6 gap-1.5">
                      {Array.from({
                        length: ownedPotions.length + maxSlots,
                      }).map((_, idx) => {
                        if (idx < ownedPotions.length) {
                          const pot = ownedPotions[idx];
                          const potCount = char.potions[pot.kind] || 0;
                          const isPotSelected = !bulkMode && selectedPotion === pot.kind;
                          return (
                            <div
                              key={`pot_${pot.kind}`}
                              onPointerDown={(e) => {
                                if (bulkMode) return;
                                startHoldPotionInfo(e, pot.kind);
                              }}
                              onPointerMove={moveHoldInfo}
                              onPointerUp={cancelHoldInfo}
                              onPointerCancel={cancelHoldInfo}
                              onClick={() => {
                                if (justTriggeredHoldInfoRef.current) {
                                  justTriggeredHoldInfoRef.current = false;
                                  return;
                                }
                                if (bulkMode) return;
                                setSelectedInspect(null);
                                setSelectedPotion(pot.kind);
                              }}
                              onDoubleClick={() => {
                                if (bulkMode || !onUsePotion) return;
                                onUsePotion(pot.kind);
                              }}
                              title={`${pot.name} (x${potCount}) · Doble clic para usar`}
                              className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center border-2 p-1 transition-colors select-none ${
                                isPotSelected
                                  ? 'border-amber-300 bg-amber-500/15'
                                  : pot.borderClass
                              } ${bulkMode ? 'opacity-45 cursor-not-allowed' : ''}`}
                            >
                              <span className="absolute left-0.5 top-0.5 font-pixel text-[8px] leading-none text-stone-300">
                                {pot.short}
                              </span>
                              <span className="absolute right-0.5 top-0.5 font-mono-tabular text-[9px] font-bold leading-none text-amber-300">
                                x{potCount}
                              </span>
                              <div className="mt-1.5">
                                <PixelItemIcon
                                  slot="potion"
                                  potionType={pot.kind}
                                  color={pot.color}
                                  size={28}
                                />
                              </div>
                            </div>
                          );
                        }

                        const itemIdx = idx - ownedPotions.length;
                        const item = sortedInventory[itemIdx];
                        if (!item) {
                          const isExtraCell = itemIdx >= BASE_INVENTORY_SLOTS;
                          return (
                            <div
                              key={`empty_${idx}`}
                              className={`aspect-square border ${
                                isExtraCell
                                  ? 'border-amber-500/25 bg-[#0c0a12]'
                                  : 'border-[#252130] bg-[#07070c]'
                              }`}
                            />
                          );
                        }

                        const canEquip = item.allowedClasses.includes(char.classId);
                        const isSelected = selectedInspect?.item.id === item.id;
                        const isBulkChecked = selectedBulkIds.includes(item.id);
                        return (
                          <div
                            key={item.id}
                            draggable={!bulkMode}
                            onPointerDown={(e) => {
                              if (bulkMode) return;
                              startHoldInfo(e, { item, isEquipped: false });
                            }}
                            onPointerMove={moveHoldInfo}
                            onPointerUp={cancelHoldInfo}
                            onPointerCancel={cancelHoldInfo}
                            onDragStart={(e) => {
                              cancelHoldInfo();
                              if (bulkMode) {
                                e.preventDefault();
                                return;
                              }
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', item.id);
                              setDragData({ source: 'bag', item });
                              setSelectedInspect({ item, isEquipped: false });
                              setDragHint(null);
                            }}
                            onDragOver={(e) => {
                              if (
                                dragData?.source === 'bag' &&
                                dragData.item.id !== item.id &&
                                item.slot === 'jewel' &&
                                dragData.item.slot === 'jewel' &&
                                dragData.item.jewelType === item.jewelType
                              ) {
                                e.preventDefault();
                              }
                            }}
                            onDrop={(e) => {
                              if (
                                dragData?.source === 'bag' &&
                                dragData.item.id !== item.id &&
                                item.slot === 'jewel' &&
                                dragData.item.slot === 'jewel' &&
                                dragData.item.jewelType === item.jewelType &&
                                onMergeJewelStacks
                              ) {
                                e.preventDefault();
                                e.stopPropagation();
                                onMergeJewelStacks(dragData.item.id, item.id);
                                setDragData(null);
                              }
                            }}
                            onDragEnd={() => {
                              setDragData(null);
                              setHoverSlot(null);
                              setHoverBag(false);
                            }}
                            onClick={() => {
                              if (justTriggeredHoldInfoRef.current) {
                                justTriggeredHoldInfoRef.current = false;
                                return;
                              }
                              if (bulkMode) {
                                setSelectedBulkIds((prev) =>
                                  prev.includes(item.id)
                                    ? prev.filter((id) => id !== item.id)
                                    : [...prev, item.id]
                                );
                                return;
                              }
                              setSelectedPotion(null);
                              setSelectedInspect({ item, isEquipped: false });
                            }}
                            onDoubleClick={() => {
                              if (bulkMode) return;
                              if (item.slot === 'box') {
                                onOpenKundunBox(item.id);
                                setSelectedInspect(null);
                                return;
                              }
                              if (item.slot === 'jewel') {
                                setSelectedInspect({ item, isEquipped: false });
                                setDragHint('Arrastra sobre otra joya igual para apilar (máx 100), o selecciona un equipo para mejorarlo.');
                                return;
                              }
                              if (item.slot === 'fragment') {
                                if (char.equipped.abyssal && onDepositFragments) {
                                  onDepositFragments();
                                  setSelectedInspect(null);
                                } else {
                                  setDragHint('Equipa una Bolsa Abisal para acumular fragmentos (hasta 99 c/u).');
                                }
                                return;
                              }
                              if (canEquip) {
                                const autoBagSlot: ItemSlot | undefined =
                                  item.slot === 'bag'
                                    ? !char.equipped.bag
                                      ? 'bag'
                                      : !char.equipped.bag2
                                      ? 'bag2'
                                      : 'bag'
                                    : undefined;
                                onEquipItem(item, autoBagSlot);
                                setSelectedInspect({ item, isEquipped: true, equippedSlot: autoBagSlot || item.slot });
                              } else {
                                setDragHint('Tu clase no puede equipar este ítem.');
                              }
                            }}
                            title={`${item.name}${
                              item.slot === 'jewel'
                                ? ` (x${item.stackCount || 1}/${MAX_JEWEL_STACK})`
                                : item.slot === 'fragment'
                                ? ' (Sin apilar fuera de Bolsa Abisal)'
                                : item.slot === 'abyssal'
                                ? ` (${(item.abyssalSlots || []).length}/4 espacios de fragmentos)`
                                : item.extraSlots
                                ? ''
                                : ` +${item.level}`
                            } (${SLOT_LABELS[item.slot]})`}
                            className={`relative flex aspect-square ${
                              bulkMode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                            } flex-col items-center justify-center border-2 p-1 transition-colors select-none ${
                              isBulkChecked
                                ? 'border-rose-400 bg-rose-500/20 ring-1 ring-rose-400/70'
                                : isSelected
                                ? 'border-amber-300 bg-amber-500/15'
                                : item.slot === 'jewel'
                                ? 'border-pink-500/60 bg-pink-950/20 hover:border-pink-300'
                                : item.slot === 'abyssal'
                                ? 'border-purple-500/70 bg-purple-950/25 hover:border-purple-300'
                                : item.slot === 'fragment'
                                ? 'border-rose-500/50 bg-rose-950/15 hover:border-rose-300'
                                : item.rarity === 'ancient'
                                ? 'border-cyan-400/75 bg-cyan-950/20 hover:border-cyan-300'
                                : item.rarity === 'excellent'
                                ? 'border-emerald-500/70 bg-emerald-950/20 hover:border-emerald-300'
                                : 'border-[#4a3e5e] bg-[#14121d] hover:border-amber-400/70'
                            } ${!canEquip ? 'opacity-55' : ''}`}
                          >
                            <span className="absolute left-0.5 top-0.5 font-pixel text-[8px] leading-none text-stone-400">
                              {SLOT_SHORT[item.slot]}
                            </span>
                            {isBulkChecked ? (
                              <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center bg-rose-500 text-white">
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            ) : (
                              <span className="absolute right-0.5 top-0.5 font-mono-tabular text-[9px] font-bold leading-none text-amber-300">
                                {item.slot === 'jewel'
                                  ? `x${item.stackCount || 1}`
                                  : item.slot === 'fragment'
                                  ? 'x1'
                                  : item.slot === 'abyssal'
                                  ? `${(item.abyssalSlots || []).length}/4`
                                  : item.extraSlots
                                  ? `+${item.extraSlots}`
                                  : `+${item.level}`}
                              </span>
                            )}
                            <div className="mt-1.5">
                              <PixelItemIcon
                                slot={item.slot}
                                color={item.iconColor}
                                rarity={item.rarity}
                                wingTier={item.wingTier}
                                jewelType={item.jewelType}
                                fragmentType={item.fragmentType}
                                accessoryKind={item.accessoryKind}
                                itemName={item.name}
                                size={28}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Multi-Sell Bar OR Selected Item Inspector + MU Zen Footer */}
                <div className="mt-3 space-y-2 border-t border-stone-800 pt-2.5">
                  {bulkMode ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border border-rose-500/50 bg-rose-950/25 px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="font-pixel text-xs font-bold text-rose-300">
                          {selectedBulkIds.length} ítems seleccionados
                        </div>
                        <div className="font-mono-tabular text-[11px] text-amber-300">
                          Total: +
                          {char.inventory
                            .filter((i) => selectedBulkIds.includes(i.id))
                            .reduce((sum, i) => sum + getItemSellPrice(i), 0)
                            .toLocaleString()}{' '}
                          Zen
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedBulkIds(char.inventory.map((i) => i.id))}
                          className="border border-stone-700 bg-[#0d0d13] px-2 py-1 text-[11px] text-stone-200 hover:border-amber-400"
                        >
                          Todos
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBulkModeActive(false);
                            setSelectedBulkIds([]);
                            setDragHint(null);
                          }}
                          className="border border-stone-700 bg-[#0d0d13] px-2 py-1 text-[11px] text-stone-300 hover:border-stone-500"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSellMultipleItems(selectedBulkIds);
                            setBulkModeActive(false);
                            setSelectedBulkIds([]);
                            setSelectedInspect(null);
                            setDragHint(null);
                          }}
                          className="pixel-btn flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Vender Todos
                        </button>
                      </div>
                    </div>
                  ) : liveInspect ? (
                    <div className="space-y-2 border border-stone-800 bg-[#12111a] px-2.5 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div
                            className={`truncate font-pixel text-sm font-bold ${
                              liveInspect.item.rarity === 'excellent'
                                ? 'text-emerald-400'
                                : liveInspect.item.level >= 7
                                ? 'text-amber-300'
                                : 'text-white'
                            }`}
                          >
                            {liveInspect.item.name}
                            {liveInspect.item.slot === 'jewel'
                              ? ` (x${liveInspect.item.stackCount || 1}/${MAX_JEWEL_STACK})`
                              : liveInspect.item.slot === 'fragment' ||
                                liveInspect.item.slot === 'abyssal' ||
                                liveInspect.item.extraSlots
                              ? ''
                              : ` +${liveInspect.item.level}`}
                          </div>
                          <div className="truncate font-mono-tabular text-[11px] text-stone-400">
                            {SLOT_LABELS[liveInspect.item.slot]}
                            {['weapon', 'armor', 'helm', 'gloves', 'boots', 'wings', 'horse'].includes(
                              liveInspect.item.slot
                            ) &&
                              liveInspect.item.allowedClasses.length < 5 && (
                                <>
                                  {' · '}
                                  <span className="text-amber-300">
                                    {liveInspect.item.allowedClasses.length === 1 ? 'Exclusivo ' : 'Raza '}
                                    {liveInspect.item.allowedClasses
                                      .map((c) => (c === 'fe' ? 'ELF' : c.toUpperCase()))
                                      .join('/')}
                                  </span>
                                </>
                              )}{' '}
                            ·{' '}
                            {liveInspect.item.extraSlots
                              ? `+${liveInspect.item.extraSlots} espacios extras `
                              : ''}
                            {(() => {
                              const eff = getEffectiveItemStats(liveInspect.item);
                              return (
                                <>
                                  {eff.minDmg !== undefined && eff.maxDmg !== undefined
                                    ? `DMG ${eff.minDmg}-${eff.maxDmg} `
                                    : ''}
                                  {eff.wizDmg ? `WIZ +${eff.wizDmg} ` : ''}
                                  {liveInspect.item.wingDmgPct ? `Daño +${liveInspect.item.wingDmgPct + liveInspect.item.level * 2}% ` : ''}
                                  {eff.defense ? `DEF +${eff.defense} ` : ''}
                                  {eff.hpBonus ? `HP +${eff.hpBonus} ` : ''}
                                  {liveInspect.item.ravenDmgBonus ? `Cuervo +${liveInspect.item.ravenDmgBonus} ` : ''}
                                  {liveInspect.item.damageAbsorbPct ? `Absorción ${liveInspect.item.damageAbsorbPct + (liveInspect.item.slot === 'wings' ? liveInspect.item.level : 0)}% ` : ''}
                                  {liveInspect.item.addOpt ? `+${liveInspect.item.addOpt}add ` : ''}
                                </>
                              );
                            })()}
                            {liveInspect.item.reqLevel ? `Req. Nv.${liveInspect.item.reqLevel} ` : ''}
                            {liveInspect.item.hasLuck ? 'Suerte +5% ' : ''}
                            {liveInspect.item.excellentOpts.join(' · ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {liveInspect.isEquipped ? (
                            <button
                              type="button"
                              disabled={
                                char.inventory.length >= maxSlots ||
                                ((liveInspect.equippedSlot === 'bag' || liveInspect.equippedSlot === 'bag2') &&
                                  char.inventory.length >= getCapacityWithoutBagSlot(liveInspect.equippedSlot))
                              }
                              onClick={() => {
                                const slotToRemove = liveInspect.equippedSlot || liveInspect.item.slot;
                                onUnequipItem(slotToRemove);
                                setSelectedInspect({ item: liveInspect.item, isEquipped: false });
                              }}
                              className="pixel-btn px-2.5 py-1 text-xs text-amber-300 disabled:opacity-40"
                            >
                              Quitar
                            </button>
                          ) : (
                            <>
                              {liveInspect.item.slot === 'box' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenKundunBox(liveInspect.item.id);
                                    setSelectedInspect(null);
                                  }}
                                  className="pixel-btn flex items-center gap-1 border-amber-400 px-3 py-1 font-pixel text-xs font-bold text-amber-300"
                                >
                                  <PackageOpen className="h-3.5 w-3.5" />
                                  Abrir Caja +{liveInspect.item.kundunTier || liveInspect.item.level}
                                </button>
                              ) : liveInspect.item.slot === 'jewel' ? (
                                <span className="border border-pink-500/40 bg-pink-950/30 px-2 py-1 text-[11px] font-semibold text-pink-200">
                                  Apilable ({liveInspect.item.stackCount || 1}/100)
                                </span>
                              ) : liveInspect.item.slot === 'fragment' ? (
                                char.equipped.abyssal && onDepositFragments ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDepositFragments();
                                      setSelectedInspect(null);
                                    }}
                                    className="pixel-btn px-2.5 py-1 text-xs text-purple-200"
                                  >
                                    Guardar en Abisal
                                  </button>
                                ) : (
                                  <span className="border border-rose-500/40 bg-rose-950/30 px-2 py-1 text-[11px] text-rose-200">
                                    Requiere Bolsa Abisal
                                  </span>
                                )
                              ) : (
                                <button
                                  type="button"
                                  disabled={!liveInspect.item.allowedClasses.includes(char.classId)}
                                  onClick={() => {
                                    const autoBagSlot: ItemSlot | undefined =
                                      liveInspect.item.slot === 'bag'
                                        ? !char.equipped.bag
                                          ? 'bag'
                                          : !char.equipped.bag2
                                          ? 'bag2'
                                          : 'bag'
                                        : undefined;
                                    onEquipItem(liveInspect.item, autoBagSlot);
                                    setSelectedInspect({
                                      item: liveInspect.item,
                                      isEquipped: true,
                                      equippedSlot: autoBagSlot || liveInspect.item.slot,
                                    });
                                  }}
                                  className="pixel-btn px-2.5 py-1 text-xs text-amber-300 disabled:opacity-35"
                                >
                                  {liveInspect.item.allowedClasses.includes(char.classId)
                                    ? 'Equipar'
                                    : 'Otra Clase'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onSellItem(liveInspect.item.id);
                                  setSelectedInspect(null);
                                }}
                                className="border border-stone-700 bg-[#09090d] px-2 py-1 text-xs text-stone-300 hover:border-red-400 hover:text-red-300"
                              >
                                Vender
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* In-Inventory Jewel Upgrading (Bless / Soul / Life / Chaos +9..+13) */}
                      {liveInspect.item.slot !== 'bag' &&
                        liveInspect.item.slot !== 'bag2' &&
                        liveInspect.item.slot !== 'abyssal' &&
                        liveInspect.item.slot !== 'fragment' &&
                        liveInspect.item.slot !== 'jewel' &&
                        liveInspect.item.slot !== 'box' && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-stone-800/80 pt-2">
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-300 mr-1">
                            <Gem className="h-3 w-3" />
                            Subir:
                          </span>
                          <button
                            type="button"
                            disabled={char.jewels.bless < 1 || liveInspect.item.level >= 6}
                            onClick={() =>
                              onUpgradeItem(
                                liveInspect.isEquipped ? 'equipped' : 'inventory',
                                liveInspect.isEquipped ? liveInspect.item.slot : liveInspect.item.id,
                                'bless'
                              )
                            }
                            title="Jewel of Bless: +0 a +6 (100% éxito)"
                            className="flex items-center gap-1 border border-indigo-500/60 bg-indigo-950/30 px-2 py-1 font-mono-tabular text-[11px] font-bold text-indigo-300 hover:bg-indigo-900/40 disabled:opacity-35"
                          >
                            <PixelItemIcon slot="jewel" color="#6366f1" jewelType="bless" size={14} />
                            Bless (+0→6) [{char.jewels.bless}]
                          </button>
                          <button
                            type="button"
                            disabled={char.jewels.soul < 1 || liveInspect.item.level < 6 || liveInspect.item.level >= 9}
                            onClick={() =>
                              onUpgradeItem(
                                liveInspect.isEquipped ? 'equipped' : 'inventory',
                                liveInspect.isEquipped ? liveInspect.item.slot : liveInspect.item.id,
                                'soul'
                              )
                            }
                            title={
                              liveInspect.item.hasLuck
                                ? 'Jewel of Soul: +6 a +9 (80% éxito con Suerte)'
                                : 'Jewel of Soul: +6 a +9 (55% éxito, si falla baja -1)'
                            }
                            className="flex items-center gap-1 border border-pink-500/60 bg-pink-950/30 px-2 py-1 font-mono-tabular text-[11px] font-bold text-pink-300 hover:bg-pink-900/40 disabled:opacity-35"
                          >
                            <PixelItemIcon slot="jewel" color="#ec4899" jewelType="soul" size={14} />
                            Soul (+6→9) [{char.jewels.soul}]
                          </button>
                          <button
                            type="button"
                            disabled={char.jewels.life < 1}
                            onClick={() =>
                              onUpgradeItem(
                                liveInspect.isEquipped ? 'equipped' : 'inventory',
                                liveInspect.isEquipped ? liveInspect.item.slot : liveInspect.item.id,
                                'life'
                              )
                            }
                            title="Jewel of Life: Añade opción adicional +4add (hasta +16add) para mejorar daño/defensa y forjar en Chaos Goblin"
                            className="flex items-center gap-1 border border-zinc-400/60 bg-zinc-900/50 px-2 py-1 font-mono-tabular text-[11px] font-bold text-zinc-200 hover:bg-zinc-800/70 disabled:opacity-35"
                          >
                            <PixelItemIcon slot="jewel" color="#d4d4d8" jewelType="life" size={14} />
                            Life (+4add) [{char.jewels.life}]
                          </button>
                          {liveInspect.item.level >= 9 && liveInspect.item.level < 13 && (
                            <button
                              type="button"
                              disabled={
                                char.jewels.chaos < 1 || char.jewels.bless < 1 || char.jewels.soul < 1
                              }
                              onClick={() =>
                                onUpgradeItem(
                                  liveInspect.isEquipped ? 'equipped' : 'inventory',
                                  liveInspect.isEquipped ? liveInspect.item.slot : liveInspect.item.id,
                                  'chaos'
                                )
                              }
                              title="1 Chaos + 1 Bless + 1 Soul (+9 a +13, 72% éxito)"
                              className="flex items-center gap-1 border border-amber-500/60 bg-amber-950/30 px-2 py-1 font-mono-tabular text-[11px] font-bold text-amber-300 hover:bg-amber-900/40 disabled:opacity-35"
                            >
                              <PixelItemIcon slot="jewel" color="#facc15" jewelType="chaos" size={14} />
                              +10..13 ({char.jewels.chaos}C)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : selectedPotion && (char.potions[selectedPotion] || 0) > 0 ? (() => {
                    const pot = POTION_DEFS.find((p) => p.kind === selectedPotion)!;
                    const count = char.potions[pot.kind] || 0;
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-2 border border-stone-800 bg-[#12111a] px-2.5 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-pixel text-sm font-bold text-amber-300">
                            {pot.name} (x{count})
                          </div>
                          <div className="truncate font-mono-tabular text-[11px] text-stone-300">
                            {pot.desc} · {pot.hotkey}
                          </div>
                        </div>
                        {onUsePotion && (
                          <button
                            type="button"
                            onClick={() => onUsePotion(pot.kind)}
                            className="pixel-btn shrink-0 px-3 py-1 font-pixel text-xs font-bold text-emerald-300"
                          >
                            Usar 1
                          </button>
                        )}
                      </div>
                    );
                  })() : (
                    <div className="border border-stone-800/70 bg-[#100f17] px-2.5 py-2 text-[11px] text-stone-500">
                      Orden automático: Pociones → Joyas → Cajas → Fragmentos → Equipo · Mantén apretado para ver opciones.
                    </div>
                  )}

                  <div className="flex items-center justify-between bg-[#08080c] px-2.5 py-1.5 font-mono-tabular text-xs border border-stone-800">
                    <span className="font-bold text-amber-300">Zen: {char.zen.toLocaleString()}</span>
                    <span className="text-stone-400">
                      B:{char.jewels.bless} · S:{char.jewels.soul} · C:{char.jewels.chaos} · L:{char.jewels.life}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-5 border border-stone-800 bg-[#0d0d13] p-5">
              <div>
                <h3 className="mb-2 flex items-center gap-2 font-pixel text-lg font-bold text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  Especialización de Subclase
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {meta.subclasses.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onCustomizeClass({ subclassSpec: sc.id })}
                      className={`border p-3 text-left transition-colors ${
                        char.subclassSpec === sc.id
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-stone-800 bg-[#14141c] hover:border-stone-600'
                      }`}
                    >
                      <div className="font-pixel text-base font-bold text-white">{sc.name}</div>
                      <div className="mt-1 text-xs text-stone-300">{sc.bonusDesc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold text-stone-300">
                    <Palette className="h-4 w-4 text-amber-400" />
                    Tinte de Armadura 8-Bit
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {meta.armorTints.map((t) => (
                      <button
                        key={t.hex}
                        type="button"
                        onClick={() => onCustomizeClass({ armorTint: t.hex })}
                        className={`flex items-center gap-2 border px-3 py-2 text-xs ${
                          char.appearance.armorTint === t.hex
                            ? 'border-amber-400 bg-stone-800'
                            : 'border-stone-800 bg-[#14141c]'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 border border-white/25" style={{ backgroundColor: t.hex }} />
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold text-stone-300">Color de Cabello / Corona</h4>
                  <div className="flex flex-wrap gap-2">
                    {meta.hairTints.map((t) => (
                      <button
                        key={t.hex}
                        type="button"
                        onClick={() => onCustomizeClass({ hairTint: t.hex })}
                        className={`flex items-center gap-2 border px-3 py-2 text-xs ${
                          char.appearance.hairTint === t.hex
                            ? 'border-amber-400 bg-stone-800'
                            : 'border-stone-800 bg-[#14141c]'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 border border-white/25" style={{ backgroundColor: t.hex }} />
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">
            Tecla [C] o [ESC] para cerrar · Mantén apretado un ítem para ver opciones
          </span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-4 py-1.5 font-pixel text-xs font-bold text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar Menú
          </button>
        </div>

        {/* Hold-Tap MU Online Item Info & Excellent Options Popover */}
        {liveHeldItem && (() => {
          const item = liveHeldItem.item;
          const isAnc = item.rarity === 'ancient';
          const isExc = item.rarity === 'excellent' || item.excellentOpts.length > 0;
          const isHighPlus = item.level >= 7;
          const titleColor = isAnc
            ? 'text-cyan-300'
            : isExc
            ? 'text-emerald-300'
            : isHighPlus
            ? 'text-amber-300'
            : 'text-white';
          const borderColor = isAnc
            ? 'border-cyan-400/85 shadow-[0_0_28px_rgba(56,189,248,0.3)]'
            : isExc
            ? 'border-emerald-500/80 shadow-[0_0_28px_rgba(16,185,129,0.28)]'
            : isHighPlus
            ? 'border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
            : 'border-stone-600 shadow-2xl';
          const rarityLabel =
            item.rarity === 'excellent'
              ? 'Ítem Excelente'
              : item.rarity === 'ancient'
              ? item.slot === 'wings'
                ? 'Alas Legendarias (S3)'
                : 'Ítem Ancestral'
              : 'Ítem Normal';

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
              onClick={() => setHeldItemInfo(null)}
            >
              <div
                className={`w-full max-w-sm border-2 bg-[#0a0a10] p-4 ${borderColor}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start gap-3 border-b border-stone-800 pb-3">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center border-2 ${
                      isAnc
                        ? 'border-cyan-400/75 bg-cyan-950/30'
                        : isExc
                        ? 'border-emerald-500/70 bg-emerald-950/30'
                        : 'border-stone-700 bg-[#14131c]'
                    }`}
                  >
                    <PixelItemIcon
                      slot={item.slot}
                      color={item.iconColor}
                      rarity={item.rarity}
                      wingTier={item.wingTier}
                      jewelType={item.jewelType}
                      fragmentType={item.fragmentType}
                      accessoryKind={item.accessoryKind}
                      itemName={item.name}
                      size={38}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`font-pixel text-base font-bold leading-snug ${titleColor}`}>
                      {item.name}
                      {item.slot === 'jewel'
                        ? ` (x${item.stackCount || 1}/${MAX_JEWEL_STACK})`
                        : item.slot === 'box'
                        ? ` +${item.kundunTier || item.level}`
                        : item.slot === 'fragment' || item.slot === 'abyssal' || item.extraSlots
                        ? ''
                        : ` +${item.level}`}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`border px-1.5 py-0.5 font-semibold ${
                          isExc
                            ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300'
                            : 'border-stone-700 bg-stone-900 text-stone-300'
                        }`}
                      >
                        {rarityLabel}
                      </span>
                      <span className="border border-stone-700 bg-[#14131c] px-1.5 py-0.5 text-stone-300">
                        {SLOT_LABELS[item.slot]}
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 font-semibold ${
                          liveHeldItem.isEquipped
                            ? 'border-amber-500/50 bg-amber-950/30 text-amber-300'
                            : 'border-stone-700 bg-stone-900 text-stone-400'
                        }`}
                      >
                        {liveHeldItem.isEquipped ? 'Equipado' : 'En Bolsa'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Base Stats & Race Requirements */}
                <div className="mt-3 space-y-1.5 font-mono-tabular text-xs text-stone-200">
                  {['weapon', 'armor', 'helm', 'gloves', 'boots', 'wings', 'horse'].includes(item.slot) && (
                    <div className="text-amber-300">
                      Clase:{' '}
                      {item.allowedClasses.length >= 5
                        ? 'Todas las Razas'
                        : item.allowedClasses
                            .map((c) => (c === 'fe' ? 'ELF' : c.toUpperCase()))
                            .join(' / ')}
                    </div>
                  )}
                  {(() => {
                    const eff = getEffectiveItemStats(item);
                    const atkBonus = eff.lvBonus + eff.atkAdd;
                    const defBonus = eff.lvBonus + eff.defAdd;
                    return (
                      <>
                        {eff.minDmg !== undefined && eff.maxDmg !== undefined && (
                          <div>
                            Daño Físico:{' '}
                            <span className="font-bold text-white">{eff.minDmg} ~ {eff.maxDmg}</span>
                            {atkBonus > 0 && (
                              <span className="ml-1 text-emerald-300">(+{atkBonus} mejora)</span>
                            )}
                          </div>
                        )}
                        {eff.wizDmg ? (
                          <div>
                            Daño Mágico (Wiz):{' '}
                            <span className="font-bold text-sky-300">+{eff.wizDmg}</span>
                            {atkBonus > 0 && (
                              <span className="ml-1 text-emerald-300">(+{atkBonus})</span>
                            )}
                          </div>
                        ) : null}
                        {item.wingDmgPct ? (
                          <div>
                            Aumento de Daño (Alas):{' '}
                            <span className="font-bold text-emerald-300">+{item.wingDmgPct + item.level * 2}%</span>
                          </div>
                        ) : null}
                        {eff.defense ? (
                          <div>
                            Defensa:{' '}
                            <span className="font-bold text-white">+{eff.defense}</span>
                            {defBonus > 0 && (
                              <span className="ml-1 text-emerald-300">(+{defBonus} mejora)</span>
                            )}
                          </div>
                        ) : null}
                        {item.attackSpeed ? (
                          <div>
                            Velocidad de Ataque: <span className="font-bold text-cyan-300">+{item.attackSpeed}</span>
                          </div>
                        ) : null}
                        {eff.hpBonus ? (
                          <div>
                            HP Adicional: <span className="font-bold text-rose-300">+{eff.hpBonus}</span>
                          </div>
                        ) : null}
                        {eff.mpBonus ? (
                          <div>
                            Maná Adicional: <span className="font-bold text-blue-300">+{eff.mpBonus}</span>
                          </div>
                        ) : null}
                      </>
                    );
                  })()}
                  {item.ravenDmgBonus ? (
                    <div>
                      Bono Daño Cuervo: <span className="font-bold text-purple-300">+{item.ravenDmgBonus}</span>
                    </div>
                  ) : null}
                  {item.damageAbsorbPct ? (
                    <div>
                      Absorción de Daño:{' '}
                      <span className="font-bold text-amber-300">
                        {item.damageAbsorbPct + (item.slot === 'wings' ? item.level : 0)}%
                      </span>
                    </div>
                  ) : null}
                  {item.extraSlots ? (
                    <div>
                      Espacios Extra: <span className="font-bold text-amber-300">+{item.extraSlots} casillas</span>
                    </div>
                  ) : null}
                  {item.slot === 'abyssal' && (
                    <div className="text-purple-300">
                      Espacios Abisales: {(item.abyssalSlots || []).length}/4 (hasta 99 fragmentos c/u)
                    </div>
                  )}
                  {item.addOpt ? (
                    <div className="font-semibold text-amber-300">
                      Opción Adicional (Life): +{item.addOpt} {item.slot === 'weapon' ? 'Daño/Wiz' : 'Defensa'}
                    </div>
                  ) : null}
                  {item.reqLevel ? (
                    <div className={`font-semibold ${char.level >= item.reqLevel ? 'text-emerald-300' : 'text-rose-400'}`}>
                      Nivel requerido: {item.reqLevel}
                    </div>
                  ) : null}
                  {item.hasLuck && (
                    <div className="font-semibold text-sky-300">
                      ★ Suerte (Suerte +5% Crítico / +25% Éxito Soul)
                    </div>
                  )}
                </div>

                {/* Excellent Options Section */}
                <div className="mt-3 border-t border-stone-800 pt-2.5">
                  <div className="mb-1.5 font-pixel text-[11px] font-bold uppercase tracking-wide text-emerald-400">
                    Opciones Excelentes
                  </div>
                  {item.excellentOpts.length > 0 ? (
                    <ul className="space-y-1">
                      {item.excellentOpts.map((opt, idx) => (
                        <li
                          key={`${opt}-${idx}`}
                          className="flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-emerald-300"
                        >
                          <span className="text-emerald-400">◆</span>
                          <span>{opt}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-xs text-stone-500">
                      Este ítem no posee opciones Excelentes todavía.
                    </div>
                  )}
                </div>

                {/* Direct Jewel Upgrading inside Hold-Inspect Modal */}
                {item.slot !== 'bag' &&
                  item.slot !== 'bag2' &&
                  item.slot !== 'abyssal' &&
                  item.slot !== 'fragment' &&
                  item.slot !== 'jewel' &&
                  item.slot !== 'box' && (
                  <div className="mt-3 border-t border-stone-800 pt-2.5">
                    <div className="mb-1.5 flex items-center gap-1 font-pixel text-[11px] font-bold uppercase tracking-wide text-amber-300">
                      <Gem className="h-3 w-3" />
                      Subir Ítem con Joyas
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={char.jewels.bless < 1 || item.level >= 6}
                        onClick={() =>
                          onUpgradeItem(
                            liveHeldItem.isEquipped ? 'equipped' : 'inventory',
                            liveHeldItem.isEquipped ? liveHeldItem.equippedSlot || item.slot : item.id,
                            'bless'
                          )
                        }
                        title="Jewel of Bless: +0 a +6 (100% éxito)"
                        className="flex items-center justify-center gap-1 border border-indigo-500/60 bg-indigo-950/30 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-indigo-300 hover:bg-indigo-900/40 disabled:opacity-35"
                      >
                        <PixelItemIcon slot="jewel" color="#6366f1" jewelType="bless" size={14} />
                        Bless (+0→6) [{char.jewels.bless}]
                      </button>
                      <button
                        type="button"
                        disabled={char.jewels.soul < 1 || item.level < 6 || item.level >= 9}
                        onClick={() =>
                          onUpgradeItem(
                            liveHeldItem.isEquipped ? 'equipped' : 'inventory',
                            liveHeldItem.isEquipped ? liveHeldItem.equippedSlot || item.slot : item.id,
                            'soul'
                          )
                        }
                        title={
                          item.hasLuck
                            ? 'Jewel of Soul: +6 a +9 (80% éxito con Suerte)'
                            : 'Jewel of Soul: +6 a +9 (55% éxito, si falla baja -1)'
                        }
                        className="flex items-center justify-center gap-1 border border-pink-500/60 bg-pink-950/30 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-pink-300 hover:bg-pink-900/40 disabled:opacity-35"
                      >
                        <PixelItemIcon slot="jewel" color="#ec4899" jewelType="soul" size={14} />
                        Soul (+6→9) [{char.jewels.soul}]
                      </button>
                      <button
                        type="button"
                        disabled={char.jewels.life < 1}
                        onClick={() =>
                          onUpgradeItem(
                            liveHeldItem.isEquipped ? 'equipped' : 'inventory',
                            liveHeldItem.isEquipped ? liveHeldItem.equippedSlot || item.slot : item.id,
                            'life'
                          )
                        }
                        title="Jewel of Life: Añade opción adicional +4add (hasta +16add)"
                        className="flex items-center justify-center gap-1 border border-zinc-400/60 bg-zinc-900/50 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-zinc-200 hover:bg-zinc-800/70 disabled:opacity-35"
                      >
                        <PixelItemIcon slot="jewel" color="#d4d4d8" jewelType="life" size={14} />
                        Life (+4add) [{char.jewels.life}]
                      </button>
                      {item.level >= 9 && item.level < 13 && (
                        <button
                          type="button"
                          disabled={
                            char.jewels.chaos < 1 || char.jewels.bless < 1 || char.jewels.soul < 1
                          }
                          onClick={() =>
                            onUpgradeItem(
                              liveHeldItem.isEquipped ? 'equipped' : 'inventory',
                              liveHeldItem.isEquipped ? liveHeldItem.equippedSlot || item.slot : item.id,
                              'chaos'
                            )
                          }
                          title="1 Chaos + 1 Bless + 1 Soul (+9 a +13, 72% éxito)"
                          className="flex items-center justify-center gap-1 border border-amber-500/60 bg-amber-950/30 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-amber-300 hover:bg-amber-900/40 disabled:opacity-35"
                        >
                          <PixelItemIcon slot="jewel" color="#facc15" jewelType="chaos" size={14} />
                          +10..13 ({char.jewels.chaos}C)
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-800 pt-3">
                  {!liveHeldItem.isEquipped && (
                    <button
                      type="button"
                      onClick={() => {
                        setBulkModeActive(true);
                        setSelectedBulkIds((prev) =>
                          prev.includes(item.id) ? prev : [...prev, item.id]
                        );
                        setHeldItemInfo(null);
                      }}
                      className="border border-rose-500/50 bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:border-rose-400"
                    >
                      Vender Varios
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHeldItemInfo(null)}
                    className="pixel-btn ml-auto px-4 py-1.5 font-pixel text-xs font-bold text-amber-300"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Hold-Tap Potion Info Popover */}
        {heldPotionInfo && (() => {
          const pot = POTION_DEFS.find((p) => p.kind === heldPotionInfo);
          if (!pot) return null;
          const count = char.potions[pot.kind] || 0;
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
              onClick={() => setHeldPotionInfo(null)}
            >
              <div
                className="w-full max-w-sm border-2 border-amber-500/70 bg-[#0a0a10] p-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start gap-3 border-b border-stone-800 pb-3">
                  <div className={`flex h-14 w-14 shrink-0 items-center justify-center border-2 ${pot.borderClass}`}>
                    <PixelItemIcon slot="potion" potionType={pot.kind} color={pot.color} size={38} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-pixel text-base font-bold text-amber-300">
                      {pot.name} (x{count})
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="border border-stone-700 bg-stone-900 px-1.5 py-0.5 text-stone-300">
                        Consumible · Poción
                      </span>
                      <span className="border border-amber-500/40 bg-amber-950/30 px-1.5 py-0.5 text-amber-200">
                        {pot.hotkey}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 text-xs text-stone-200">{pot.desc}</div>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-800 pt-3">
                  {onUsePotion && count > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onUsePotion(pot.kind);
                        if (count <= 1) setHeldPotionInfo(null);
                      }}
                      className="pixel-btn px-3 py-1.5 font-pixel text-xs font-bold text-emerald-300"
                    >
                      Usar Poción
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHeldPotionInfo(null)}
                    className="pixel-btn ml-auto px-4 py-1.5 font-pixel text-xs font-bold text-amber-300"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
