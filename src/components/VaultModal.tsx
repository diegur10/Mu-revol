import { useRef, useState } from 'react';
import { Archive, ArrowLeftRight, Backpack, Coins, X } from 'lucide-react';
import { getEffectiveItemStats, getMaxInventorySlots, MAX_JEWEL_STACK, MAX_VAULT_SLOTS, sortInventoryByCategory } from '../data/world';
import { AccountVaultState, CharacterState, EquipmentItem, ItemSlot } from '../types/game';
import { PixelItemIcon } from './PixelItemIcon';

interface VaultModalProps {
  char: CharacterState;
  vault: AccountVaultState;
  onDepositItem: (itemId: string) => void;
  onWithdrawItem: (itemId: string) => void;
  onDepositZen: (amount: number) => void;
  onWithdrawZen: (amount: number) => void;
  onClose: () => void;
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
  bag: 'Bolsa Extra',
  bag2: 'Bolsa Extra',
  abyssal: 'Bolsa Abisal',
  fragment: 'Fragmento',
  jewel: 'Joya',
  box: 'Caja Kundun',
};

export function VaultModal({
  char,
  vault,
  onDepositItem,
  onWithdrawItem,
  onDepositZen,
  onWithdrawZen,
  onClose,
}: VaultModalProps) {
  const [inspectItem, setInspectItem] = useState<{ item: EquipmentItem; source: 'vault' | 'bag' } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdOriginRef = useRef<{ x: number; y: number } | null>(null);
  const justHeldRef = useRef<boolean>(false);

  const maxBagSlots = getMaxInventorySlots(char);
  const sortedBag = sortInventoryByCategory(char.inventory);
  const sortedVault = sortInventoryByCategory(vault.items);

  const startHold = (e: React.PointerEvent, item: EquipmentItem, source: 'vault' | 'bag') => {
    holdOriginRef.current = { x: e.clientX, y: e.clientY };
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      justHeldRef.current = true;
      setInspectItem({ item, source });
    }, 280);
  };

  const moveHold = (e: React.PointerEvent) => {
    if (!holdOriginRef.current || !holdTimerRef.current) return;
    if (Math.hypot(e.clientX - holdOriginRef.current.x, e.clientY - holdOriginRef.current.y) > 8) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdOriginRef.current = null;
  };

  const renderBadge = (item: EquipmentItem) => {
    if (item.slot === 'jewel') return `x${item.stackCount || 1}`;
    if (item.slot === 'fragment') return 'x1';
    if (item.slot === 'abyssal') return `${(item.abyssalSlots || []).length}/4`;
    if (item.extraSlots) return `+${item.extraSlots}`;
    return `+${item.level}`;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center border border-amber-500/60 bg-amber-950/35">
              <Archive className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-pixel text-xl font-bold text-amber-300">
                Baúl Compartido de Cuenta (Vault)
              </h2>
              <p className="text-xs text-stone-300">
                Hasta {MAX_VAULT_SLOTS} espacios compartidos entre todos tus personajes (Elfa, DK, DW, MG y Dark Lord).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white"
            aria-label="Cerrar Baúl"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Two-column Shared Vault + Character Bag */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          {/* LEFT: 40-slot Shared Account Vault */}
          <div className="lg:col-span-7 flex flex-col justify-between border-2 border-amber-500/45 bg-[#0c0a12] p-3.5">
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                <span className="flex items-center gap-2 font-pixel text-base font-bold text-amber-300">
                  <Archive className="h-4 w-4" />
                  Baúl de Cuenta ({sortedVault.length}/{MAX_VAULT_SLOTS})
                </span>
                <span className="text-[11px] text-stone-400">
                  Toca para retirar · Mantén apretado para ver opciones
                </span>
              </div>

              <div className="max-h-[300px] overflow-y-auto pr-1">
                <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5">
                  {Array.from({ length: MAX_VAULT_SLOTS }).map((_, idx) => {
                    const item = sortedVault[idx];
                    if (!item) {
                      return (
                        <div
                          key={`v_empty_${idx}`}
                          className="aspect-square border border-amber-500/15 bg-[#08070d]"
                        />
                      );
                    }
                    const canEquip = item.allowedClasses.includes(char.classId);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onPointerDown={(e) => startHold(e, item, 'vault')}
                        onPointerMove={moveHold}
                        onPointerUp={cancelHold}
                        onPointerCancel={cancelHold}
                        onClick={() => {
                          if (justHeldRef.current) {
                            justHeldRef.current = false;
                            return;
                          }
                          onWithdrawItem(item.id);
                        }}
                        title={`${item.name} (${SLOT_LABELS[item.slot]}) · Clic para retirar a tu mochila`}
                        className={`relative flex aspect-square flex-col items-center justify-center border-2 p-1 transition-colors select-none ${
                          item.slot === 'jewel'
                            ? 'border-pink-500/60 bg-pink-950/20 hover:border-pink-300'
                            : item.slot === 'abyssal'
                            ? 'border-purple-500/70 bg-purple-950/25 hover:border-purple-300'
                            : item.rarity === 'excellent'
                            ? 'border-emerald-500/70 bg-emerald-950/20 hover:border-emerald-300'
                            : 'border-[#5a492b] bg-[#14121d] hover:border-amber-300'
                        } ${!canEquip ? 'ring-1 ring-inset ring-sky-400/25' : ''}`}
                      >
                        <span className="absolute left-0.5 top-0.5 font-pixel text-[8px] leading-none text-stone-400">
                          {SLOT_SHORT[item.slot]}
                        </span>
                        <span className="absolute right-0.5 top-0.5 font-mono-tabular text-[9px] font-bold leading-none text-amber-300">
                          {renderBadge(item)}
                        </span>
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
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Shared Zen Bank */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 pt-2.5">
              <div className="flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-amber-300">
                <Coins className="h-4 w-4 text-amber-400" />
                Zen en Baúl: {vault.zen.toLocaleString()}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px]">
                <button
                  type="button"
                  disabled={char.zen < 1000}
                  onClick={() => onDepositZen(1000)}
                  className="border border-amber-500/40 bg-amber-950/25 px-2 py-1 text-amber-200 hover:border-amber-300 disabled:opacity-35"
                >
                  +1k Zen
                </button>
                <button
                  type="button"
                  disabled={char.zen < 10000}
                  onClick={() => onDepositZen(10000)}
                  className="border border-amber-500/40 bg-amber-950/25 px-2 py-1 text-amber-200 hover:border-amber-300 disabled:opacity-35"
                >
                  +10k Zen
                </button>
                <button
                  type="button"
                  disabled={vault.zen < 1000}
                  onClick={() => onWithdrawZen(1000)}
                  className="border border-emerald-500/40 bg-emerald-950/25 px-2 py-1 text-emerald-200 hover:border-emerald-300 disabled:opacity-35"
                >
                  -1k Zen
                </button>
                <button
                  type="button"
                  disabled={vault.zen <= 0}
                  onClick={() => onWithdrawZen(vault.zen)}
                  className="border border-emerald-500/40 bg-emerald-950/25 px-2 py-1 text-emerald-200 hover:border-emerald-300 disabled:opacity-35"
                >
                  Retirar Todo
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Active Character's Bag */}
          <div className="lg:col-span-5 flex flex-col justify-between border-2 border-[#4a3e5e] bg-[#0b0a11] p-3.5">
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                <span className="flex items-center gap-2 font-pixel text-base font-bold text-emerald-300">
                  <Backpack className="h-4 w-4" />
                  Mochila de {char.name} ({sortedBag.length}/{maxBagSlots})
                </span>
                <span className="flex items-center gap-1 text-[11px] text-stone-400">
                  <ArrowLeftRight className="h-3 w-3" />
                  Toca para guardar
                </span>
              </div>

              <div className="max-h-[300px] overflow-y-auto pr-1">
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: maxBagSlots }).map((_, idx) => {
                    const item = sortedBag[idx];
                    if (!item) {
                      return (
                        <div
                          key={`b_empty_${idx}`}
                          className="aspect-square border border-[#252130] bg-[#07070c]"
                        />
                      );
                    }
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onPointerDown={(e) => startHold(e, item, 'bag')}
                        onPointerMove={moveHold}
                        onPointerUp={cancelHold}
                        onPointerCancel={cancelHold}
                        onClick={() => {
                          if (justHeldRef.current) {
                            justHeldRef.current = false;
                            return;
                          }
                          onDepositItem(item.id);
                        }}
                        title={`${item.name} (${SLOT_LABELS[item.slot]}) · Clic para guardar en el Baúl`}
                        className={`relative flex aspect-square flex-col items-center justify-center border-2 p-1 transition-colors select-none ${
                          item.slot === 'jewel'
                            ? 'border-pink-500/60 bg-pink-950/20 hover:border-pink-300'
                            : item.slot === 'abyssal'
                            ? 'border-purple-500/70 bg-purple-950/25 hover:border-purple-300'
                            : item.rarity === 'excellent'
                            ? 'border-emerald-500/70 bg-emerald-950/20 hover:border-emerald-300'
                            : 'border-[#4a3e5e] bg-[#14121d] hover:border-amber-300'
                        }`}
                      >
                        <span className="absolute left-0.5 top-0.5 font-pixel text-[8px] leading-none text-stone-400">
                          {SLOT_SHORT[item.slot]}
                        </span>
                        <span className="absolute right-0.5 top-0.5 font-mono-tabular text-[9px] font-bold leading-none text-amber-300">
                          {renderBadge(item)}
                        </span>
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
                            size={26}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-stone-800 pt-2.5 text-xs font-mono-tabular">
              <span className="text-amber-300 font-bold">Tu Zen: {char.zen.toLocaleString()}</span>
              <span className="text-stone-400">
                Clase activa: {char.classId === 'fe' ? 'ELF' : char.classId.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">
            Consejo: Guarda armas/armaduras de Dark Lord o MG aquí y retíralas con tu otro personaje.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-4 py-1.5 font-pixel text-xs font-bold text-amber-300"
          >
            Cerrar Baúl
          </button>
        </div>

        {/* Hold-Tap Item Inspection Popover */}
        {inspectItem && (() => {
          const { item, source } = inspectItem;
          const isExc = item.rarity === 'excellent' || item.excellentOpts.length > 0;
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
              onClick={() => setInspectItem(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-sm border-2 bg-[#0a0a10] p-4 ${
                  isExc ? 'border-emerald-500/80' : 'border-amber-400/70'
                }`}
              >
                <div className="flex items-start gap-3 border-b border-stone-800 pb-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-stone-700 bg-[#14131c]">
                    <PixelItemIcon
                      slot={item.slot}
                      color={item.iconColor}
                      rarity={item.rarity}
                      wingTier={item.wingTier}
                      jewelType={item.jewelType}
                      fragmentType={item.fragmentType}
                      accessoryKind={item.accessoryKind}
                      itemName={item.name}
                      size={32}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`font-pixel text-base font-bold ${isExc ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {item.name}
                      {item.slot === 'jewel'
                        ? ` (x${item.stackCount || 1}/${MAX_JEWEL_STACK})`
                        : item.slot === 'box'
                        ? ` +${item.kundunTier || item.level}`
                        : item.slot === 'fragment' || item.slot === 'abyssal' || item.extraSlots
                        ? ''
                        : ` +${item.level}`}
                    </div>
                    <div className="mt-1 text-[11px] text-stone-400">
                      {SLOT_LABELS[item.slot]} · {source === 'vault' ? 'En Baúl Compartido' : 'En Mochila'}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1 font-mono-tabular text-xs text-stone-200">
                  {['weapon', 'armor', 'helm', 'gloves', 'boots', 'wings', 'horse'].includes(item.slot) && (
                    <div className="text-amber-300">
                      Clase:{' '}
                      {item.allowedClasses.length >= 5
                        ? 'Todas las Razas'
                        : item.allowedClasses.map((c) => (c === 'fe' ? 'ELF' : c.toUpperCase())).join(' / ')}
                    </div>
                  )}
                  {(() => {
                    const eff = getEffectiveItemStats(item);
                    return (
                      <>
                        {eff.minDmg !== undefined && eff.maxDmg !== undefined && (
                          <div>
                            Daño: {eff.minDmg} ~ {eff.maxDmg}
                            {eff.lvBonus + eff.atkAdd > 0 ? (
                              <span className="text-emerald-300"> (+{eff.lvBonus + eff.atkAdd})</span>
                            ) : null}
                          </div>
                        )}
                        {eff.wizDmg ? (
                          <div>
                            Daño Mágico: +{eff.wizDmg}
                            {eff.lvBonus + eff.atkAdd > 0 ? (
                              <span className="text-emerald-300"> (+{eff.lvBonus + eff.atkAdd})</span>
                            ) : null}
                          </div>
                        ) : null}
                        {item.wingDmgPct ? <div>Daño de Alas: +{item.wingDmgPct + item.level * 2}%</div> : null}
                        {eff.defense ? (
                          <div>
                            Defensa: +{eff.defense}
                            {eff.lvBonus + eff.defAdd > 0 ? (
                              <span className="text-emerald-300"> (+{eff.lvBonus + eff.defAdd})</span>
                            ) : null}
                          </div>
                        ) : null}
                        {item.attackSpeed ? <div>Vel. Ataque: +{item.attackSpeed}</div> : null}
                        {eff.hpBonus ? <div>HP: +{eff.hpBonus}</div> : null}
                        {eff.mpBonus ? <div>Maná: +{eff.mpBonus}</div> : null}
                      </>
                    );
                  })()}
                  {item.ravenDmgBonus ? <div>Daño Cuervo: +{item.ravenDmgBonus}</div> : null}
                  {item.damageAbsorbPct ? (
                    <div>Absorción: {item.damageAbsorbPct + (item.slot === 'wings' ? item.level : 0)}%</div>
                  ) : null}
                  {item.extraSlots ? <div>Espacios Extra: +{item.extraSlots}</div> : null}
                  {item.hasLuck && <div className="text-sky-300">★ Suerte (+5% Crítico)</div>}
                  {item.excellentOpts.length > 0 && (
                    <div className="mt-2 border-t border-stone-800 pt-2">
                      {item.excellentOpts.map((opt, i) => (
                        <div key={`${opt}-${i}`} className="font-semibold text-emerald-300">
                          ◆ {opt}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex justify-between gap-2 border-t border-stone-800 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (source === 'vault') onWithdrawItem(item.id);
                      else onDepositItem(item.id);
                      setInspectItem(null);
                    }}
                    className="pixel-btn px-3 py-1.5 font-pixel text-xs font-bold text-emerald-300"
                  >
                    {source === 'vault' ? 'Retirar a Mochila' : 'Guardar en Baúl'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectItem(null)}
                    className="pixel-btn px-4 py-1.5 font-pixel text-xs font-bold text-amber-300"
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
