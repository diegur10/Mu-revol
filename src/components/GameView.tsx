import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx8Bit } from '../audio/sfx8bit';
import {
  allocateRecommendedStats,
  BUFF_GLOBES_BY_CLASS,
  CLASS_META,
  computeDerivedStats,
  DEFAULT_HELPER_CONFIG,
  getPkKillsNeeded,
  PK_LABELS,
  RESET_STAT_POINTS,
  SKILLS_BY_CLASS,
  SPECIAL_ABILITY_SKILL,
  xpRequiredForLevel,
} from '../data/classes';
import {
  addFragmentToChar,
  addJewelsToInventory,
  BASE_INVENTORY_SLOTS,
  BLOOD_CASTLE_INTERVAL_MS,
  BLOOD_CASTLE_OPEN_WINDOW_MS,
  calcChaosMixRate,
  consumeFragmentsFromChar,
  consumeJewelsFromInventory,
  createAbyssalBagItem,
  createExtraBagItem,
  createKundunBoxItem,
  createRandomChaosWeapon,
  createRandomS1Wings,
  createRingOfWizardItem,
  depositInventoryFragmentsToAbyssal,
  FRAGMENT_META,
  getEffectiveItemStats,
  getExcellentOptionsForSlot,
  getJewelCounts,
  getMaxInventorySlots,
  getZoneExpModifier,
  INVASION_CONFIG_BY_ZONE,
  INVASION_INTERVAL_MS,
  isChaosWeaponItem,
  isItemPlus4Add4,
  MAX_JEWEL_STACK,
  MAX_VAULT_SLOTS,
  migrateCharacterInventory,
  MONSTERS,
  openKundunBoxReward,
  RABBIT_INVASION_ACTIVE_WINDOW_MS,
  RABBIT_INVASION_COUNT,
  RABBIT_INVASION_INTERVAL_MS,
  RABBIT_INVASION_ZONES,
  rollEquipmentDrop,
  sortInventoryByCategory,
  syncCharDerivedInventory,
  WHITE_WIZARD_ACTIVE_WINDOW_MS,
  WHITE_WIZARD_INTERVAL_MS,
  WINGS_BY_CLASS,
  ZONES,
} from '../data/world';
import {
  drawBloodCastleAnimatedLights,
  getBloodCastlePixelBg,
} from '../engine/bloodCastleArt';
import {
  BLOOD_CASTLE_BRIDGE_CENTER_ROW,
  BLOOD_CASTLE_BRIDGE_KILL_GOAL,
  BLOOD_CASTLE_BRIDGE_ROW_BOT,
  BLOOD_CASTLE_BRIDGE_ROW_TOP,
  BLOOD_CASTLE_BRIDGE_START_COL,
  BLOOD_CASTLE_GATE_COL,
  BLOOD_CASTLE_GATE_REVIVE_AT_KILLS,
  BLOOD_CASTLE_LAST_SPOT_COLS,
  createBloodCastleOrc,
  findTilePath,
  generateZoneMap,
  hasLineOfSight,
  MAP_COLS,
  MAP_ROWS,
  NpcEntity,
  spawnDevilSquareWave,
  TILE_SIZE,
  TileKind,
} from '../engine/dungeonGenerator';
import {
  drawHeroPixelSprite,
  drawLootDrop,
  drawMonsterPixelSprite,
  drawNpcPixelSprite,
  drawOtherAdventurer,
  drawProjectilePixel,
  drawVfxPixel,
  HeroActionKind,
} from '../engine/pixelSprites';
import { getLorenciaTilePack } from '../engine/lorenciaTiles';
import { getDeviasTilePack } from '../engine/deviasTiles';
import { getNoriaTilePack } from '../engine/noriaTiles';
import { getAtlansTilePack } from '../engine/atlansTiles';
import {
  doesMonsterMatchQuestDrop,
  findMatchingRaceQuestItem,
  getCollectQuestProgress,
  isCollectQuestComplete,
  isQuestTargetLoot,
  isQuestTargetMonster,
  isQuestTurnInNpc,
  isZoneMatchingQuest,
  QUESTS,
} from '../data/quests';
import {
  hasUnlockedMasterTree,
  isMasterNodeUnlocked,
  MASTER_XP_RATE_FACTOR,
  masterXpRequiredForLevel,
} from '../data/elfMasterTree';
import {
  AccountVaultState,
  ActiveBuffEntry,
  ActiveProjectile,
  ActiveVfx,
  BuffGlobeDef,
  AuctionCurrency,
  AuctionListing,
  CharacterState,
  CharacterStats,
  ChatMessage,
  DungeonRunState,
  ElfMasterNode,
  EquipmentItem,
  FloatingText,
  FragmentType,
  HelperConfig,
  HuntingSpot,
  ItemSlot,
  JewelType,
  LootDrop,
  MailMessage,
  MonsterEntity,
  OtherPlayerEntity,
  QuestDef,
  SkillDef,
  TalentNode,
  ZoneId,
} from '../types/game';
import { User } from '../firebase';
import {
  markMailClaimed,
  subscribeActiveAuctions,
  subscribeMailbox,
  subscribeMyAuctions,
} from '../services/auctionService';
import { AuctionMailboxModal, AuctionModalTab } from './AuctionMailboxModal';
import { ChaosMachineModal, ChaosMixPayload, ShopItemKind } from './ChaosMachineModal';
import { CharacterPanel } from './CharacterPanel';
import { DungeonSelectorModal } from './DungeonSelectorModal';
import { HelperModal } from './HelperModal';
import { QuestModal } from './QuestModal';
import { SkillsMasteryModal } from './SkillsMasteryModal';
import { TacticalMapModal } from './TacticalMapModal';
import { TalentTreeModal } from './TalentTreeModal';
import { VaultModal } from './VaultModal';
import { ChangelogModal } from './ChangelogModal';
import { EventsModal } from './EventsModal';
import { FullscreenButton } from './FullscreenButton';
import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Gavel,
  GitBranch,
  Hammer,
  History,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  Minus,
  Pause,
  Play,
  ScrollText,
  Send,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Swords,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';

function spawnWhiteWizardSquad(
  monsters: MonsterEntity[],
  tiles: TileKind[][],
  avoidX: number,
  avoidY: number,
  zoneId: ZoneId,
  curChar: CharacterState,
  waveId: number
) {
  if (zoneId === 'blood_castle' || zoneId === 'devil_square') return;
  const candidates: { x: number; y: number }[] = [];
  const rows = tiles.length || MAP_ROWS;
  const cols = tiles[0]?.length || MAP_COLS;
  for (let r = 5; r < rows - 5; r++) {
    for (let c = 5; c < cols - 5; c++) {
      if (tiles[r]?.[c] === 0) {
        const wx = c * TILE_SIZE + TILE_SIZE / 2;
        const wy = r * TILE_SIZE + TILE_SIZE / 2;
        if (Math.hypot(wx - avoidX, wy - avoidY) > 175) {
          candidates.push({ x: wx, y: wy });
        }
      }
    }
  }
  if (candidates.length === 0) return;

  const bossPos = candidates[Math.floor(Math.random() * candidates.length)];
  const zLv = Math.max(150, ZONES[zoneId].recommendedLevel + 100, curChar.level);
  const resetMult = 1 + Math.min(curChar.resets, 5) * 0.14;

  // Boss: Mago Blanco (endgame invasion tuned for Lv. 150+ with full armor/stats)
  const bossHp = Math.round((18000 + zLv * 240) * resetMult);
  const bossDmg = Math.round(320 + zLv * 4.2);
  monsters.push({
    uid: `ww_boss_${zoneId}_${waveId}`,
    templateId: 'white_wizard',
    name: 'Mago Blanco (Boss Nv.150+)',
    x: bossPos.x,
    y: bossPos.y,
    vx: 0,
    vy: 0,
    hp: bossHp,
    maxHp: bossHp,
    damage: bossDmg,
    defense: Math.round(220 + zLv * 2.1),
    xpReward: Math.round(4500 + zLv * 180),
    zenReward: Math.round(14000 + zLv * 260),
    speed: 92,
    attackRange: 175,
    aggroRange: 360,
    color: '#e2e8f0',
    accentColor: '#a855f7',
    size: 32,
    isBoss: true,
    isInvasion: true,
    invasionKind: 'white_wizard',
    spriteKind: 'white_wizard',
    lastAttackAt: 0,
    hitFlashUntil: 0,
    frozenUntil: 0,
    poisonUntil: 0,
    burnUntil: 0,
    armorBrokenUntil: 0,
    facing: 0,
    homeX: bossPos.x,
    homeY: bossPos.y,
  });

  const pickRingPos = (angle: number, radius: number) => {
    const px = bossPos.x + Math.cos(angle) * radius;
    const py = bossPos.y + Math.sin(angle) * radius;
    const rr = Math.floor(py / TILE_SIZE);
    const cc = Math.floor(px / TILE_SIZE);
    if (tiles[rr]?.[cc] === 0) return { x: px, y: py };
    return {
      x: bossPos.x + (Math.random() - 0.5) * 28,
      y: bossPos.y + (Math.random() - 0.5) * 28,
    };
  };

  // 6 Orcos con Espada + 6 Orcos Arqueros (Lv. 150+ invasion guards)
  const swordHp = Math.round((5200 + zLv * 75) * resetMult);
  const swordDmg = Math.round(180 + zLv * 2.6);
  const archerHp = Math.round((4400 + zLv * 65) * resetMult);
  const archerDmg = Math.round(165 + zLv * 2.4);

  for (let i = 0; i < 6; i++) {
    const sAng = (i / 6) * Math.PI * 2;
    const sPos = pickRingPos(sAng, 62);
    monsters.push({
      uid: `ww_orc_sw_${zoneId}_${waveId}_${i}`,
      templateId: 'orc_sword',
      name: 'Orco con Espada (Nv.150+)',
      x: sPos.x,
      y: sPos.y,
      vx: 0,
      vy: 0,
      hp: swordHp,
      maxHp: swordHp,
      damage: swordDmg,
      defense: Math.round(145 + zLv * 1.4),
      xpReward: Math.round(950 + zLv * 48),
      zenReward: Math.round(2200 + zLv * 60),
      speed: 102,
      attackRange: 54,
      aggroRange: 330,
      color: '#64748b',
      accentColor: '#94a3b8',
      size: 22,
      isInvasion: true,
      invasionKind: 'white_wizard',
      spriteKind: 'orc_sword',
      lastAttackAt: 0,
      hitFlashUntil: 0,
      frozenUntil: 0,
      poisonUntil: 0,
      burnUntil: 0,
      armorBrokenUntil: 0,
      facing: sAng,
      homeX: sPos.x,
      homeY: sPos.y,
    });

    const aAng = sAng + Math.PI / 6;
    const aPos = pickRingPos(aAng, 94);
    monsters.push({
      uid: `ww_orc_ar_${zoneId}_${waveId}_${i}`,
      templateId: 'orc_archer',
      name: 'Orco Arquero (Nv.150+)',
      x: aPos.x,
      y: aPos.y,
      vx: 0,
      vy: 0,
      hp: archerHp,
      maxHp: archerHp,
      damage: archerDmg,
      defense: Math.round(125 + zLv * 1.25),
      xpReward: Math.round(850 + zLv * 44),
      zenReward: Math.round(1900 + zLv * 55),
      speed: 90,
      attackRange: 215,
      aggroRange: 345,
      color: '#475569',
      accentColor: '#cbd5e1',
      size: 21,
      isInvasion: true,
      invasionKind: 'white_wizard',
      spriteKind: 'orc_archer',
      lastAttackAt: 0,
      hitFlashUntil: 0,
      frozenUntil: 0,
      poisonUntil: 0,
      burnUntil: 0,
      armorBrokenUntil: 0,
      facing: aAng,
      homeX: aPos.x,
      homeY: aPos.y,
    });
  }
}

function spawnGoldenRabbits(
  monsters: MonsterEntity[],
  tiles: number[][],
  avoidX: number,
  avoidY: number,
  zoneId: 'lorencia' | 'noria' | 'devias',
  curChar: CharacterState,
  waveId: number
) {
  const candidates: { x: number; y: number }[] = [];
  const rows = tiles.length || MAP_ROWS;
  const cols = tiles[0]?.length || MAP_COLS;
  for (let r = 3; r < rows - 3; r++) {
    for (let c = 3; c < cols - 3; c++) {
      if (tiles[r]?.[c] === 0) {
        const wx = c * TILE_SIZE + TILE_SIZE / 2;
        const wy = r * TILE_SIZE + TILE_SIZE / 2;
        if (Math.hypot(wx - avoidX, wy - avoidY) > 120) {
          candidates.push({ x: wx, y: wy });
        }
      }
    }
  }
  if (candidates.length === 0) return;

  // Pick 10 well-distributed spots across the entire map
  const picked: { x: number; y: number }[] = [];
  for (let i = 0; i < RABBIT_INVASION_COUNT && candidates.length > 0; i++) {
    let bestIdx = Math.floor(Math.random() * candidates.length);
    for (let attempt = 0; attempt < 25; attempt++) {
      const idx = Math.floor(Math.random() * candidates.length);
      const cand = candidates[idx];
      const tooClose = picked.some((p) => Math.hypot(p.x - cand.x, p.y - cand.y) < 180);
      if (!tooClose) {
        bestIdx = idx;
        break;
      }
    }
    picked.push(candidates.splice(bestIdx, 1)[0]);
  }

  const zLv = Math.max(ZONES[zoneId].recommendedLevel, curChar.level);
  const rabHp = Math.round(900 + zLv * 38);
  const rabDmg = Math.round(18 + zLv * 1.4);

  picked.forEach((pos, idx) => {
    monsters.push({
      uid: `rabbit_${zoneId}_${waveId}_${idx}`,
      templateId: 'golden_rabbit',
      name: 'Conejo Dorado',
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      hp: rabHp,
      maxHp: rabHp,
      damage: rabDmg,
      defense: Math.round(10 + zLv * 0.65),
      xpReward: Math.round(650 + zLv * 45),
      zenReward: Math.round(1600 + zLv * 80),
      speed: 108,
      attackRange: 44,
      aggroRange: 250,
      color: '#d8c052',
      accentColor: '#fff7be',
      size: 20,
      isInvasion: true,
      invasionKind: 'golden_rabbit',
      spriteKind: 'golden_rabbit',
      lastAttackAt: 0,
      hitFlashUntil: 0,
      frozenUntil: 0,
      poisonUntil: 0,
      burnUntil: 0,
      armorBrokenUntil: 0,
      facing: Math.random() * Math.PI * 2,
      homeX: pos.x,
      homeY: pos.y,
    });
  });
}

interface GameViewProps {
  initialChar: CharacterState;
  vault: AccountVaultState;
  authUser: User | null;
  authReady: boolean;
  onSignInGoogle: () => Promise<User>;
  onSignOutGoogle: () => Promise<void>;
  onUpdateVault: React.Dispatch<React.SetStateAction<AccountVaultState>>;
  onSaveChar: (char: CharacterState) => void;
  onExitToTitle: () => void;
}

type ModalKind =
  | 'none'
  | 'char'
  | 'talents'
  | 'skills'
  | 'chaos'
  | 'dungeon'
  | 'quest'
  | 'map'
  | 'helper'
  | 'vault'
  | 'auction'
  | 'changelog'
  | 'elf_soldier'
  | 'events'
  | 'charlym3n';

const CHARLY_JOKES: string[] = [
  'Nadie me gana en TFT',
  'Nadie me gana en Dota',
  'No voy a cortarme el pelo',
  'Si pierdo fue lag del server',
  '¿Tocar pasto? ¿Eso da EXP?',
  'Mid o feed, tú eliges',
  'Me niego a ir al peluquero, es nerf',
  'Rollé 3 estrellas con 1 de oro',
  'Mi melena da +50 facha y +0 DEF',
  '¿Ranked a las 4 AM o miedo?',
  'Dormir no da EXP',
  'Hola viteh',
  'Jojojo',
];

function getValidSafeZone(zone?: ZoneId, level?: number): ZoneId {
  if (zone && ZONES[zone] && !ZONES[zone].isDynamicDungeon) {
    if (typeof level === 'number' && zone !== 'lorencia' && level < ZONES[zone].recommendedLevel) {
      return 'lorencia';
    }
    return zone;
  }
  return 'lorencia';
}

function matchesHelperFilter(drop: LootDrop, cfg: HelperConfig): boolean {
  if (drop.kind === 'archangel_weapon' || drop.kind === 'quest_item') return true;
  if (
    drop.kind === 'blood_scroll' ||
    drop.kind === 'blood_bone' ||
    drop.kind === 'devil_eye' ||
    drop.kind === 'devil_key'
  ) {
    return cfg.pickBloodFragments;
  }
  if (drop.kind === 'abyssal_bag') return cfg.pickBags;
  if (drop.kind === 'zen') return cfg.pickZen;
  if (drop.kind === 'potion_hp' || drop.kind === 'potion_mp') return cfg.pickPotions;
  if (drop.kind === 'jewel') return cfg.pickJewels;
  if (drop.kind === 'kundun_box') return cfg.pickKundunBoxes;
  if (drop.kind === 'item' && drop.item) {
    if (drop.item.slot === 'bag' || drop.item.slot === 'bag2' || drop.item.slot === 'abyssal') return cfg.pickBags;
    if (drop.item.slot === 'jewel') return cfg.pickJewels;
    if (drop.item.slot === 'fragment') return cfg.pickBloodFragments;
    if (drop.item.rarity === 'excellent' || drop.item.rarity === 'ancient') return cfg.pickExcellentItems;
    return cfg.pickNormalItems;
  }
  return true;
}

function canPickupLootDrop(drop: LootDrop, curChar: CharacterState): boolean {
  if (
    drop.kind === 'archangel_weapon' ||
    drop.kind === 'quest_item' ||
    drop.kind === 'zen' ||
    drop.kind === 'potion_hp' ||
    drop.kind === 'potion_mp'
  ) {
    return true;
  }
  if (
    drop.kind === 'blood_scroll' ||
    drop.kind === 'blood_bone' ||
    drop.kind === 'devil_eye' ||
    drop.kind === 'devil_key'
  ) {
    return addFragmentToChar(curChar, drop.kind).storedIn !== 'full';
  }
  const maxCap = getMaxInventorySlots(curChar);
  if (drop.kind === 'jewel' && drop.jewelType) {
    return (
      curChar.inventory.length < maxCap ||
      curChar.inventory.some(
        (i) =>
          i.slot === 'jewel' &&
          i.jewelType === drop.jewelType &&
          (i.stackCount || 1) < MAX_JEWEL_STACK
      )
    );
  }
  if (drop.kind === 'abyssal_bag' || drop.kind === 'kundun_box' || drop.kind === 'item') {
    return curChar.inventory.length < maxCap;
  }
  return true;
}

const BOT_NAMES: { name: string; classId: CharacterState['classId']; hasWings: boolean; gearLevel: number }[] = [
  { name: 'DarkBlade_AR', classId: 'dk', hasWings: true, gearLevel: 11 },
  { name: 'MagoLorencia', classId: 'dw', hasWings: true, gearLevel: 9 },
  { name: 'ElfaNoria', classId: 'fe', hasWings: true, gearLevel: 9 },
  { name: 'StormMG_8Bit', classId: 'mg', hasWings: false, gearLevel: 7 },
  { name: 'EmperadorDL', classId: 'dl', hasWings: true, gearLevel: 13 },
];

const BOT_PHRASES = [
  'Vendo Jewel of Bless x2 en Lorencia!',
  'Party para Blood Castle Piso 3?',
  'Salió Espada Dragón Excelente +7!',
  'Alguien va a Devil Square?',
  'Evil Spirit Rango 8 limpia todo Dungeon!',
];

export function GameView({
  initialChar,
  vault,
  authUser,
  authReady,
  onSignInGoogle,
  onSignOutGoogle: _onSignOutGoogle,
  onUpdateVault,
  onSaveChar,
  onExitToTitle,
}: GameViewProps) {
  const [char, setChar] = useState<CharacterState>(() => migrateCharacterInventory(initialChar));
  const charRef = useRef<CharacterState>(char);
  charRef.current = char;
  const vaultRef = useRef<AccountVaultState>(vault);
  vaultRef.current = vault;

  const [auctionInitialTab, setAuctionInitialTab] = useState<AuctionModalTab>('browse');
  const [activeAuctions, setActiveAuctions] = useState<AuctionListing[]>([]);
  const [myAuctions, setMyAuctions] = useState<AuctionListing[]>([]);
  const [mailMessages, setMailMessages] = useState<MailMessage[]>([]);

  const authUid = authUser?.uid || null;
  useEffect(() => {
    if (!authReady || !authUid) {
      setActiveAuctions([]);
      setMyAuctions([]);
      setMailMessages([]);
      return;
    }
    const unsubActive = subscribeActiveAuctions(setActiveAuctions, (err) => {
      console.error('Auction list error:', err);
    });
    const unsubMine = subscribeMyAuctions(authUid, setMyAuctions, (err) => {
      console.error('My auctions error:', err);
    });
    const unsubMail = subscribeMailbox(authUid, setMailMessages, (err) => {
      console.error('Mailbox error:', err);
    });
    return () => {
      unsubActive();
      unsubMine();
      unsubMail();
    };
  }, [authReady, authUid]);

  const unreadMailCount = mailMessages.filter((m) => !m.claimed).length;

  const handleDeductForListing = useCallback(
    (itemId: string, depositZen: number): boolean => {
      const cur = charRef.current;
      if (cur.zen < depositZen) return false;
      const idx = cur.inventory.findIndex((i) => i.id === itemId);
      if (idx === -1) return false;
      const nextInv = cur.inventory.filter((_, i) => i !== idx);
      const next: CharacterState = {
        ...cur,
        zen: cur.zen - depositZen,
        inventory: nextInv,
      };
      charRef.current = next;
      setChar(next);
      onSaveChar(next);
      return true;
    },
    [onSaveChar]
  );

  const handleRefundFailedListing = useCallback(
    (item: EquipmentItem, depositZen: number) => {
      const cur = charRef.current;
      const next: CharacterState = {
        ...cur,
        zen: cur.zen + depositZen,
        inventory: sortInventoryByCategory([item, ...cur.inventory]),
      };
      charRef.current = next;
      setChar(next);
      onSaveChar(next);
    },
    [onSaveChar]
  );

  const handleDeductForPurchase = useCallback(
    (currency: AuctionCurrency, price: number): boolean => {
      const cur = charRef.current;
      if (currency === 'zen') {
        if (cur.zen < price) return false;
        const next: CharacterState = { ...cur, zen: cur.zen - price };
        charRef.current = next;
        setChar(next);
        onSaveChar(next);
        return true;
      }
      const nextInv = consumeJewelsFromInventory(cur.inventory, { [currency]: price });
      if (!nextInv) return false;
      const next: CharacterState = { ...cur, inventory: nextInv };
      charRef.current = next;
      setChar(next);
      onSaveChar(next);
      return true;
    },
    [onSaveChar]
  );

  const handleRefundFailedPurchase = useCallback(
    (currency: AuctionCurrency, price: number) => {
      const cur = charRef.current;
      if (currency === 'zen') {
        const next: CharacterState = { ...cur, zen: cur.zen + price };
        charRef.current = next;
        setChar(next);
        onSaveChar(next);
        return;
      }
      const maxCap = getMaxInventorySlots(cur);
      const res = addJewelsToInventory(cur.inventory, currency, price, maxCap + 4);
      const next: CharacterState = { ...cur, inventory: sortInventoryByCategory(res.inventory) };
      charRef.current = next;
      setChar(next);
      onSaveChar(next);
    },
    [onSaveChar]
  );

  const handleClaimMail = useCallback(
    async (mail: MailMessage): Promise<{ ok: boolean; error?: string }> => {
      if (!authUid) return { ok: false, error: 'Debes iniciar sesión con Google.' };
      if (mail.claimed) return { ok: false, error: 'Este correo ya fue reclamado.' };
      const cur = charRef.current;
      const maxCap = getMaxInventorySlots(cur);
      let nextInv = [...cur.inventory];
      let nextZen = cur.zen;

      if (mail.item) {
        if (mail.item.slot === 'jewel' && mail.item.jewelType) {
          const amt = Math.max(1, mail.item.stackCount || 1);
          const res = addJewelsToInventory(nextInv, mail.item.jewelType, amt, maxCap);
          if (res.added < amt) {
            return { ok: false, error: 'No hay suficiente espacio en tu mochila para las joyas.' };
          }
          nextInv = res.inventory;
        } else {
          if (nextInv.length >= maxCap) {
            return { ok: false, error: `Tu mochila está llena (${nextInv.length}/${maxCap}). Libera un espacio.` };
          }
          nextInv = [mail.item, ...nextInv];
        }
      }

      if (mail.payoutCurrency && mail.payoutAmount && mail.payoutAmount > 0) {
        if (mail.payoutCurrency === 'zen') {
          nextZen += mail.payoutAmount;
        } else {
          const res = addJewelsToInventory(nextInv, mail.payoutCurrency, mail.payoutAmount, maxCap);
          if (res.added < mail.payoutAmount) {
            return { ok: false, error: 'Libera espacio en tu mochila para recibir el pago en joyas.' };
          }
          nextInv = res.inventory;
        }
      }

      if (mail.refundDepositZen && mail.refundDepositZen > 0) {
        nextZen += mail.refundDepositZen;
      }

      try {
        await markMailClaimed(authUid, mail.id);
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'No se pudo reclamar el correo.',
        };
      }

      const next: CharacterState = {
        ...cur,
        zen: nextZen,
        inventory: sortInventoryByCategory(nextInv),
      };
      charRef.current = next;
      setChar(next);
      onSaveChar(next);
      sfx8Bit.playLootPickup();
      return { ok: true };
    },
    [authUid, onSaveChar]
  );

  const [zoneId, setZoneId] = useState<ZoneId>(() =>
    getValidSafeZone(initialChar.lastSafeZoneId, initialChar.level)
  );
  const [floorNum, setFloorNum] = useState<number>(1);
  const [dungeonRun, setDungeonRun] = useState<DungeonRunState | null>(null);
  const [activeModal, setActiveModal] = useState<ModalKind>('none');
  const prevActiveModalRef = useRef<ModalKind>('none');
  useEffect(() => {
    const prev = prevActiveModalRef.current;
    prevActiveModalRef.current = activeModal;
    if (prev === activeModal) return;
    if (activeModal === 'none') {
      sfx8Bit.playButtonClose();
    } else {
      sfx8Bit.playButtonClick();
    }
  }, [activeModal]);
  const [charlyJokeIdx, setCharlyJokeIdx] = useState<number>(0);
  const [charInitialTab, setCharInitialTab] = useState<'stats' | 'gear' | 'custom'>('stats');
  const [focusNpcId, setFocusNpcId] = useState<string | null>(null);
  const [chaosInitialTab, setChaosInitialTab] = useState<'wings' | 'shop'>('wings');
  const [selectedSkillIdx, setSelectedSkillIdx] = useState<number>(0);
  const [autoHunt, setAutoHunt] = useState<boolean>(false);
  const [pvpEnabled, setPvpEnabled] = useState<boolean>(false);
  const pvpEnabledRef = useRef<boolean>(false);
  pvpEnabledRef.current = pvpEnabled;
  const [invasionCountdownSec, setInvasionCountdownSec] = useState<number>(900);
  const [activeInvasionCount, setActiveInvasionCount] = useState<number>(0);
  const [invLive, setInvLive] = useState<boolean>(false);
  const [invLiveSec, setInvLiveSec] = useState<number>(0);
  const [wwCountdownSec, setWwCountdownSec] = useState<number>(900);
  const [activeWwCount, setActiveWwCount] = useState<number>(0);
  const [wwLive, setWwLive] = useState<boolean>(false);
  const [wwLiveSec, setWwLiveSec] = useState<number>(0);
  const [rabbitCountdownSec, setRabbitCountdownSec] = useState<number>(600);
  const [activeRabbitCount, setActiveRabbitCount] = useState<number>(0);
  const [rabbitLive, setRabbitLive] = useState<boolean>(false);
  const [rabbitLiveSec, setRabbitLiveSec] = useState<number>(0);
  const [rabbitZoneId, setRabbitZoneId] = useState<'lorencia' | 'noria' | 'devias'>('lorencia');
  const [bcOpen, setBcOpen] = useState<boolean>(true);
  const [bcTimerSec, setBcTimerSec] = useState<number>(300);
  const [questsMinimized, setQuestsMinimized] = useState<boolean>(false);
  const [minimapMinimized, setMinimapMinimized] = useState<boolean>(false);
  const minimapMinimizedRef = useRef<boolean>(false);
  minimapMinimizedRef.current = minimapMinimized;
  const [joyNub, setJoyNub] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const [muted, setMuted] = useState<boolean>(sfx8Bit.muted);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'init_1',
      sender: 'Sistema',
      channel: 'Sistema',
      text: 'Bienvenido a MU REVOL 8-Bit. Usa WASD o Click para moverte, 1-3 para habilidades, F/G/H para Buffs y Z para MU Helper.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [activeBuffs, setActiveBuffs] = useState<Record<string, ActiveBuffEntry>>({});
  const activeBuffsRef = useRef<Record<string, ActiveBuffEntry>>(activeBuffs);
  activeBuffsRef.current = activeBuffs;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const autoHuntRef = useRef(autoHunt);
  autoHuntRef.current = autoHunt;
  const selectedSkillIdxRef = useRef(selectedSkillIdx);
  selectedSkillIdxRef.current = selectedSkillIdx;
  const nextInvasionAtRef = useRef<number>(Date.now());
  const invasionWaveIdRef = useRef<number>(1);
  const invasionStartedAtRef = useRef<number>(Date.now());
  const zoneWaveSpawnedRef = useRef<Record<string, number>>({});
  const nextWwInvasionAtRef = useRef<number>(Date.now());
  const wwWaveIdRef = useRef<number>(1);
  const wwStartedAtRef = useRef<number>(Date.now());
  const wwZoneWaveSpawnedRef = useRef<Record<string, number>>({});
  const nextRabbitInvasionAtRef = useRef<number>(Date.now());
  const rabbitWaveIdRef = useRef<number>(1);
  const rabbitStartedAtRef = useRef<number>(Date.now());
  const rabbitTargetZoneRef = useRef<'lorencia' | 'noria' | 'devias'>('lorencia');
  const rabbitZoneWaveSpawnedRef = useRef<Record<string, number>>({});
  const bcOpenUntilRef = useRef<number>(Date.now() + BLOOD_CASTLE_OPEN_WINDOW_MS);
  const bcNextCycleAtRef = useRef<number>(Date.now() + BLOOD_CASTLE_INTERVAL_MS);
  const lastHelperPickRef = useRef<number>(0);
  const lastZoneExpWarnAtRef = useRef<number>(0);
  const lastAutoMpPotAtRef = useRef<number>(0);
  const lastAutoHpPotAtRef = useRef<number>(0);

  const [globalNotice, setGlobalNotice] = useState<{
    text: string;
    until: number;
  } | null>(null);
  const [bcVictoryDialogOpen, setBcVictoryDialogOpen] = useState(false);
  const globalNoticeRef = useRef<{ until: number } | null>(null);
  const globalNoticeQueueRef = useRef<{ text: string; durationMs: number }[]>([]);
  const lastBcNoticeMinuteRef = useRef<number | null>(null);
  const wasBcOpenRef = useRef<boolean | null>(null);
  const lastInvNoticeMinuteRef = useRef<number | null>(null);
  const wasInvActiveRef = useRef<boolean | null>(null);
  const lastWwNoticeMinuteRef = useRef<number | null>(null);
  const wasWwActiveRef = useRef<boolean | null>(null);
  const lastRabbitNoticeMinuteRef = useRef<number | null>(null);
  const wasRabbitActiveRef = useRef<boolean | null>(null);

  // Mutable high-frequency world state inside ref for smooth 60fps loop
  const worldRef = useRef<{
    tiles: TileKind[][];
    monsters: MonsterEntity[];
    npcs: NpcEntity[];
    huntingSpots: HuntingSpot[];
    loot: LootDrop[];
    projectiles: ActiveProjectile[];
    vfx: ActiveVfx[];
    floats: FloatingText[];
    others: OtherPlayerEntity[];
    playerX: number;
    playerY: number;
    safeSpawnX: number;
    safeSpawnY: number;
    moveTarget: { x: number; y: number } | null;
    autoPath: { x: number; y: number }[];
    targetMobUid: string | null;
    facing: number;
    walkPhase: number;
    isMoving: boolean;
    attackAnim: number;
    attackKind: HeroActionKind;
    attackDuration: number;
    shakeUntil: number;
    lastRavenAttack: number;
    lastPoisonTick: number;
    lastRegenTick: number;
    lastSkillCooldowns: Record<string, number>;
    dungeonRun: DungeonRunState | null;
    zoneId: ZoneId;
    deathStartedAt: number | null;
    deathUntil: number | null;
    deathMessage: string | null;
  } | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const mouseWorldRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseDownRef = useRef<boolean>(false);
  const attackBtnDownRef = useRef<boolean>(false);
  const lastInvFullNoticeRef = useRef<number>(0);

  const pushChat = useCallback((sender: string, channel: ChatMessage['channel'], text: string) => {
    setChatMessages((prev) => [
      ...prev.slice(-28),
      {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender,
        channel,
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, []);

  const enqueueGlobalNotice = useCallback((text: string, durationMs = 4800) => {
    const now = Date.now();
    if (!globalNoticeRef.current || now >= globalNoticeRef.current.until) {
      const next = { text, until: now + durationMs };
      globalNoticeRef.current = next;
      setGlobalNotice(next);
    } else {
      globalNoticeQueueRef.current.push({ text, durationMs });
    }
  }, []);

  // Load or warp to zone
  const loadZone = useCallback(
    (targetZone: ZoneId, floor = 1, bypassPkLock = false) => {
      const current = charRef.current;
      if (!bypassPkLock && worldRef.current && (current.pkLevel || 0) >= 3 && targetZone !== worldRef.current.zoneId) {
        pushChat(
          'Sistema',
          'Sistema',
          `¡Asesino Serial (Grado 3)! No puedes moverte a otros mapas. Mata ${current.pkClearKills || 0} bichos para bajar de grado.`
        );
        return;
      }

      const reqLevel = ZONES[targetZone].recommendedLevel;
      if (targetZone !== 'lorencia' && current.level < reqLevel) {
        pushChat(
          'Sistema',
          'Sistema',
          `Nivel insuficiente para entrar a ${ZONES[targetZone].name}. Requiere Nivel ${reqLevel} (tienes Nivel ${current.level}).`
        );
        return;
      }

      if (targetZone === 'blood_castle' && !bypassPkLock) {
        if (Date.now() >= bcOpenUntilRef.current) {
          pushChat(
            'Blood Castle',
            'Sistema',
            'El Blood Castle está cerrado en este momento. Abre cada 15 minutos durante 5 minutos.'
          );
          return;
        }
        const cloakCount = current.bloodMaterials?.invisibilityCloak || 0;
        if (cloakCount < 1) {
          pushChat(
            'Blood Castle',
            'Sistema',
            'Necesitas 1x Capa de Invisibilidad para entrar. Combina Pergamino del Arcángel + Hueso Sangriento + Jewel of Chaos en el Chaos Goblin.'
          );
          return;
        }
        setChar((prev) =>
          syncCharDerivedInventory({
            ...prev,
            bloodMaterials: {
              scrollArchangel: prev.bloodMaterials?.scrollArchangel ?? 0,
              bloodBone: prev.bloodMaterials?.bloodBone ?? 0,
              invisibilityCloak: Math.max(0, (prev.bloodMaterials?.invisibilityCloak ?? 0) - 1),
              devilEye: prev.bloodMaterials?.devilEye ?? 0,
              devilKey: prev.bloodMaterials?.devilKey ?? 0,
              devilInvitation: prev.bloodMaterials?.devilInvitation ?? 0,
            },
          })
        );
        pushChat('Blood Castle', 'Sistema', 'Usaste 1x Capa de Invisibilidad para entrar al Blood Castle.');
      }

      if (targetZone === 'devil_square' && !bypassPkLock) {
        const invCount = current.bloodMaterials?.devilInvitation || 0;
        if (invCount < 1) {
          pushChat(
            'Devil Square',
            'Sistema',
            'Necesitas 1x Invitación de Devil Square para entrar. Combina Ojo del Diablo + Llave del Diablo + Jewel of Chaos en el Chaos Goblin.'
          );
          return;
        }
        setChar((prev) =>
          syncCharDerivedInventory({
            ...prev,
            bloodMaterials: {
              scrollArchangel: prev.bloodMaterials?.scrollArchangel ?? 0,
              bloodBone: prev.bloodMaterials?.bloodBone ?? 0,
              invisibilityCloak: prev.bloodMaterials?.invisibilityCloak ?? 0,
              devilEye: prev.bloodMaterials?.devilEye ?? 0,
              devilKey: prev.bloodMaterials?.devilKey ?? 0,
              devilInvitation: Math.max(0, (prev.bloodMaterials?.devilInvitation ?? 0) - 1),
            },
          })
        );
        pushChat('Devil Square', 'Sistema', 'Usaste 1x Invitación de Devil Square para entrar al evento.');
      }

      setBcVictoryDialogOpen(false);
      if (targetZone === 'blood_castle') {
        sfx8Bit.stopMusic();
        sfx8Bit.stopBloodCastleAudio();
        sfx8Bit.playCrow();
        pushChat('Blood Castle', 'Sistema', 'Blood Castle comenzará en 30 segundos.');
      } else {
        sfx8Bit.stopBloodCastleAudio();
        sfx8Bit.stopCrow();
        sfx8Bit.startMusic();
      }

      const gen = generateZoneMap(targetZone, floor, current.level, current.resets);
      const huntingSpawns =
        gen.huntingSpots.length > 0
          ? gen.huntingSpots.slice(0, -1).map((sp) => ({ x: sp.x, y: sp.y }))
          : [
              { x: 13 * TILE_SIZE, y: 44 * TILE_SIZE },
              { x: 27 * TILE_SIZE, y: 46 * TILE_SIZE },
              { x: 57 * TILE_SIZE, y: 45 * TILE_SIZE },
              { x: 60 * TILE_SIZE, y: 19 * TILE_SIZE },
              { x: 34 * TILE_SIZE, y: 9 * TILE_SIZE },
            ];

      const others: OtherPlayerEntity[] =
        targetZone === 'lorencia' || targetZone === 'noria' || targetZone === 'devias'
          ? BOT_NAMES.map((b, i) => {
              const sp = huntingSpawns[i % huntingSpawns.length];
              // Ensure spawn tile is walkable non-safe floor
              const gRows = gen.tiles.length || MAP_ROWS;
              const gCols = gen.tiles[0]?.length || MAP_COLS;
              const r = Math.min(gRows - 2, Math.max(1, Math.floor(sp.y / TILE_SIZE)));
              const c = Math.min(gCols - 2, Math.max(1, Math.floor(sp.x / TILE_SIZE)));
              if (gen.tiles[r]?.[c] === 1) gen.tiles[r][c] = 0;
              const lv = Math.max(12, current.level + (i - 2) * 5);
              const maxHp = 220 + lv * 22;
              return {
                id: `bot_${i}`,
                name: b.name,
                classId: b.classId,
                x: sp.x,
                y: sp.y,
                targetX: sp.x,
                targetY: sp.y,
                level: lv,
                hp: maxHp,
                maxHp,
                defense: 8 + Math.floor(lv * 1.05),
                damage: 14 + Math.floor(lv * 1.6),
                hasWings: b.hasWings,
                gearLevel: b.gearLevel,
                facing: 0,
                walkPhase: 0,
                hitFlashUntil: 0,
                lastAttackAt: 0,
              };
            })
          : [];

      worldRef.current = {
        tiles: gen.tiles,
        monsters: gen.monsters,
        npcs: gen.npcs,
        huntingSpots: gen.huntingSpots,
        loot: [],
        projectiles: [],
        vfx: [],
        floats: [],
        others,
        playerX: gen.spawnX,
        playerY: gen.spawnY,
        safeSpawnX: gen.spawnX,
        safeSpawnY: gen.spawnY,
        moveTarget: null,
        autoPath: [],
        targetMobUid: null,
        facing: 0,
        walkPhase: 0,
        isMoving: false,
        attackAnim: 0,
        attackKind: 'normal',
        attackDuration: 0.42,
        shakeUntil: 0,
        lastRavenAttack: 0,
        lastPoisonTick: 0,
        lastRegenTick: 0,
        lastSkillCooldowns: {},
        dungeonRun: gen.dungeonRun,
        zoneId: targetZone,
        deathStartedAt: null,
        deathUntil: null,
        deathMessage: null,
      };
      if (!ZONES[targetZone].isDynamicDungeon) {
        const nextSafeChar = { ...charRef.current, lastSafeZoneId: targetZone };
        charRef.current = nextSafeChar;
        setChar((prev) => ({ ...prev, lastSafeZoneId: targetZone }));
        onSaveChar(nextSafeChar);
      }
      setZoneId(targetZone);
      setFloorNum(floor);
      setDungeonRun(gen.dungeonRun);

      // Spawn active 15-min Golden Invasion wave in this map if active and not yet spawned for current wave
      const waveActive = Date.now() - invasionStartedAtRef.current < 5 * 60 * 1000;
      if (waveActive && zoneWaveSpawnedRef.current[targetZone] !== invasionWaveIdRef.current && worldRef.current) {
        zoneWaveSpawnedRef.current[targetZone] = invasionWaveIdRef.current;
        const cfg = INVASION_CONFIG_BY_ZONE[targetZone];
        const zLv = Math.max(ZONES[targetZone].recommendedLevel, current.level);
        const candidates: { x: number; y: number }[] = [];
        const gRows = gen.tiles.length || MAP_ROWS;
        const gCols = gen.tiles[0]?.length || MAP_COLS;
        for (let r = 3; r < gRows - 3; r++) {
          for (let c = 3; c < gCols - 3; c++) {
            if (gen.tiles[r]?.[c] === 0) {
              const wx = c * TILE_SIZE + TILE_SIZE / 2;
              const wy = r * TILE_SIZE + TILE_SIZE / 2;
              if (Math.hypot(wx - gen.spawnX, wy - gen.spawnY) > 150) {
                candidates.push({ x: wx, y: wy });
              }
            }
          }
        }
        for (let i = 0; i < cfg.count && candidates.length > 0; i++) {
          const idx = Math.floor(Math.random() * candidates.length);
          const pos = candidates.splice(idx, 1)[0];
          const tier = cfg.tiers[i % cfg.tiers.length];
          const invHp = Math.round((360 + zLv * 52) * cfg.hpMult * (1 + Math.min(current.resets, 3) * 0.08));
          const invDmg = Math.round((18 + zLv * 2.05) * cfg.dmgMult);
          worldRef.current.monsters.push({
            uid: `inv_${targetZone}_${invasionWaveIdRef.current}_${i}`,
            templateId: 'golden_dragon',
            name: `${cfg.mobName} (+${tier})`,
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            hp: invHp,
            maxHp: invHp,
            damage: invDmg,
            defense: Math.round((targetZone === 'lorencia' ? 24 : 14) + zLv * 1.05),
            xpReward: Math.round((450 + zLv * 45) * cfg.hpMult),
            zenReward: Math.round(1200 * tier),
            speed: 78,
            attackRange: 54,
            aggroRange: 270,
            color: cfg.color,
            accentColor: cfg.accentColor,
            size: cfg.size,
            isBoss: true,
            isInvasion: true,
            invasionBoxTier: tier,
            spriteKind: cfg.spriteKind,
            lastAttackAt: 0,
            hitFlashUntil: 0,
            frozenUntil: 0,
            poisonUntil: 0,
            burnUntil: 0,
            armorBrokenUntil: 0,
            facing: 0,
            homeX: pos.x,
            homeY: pos.y,
          });
        }
        setActiveInvasionCount(
          worldRef.current.monsters.filter(
            (m) =>
              m.isInvasion &&
              m.invasionKind !== 'white_wizard' &&
              m.invasionKind !== 'golden_rabbit' &&
              m.hp > 0
          ).length
        );
        pushChat(
          'Invasión',
          'Sistema',
          `¡Invasión Dorada activa en ${ZONES[targetZone].name}! (${cfg.mobName} · Cajas Kundun +${cfg.tiers.join('/+')})`
        );
      } else {
        setActiveInvasionCount(0);
      }

      // Spawn active 15-min White Wizard & Orcs Invasion squad in this map if active
      const wwWaveActive = Date.now() - wwStartedAtRef.current < WHITE_WIZARD_ACTIVE_WINDOW_MS;
      if (
        wwWaveActive &&
        targetZone !== 'blood_castle' &&
        targetZone !== 'devil_square' &&
        wwZoneWaveSpawnedRef.current[targetZone] !== wwWaveIdRef.current &&
        worldRef.current
      ) {
        wwZoneWaveSpawnedRef.current[targetZone] = wwWaveIdRef.current;
        spawnWhiteWizardSquad(
          worldRef.current.monsters,
          gen.tiles,
          gen.spawnX,
          gen.spawnY,
          targetZone,
          current,
          wwWaveIdRef.current
        );
        setActiveWwCount(
          worldRef.current.monsters.filter((m) => m.invasionKind === 'white_wizard' && m.hp > 0).length
        );
        pushChat(
          'Invasión',
          'Sistema',
          `¡El mago blanco y sus orcos han invadido ${ZONES[targetZone].name}! (1 Mago Blanco + 6 Orcos con Espada + 6 Orcos Arqueros)`
        );
      } else {
        setActiveWwCount(0);
      }

      // Spawn active 10-min Golden Rabbit Invasion ONLY in its selected map (Lorencia, Noria, or Devias)
      const rabbitWaveActive =
        Date.now() - rabbitStartedAtRef.current < RABBIT_INVASION_ACTIVE_WINDOW_MS;
      if (
        rabbitWaveActive &&
        targetZone === rabbitTargetZoneRef.current &&
        rabbitZoneWaveSpawnedRef.current[targetZone] !== rabbitWaveIdRef.current &&
        worldRef.current
      ) {
        rabbitZoneWaveSpawnedRef.current[targetZone] = rabbitWaveIdRef.current;
        spawnGoldenRabbits(
          worldRef.current.monsters,
          gen.tiles,
          gen.spawnX,
          gen.spawnY,
          targetZone,
          current,
          rabbitWaveIdRef.current
        );
        setActiveRabbitCount(
          worldRef.current.monsters.filter((m) => m.invasionKind === 'golden_rabbit' && m.hp > 0)
            .length
        );
        pushChat(
          'Invasión',
          'Sistema',
          `¡Invasión de Conejos Dorados activa en ${ZONES[targetZone].name}! (${RABBIT_INVASION_COUNT} conejos · 3 joyas aleatorias c/u)`
        );
      } else if (worldRef.current) {
        setActiveRabbitCount(
          worldRef.current.monsters.filter((m) => m.invasionKind === 'golden_rabbit' && m.hp > 0)
            .length
        );
      } else {
        setActiveRabbitCount(0);
      }

      pushChat(
        'Sistema',
        'Sistema',
        `Teletransportado a ${ZONES[targetZone].name}${
          gen.dungeonRun ? ` · Piso ${floor} (${gen.dungeonRun.modifier})` : ''
        }.`
      );
    },
    [onSaveChar, pushChat]
  );

  // Initialize Lorencia & 15-min Invasion + Blood Castle Schedules on mount
  useEffect(() => {
    const savedNext = Number(localStorage.getItem('mu8bit_next_invasion_at') || '0');
    const now = Date.now();
    if (!savedNext || now >= savedNext) {
      invasionStartedAtRef.current = now;
      nextInvasionAtRef.current = now + INVASION_INTERVAL_MS;
      localStorage.setItem('mu8bit_next_invasion_at', String(nextInvasionAtRef.current));
    } else {
      nextInvasionAtRef.current = savedNext;
      invasionStartedAtRef.current = savedNext - INVASION_INTERVAL_MS;
    }
    setInvasionCountdownSec(Math.max(0, Math.ceil((nextInvasionAtRef.current - now) / 1000)));

    const savedBcNext = Number(localStorage.getItem('mu8bit_bc_next_at') || '0');
    const savedBcOpenUntil = Number(localStorage.getItem('mu8bit_bc_open_until') || '0');
    if (!savedBcNext || now >= savedBcNext) {
      bcOpenUntilRef.current = now + BLOOD_CASTLE_OPEN_WINDOW_MS;
      bcNextCycleAtRef.current = now + BLOOD_CASTLE_INTERVAL_MS;
      localStorage.setItem('mu8bit_bc_open_until', String(bcOpenUntilRef.current));
      localStorage.setItem('mu8bit_bc_next_at', String(bcNextCycleAtRef.current));
    } else {
      bcOpenUntilRef.current = savedBcOpenUntil;
      bcNextCycleAtRef.current = savedBcNext;
    }
    const isBcNowOpen = now < bcOpenUntilRef.current;
    setBcOpen(isBcNowOpen);
    setBcTimerSec(Math.max(0, Math.ceil(((isBcNowOpen ? bcOpenUntilRef.current : bcNextCycleAtRef.current) - now) / 1000)));
    wasBcOpenRef.current = isBcNowOpen;
    enqueueGlobalNotice(`Bienvenido '${charRef.current.name}'!`, 4600);
    if (isBcNowOpen) {
      const bcMins = Math.max(1, Math.min(5, Math.ceil((bcOpenUntilRef.current - now) / 60000)));
      lastBcNoticeMinuteRef.current = bcMins;
      const bcMsg =
        bcMins === 1
          ? 'Blood Castle cierra en 1 minuto!'
          : `Blood Castle cierra en ${bcMins} minutos.`;
      enqueueGlobalNotice(bcMsg, 5000);
      pushChat('Blood Castle', 'Mundo', bcMsg);
    }

    const invActiveUntilMount = invasionStartedAtRef.current + 5 * 60 * 1000;
    const isInvNowActive = now < invActiveUntilMount;
    wasInvActiveRef.current = isInvNowActive;
    if (isInvNowActive) {
      const invMins = Math.max(1, Math.min(5, Math.ceil((invActiveUntilMount - now) / 60000)));
      lastInvNoticeMinuteRef.current = invMins;
      enqueueGlobalNotice(
        invMins === 1
          ? 'Invasión Dorada activa! Termina en 1 minuto!'
          : `Invasión Dorada activa! Termina en ${invMins} minutos.`,
        4800
      );
    }

    const savedWwNext = Number(localStorage.getItem('mu8bit_next_ww_invasion_at') || '0');
    if (!savedWwNext || now >= savedWwNext) {
      wwStartedAtRef.current = now;
      nextWwInvasionAtRef.current = now + WHITE_WIZARD_INTERVAL_MS;
      localStorage.setItem('mu8bit_next_ww_invasion_at', String(nextWwInvasionAtRef.current));
    } else {
      nextWwInvasionAtRef.current = savedWwNext;
      wwStartedAtRef.current = savedWwNext - WHITE_WIZARD_INTERVAL_MS;
    }
    setWwCountdownSec(Math.max(0, Math.ceil((nextWwInvasionAtRef.current - now) / 1000)));

    const wwActiveUntilMount = wwStartedAtRef.current + WHITE_WIZARD_ACTIVE_WINDOW_MS;
    const isWwNowActive = now < wwActiveUntilMount;
    wasWwActiveRef.current = isWwNowActive;
    if (isWwNowActive) {
      const wwMins = Math.max(1, Math.min(5, Math.ceil((wwActiveUntilMount - now) / 60000)));
      lastWwNoticeMinuteRef.current = wwMins;
      enqueueGlobalNotice('El mago blanco y sus orcos han invadido', 5200);
    }

    const savedRabbitNext = Number(localStorage.getItem('mu8bit_next_rabbit_invasion_at') || '0');
    const savedRabbitZone = localStorage.getItem('mu8bit_rabbit_zone');
    const validSavedRabbitZone: 'lorencia' | 'noria' | 'devias' | null =
      savedRabbitZone === 'lorencia' || savedRabbitZone === 'noria' || savedRabbitZone === 'devias'
        ? savedRabbitZone
        : null;
    if (!savedRabbitNext || now >= savedRabbitNext || !validSavedRabbitZone) {
      const chosenZone =
        RABBIT_INVASION_ZONES[Math.floor(Math.random() * RABBIT_INVASION_ZONES.length)];
      rabbitTargetZoneRef.current = chosenZone;
      setRabbitZoneId(chosenZone);
      rabbitStartedAtRef.current = now;
      nextRabbitInvasionAtRef.current = now + RABBIT_INVASION_INTERVAL_MS;
      localStorage.setItem('mu8bit_next_rabbit_invasion_at', String(nextRabbitInvasionAtRef.current));
      localStorage.setItem('mu8bit_rabbit_zone', chosenZone);
    } else {
      rabbitTargetZoneRef.current = validSavedRabbitZone;
      setRabbitZoneId(validSavedRabbitZone);
      nextRabbitInvasionAtRef.current = savedRabbitNext;
      rabbitStartedAtRef.current = savedRabbitNext - RABBIT_INVASION_INTERVAL_MS;
    }
    setRabbitCountdownSec(Math.max(0, Math.ceil((nextRabbitInvasionAtRef.current - now) / 1000)));
    const rabbitActiveUntilMount = rabbitStartedAtRef.current + RABBIT_INVASION_ACTIVE_WINDOW_MS;
    const isRabbitNowActive = now < rabbitActiveUntilMount;
    wasRabbitActiveRef.current = isRabbitNowActive;
    if (isRabbitNowActive) {
      const rMins = Math.max(1, Math.min(5, Math.ceil((rabbitActiveUntilMount - now) / 60000)));
      lastRabbitNoticeMinuteRef.current = rMins;
      enqueueGlobalNotice(
        `¡Invasión de Conejos Dorados en ${ZONES[rabbitTargetZoneRef.current].name}!`,
        5000
      );
    }

    const resumeZone = getValidSafeZone(charRef.current.lastSafeZoneId, charRef.current.level);
    loadZone(resumeZone, 1, true);
    sfx8Bit.startMusic();
    return () => {
      sfx8Bit.stopMusic();
      sfx8Bit.stopBloodCastleAudio();
      sfx8Bit.stopCrow();
    };
  }, [enqueueGlobalNotice, loadZone]);

  // Safety guard: never allow remaining in a map without meeting its required level
  useEffect(() => {
    const reqLevel = ZONES[zoneId].recommendedLevel;
    if (zoneId !== 'lorencia' && char.level < reqLevel) {
      loadZone('lorencia', 1, true);
      pushChat(
        'Sistema',
        'Sistema',
        `Fuiste enviado a Lorencia porque ${ZONES[zoneId].name} requiere Nivel ${reqLevel}.`
      );
    }
  }, [char.level, zoneId, loadZone, pushChat]);

  // Auto-save character periodically & on tab disconnect/unload
  useEffect(() => {
    const saveNow = () => onSaveChar(charRef.current);
    const timer = setInterval(saveNow, 4000);
    window.addEventListener('beforeunload', saveNow);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', saveNow);
      saveNow();
    };
  }, [onSaveChar]);

  const addFloat = useCallback((x: number, y: number, text: string, color: string, scale = 1) => {
    if (!worldRef.current) return;
    worldRef.current.floats.push({
      id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: x + (Math.random() - 0.5) * 14,
      y: y - 18,
      vy: -38,
      text,
      color,
      scale,
      createdAt: performance.now(),
      duration: 950,
    });
  }, []);

  // Grant XP, Zen, Kills, and Level Ups
  const grantKillRewards = useCallback(
    (mob: MonsterEntity) => {
      const world = worldRef.current;
      if (!world) return;

      if (mob.invasionKind === 'white_wizard') {
        mob.respawnAt = undefined;
        if (mob.templateId === 'white_wizard') {
          const jTypes: JewelType[] = ['bless', 'soul', 'chaos', 'life'];
          const jNames: Record<JewelType, string> = {
            bless: 'Jewel of Bless',
            soul: 'Jewel of Soul',
            chaos: 'Jewel of Chaos',
            life: 'Jewel of Life',
          };
          const packCount = 4 + Math.floor(Math.random() * 3); // 4..6 joyas aleatorias
          for (let ji = 0; ji < packCount; ji++) {
            const jt = jTypes[Math.floor(Math.random() * jTypes.length)];
            const ang = (ji / packCount) * Math.PI * 2 + Math.random() * 0.4;
            const dist = 16 + Math.random() * 14;
            world.loot.push({
              uid: `ww_jwl_${Date.now()}_${ji}_${Math.random()}`,
              x: mob.x + Math.cos(ang) * dist,
              y: mob.y + Math.sin(ang) * dist,
              kind: 'jewel',
              jewelType: jt,
              label: jNames[jt],
              createdAt: performance.now(),
            });
          }
          sfx8Bit.playJewelDrop();
          addFloat(mob.x, mob.y - 34, `¡PACK DE ${packCount} JOYAS!`, '#fde047', 1.25);
          pushChat('Invasión', 'Botín', `¡Mago Blanco soltó un pack de ${packCount} joyas aleatorias!`);
        } else if (mob.templateId === 'orc_sword' || mob.templateId === 'orc_archer') {
          if (Math.random() < 0.015) {
            const wizRing = createRingOfWizardItem();
            world.loot.push({
              uid: `ring_wiz_${Date.now()}_${Math.random()}`,
              x: mob.x,
              y: mob.y - 6,
              kind: 'item',
              item: wizRing,
              label: 'Ring of Wizard',
              createdAt: performance.now(),
            });
            sfx8Bit.playJewelDrop();
            addFloat(mob.x, mob.y - 28, '¡RING OF WIZARD!', '#c084fc', 1.2);
            pushChat('Invasión', 'Botín', `¡${mob.name} soltó un Ring of Wizard (1.5%)!`);
          }
        }
        setActiveWwCount(world.monsters.filter((m) => m.invasionKind === 'white_wizard' && m.hp > 0).length);
      } else if (mob.invasionKind === 'golden_rabbit') {
        mob.respawnAt = undefined;
        const jTypes: JewelType[] = ['bless', 'soul', 'chaos', 'life'];
        const jNames: Record<JewelType, string> = {
          bless: 'Jewel of Bless',
          soul: 'Jewel of Soul',
          chaos: 'Jewel of Chaos',
          life: 'Jewel of Life',
        };
        for (let ji = 0; ji < 3; ji++) {
          const jt = jTypes[Math.floor(Math.random() * jTypes.length)];
          const ang = (ji / 3) * Math.PI * 2 + Math.random() * 0.45;
          const dist = 16 + Math.random() * 12;
          world.loot.push({
            uid: `rab_jwl_${Date.now()}_${ji}_${Math.random()}`,
            x: mob.x + Math.cos(ang) * dist,
            y: mob.y + Math.sin(ang) * dist,
            kind: 'jewel',
            jewelType: jt,
            label: jNames[jt],
            createdAt: performance.now(),
          });
        }
        sfx8Bit.playJewelDrop();
        addFloat(mob.x, mob.y - 28, '¡3 JOYAS!', '#fde047', 1.25);
        pushChat('Invasión', 'Botín', `¡${mob.name} soltó 3 joyas aleatorias!`);
        setActiveRabbitCount(
          world.monsters.filter((m) => m.invasionKind === 'golden_rabbit' && m.hp > 0).length
        );
      } else if (mob.isInvasion) {
        mob.respawnAt = undefined;
        const boxTier = mob.invasionBoxTier || 1;
        world.loot.push({
          uid: `kbox_${Date.now()}_${Math.random()}`,
          x: mob.x,
          y: mob.y - 6,
          kind: 'kundun_box',
          boxTier,
          label: `Caja de Kundun +${boxTier}`,
          createdAt: performance.now(),
        });
        sfx8Bit.playJewelDrop();
        pushChat('Invasión', 'Botín', `¡${mob.name} soltó una Caja de Kundun +${boxTier}!`);
        setActiveInvasionCount(
          world.monsters.filter(
            (m) =>
              m.isInvasion &&
              m.invasionKind !== 'white_wizard' &&
              m.invasionKind !== 'golden_rabbit' &&
              m.hp > 0
          ).length
        );
      } else if (mob.templateId === 'ice_queen') {
        mob.deadAt = performance.now();
        mob.respawnAt = performance.now() + 10000;
        const jTypes: JewelType[] = ['bless', 'soul', 'chaos', 'life'];
        const jNames: Record<JewelType, string> = {
          bless: 'Jewel of Bless',
          soul: 'Jewel of Soul',
          chaos: 'Jewel of Chaos',
          life: 'Jewel of Life',
        };
        for (let ji = 0; ji < 7; ji++) {
          const jt = jTypes[Math.floor(Math.random() * jTypes.length)];
          const ang = (ji / 7) * Math.PI * 2 + Math.random() * 0.25;
          const dist = 20 + Math.random() * 14;
          world.loot.push({
            uid: `iq_jwl_${Date.now()}_${ji}_${Math.random()}`,
            x: mob.x + Math.cos(ang) * dist,
            y: mob.y + Math.sin(ang) * dist,
            kind: 'jewel',
            jewelType: jt,
            label: jNames[jt],
            createdAt: performance.now(),
          });
        }
        sfx8Bit.playIceQueenDeath();
        sfx8Bit.playJewelDrop();
        addFloat(mob.x, mob.y - 36, '¡PACK DE 7 JOYAS + 1 NIVEL!', '#7dd3fc', 1.35);
        pushChat(
          'Invasión',
          'Botín',
          '¡La Reina de Hielo cayó! Soltó un pack de 7 joyas aleatorias y te otorgó +1 Nivel. Reaparecerá en 10s en lo alto de Devias.'
        );
      } else if (world.zoneId === 'blood_castle' && (mob.bcPhase === 'gate' || mob.bcPhase === 'statue')) {
        mob.respawnAt = undefined;
      } else {
        const respawnDelay = mob.respawnMs || (mob.isBoss ? 40000 : mob.isElite ? 25000 : 12000);
        mob.respawnAt = performance.now() + respawnDelay;
        if ((mob.isBoss || mob.isElite) && !ZONES[world.zoneId].isDynamicDungeon) {
          pushChat(
            'Radar',
            'Sistema',
            `¡${mob.name} derrotado! Reaparecerá en ${Math.round(respawnDelay / 1000)}s.`
          );
        }
      }

      const floorNumCur = world.dungeonRun?.floor || 1;
      const zoneMod = getZoneExpModifier(world.zoneId, charRef.current.level, floorNumCur);
      const killDer = computeDerivedStats(charRef.current, activeBuffsRef.current);
      const gainedXp = zoneMod.expMult <= 0 ? 0 : Math.max(1, Math.floor(mob.xpReward * zoneMod.expMult));
      const gainedZen = Math.floor(mob.zenReward * zoneMod.zenMult * (1 + killDer.zenHuntBonusPct / 100));

      if (zoneMod.status === 'capped') {
        addFloat(mob.x, mob.y - 24, '0 EXP · Cambia zona', '#9ca3af', 0.9);
        if (performance.now() - lastZoneExpWarnAtRef.current > 18000) {
          lastZoneExpWarnAtRef.current = performance.now();
          const nextName = zoneMod.nextSuggestedZone ? ZONES[zoneMod.nextSuggestedZone].name : 'otra zona superior';
          pushChat(
            'Sistema',
            'Sistema',
            `Ya no ganas EXP en ${ZONES[world.zoneId].name} (máx. Nv.${zoneMod.effectiveMaxLevel}). Viaja a ${nextName} para seguir subiendo.`
          );
        }
      } else if (zoneMod.status === 'reduced') {
        if (performance.now() - lastZoneExpWarnAtRef.current > 18000) {
          lastZoneExpWarnAtRef.current = performance.now();
          const nextName = zoneMod.nextSuggestedZone ? ZONES[zoneMod.nextSuggestedZone].name : 'una zona superior';
          pushChat(
            'Sistema',
            'Sistema',
            `EXP reducida al ${Math.round(zoneMod.penaltyRatio * 100)}% en ${ZONES[world.zoneId].name}. Muévete a ${nextName} para ganar 100%+ EXP y mejor botín.`
          );
        }
      }

      setChar((prev) => {
        let nextXp = prev.xp + gainedXp;
        let nextLv = prev.level;
        let nextXpNeed = prev.xpToNext;
        let nextStatPts = prev.statPoints;
        let nextTalentPts = prev.talentPoints;
        let leveled = false;
        const ptsPerLv = CLASS_META[prev.classId].pointsPerLevel;

        while (nextXp >= nextXpNeed && nextLv < 400) {
          nextXp -= nextXpNeed;
          nextLv += 1;
          nextXpNeed = xpRequiredForLevel(nextLv);
          nextStatPts += ptsPerLv;
          if (nextLv % 2 === 0) nextTalentPts += 1;
          leveled = true;
        }

        // Guaranteed +1 full Level Up when defeating Ice Queen in Devias
        if (mob.templateId === 'ice_queen' && nextLv < 400) {
          nextLv += 1;
          nextXpNeed = xpRequiredForLevel(nextLv);
          nextStatPts += ptsPerLv;
          if (nextLv % 2 === 0) nextTalentPts += 1;
          leveled = true;
        }

        // Independent Master EXP (x10 vs x100 normal = 10% rate) after completing Quest Master
        let nextMasterLv = prev.masterLevel || 0;
        let nextMasterXp = prev.masterXp || 0;
        let nextMasterXpNeed = prev.masterXpToNext || masterXpRequiredForLevel(Math.max(1, nextMasterLv));
        let nextMasterPts = prev.masterPoints || 0;
        let masterLeveled = false;
        if (hasUnlockedMasterTree(prev)) {
          const masterGain = Math.max(
            1,
            Math.floor(mob.xpReward * Math.max(0.5, zoneMod.expMult) * MASTER_XP_RATE_FACTOR)
          );
          nextMasterXp += masterGain;
          while (nextMasterXp >= nextMasterXpNeed) {
            nextMasterXp -= nextMasterXpNeed;
            nextMasterLv += 1;
            nextMasterPts += 1;
            nextMasterXpNeed = masterXpRequiredForLevel(nextMasterLv);
            masterLeveled = true;
          }
        }

        // Update kill quest progress
        const prevActive = prev.activeQuests || {};
        const nextActiveQuests = { ...prevActive };
        for (const q of QUESTS) {
          if (q.id in nextActiveQuests && q.objectiveType === 'kill_monsters') {
            const matches = !q.targetTemplateIds || q.targetTemplateIds.includes(mob.templateId);
            if (matches && nextActiveQuests[q.id] < q.goal) {
              nextActiveQuests[q.id] = Math.min(q.goal, nextActiveQuests[q.id] + 1);
            }
          }
        }

        // Purify PK / Murderer grade by killing monsters!
        let nextPkLevel = (prev.pkLevel || 0) as 0 | 1 | 2 | 3;
        let nextPkClear = prev.pkClearKills || 0;
        if (nextPkLevel > 0) {
          const baseNeeded = nextPkClear > 0 ? nextPkClear : getPkKillsNeeded(nextPkLevel as 1 | 2 | 3, nextLv);
          nextPkClear = baseNeeded - 1;
          if (nextPkClear <= 0) {
            nextPkLevel = (nextPkLevel - 1) as 0 | 1 | 2 | 3;
            nextPkClear = nextPkLevel > 0 ? getPkKillsNeeded(nextPkLevel as 1 | 2 | 3, nextLv) : 0;
            if (nextPkLevel === 0) {
              addFloat(world.playerX, world.playerY - 40, '¡PK Purificado!', '#34d399', 1.25);
              pushChat('Sistema', 'Sistema', '¡Has purificado tu estado de Asesino por completo!');
            } else {
              addFloat(world.playerX, world.playerY - 40, `Grado: ${PK_LABELS[nextPkLevel]}`, '#fb923c', 1.15);
              pushChat(
                'Sistema',
                'Sistema',
                `Tu estado bajó a ${PK_LABELS[nextPkLevel]} (Grado ${nextPkLevel}). Mata ${nextPkClear} bichos más para seguir limpiando.`
              );
            }
          }
        }

        const updated: CharacterState = {
          ...prev,
          level: nextLv,
          xp: nextXp,
          xpToNext: nextXpNeed,
          statPoints: nextStatPts,
          talentPoints: nextTalentPts,
          masterLevel: nextMasterLv,
          masterXp: nextMasterXp,
          masterXpToNext: nextMasterXpNeed,
          masterPoints: nextMasterPts,
          zen: prev.zen + gainedZen,
          kills: prev.kills + 1,
          activeQuests: nextActiveQuests,
          pkLevel: nextPkLevel,
          pkClearKills: nextPkClear,
        };

        const derKill = computeDerivedStats(updated, activeBuffsRef.current);
        if (derKill.lifeOnKillCount > 0) {
          updated.hp = Math.min(
            derKill.maxHp,
            prev.hp + Math.max(4, Math.floor((derKill.maxHp / 8) * derKill.lifeOnKillCount))
          );
        }
        if (derKill.manaOnKillCount > 0) {
          updated.mp = Math.min(
            derKill.maxMp,
            prev.mp + Math.max(4, Math.floor((derKill.maxMp / 8) * derKill.manaOnKillCount))
          );
        }

        if (leveled) {
          updated.hp = derKill.maxHp;
          updated.mp = derKill.maxMp;
          updated.sd = derKill.maxSd;
          sfx8Bit.playLevelUp();
          world.vfx.push({
            id: `lv_${Date.now()}`,
            x: world.playerX,
            y: world.playerY,
            radius: 40,
            color: '#facc15',
            secondaryColor: '#ffffff',
            kind: 'levelup',
            createdAt: performance.now(),
            duration: 850,
          });
          addFloat(world.playerX, world.playerY - 25, `¡NIVEL ${nextLv}!`, '#fde047', 1.35);
          pushChat('Sistema', 'Sistema', `¡Subiste a Nivel ${nextLv}! (+${ptsPerLv} pts de atributo)`);
          if (prev.level < 120 && nextLv >= 120) {
            pushChat(
              'Sistema',
              'Sistema',
              '¡HITO Nv.120! Has desbloqueado al Magic Gladiator en la pantalla de Creación de Personajes.'
            );
          }
          if (prev.level < 150 && nextLv >= 150) {
            pushChat(
              'Sistema',
              'Sistema',
              '¡HITO Nv.150! Has desbloqueado al Dark Lord (Cuervo y Caballo Oscuro) en Creación de Personajes.'
            );
          }
        }
        if (masterLeveled) {
          sfx8Bit.playLevelUp();
          addFloat(world.playerX, world.playerY - 42, `¡MASTER NV.${nextMasterLv}!`, '#c084fc', 1.35);
          pushChat(
            'Master',
            'Sistema',
            `¡Subiste a Nivel Master ${nextMasterLv}! (+1 Punto Master · EXP Master x10)`
          );
        }
        charRef.current = updated;
        return updated;
      });

      // Bosses (White Wizard, Ice Queen, and map/dungeon bosses) drop ONLY jewels and no other items
      const isJewelOnlyBoss = Boolean(
        mob.templateId === 'white_wizard' ||
          mob.templateId === 'ice_queen' ||
          (mob.isBoss && !mob.isInvasion && mob.bcPhase !== 'gate' && mob.bcPhase !== 'statue')
      );

      if (isJewelOnlyBoss) {
        if (mob.templateId !== 'white_wizard' && mob.templateId !== 'ice_queen') {
          const jTypes: JewelType[] = ['bless', 'soul', 'chaos', 'life'];
          const jNames: Record<JewelType, string> = {
            bless: 'Jewel of Bless',
            soul: 'Jewel of Soul',
            chaos: 'Jewel of Chaos',
            life: 'Jewel of Life',
          };
          const bossJewelCount = 2 + Math.floor(Math.random() * 3); // 2..4 joyas aleatorias
          for (let ji = 0; ji < bossJewelCount; ji++) {
            const jt = jTypes[Math.floor(Math.random() * jTypes.length)];
            const ang = (ji / bossJewelCount) * Math.PI * 2 + Math.random() * 0.35;
            const dist = 16 + Math.random() * 14;
            world.loot.push({
              uid: `boss_jwl_${Date.now()}_${ji}_${Math.random()}`,
              x: mob.x + Math.cos(ang) * dist,
              y: mob.y + Math.sin(ang) * dist,
              kind: 'jewel',
              jewelType: jt,
              label: jNames[jt],
              createdAt: performance.now(),
            });
          }
          sfx8Bit.playJewelDrop();
          addFloat(mob.x, mob.y - 30, `¡${bossJewelCount} JOYAS!`, '#fde047', 1.2);
          pushChat('Botín', 'Botín', `¡${mob.name} soltó ${bossJewelCount} joyas aleatorias!`);
        }
      } else {
        // Loot drops (general drop difficulty doubled = 0.5x rates)
        world.loot.push({
          uid: `zen_${Date.now()}_${Math.random()}`,
          x: mob.x + (Math.random() - 0.5) * 18,
          y: mob.y + (Math.random() - 0.5) * 18,
          kind: 'zen',
          zenAmount: gainedZen,
          label: `${gainedZen} Zen`,
          createdAt: performance.now(),
        });

        const isEventZone = world.zoneId === 'blood_castle' || world.zoneId === 'devil_square';
        // Jewel drop difficulty doubled again (0.5x rates)
        const dropsJewel =
          (mob.isHardElite && Math.random() < 0.025) ||
          (mob.isElite && Math.random() < Math.min(0.023, 0.01375 * zoneMod.dropMult)) ||
          ((isEventZone || mob.isInvasion) &&
            mob.invasionKind !== 'white_wizard' &&
            mob.invasionKind !== 'golden_rabbit' &&
            Math.random() < Math.min(0.01875, 0.0105 * zoneMod.dropMult)) ||
          (zoneMod.dropMult >= 1.25 && Math.random() < Math.min(0.0045, (zoneMod.dropMult - 1) * 0.002));

        if (dropsJewel) {
          const jTypes: JewelType[] = ['bless', 'soul', 'chaos', 'life'];
          const jt = jTypes[Math.floor(Math.random() * jTypes.length)];
          const jNames: Record<JewelType, string> = {
            bless: 'Jewel of Bless',
            soul: 'Jewel of Soul',
            chaos: 'Jewel of Chaos',
            life: 'Jewel of Life',
          };
          world.loot.push({
            uid: `jwl_${Date.now()}_${Math.random()}`,
            x: mob.x + (Math.random() - 0.5) * 24,
            y: mob.y + (Math.random() - 0.5) * 24,
            kind: 'jewel',
            jewelType: jt,
            label: jNames[jt],
            createdAt: performance.now(),
          });
          sfx8Bit.playJewelDrop();
        } else if (Math.random() < 0.125) {
          const isHp = Math.random() < 0.6;
          world.loot.push({
            uid: `pot_${Date.now()}_${Math.random()}`,
            x: mob.x + 12,
            y: mob.y,
            kind: isHp ? 'potion_hp' : 'potion_mp',
            label: isHp ? 'Poción HP' : 'Poción MP',
            createdAt: performance.now(),
          });
        }

        const isInvasionDrop = Boolean(
          mob.isInvasion ||
            mob.invasionKind === 'white_wizard' ||
            mob.templateId === 'golden_dragon'
        );
        const isExclusiveElite = Boolean(mob.isHardElite);
        const canDropExcellent =
          isInvasionDrop ||
          isExclusiveElite ||
          (isEventZone && Boolean(mob.isElite));
        const dropChance =
          isInvasionDrop || isExclusiveElite
            ? 0.5
            : mob.isElite
            ? 0.275
            : Math.min(0.16, 0.06 * zoneMod.dropMult);

        if (Math.random() < dropChance) {
          const gearLv = Math.max(
            1,
            ZONES[world.zoneId].recommendedLevel +
              (floorNumCur - 1) * 5 +
              (isInvasionDrop ? 18 : isExclusiveElite ? 12 : mob.isElite ? 6 : 0)
          );
          const excBonus = Math.min(0.28, Math.max(0, (zoneMod.dropMult - 1) * 0.14));
          const forceExc = Boolean(isInvasionDrop || isExclusiveElite);
          const dropItem = rollEquipmentDrop(
            charRef.current.classId,
            gearLv,
            forceExc,
            excBonus,
            canDropExcellent
          );
          world.loot.push({
            uid: `eq_${Date.now()}_${Math.random()}`,
            x: mob.x - 14,
            y: mob.y + 8,
            kind: 'item',
            item: dropItem,
            label: `${dropItem.name} +${dropItem.level}`,
            createdAt: performance.now(),
          });
        }

        // Zone-scaled Kundun Box bonus drops from Hard Elites (halved rate)
        if (!mob.isInvasion && mob.isHardElite && Math.random() < Math.min(0.275, 0.11 * zoneMod.dropMult)) {
          const zoneBoxTier: 1 | 2 | 3 | 4 | 5 =
            world.zoneId === 'lorencia'
              ? 1
              : world.zoneId === 'noria'
              ? 1
              : world.zoneId === 'devias'
              ? 2
              : world.zoneId === 'atlans' || world.zoneId === 'tarkan'
              ? 5
              : world.zoneId.startsWith('dungeon')
              ? floorNumCur >= 4
                ? 4
                : 3
              : floorNumCur >= 3
              ? 5
              : 4;
          world.loot.push({
            uid: `zbox_${Date.now()}_${Math.random()}`,
            x: mob.x + 14,
            y: mob.y - 10,
            kind: 'kundun_box',
            boxTier: zoneBoxTier,
            label: `Caja de Kundun +${zoneBoxTier}`,
            createdAt: performance.now(),
          });
        }

        // Extra Bags: halved rate
        if (
          (mob.isHardElite && Math.random() < 0.03) ||
          (mob.isInvasion && Math.random() < 0.04) ||
          (mob.isElite && Math.random() < 0.0075) ||
          (isEventZone && Math.random() < 0.006)
        ) {
          const recLv = ZONES[world.zoneId].recommendedLevel;
          const bagSlots: 6 | 12 | 20 =
            mob.isHardElite && recLv >= 50 && Math.random() < 0.35
              ? 20
              : recLv >= 20 && Math.random() < 0.45
              ? 12
              : 6;
          const bagDrop = createExtraBagItem(bagSlots);
          world.loot.push({
            uid: `bag_${Date.now()}_${Math.random()}`,
            x: mob.x + (Math.random() - 0.5) * 24,
            y: mob.y + (Math.random() - 0.5) * 24,
            kind: 'item',
            item: bagDrop,
            label: bagDrop.name,
            createdAt: performance.now(),
          });
        }

        // Rare Bolsa Abisal drop (halved rate)
        if (
          (mob.isHardElite || mob.isInvasion || (isEventZone && Math.random() < 0.025)) &&
          Math.random() < 0.045
        ) {
          world.loot.push({
            uid: `abyss_${Date.now()}_${Math.random()}`,
            x: mob.x + (Math.random() - 0.5) * 26,
            y: mob.y + (Math.random() - 0.5) * 22,
            kind: 'abyssal_bag',
            label: 'Bolsa Abisal',
            createdAt: performance.now(),
          });
        }

        // Event Fragments (halved rate): Blood Castle & Devil Square
        if (
          world.zoneId !== 'blood_castle' &&
          world.zoneId !== 'devil_square' &&
          ((mob.isHardElite && Math.random() < 0.09) ||
            (mob.isElite && Math.random() < 0.035) ||
            (!mob.isHardElite && !mob.isElite && Math.random() < 0.01))
        ) {
          const fragKinds: FragmentType[] = ['blood_scroll', 'blood_bone', 'devil_eye', 'devil_key'];
          const chosen = fragKinds[Math.floor(Math.random() * fragKinds.length)];
          world.loot.push({
            uid: `frag_${Date.now()}_${Math.random()}`,
            x: mob.x + (Math.random() - 0.5) * 20,
            y: mob.y - 10,
            kind: chosen,
            label: FRAGMENT_META[chosen].name,
            createdAt: performance.now(),
          });
        }

        // Active Quest Item Drops (e.g., Marlon's Ring of Honor & Level 400 Master Quest Part 1 relics)
        const curActiveQ = charRef.current.activeQuests || {};
        const curCompletedQ = charRef.current.completedQuests || [];
        const curQuestItems = charRef.current.questItems || {};
        for (const q of QUESTS) {
          if (q.objectiveType !== 'collect_quest_item' || !q.requiredQuestItems) continue;
          if (!(q.id in curActiveQ) || curCompletedQ.includes(q.id)) continue;
          for (const req of q.requiredQuestItems) {
            if ((curQuestItems[req.itemId] || 0) >= req.count) continue;
            if (!doesMonsterMatchQuestDrop(mob, world.zoneId, req)) continue;
            // Avoid duplicating the same quest item already lying on the ground
            const onGroundCount = world.loot.filter(
              (d) => d.kind === 'quest_item' && d.questItemId === req.itemId
            ).length;
            if ((curQuestItems[req.itemId] || 0) + onGroundCount >= req.count) continue;
            const rate =
              mob.isBoss || mob.isHardElite || mob.isElite
                ? req.eliteDropRate ?? Math.min(1, req.dropRate * 2)
                : req.dropRate;
            if (Math.random() < rate) {
              world.loot.push({
                uid: `qitem_${req.itemId}_${Date.now()}_${Math.random()}`,
                x: mob.x + (Math.random() - 0.5) * 18,
                y: mob.y - 8,
                kind: 'quest_item',
                questItemId: req.itemId,
                label: req.label,
                createdAt: performance.now(),
              });
              sfx8Bit.playChaosSuccess();
              addFloat(mob.x, mob.y - 28, `¡${req.label}!`, '#fef08a', 1.25);
              pushChat('Misión', 'Botín', `¡Cayó el objeto de misión: ${req.label}! Recógelo.`);
              break;
            }
          }
        }
      }

      // Authentic 5-Stage Blood Castle Progression OR Dynamic Dungeon Progress
      if (world.zoneId === 'blood_castle' && world.dungeonRun && !world.dungeonRun.completed && !world.dungeonRun.failed) {
        const run = world.dungeonRun;
        if (mob.bcPhase === 'bridge' && run.bcStage === 1) {
          run.bcBridgeKills = (run.bcBridgeKills || 0) + 1;
          const bGoal = run.bcBridgeGoal || BLOOD_CASTLE_BRIDGE_KILL_GOAL;
          if (
            run.bcBridgeKills >= BLOOD_CASTLE_GATE_REVIVE_AT_KILLS &&
            !run.bcGateSpotsRevived &&
            run.bcBridgeKills < bGoal
          ) {
            run.bcGateSpotsRevived = true;
            // Prune dead bridge corpses and revive the last 3 spots near the Castle Gate
            world.monsters = world.monsters.filter((m) => !(m.bcPhase === 'bridge' && m.hp <= 0));
            const reviveScale = Math.max(
              1,
              charRef.current.level / 38 + ((run.floor || 1) - 1) * 0.35
            );
            const nowMs = performance.now();
            for (let sIdx = 0; sIdx < BLOOD_CASTLE_LAST_SPOT_COLS.length; sIdx++) {
              const sc = BLOOD_CASTLE_LAST_SPOT_COLS[sIdx];
              for (let i = 0; i < 12; i++) {
                const mc = Math.max(
                  BLOOD_CASTLE_BRIDGE_START_COL + 1,
                  Math.min(BLOOD_CASTLE_GATE_COL - 2, sc + (Math.random() - 0.5) * 6)
                );
                const mr =
                  BLOOD_CASTLE_BRIDGE_ROW_TOP +
                  0.75 +
                  Math.random() * (BLOOD_CASTLE_BRIDGE_ROW_BOT - BLOOD_CASTLE_BRIDGE_ROW_TOP - 1.5);
                const isArcher = i % 2 === 1;
                world.monsters.push(
                  createBloodCastleOrc(
                    mc * TILE_SIZE,
                    mr * TILE_SIZE,
                    reviveScale,
                    isArcher,
                    i === 0,
                    i === 11 && sIdx === BLOOD_CASTLE_LAST_SPOT_COLS.length - 1
                  )
                );
              }
              world.vfx.push({
                id: `vfx_bc_revive_${nowMs}_${sIdx}`,
                x: sc * TILE_SIZE,
                y: BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE,
                radius: 88,
                color: '#f43f5e',
                secondaryColor: '#fde047',
                kind: 'buff',
                createdAt: nowMs,
                duration: 900,
              });
            }
            const remaining = Math.max(0, bGoal - run.bcBridgeKills);
            sfx8Bit.playCrow();
            addFloat(world.playerX, world.playerY - 30, '¡Spots de la puerta revivieron!', '#fb7185', 1.2);
            enqueueGlobalNotice(
              `¡Los últimos spots cerca de la puerta han revivido! Faltan ${remaining} Orcos.`,
              5200
            );
            pushChat(
              'Blood Castle',
              'Sistema',
              `¡300 Orcos eliminados! Los últimos spots cerca de la puerta han revivido. Faltan ${remaining} Orcos para abrir la puerta.`
            );
          }
          if (run.bcBridgeKills >= bGoal) {
            run.bcStage = 2;
            run.progress = 1;
            run.objectiveLabel = 'Fase 2/5: ¡Destruye la Puerta del Castillo!';
            sfx8Bit.playChaosSuccess();
            addFloat(world.playerX, world.playerY - 28, '¡Puerta Vulnerable!', '#fde047', 1.25);
            enqueueGlobalNotice(`¡${bGoal} Orcos derrotados! La Puerta del Castillo ahora es vulnerable.`, 5000);
            pushChat(
              'Blood Castle',
              'Sistema',
              `¡${bGoal} Orcos derrotados! La Puerta del Castillo ahora es vulnerable. ¡Rómpela!`
            );
          } else {
            run.objectiveLabel = `Fase 1/5: Mata Orcos (${run.bcBridgeKills}/${bGoal})`;
          }
        } else if (mob.bcPhase === 'gate' && run.bcStage === 2) {
          run.bcStage = 3;
          run.progress = 2;
          const cGoal = run.bcCourtyardGoal || 12;
          run.objectiveLabel = `Fase 3/5: Derrota guardias del santuario (0/${cGoal})`;
          sfx8Bit.playChaosSuccess();
          addFloat(world.playerX, world.playerY - 28, '¡Puerta Derribada!', '#fbbf24', 1.25);
          pushChat('Blood Castle', 'Sistema', '¡La Puerta del Castillo ha caído! Entra al santuario y elimina a los Esqueletos Mágicos y Caballeros.');
        } else if (mob.bcPhase === 'courtyard' && run.bcStage === 3) {
          run.bcCourtyardKills = (run.bcCourtyardKills || 0) + 1;
          const cGoal = run.bcCourtyardGoal || 12;
          if (run.bcCourtyardKills >= cGoal) {
            run.bcStage = 4;
            run.progress = 3;
            run.objectiveLabel = 'Fase 4/5: ¡Destruye la Estatua del Santo!';
            sfx8Bit.playChaosSuccess();
            addFloat(world.playerX, world.playerY - 28, '¡Estatua Vulnerable!', '#38bdf8', 1.2);
            pushChat('Blood Castle', 'Sistema', '¡Santuario despejado! Destruye la Estatua del Santo al fondo del castillo.');
          } else {
            run.objectiveLabel = `Fase 3/5: Derrota guardias del santuario (${run.bcCourtyardKills}/${cGoal})`;
          }
        } else if (mob.bcPhase === 'statue' && run.bcStage === 4) {
          run.bcStage = 5;
          run.progress = 4;
          run.objectiveLabel = 'Fase 5/5: ¡Recoge el Arma del Arcángel y entrégala al Mensajero!';
          // Stop Blood Castle looping music the moment the statue breaks
          sfx8Bit.stopBloodCastleAudio();
          world.loot.push({
            uid: `arch_wep_${Date.now()}`,
            x: mob.x,
            y: mob.y,
            kind: 'archangel_weapon',
            label: 'Arma Divina del Arcángel',
            createdAt: performance.now(),
          });
          sfx8Bit.playJewelDrop();
          addFloat(mob.x, mob.y - 26, '¡Arma del Arcángel!', '#fef08a', 1.35);
          pushChat(
            'Blood Castle',
            'Botín',
            '¡La Estatua del Santo cayó y soltó el Arma Divina del Arcángel! Recógela y llévala al Mensajero del Arcángel en el inicio del puente.'
          );
        }
        setDungeonRun({ ...run });
      } else if (world.zoneId === 'devil_square' && world.dungeonRun && !world.dungeonRun.completed && !world.dungeonRun.failed) {
        const run = world.dungeonRun;
        const aliveLeft = world.monsters.filter((m) => m.hp > 0).length;
        run.dsWaveRemaining = aliveLeft;
        run.progress = Math.max(0, (run.dsWaveTotal || run.goal) - aliveLeft);
        if (aliveLeft === 0 && (run.dsWaveCountdownSec || 0) <= 0) {
          const curWave = run.dsWave || 1;
          const maxWaves = run.dsMaxWaves || 5;
          if (curWave < maxWaves) {
            run.dsWaveCountdownSec = 15;
            run.objectiveLabel = `¡Oleada ${curWave}/${maxWaves} superada! Siguiente en 15s (organiza tu inventario)`;
            sfx8Bit.playJewelDrop();
            enqueueGlobalNotice(
              `¡Oleada ${curWave}/${maxWaves} completada! Próxima oleada en 15 segundos...`,
              4000
            );
            pushChat(
              'Devil Square',
              'Sistema',
              `¡Oleada ${curWave}/${maxWaves} despejada! Tienes 15 segundos para acomodar o vender ítems antes de la Oleada ${curWave + 1}.`
            );
          } else {
            run.completed = true;
            run.dsWaveCountdownSec = 0;
            run.objectiveLabel = '¡Devil Square Swarm Completado!';
            sfx8Bit.playChaosSuccess();
            const clearZen = Math.round(5500 * zoneMod.zenMult);
            const clearBoxTier: 1 | 2 | 3 | 4 | 5 = 5;
            setChar((prev) => {
              const prevActive = prev.activeQuests || {};
              const nextActiveQuests = { ...prevActive };
              for (const q of QUESTS) {
                if (q.id in nextActiveQuests && q.objectiveType === 'clear_event') {
                  nextActiveQuests[q.id] = Math.min(q.goal, nextActiveQuests[q.id] + 1);
                }
              }
              const maxCap = getMaxInventorySlots(prev);
              let nextInv = [...prev.inventory];
              nextInv = addJewelsToInventory(nextInv, 'bless', 2, maxCap).inventory;
              nextInv = addJewelsToInventory(nextInv, 'soul', 2, maxCap).inventory;
              nextInv = addJewelsToInventory(nextInv, 'life', 1, maxCap).inventory;
              if (nextInv.length < maxCap) {
                nextInv.unshift(createKundunBoxItem(clearBoxTier));
              }
              return syncCharDerivedInventory({
                ...prev,
                zen: prev.zen + clearZen,
                talentPoints: prev.talentPoints + 2,
                dungeonsCleared: prev.dungeonsCleared + 1,
                activeQuests: nextActiveQuests,
                inventory: nextInv,
              });
            });
            enqueueGlobalNotice('¡Devil Square Swarm completado! Recompensa épica recibida.', 5500);
            pushChat(
              'Devil Square',
              'Sistema',
              `¡Devil Square Swarm completado! +${clearZen.toLocaleString()} Zen, Joyas (2 Bless, 2 Soul, 1 Life), +2 Talento y Caja de Kundun +${clearBoxTier}.`
            );
          }
        }
        setDungeonRun({ ...run });
      } else if (world.dungeonRun && !world.dungeonRun.completed && !world.dungeonRun.failed) {
        world.dungeonRun.progress += 1;
        if (world.dungeonRun.progress >= world.dungeonRun.goal) {
          world.dungeonRun.completed = true;
          setDungeonRun({ ...world.dungeonRun });
          sfx8Bit.playChaosSuccess();
          const isEvent = world.zoneId === 'devil_square';
          const clearZen = Math.round((isEvent ? 2500 : 1800) * zoneMod.zenMult);
          const isLostTowerZone = world.zoneId.startsWith('lost_tower');
          const clearBoxTier: 1 | 2 | 3 | 4 | 5 =
            isLostTowerZone || isEvent
              ? floorNumCur >= 3
                ? 5
                : 4
              : floorNumCur >= 4
              ? 4
              : 3;
          setChar((prev) => {
            const prevActive = prev.activeQuests || {};
            const nextActiveQuests = { ...prevActive };
            for (const q of QUESTS) {
              if (q.id in nextActiveQuests) {
                if (
                  (!isEvent && q.objectiveType === 'clear_dungeon') ||
                  (isEvent && q.objectiveType === 'clear_event')
                ) {
                  nextActiveQuests[q.id] = Math.min(q.goal, nextActiveQuests[q.id] + 1);
                }
              }
            }
            const maxCap = getMaxInventorySlots(prev);
            let nextInv = [...prev.inventory];
            nextInv = addJewelsToInventory(
              nextInv,
              'bless',
              isLostTowerZone || isEvent ? 2 : 1,
              maxCap
            ).inventory;
            nextInv = addJewelsToInventory(nextInv, 'soul', 1, maxCap).inventory;
            if ((isLostTowerZone || isEvent) && nextInv.length < maxCap) {
              nextInv.unshift(createKundunBoxItem(clearBoxTier));
            }
            return syncCharDerivedInventory({
              ...prev,
              zen: prev.zen + clearZen,
              talentPoints: prev.talentPoints + (isLostTowerZone ? 2 : 1),
              dungeonsCleared: prev.dungeonsCleared + 1,
              activeQuests: nextActiveQuests,
              inventory: nextInv,
            });
          });
          pushChat(
            'Sistema',
            'Sistema',
            isEvent
              ? `¡Devil Square completado! +${clearZen.toLocaleString()} Zen, Joyas, +1 Talento y Caja de Kundun +${clearBoxTier}.`
              : `¡${ZONES[world.zoneId].name} (Piso ${floorNumCur}) completada! +${clearZen.toLocaleString()} Zen, Joyas y +${isLostTowerZone ? 2 : 1} Talento.`
          );
        } else {
          setDungeonRun({ ...world.dungeonRun });
        }
      }
    },
    [addFloat, pushChat]
  );

  // Usage-based Skill Mastery XP
  const recordSkillUsage = useCallback(
    (skill: SkillDef, hitsLanded: number) => {
      const derived = computeDerivedStats(charRef.current, activeBuffsRef.current);
      const gain = Math.max(1, Math.round((2 + hitsLanded * 3) * derived.skillMasteryGainFactor));
      setChar((prev) => {
        const cur = prev.skillProgress[skill.id] || { rank: 1, uses: 0, xp: 0, xpToNext: 25 };
        let nextXp = cur.xp + gain;
        let nextRank = cur.rank;
        let nextNeed = cur.xpToNext;
        let rankedUp = false;
        while (nextXp >= nextNeed && nextRank < 20) {
          nextXp -= nextNeed;
          nextRank += 1;
          nextNeed = Math.floor(25 + nextRank * 18);
          rankedUp = true;
        }
        if (rankedUp) {
          sfx8Bit.playSkillMasteryUp();
          if (worldRef.current) {
            addFloat(
              worldRef.current.playerX,
              worldRef.current.playerY - 36,
              `¡${skill.name} Rango ${nextRank}!`,
              '#38bdf8',
              1.15
            );
          }
          pushChat(
            'Sistema',
            'Combate',
            `Maestría mejorada: ${skill.name} alcanzó el Rango ${nextRank} (+${(nextRank - 1) * 7}% Poder).`
          );
        }
        return {
          ...prev,
          skillProgress: {
            ...prev.skillProgress,
            [skill.id]: {
              rank: nextRank,
              uses: cur.uses + 1,
              xp: nextXp,
              xpToNext: nextNeed,
            },
          },
        };
      });
    },
    [addFloat, pushChat]
  );

  // Damage monster helper
  const damageMonster = useCallback(
    (
      mob: MonsterEntity,
      rawDmg: number,
      isCrit: boolean,
      isExc: boolean,
      isDouble: boolean,
      effectType?: SkillDef['effectType']
    ) => {
      const world = worldRef.current;
      if (!world || mob.hp <= 0) return false;

      if (world.zoneId === 'blood_castle' && world.dungeonRun) {
        if ((world.dungeonRun.bcPreStartSec || 0) > 0) {
          addFloat(mob.x, mob.y, `Inicia en ${world.dungeonRun.bcPreStartSec}s`, '#fde68a', 0.9);
          return false;
        }
        const st = world.dungeonRun.bcStage || 1;
        if (mob.bcPhase === 'gate' && st < 2) {
          const bGoal = world.dungeonRun.bcBridgeGoal || BLOOD_CASTLE_BRIDGE_KILL_GOAL;
          const rem = Math.max(0, bGoal - (world.dungeonRun.bcBridgeKills || 0));
          addFloat(mob.x, mob.y, `Faltan ${rem} Orcos`, '#fca5a5', 0.95);
          return false;
        }
        if ((mob.bcPhase === 'courtyard' || mob.bcPhase === 'statue') && st < 3) {
          addFloat(mob.x, mob.y, 'Destruye la Puerta primero', '#fca5a5', 0.9);
          return false;
        }
        if (mob.bcPhase === 'statue' && st < 4) {
          addFloat(mob.x, mob.y, 'Despeja el santuario primero', '#fca5a5', 0.9);
          return false;
        }
      }

      if (mob.invasionKind === 'white_wizard' && charRef.current.level < 100) {
        addFloat(mob.x, mob.y, '¡MISS · Requiere Nv.150+!', '#c084fc', 0.95);
        return false;
      }

      const now = performance.now();
      const der = computeDerivedStats(charRef.current, activeBuffsRef.current);
      const isIgnoreDef = (der.ignoreDefChance || 0) > 0 && Math.random() * 100 < (der.ignoreDefChance || 0);
      const effectiveDef = isIgnoreDef ? 0 : mob.armorBrokenUntil > now ? mob.defense * 0.65 : mob.defense;
      let adjustedRaw = rawDmg;
      if (mob.invasionKind === 'white_wizard' && charRef.current.level < 150) {
        adjustedRaw = rawDmg * Math.max(0.25, charRef.current.level / 150);
      }
      const afterDef = adjustedRaw - effectiveDef * (mob.invasionKind === 'white_wizard' ? 0.58 : 0.45);
      if (mob.invasionKind === 'white_wizard' && afterDef <= 1) {
        addFloat(mob.x, mob.y - 8, 'DEFENSA MUY ALTA', '#cbd5e1', 0.85);
        return false;
      }
      const finalDmg = Math.max(mob.invasionKind === 'white_wizard' ? 1 : 4, Math.floor(afterDef));
      mob.hp -= finalDmg;
      mob.hitFlashUntil = now + 110;

      if (effectType === 'freeze') {
        mob.frozenUntil = now + 2400;
        if (charRef.current.classId === 'fe') {
          sfx8Bit.playElfIceFreeze();
        }
      }
      if (effectType === 'poison') mob.poisonUntil = now + 4000;
      if (effectType === 'burn') mob.burnUntil = now + 3500;
      if (effectType === 'armor_break') mob.armorBrokenUntil = now + 3500;

      // Knockback slightly unless boss/gate/statue
      if (!mob.isBoss) {
        const ang = Math.atan2(mob.y - world.playerY, mob.x - world.playerX);
        const nx = mob.x + Math.cos(ang) * 8;
        const ny = mob.y + Math.sin(ang) * 8;
        const tr = Math.floor(ny / TILE_SIZE);
        const tc = Math.floor(nx / TILE_SIZE);
        if (world.tiles[tr]?.[tc] === 0) {
          mob.x = nx;
          mob.y = ny;
        }
      }

      const tag = isDouble
        ? `DOBLE ${finalDmg}!`
        : isExc
        ? `EXC ${finalDmg}!`
        : isCrit
        ? `CRIT ${finalDmg}!`
        : isIgnoreDef
        ? `IGN ${finalDmg}!`
        : `${finalDmg}`;
      const col = isDouble
        ? '#c084fc'
        : isExc
        ? '#34d399'
        : isCrit
        ? '#fde047'
        : isIgnoreDef
        ? '#38bdf8'
        : '#ffffff';

      addFloat(mob.x, mob.y, tag, col, isCrit || isExc || isDouble || isIgnoreDef ? 1.2 : 0.95);
      sfx8Bit.playHit(isCrit || isExc || isDouble);

      if (isCrit || isDouble) {
        world.shakeUntil = now + 90;
      }

      // Life steal
      if (der.lifeStealPct > 0) {
        const heal = Math.max(1, Math.floor((finalDmg * der.lifeStealPct) / 100));
        setChar((prev) => ({ ...prev, hp: Math.min(der.maxHp, prev.hp + heal) }));
      }

      if (mob.hp <= 0) {
        grantKillRewards(mob);
        return true;
      }
      return false;
    },
    [addFloat, grantKillRewards]
  );

  // Damage simulated player in PvP (grants interesting drops & increases PK Murderer grade)
  const damageSimulatedPlayer = useCallback(
    (
      oth: OtherPlayerEntity,
      rawDmg: number,
      isCrit: boolean,
      isExc: boolean,
      isDouble: boolean
    ) => {
      const world = worldRef.current;
      if (!world || oth.hp <= 0 || !pvpEnabledRef.current) return false;

      // Safe zone protection
      const or = Math.floor(oth.y / TILE_SIZE);
      const oc = Math.floor(oth.x / TILE_SIZE);
      if (world.tiles[or]?.[oc] === 2) {
        addFloat(oth.x, oth.y, 'Zona Segura', '#94a3b8', 0.9);
        return false;
      }

      const now = performance.now();
      const finalDmg = Math.max(4, Math.floor(rawDmg - oth.defense * 0.42));
      oth.hp -= finalDmg;
      oth.hitFlashUntil = now + 120;

      const tag = isDouble
        ? `DOBLE ${finalDmg}!`
        : isExc
        ? `EXC ${finalDmg}!`
        : isCrit
        ? `CRIT ${finalDmg}!`
        : `${finalDmg}`;
      const col = isDouble ? '#c084fc' : isExc ? '#34d399' : isCrit ? '#fde047' : '#fb7185';
      addFloat(oth.x, oth.y, tag, col, isCrit || isExc || isDouble ? 1.2 : 0.95);
      sfx8Bit.playHit(isCrit || isExc || isDouble);

      if (oth.hp <= 0) {
        oth.hp = 0;
        oth.respawnAt = now + 28000;

        // Interesting PvP Loot Drops (Zen + Excellent gear; Jewels & Bags stay exclusive to Elites/Events/Kundun)
        const pvpZen = 900 + oth.level * 45;
        world.loot.push({
          uid: `pvp_zen_${Date.now()}_${Math.random()}`,
          x: oth.x + 12,
          y: oth.y,
          kind: 'zen',
          zenAmount: pvpZen,
          label: `${pvpZen} Zen`,
          createdAt: now,
        });

        const dropItem = rollEquipmentDrop(
          charRef.current.classId,
          Math.max(charRef.current.level + 6, oth.level + 4),
          true
        );
        world.loot.push({
          uid: `pvp_eq_${Date.now()}_${Math.random()}`,
          x: oth.x,
          y: oth.y - 12,
          kind: 'item',
          item: dropItem,
          label: `${dropItem.name} +${dropItem.level}`,
          createdAt: now,
        });
        sfx8Bit.playJewelDrop();

        // Advance PK Grade: +50 monster kills per PK level (and +50 extra if killing while already assassin)
        setChar((prev) => {
          const prevPk = prev.pkLevel || 0;
          const nextPk = Math.min(3, prevPk + 1) as 1 | 2 | 3;
          const gradeBase = getPkKillsNeeded(nextPk, prev.level); // 50 bichos por grado
          const mobsNeeded =
            prevPk > 0 ? Math.max(gradeBase, (prev.pkClearKills || 0) + 50) : gradeBase;
          const label = PK_LABELS[nextPk];
          addFloat(world.playerX, world.playerY - 38, `¡${label}! (+50)`, '#ef4444', 1.3);
          if (nextPk === 3) {
            pushChat(
              'PvP',
              'Sistema',
              `¡Eliminaste a ${oth.name}! Ahora eres ASESINO SERIAL (Grado 3): No puedes cambiar de mapa ni comprar en tiendas. Requiere ${mobsNeeded} bichos (+50 por nivel de asesino).`
            );
          } else {
            pushChat(
              'PvP',
              'Sistema',
              `¡Eliminaste a ${oth.name}! Ahora eres ${label} (Grado ${nextPk}). Mata ${mobsNeeded} bichos para bajar de grado.`
            );
          }
          return {
            ...prev,
            pkLevel: nextPk,
            pkClearKills: mobsNeeded,
          };
        });
        return true;
      }
      return false;
    },
    [addFloat, pushChat]
  );

  // Drink potions
  const usePotion = useCallback(
    (kind: 'hp' | 'mp' | 'antidote' | 'eliteHp' | 'eliteMp') => {
      if (worldRef.current?.deathUntil) return;
      const cur = charRef.current;
      if ((cur.potions[kind] || 0) <= 0) return;
      const der = computeDerivedStats(cur, activeBuffsRef.current);
      sfx8Bit.playPotion();
      if (kind === 'hp') {
        const nextHp = Math.min(der.maxHp, cur.hp + Math.floor(der.maxHp * 0.45));
        if (worldRef.current) addFloat(worldRef.current.playerX, worldRef.current.playerY, '+HP', '#ef4444', 1.0);
        charRef.current = { ...cur, hp: nextHp, potions: { ...cur.potions, hp: cur.potions.hp - 1 } };
      } else if (kind === 'mp') {
        const nextMp = Math.min(der.maxMp, cur.mp + Math.floor(der.maxMp * 0.45));
        if (worldRef.current) addFloat(worldRef.current.playerX, worldRef.current.playerY, '+MP', '#38bdf8', 1.0);
        charRef.current = { ...cur, mp: nextMp, potions: { ...cur.potions, mp: cur.potions.mp - 1 } };
      } else if (kind === 'eliteHp') {
        if (worldRef.current) addFloat(worldRef.current.playerX, worldRef.current.playerY, '+HP ELITE!', '#fde047', 1.25);
        charRef.current = {
          ...cur,
          hp: der.maxHp,
          potions: { ...cur.potions, eliteHp: Math.max(0, (cur.potions.eliteHp || 0) - 1) },
        };
      } else if (kind === 'eliteMp') {
        if (worldRef.current) addFloat(worldRef.current.playerX, worldRef.current.playerY, '+MP ELITE!', '#60a5fa', 1.25);
        charRef.current = {
          ...cur,
          mp: der.maxMp,
          potions: { ...cur.potions, eliteMp: Math.max(0, (cur.potions.eliteMp || 0) - 1) },
        };
      } else {
        if (worldRef.current) addFloat(worldRef.current.playerX, worldRef.current.playerY, 'Purificado', '#34d399', 1.0);
        charRef.current = { ...cur, potions: { ...cur.potions, antidote: cur.potions.antidote - 1 } };
      }
      setChar((prev) => {
        if ((prev.potions[kind] || 0) <= 0) return prev;
        if (kind === 'hp') {
          const nextHp = Math.min(der.maxHp, prev.hp + Math.floor(der.maxHp * 0.45));
          return { ...prev, hp: nextHp, potions: { ...prev.potions, hp: prev.potions.hp - 1 } };
        }
        if (kind === 'mp') {
          const nextMp = Math.min(der.maxMp, prev.mp + Math.floor(der.maxMp * 0.45));
          return { ...prev, mp: nextMp, potions: { ...prev.potions, mp: prev.potions.mp - 1 } };
        }
        if (kind === 'eliteHp') {
          return {
            ...prev,
            hp: der.maxHp,
            potions: { ...prev.potions, eliteHp: Math.max(0, (prev.potions.eliteHp || 0) - 1) },
          };
        }
        if (kind === 'eliteMp') {
          return {
            ...prev,
            mp: der.maxMp,
            potions: { ...prev.potions, eliteMp: Math.max(0, (prev.potions.eliteMp || 0) - 1) },
          };
        }
        return { ...prev, potions: { ...prev.potions, antidote: prev.potions.antidote - 1 } };
      });
    },
    [addFloat]
  );

  // Cast Skill
  const castSkill = useCallback(
    (skillIdx: number, aimX?: number, aimY?: number) => {
      const world = worldRef.current;
      if (!world || world.deathUntil) return;
      const curChar = charRef.current;
      const skills = SKILLS_BY_CLASS[curChar.classId];
      const skill = skills[skillIdx] || skills[0];
      if (!skill) return;

      if (curChar.level < skill.unlockLevel) {
        addFloat(world.playerX, world.playerY, `Req. Nv.${skill.unlockLevel}`, '#f87171', 0.95);
        return;
      }

      // Prevent attacking inside safe zone
      const pr = Math.floor(world.playerY / TILE_SIZE);
      const pc = Math.floor(world.playerX / TILE_SIZE);
      if (world.tiles[pr]?.[pc] === 2 && skill.type !== 'buff') {
        addFloat(world.playerX, world.playerY, 'Zona Segura', '#94a3b8', 0.9);
        return;
      }

      const now = performance.now();
      const der = computeDerivedStats(curChar, activeBuffsRef.current);
      const prog = curChar.skillProgress[skill.id] || { rank: 1, uses: 0, xp: 0, xpToNext: 25 };

      const rankCdFactor = Math.max(0.65, 1 - (prog.rank - 1) * 0.025);
      const speedFactor = Math.max(0.55, 1 - der.attackSpeed * 0.004);
      const effCd = Math.max(220, skill.cooldownMs * der.cooldownFactor * rankCdFactor * speedFactor);

      const readyAt = world.lastSkillCooldowns[skill.id] || 0;
      if (now < readyAt) return;

      const rankManaFactor = Math.max(0.65, 1 - (prog.rank - 1) * 0.02);
      const manaNeeded = Math.max(1, Math.floor(skill.manaCost * der.manaCostFactor * rankManaFactor));
      let currentMp = curChar.mp;
      if (currentMp < manaNeeded) {
        if (curChar.potions.mp > 0) {
          usePotion('mp');
          lastAutoMpPotAtRef.current = now;
          currentMp = Math.min(der.maxMp, currentMp + Math.floor(der.maxMp * 0.45));
        }
        if (currentMp < manaNeeded) {
          addFloat(world.playerX, world.playerY, 'Sin Maná', '#60a5fa', 0.9);
          return;
        }
      }

      world.lastSkillCooldowns[skill.id] = now + effCd;
      setCooldowns({ ...world.lastSkillCooldowns });
      setChar((prev) => ({ ...prev, mp: Math.max(0, prev.mp - manaNeeded) }));
      charRef.current = { ...charRef.current, mp: Math.max(0, currentMp - manaNeeded) };

      const tx = aimX ?? mouseWorldRef.current.x;
      const ty = aimY ?? mouseWorldRef.current.y;
      const angle = Math.atan2(ty - world.playerY, tx - world.playerX);
      world.facing = angle;
      const actKind: HeroActionKind =
        skill.id === 'dk_twisting'
          ? 'twisting'
          : skill.type === 'buff'
          ? 'aura'
          : skill.type === 'projectile'
          ? 'ranged'
          : skill.type === 'aoe_self' || skill.type === 'nova'
          ? 'heavy'
          : 'normal';
      world.attackKind = actKind;
      world.attackDuration =
        actKind === 'twisting'
          ? 0.62
          : actKind === 'aura'
          ? 0.58
          : actKind === 'heavy'
          ? 0.46
          : actKind === 'ranged'
          ? 0.4
          : 0.42;
      world.attackAnim = 1;

      // Sound
      if (skill.id === 'fe_triple_shot') {
        sfx8Bit.playElfTripleShot();
      } else {
        sfx8Bit.playAttack(
          curChar.classId === 'dw'
            ? 'magic'
            : curChar.classId === 'fe'
            ? 'bow'
            : curChar.classId === 'dl'
            ? 'scepter'
            : 'sword'
        );
      }

      // Compute damage roll (supports MG hybrid STR vs ENE scaling and DL Horse Earthshake)
      const physRoll = der.minDmg + Math.random() * Math.max(1, der.maxDmg - der.minDmg);
      const wizRoll = der.wizMin + Math.random() * Math.max(1, der.wizMax - der.wizMin);
      let baseRoll = physRoll;

      if (curChar.classId === 'dw') {
        baseRoll = wizRoll;
      } else if (curChar.classId === 'mg') {
        if (skill.id === 'mg_evil_spirit') {
          baseRoll = wizRoll;
        } else if (skill.id === 'mg_flame_strike') {
          baseRoll = Math.max(physRoll, wizRoll) + Math.min(physRoll, wizRoll) * 0.35;
        } else {
          // Power Slash / Fire Slash favor STR, but still gain partial Wiz boost if playing ENE MG
          baseRoll = der.mgBuildMode === 'ene' ? physRoll + wizRoll * 0.45 : physRoll + wizRoll * 0.15;
        }
      }

      const rankPowerMult = 1 + (prog.rank - 1) * 0.07;

      const isExc = Math.random() * 100 < der.excChance;
      const isCrit = !isExc && Math.random() * 100 < der.critChance;
      const isDouble = Math.random() * 100 < der.doubleDmgChance;

      let totalDmg = baseRoll * skill.basePower * rankPowerMult;
      if (curChar.classId === 'dl' && skill.id === 'dl_earthshake') {
        const horse = curChar.equipped.horse;
        if (horse) {
          totalDmg *= 1.35 + horse.level * 0.04;
          totalDmg += curChar.stats.cmd * 0.45;
        } else {
          totalDmg *= 0.8;
        }
      }
      if (isExc) totalDmg *= 1.45;
      else if (isCrit) totalDmg *= curChar.classId === 'dl' && (activeBuffsRef.current['dl_crit_aura']?.until || 0) > Date.now() ? 1.48 : 1.3;
      if (isDouble) totalDmg *= 1.85;

      let hits = 0;

      if (skill.type === 'buff') {
        const until = Date.now() + 30000;
        const entry: ActiveBuffEntry = { id: skill.id, name: skill.name, color: skill.color, until };
        const nextBuffs = { ...activeBuffsRef.current, [skill.id]: entry };
        activeBuffsRef.current = nextBuffs;
        setActiveBuffs(nextBuffs);
        if (curChar.classId === 'fe') {
          sfx8Bit.playKnightDefense();
        }
        if (skill.id === 'fe_greater_dmg') {
          const healAmt = Math.floor(der.maxHp * (prog.rank >= 3 ? 0.35 : 0.2));
          setChar((prev) => ({ ...prev, hp: Math.min(der.maxHp, prev.hp + healAmt) }));
          addFloat(world.playerX, world.playerY, `+${healAmt} HP`, '#34d399', 1.1);
        }
        world.vfx.push({
          id: `vfx_${now}_${Math.random()}`,
          x: world.playerX,
          y: world.playerY,
          radius: 42,
          color: skill.color,
          secondaryColor: skill.secondaryColor,
          kind: 'buff',
          createdAt: now,
          duration: 600,
        });
        recordSkillUsage(skill, 1);
        return;
      }

      if (skill.type === 'aoe_self' || skill.type === 'nova') {
        const baseRad = skill.aoeRadius || 120;
        const rad = baseRad + (prog.rank >= 3 ? 25 : 0);
        const cx = skill.id === 'dl_fire_burst' ? tx : world.playerX;
        const cy = skill.id === 'dl_fire_burst' ? ty : world.playerY;

        world.vfx.push({
          id: `vfx_${now}_${Math.random()}`,
          x: cx,
          y: cy,
          radius: rad,
          color: skill.color,
          secondaryColor: skill.secondaryColor,
          kind:
            skill.id.includes('evil_spirit')
              ? 'evil_spirit'
              : skill.id === 'dk_twisting'
              ? 'twisting'
              : skill.id === 'dl_earthshake'
              ? 'horse_stomp'
              : 'nova',
          createdAt: now,
          duration: 420,
        });

        const canSeeCenter = hasLineOfSight(world.tiles, world.playerX, world.playerY, cx, cy);
        if (canSeeCenter) {
          for (const mob of world.monsters) {
            if (
              mob.hp > 0 &&
              Math.hypot(mob.x - cx, mob.y - cy) <= rad + mob.size &&
              hasLineOfSight(world.tiles, cx, cy, mob.x, mob.y)
            ) {
              damageMonster(mob, totalDmg, isCrit, isExc, isDouble, skill.effectType);
              hits++;
            }
          }
          if (pvpEnabledRef.current) {
            for (const oth of world.others) {
              if (
                oth.hp > 0 &&
                Math.hypot(oth.x - cx, oth.y - cy) <= rad + 18 &&
                hasLineOfSight(world.tiles, cx, cy, oth.x, oth.y)
              ) {
                damageSimulatedPlayer(oth, totalDmg, isCrit, isExc, isDouble);
                hits++;
              }
            }
          }
        }
        recordSkillUsage(skill, hits);
        return;
      }

      if (skill.type === 'melee_arc') {
        const range = skill.range + (prog.rank >= 3 ? 16 : 0);
        world.vfx.push({
          id: `vfx_${now}_${Math.random()}`,
          x: world.playerX,
          y: world.playerY,
          radius: range,
          color: skill.color,
          secondaryColor: skill.secondaryColor,
          kind: 'slash_arc',
          angle,
          createdAt: now,
          duration: 240,
        });
        for (const mob of world.monsters) {
          if (mob.hp <= 0) continue;
          const d = Math.hypot(mob.x - world.playerX, mob.y - world.playerY);
          if (d <= range + mob.size && hasLineOfSight(world.tiles, world.playerX, world.playerY, mob.x, mob.y)) {
            const angToMob = Math.atan2(mob.y - world.playerY, mob.x - world.playerX);
            const diff = Math.abs(Math.atan2(Math.sin(angToMob - angle), Math.cos(angToMob - angle)));
            if (diff <= 1.25 || d < 42) {
              damageMonster(mob, totalDmg, isCrit, isExc, isDouble, skill.effectType);
              hits++;
            }
          }
        }
        if (pvpEnabledRef.current) {
          for (const oth of world.others) {
            if (oth.hp <= 0) continue;
            const d = Math.hypot(oth.x - world.playerX, oth.y - world.playerY);
            if (d <= range + 18 && hasLineOfSight(world.tiles, world.playerX, world.playerY, oth.x, oth.y)) {
              const angToOth = Math.atan2(oth.y - world.playerY, oth.x - world.playerX);
              const diff = Math.abs(Math.atan2(Math.sin(angToOth - angle), Math.cos(angToOth - angle)));
              if (diff <= 1.25 || d < 42) {
                damageSimulatedPlayer(oth, totalDmg, isCrit, isExc, isDouble);
                hits++;
              }
            }
          }
        }
        recordSkillUsage(skill, hits);
        return;
      }

      if (skill.type === 'projectile') {
        let count = skill.projectileCount || 1;
        if (skill.id === 'fe_triple_shot') {
          count = prog.rank >= 6 ? 5 : prog.rank >= 3 ? 4 : 3;
        } else if (skill.id === 'mg_power_slash' && prog.rank >= 6) {
          count = 4;
        } else if (skill.id === 'dw_energy_ball' && prog.rank >= 6) {
          count = 2;
        } else if (skill.id === 'dk_death_stab' && prog.rank >= 10) {
          count = 2;
        }

        const spread = count > 1 ? 0.17 : 0;
        const speed = curChar.classId === 'fe' ? 520 : 420;
        const isPenetration = skill.id === 'fe_penetration';
        let aimAngle = angle;
        if (isPenetration) {
          let bestMob: MonsterEntity | null = null;
          let bestDist = Math.max(skill.range * 1.4, 480);
          for (const m of world.monsters) {
            if (m.hp <= 0) continue;
            const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
            if (d < bestDist) {
              bestDist = d;
              bestMob = m;
            }
          }
          if (bestMob) {
            aimAngle = Math.atan2(bestMob.y - world.playerY, bestMob.x - world.playerX);
            world.facing = aimAngle;
            world.targetMobUid = bestMob.uid;
          }
        }
        const pierce =
          skill.id === 'fe_ice_arrow'
            ? 1
            : isPenetration
            ? 999
            : skill.id === 'dk_death_stab'
            ? 3
            : prog.rank >= 6
            ? 2
            : 1;
        const pKind =
          curChar.classId === 'fe'
            ? 'arrow'
            : skill.id === 'dl_fire_burst' || skill.id === 'dw_energy_ball'
            ? 'fire'
            : skill.id.includes('slash') || skill.id.includes('wave') || skill.id.includes('stab')
            ? 'wave'
            : 'orb';

        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * spread;
          const a = aimAngle + offset;
          const spawnX = world.playerX + Math.cos(a) * 14;
          const spawnY = world.playerY + Math.sin(a) * 14;
          if (!isPenetration && !hasLineOfSight(world.tiles, world.playerX, world.playerY, spawnX, spawnY)) continue;
          world.projectiles.push({
            id: `prj_${now}_${i}_${Math.random()}`,
            x: spawnX,
            y: spawnY,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            radius: isPenetration ? 16 : pKind === 'wave' ? 14 : 9,
            color: skill.color,
            secondaryColor: skill.secondaryColor,
            damage: totalDmg,
            isCrit,
            isExc,
            isDouble,
            skillId: skill.id,
            pierce,
            hitUids: new Set(),
            createdAt: now,
            ttl: (skill.range / speed) * 1000 + 180,
            effectType: skill.effectType,
            kind: pKind,
            isVolleyCenter: skill.id === 'fe_triple_shot' && i === Math.floor(count / 2),
          });
          if (isPenetration) {
            world.vfx.push({
              id: `vfx_pen_cast_${now}_${i}`,
              x: spawnX,
              y: spawnY,
              radius: 26,
              color: '#38bdf8',
              secondaryColor: '#e0f2fe',
              kind: 'penetration_cast',
              angle: a,
              createdAt: now,
              duration: 240,
            });
          } else if (skill.id === 'fe_ice_arrow') {
            world.vfx.push({
              id: `vfx_ice_cast_${now}_${i}`,
              x: spawnX,
              y: spawnY,
              radius: 24,
              color: '#67e8f9',
              secondaryColor: '#ecfeff',
              kind: 'ice_arrow_cast',
              angle: a,
              createdAt: now,
              duration: 220,
            });
          } else if (skill.id === 'fe_triple_shot' && i === Math.floor(count / 2)) {
            world.vfx.push({
              id: `vfx_ts_cast_${now}_${i}`,
              x: spawnX,
              y: spawnY,
              radius: 26,
              color: '#facc15',
              secondaryColor: '#fef9c3',
              kind: 'triple_shoot_cast',
              angle: aimAngle,
              createdAt: now,
              duration: 220,
            });
          }
        }
        recordSkillUsage(skill, 0);
      }
    },
    [addFloat, damageMonster, damageSimulatedPlayer, recordSkillUsage, usePotion]
  );

  // Habilidad Especial (16 Bits): Aura Dorada + Golpe Fuerte + Proyectiles Ígneos
  const castSpecialAbility = useCallback(() => {
    const world = worldRef.current;
    if (!world || world.deathUntil) return;
    const curChar = charRef.current;
    const now = performance.now();
    const skill = SPECIAL_ABILITY_SKILL;
    const der = computeDerivedStats(curChar, activeBuffsRef.current);
    const effCd = Math.max(4000, skill.cooldownMs * der.cooldownFactor);
    const readyAt = world.lastSkillCooldowns[skill.id] || 0;
    if (now < readyAt) return;

    const manaNeeded = Math.max(4, Math.floor(skill.manaCost * der.manaCostFactor));
    let currentMp = curChar.mp;
    if (currentMp < manaNeeded) {
      if (curChar.potions.mp > 0) {
        usePotion('mp');
        lastAutoMpPotAtRef.current = now;
        currentMp = Math.min(der.maxMp, currentMp + Math.floor(der.maxMp * 0.45));
      }
      if (currentMp < manaNeeded) {
        addFloat(world.playerX, world.playerY, 'Sin Maná', '#60a5fa', 0.9);
        return;
      }
    }

    world.lastSkillCooldowns[skill.id] = now + effCd;
    setCooldowns({ ...world.lastSkillCooldowns });
    setChar((prev) => ({ ...prev, mp: Math.max(0, prev.mp - manaNeeded) }));
    charRef.current = { ...charRef.current, mp: Math.max(0, currentMp - manaNeeded) };

    // Aim toward nearest mob or cursor
    let tx = mouseWorldRef.current.x;
    let ty = mouseWorldRef.current.y;
    let bestD = Infinity;
    for (const m of world.monsters) {
      if (m.hp <= 0) continue;
      const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
      if (d <= 280 && d < bestD) {
        bestD = d;
        tx = m.x;
        ty = m.y;
      }
    }
    const angle = Math.atan2(ty - world.playerY, tx - world.playerX);
    world.facing = angle;
    world.attackKind = 'aura';
    world.attackDuration = 0.58;
    world.attackAnim = 1;

    if (curChar.classId === 'fe') {
      sfx8Bit.playKnightDefense();
    } else {
      sfx8Bit.playChaosSuccess();
    }
    const auraEntry: ActiveBuffEntry = {
      id: skill.id,
      name: 'Aura Dorada',
      color: '#facc15',
      until: Date.now() + 30000,
    };
    const nextBuffs = { ...activeBuffsRef.current, [skill.id]: auraEntry };
    activeBuffsRef.current = nextBuffs;
    setActiveBuffs(nextBuffs);
    addFloat(world.playerX, world.playerY - 26, '¡AURA DORADA!', '#fde047', 1.25);

    const pr = Math.floor(world.playerY / TILE_SIZE);
    const pc = Math.floor(world.playerX / TILE_SIZE);
    const inSafe = world.tiles[pr]?.[pc] === 2;

    world.vfx.push({
      id: `vfx_${now}_sp_aura`,
      x: world.playerX,
      y: world.playerY,
      radius: inSafe ? 48 : 145,
      color: '#facc15',
      secondaryColor: '#f97316',
      kind: inSafe ? 'buff' : 'nova',
      createdAt: now,
      duration: 520,
    });

    if (inSafe) return;

    const physRoll = der.minDmg + Math.random() * Math.max(1, der.maxDmg - der.minDmg);
    const wizRoll = der.wizMin + Math.random() * Math.max(1, der.wizMax - der.wizMin);
    const baseRoll = curChar.classId === 'dw' ? wizRoll : Math.max(physRoll, wizRoll * 0.9);
    const isExc = Math.random() * 100 < der.excChance;
    const isCrit = !isExc && Math.random() * 100 < der.critChance + 15;
    const isDouble = Math.random() * 100 < der.doubleDmgChance;
    let totalDmg = baseRoll * skill.basePower;
    if (isExc) totalDmg *= 1.45;
    else if (isCrit) totalDmg *= 1.35;
    if (isDouble) totalDmg *= 1.85;

    for (const mob of world.monsters) {
      if (
        mob.hp > 0 &&
        Math.hypot(mob.x - world.playerX, mob.y - world.playerY) <= 145 + mob.size &&
        hasLineOfSight(world.tiles, world.playerX, world.playerY, mob.x, mob.y)
      ) {
        damageMonster(mob, totalDmg, isCrit, isExc, isDouble, 'burn');
      }
    }

    // Fire 3 golden 16-bit comet fireballs forward
    for (let i = 0; i < 3; i++) {
      const a = angle + (i - 1) * 0.22;
      const sx = world.playerX + Math.cos(a) * 16;
      const sy = world.playerY + Math.sin(a) * 16;
      if (!hasLineOfSight(world.tiles, world.playerX, world.playerY, sx, sy)) continue;
      world.projectiles.push({
        id: `prj_${now}_sp_${i}_${Math.random()}`,
        x: sx,
        y: sy,
        vx: Math.cos(a) * 460,
        vy: Math.sin(a) * 460,
        radius: 11,
        color: '#facc15',
        secondaryColor: '#f97316',
        damage: totalDmg * 0.85,
        isCrit,
        isExc,
        isDouble,
        skillId: skill.id,
        pierce: 2,
        hitUids: new Set(),
        createdAt: now,
        ttl: 650,
        effectType: 'burn',
        kind: 'fire',
      });
    }
  }, [addFloat, damageMonster, usePotion]);

  const completeBloodCastleTurnIn = useCallback(() => {
    const world = worldRef.current;
    if (
      !world ||
      world.zoneId !== 'blood_castle' ||
      !world.dungeonRun ||
      world.dungeonRun.bcStage !== 5 ||
      !world.dungeonRun.bcHasWeapon ||
      world.dungeonRun.completed ||
      world.dungeonRun.failed
    ) {
      return;
    }

    world.dungeonRun.completed = true;
    world.dungeonRun.progress = 5;
    world.dungeonRun.objectiveLabel = '¡Blood Castle Completado! Regresa a Lorencia.';
    setDungeonRun({ ...world.dungeonRun });
    sfx8Bit.playLevelUp();

    setChar((prev) => {
      const bonusXp = 2500 + prev.level * 120;
      let nextXp = prev.xp + bonusXp;
      let nextLv = prev.level;
      let nextXpNeed = prev.xpToNext;
      let nextStatPts = prev.statPoints;
      let nextTalentPts = prev.talentPoints + 2;
      const ptsPerLv = CLASS_META[prev.classId].pointsPerLevel;
      while (nextXp >= nextXpNeed && nextLv < 400) {
        nextXp -= nextXpNeed;
        nextLv += 1;
        nextXpNeed = xpRequiredForLevel(nextLv);
        nextStatPts += ptsPerLv;
        if (nextLv % 2 === 0) nextTalentPts += 1;
      }

      const prevActive = prev.activeQuests || {};
      const nextActiveQuests = { ...prevActive };
      for (const q of QUESTS) {
        if (q.id in nextActiveQuests && q.objectiveType === 'clear_event') {
          nextActiveQuests[q.id] = Math.min(q.goal, nextActiveQuests[q.id] + 1);
        }
      }

      const rewardTier = Math.min(5, Math.max(2, Math.ceil(prev.level / 30))) as 2 | 3 | 4 | 5;
      const maxCap = getMaxInventorySlots(prev);
      let nextInv = [...prev.inventory];
      if (nextInv.length < maxCap) {
        nextInv.unshift(createKundunBoxItem(rewardTier));
      }
      nextInv = addJewelsToInventory(nextInv, 'chaos', 2, maxCap).inventory;
      nextInv = addJewelsToInventory(nextInv, 'bless', 2, maxCap).inventory;
      nextInv = addJewelsToInventory(nextInv, 'soul', 1, maxCap).inventory;

      return syncCharDerivedInventory({
        ...prev,
        level: nextLv,
        xp: nextXp,
        xpToNext: nextXpNeed,
        statPoints: nextStatPts,
        talentPoints: nextTalentPts,
        zen: prev.zen + 8000,
        dungeonsCleared: prev.dungeonsCleared + 1,
        activeQuests: nextActiveQuests,
        inventory: nextInv,
      });
    });

    addFloat(world.playerX, world.playerY - 34, '¡BLOOD CASTLE COMPLETADO!', '#fde047', 1.4);
    pushChat(
      'Mensajero del Arcángel',
      'Sistema',
      '¡Felicidades! Has terminado vencedor.'
    );
    pushChat(
      'Arcángel',
      'Botín',
      '¡Entregaste el Arma Divina del Arcángel! Ganaste +8,000 Zen, +2 Chaos, +2 Bless, +1 Soul, +2 Talentos y Caja de Kundun!'
    );
    setBcVictoryDialogOpen(true);
  }, [addFloat, pushChat]);

  // Pick up nearby loot (respectHelperFilter=true when triggered by MU Helper)
  const pickupLootNearPlayer = useCallback(
    (respectHelperFilter = false) => {
      const world = worldRef.current;
      if (!world) return;
      const curChar = charRef.current;
      const helperCfg: HelperConfig = { ...DEFAULT_HELPER_CONFIG, ...(curChar.helperConfig || {}) };
      const pickedIds = new Set<string>();

      for (const drop of world.loot) {
        if (Math.hypot(drop.x - world.playerX, drop.y - world.playerY) > 68) continue;
        if (respectHelperFilter && !matchesHelperFilter(drop, helperCfg)) continue;

        if (drop.kind === 'archangel_weapon') {
          pickedIds.add(drop.uid);
          if (world.zoneId === 'blood_castle' && world.dungeonRun) {
            world.dungeonRun.bcHasWeapon = true;
            world.dungeonRun.objectiveLabel = 'Fase 5/5: ¡Entrega el Arma al Mensajero del Arcángel!';
            setDungeonRun({ ...world.dungeonRun });
            sfx8Bit.playChaosSuccess();
            pushChat(
              'Blood Castle',
              'Botín',
              '¡Recogiste el Arma Divina del Arcángel! Regresa al Mensajero en la entrada.'
            );
          }
        } else if (drop.kind === 'quest_item' && drop.questItemId) {
          const qItemId = drop.questItemId;
          pickedIds.add(drop.uid);
          sfx8Bit.playChaosSuccess();
          setChar((prev) => {
            const nextQuestItems = {
              ...(prev.questItems || {}),
              [qItemId]: (prev.questItems?.[qItemId] || 0) + 1,
            };
            const next = { ...prev, questItems: nextQuestItems };
            charRef.current = next;
            onSaveChar(next);
            return next;
          });
          addFloat(world.playerX, world.playerY - 26, `¡${drop.label}!`, '#fef08a', 1.2);
          pushChat('Misión', 'Botín', `Obtuviste objeto de misión: ${drop.label}.`);
        } else if (
          drop.kind === 'blood_scroll' ||
          drop.kind === 'blood_bone' ||
          drop.kind === 'devil_eye' ||
          drop.kind === 'devil_key'
        ) {
          const fragType: FragmentType = drop.kind;
          const preview = addFragmentToChar(curChar, fragType);
          if (preview.storedIn === 'full') {
            if (!respectHelperFilter) {
              addFloat(world.playerX, world.playerY, 'Bolsa y Abisal Llenas', '#f87171', 0.95);
            }
            continue;
          }
          pickedIds.add(drop.uid);
          setChar((prev) => {
            const res = addFragmentToChar(prev, fragType);
            if (res.storedIn === 'full') return prev;
            return syncCharDerivedInventory({
              ...prev,
              equipped: res.nextEquipped,
              inventory: res.nextInventory,
            });
          });
          pushChat(
            'Botín',
            'Botín',
            preview.storedIn === 'abyssal'
              ? `¡Guardaste ${FRAGMENT_META[fragType].name} en tu Bolsa Abisal!`
              : `¡Recogiste ${FRAGMENT_META[fragType].name} en tu mochila (requiere Bolsa Abisal para apilar)!`
          );
        } else if (drop.kind === 'abyssal_bag') {
          if (curChar.inventory.length >= getMaxInventorySlots(curChar)) {
            const nowMs = Date.now();
            if (!respectHelperFilter) {
              addFloat(world.playerX, world.playerY, '¡Inventario Lleno!', '#f87171', 1.0);
            }
            if (nowMs - lastInvFullNoticeRef.current > 8000) {
              lastInvFullNoticeRef.current = nowMs;
              enqueueGlobalNotice('¡Inventario lleno! Vende o guarda ítems en tu baúl.', 3600);
              pushChat('Botín', 'Sistema', '¡Tu inventario está lleno! Vende ítems o guárdalos en el baúl para seguir recogiendo.');
            }
            continue;
          }
          const abBag = createAbyssalBagItem();
          pickedIds.add(drop.uid);
          setChar((prev) => {
            if (prev.inventory.length >= getMaxInventorySlots(prev)) return prev;
            return syncCharDerivedInventory({
              ...prev,
              inventory: [abBag, ...prev.inventory],
            });
          });
          pushChat('Botín', 'Botín', '¡Recogiste una Bolsa Abisal (4 espacios x 99 fragmentos)!');
        } else if (drop.kind === 'kundun_box') {
          if (curChar.inventory.length >= getMaxInventorySlots(curChar)) {
            const nowMs = Date.now();
            if (!respectHelperFilter) {
              addFloat(world.playerX, world.playerY, '¡Inventario Lleno!', '#f87171', 1.0);
            }
            if (nowMs - lastInvFullNoticeRef.current > 8000) {
              lastInvFullNoticeRef.current = nowMs;
              enqueueGlobalNotice('¡Inventario lleno! Vende o guarda ítems en tu baúl.', 3600);
              pushChat('Botín', 'Sistema', '¡Tu inventario está lleno! Vende ítems o guárdalos en el baúl para seguir recogiendo.');
            }
            continue;
          }
          const boxItem = createKundunBoxItem(drop.boxTier || 1);
          pickedIds.add(drop.uid);
          setChar((prev) => {
            if (prev.inventory.length >= getMaxInventorySlots(prev)) return prev;
            return syncCharDerivedInventory({ ...prev, inventory: [boxItem, ...prev.inventory] });
          });
          pushChat('Botín', 'Botín', `¡Recogiste ${boxItem.name}! Ábrela desde tu Mochila.`);
        } else if (drop.kind === 'zen' && drop.zenAmount) {
          pickedIds.add(drop.uid);
          setChar((prev) => ({ ...prev, zen: prev.zen + drop.zenAmount! }));
        } else if (drop.kind === 'potion_hp') {
          pickedIds.add(drop.uid);
          setChar((prev) => ({ ...prev, potions: { ...prev.potions, hp: prev.potions.hp + 1 } }));
        } else if (drop.kind === 'potion_mp') {
          pickedIds.add(drop.uid);
          setChar((prev) => ({ ...prev, potions: { ...prev.potions, mp: prev.potions.mp + 1 } }));
        } else if (drop.kind === 'jewel' && drop.jewelType) {
          const jt = drop.jewelType;
          const canStackOrFit =
            curChar.inventory.length < getMaxInventorySlots(curChar) ||
            curChar.inventory.some(
              (i) => i.slot === 'jewel' && i.jewelType === jt && (i.stackCount || 1) < MAX_JEWEL_STACK
            );
          if (!canStackOrFit) {
            const nowMs = Date.now();
            if (!respectHelperFilter) {
              addFloat(world.playerX, world.playerY, '¡Inventario Lleno!', '#f87171', 1.0);
            }
            if (nowMs - lastInvFullNoticeRef.current > 8000) {
              lastInvFullNoticeRef.current = nowMs;
              enqueueGlobalNotice('¡Inventario lleno! Vende o guarda ítems en tu baúl.', 3600);
              pushChat('Botín', 'Sistema', '¡Tu inventario está lleno! Vende ítems o guárdalos en el baúl para recoger joyas.');
            }
            continue;
          }
          pickedIds.add(drop.uid);
          setChar((prev) => {
            const res = addJewelsToInventory(prev.inventory, jt, 1, getMaxInventorySlots(prev));
            if (res.added === 0) return prev;
            return syncCharDerivedInventory({
              ...prev,
              inventory: res.inventory,
            });
          });
          pushChat('Botín', 'Botín', `Recogiste ${drop.label}!`);
        } else if (drop.kind === 'item' && drop.item) {
          if (curChar.inventory.length >= getMaxInventorySlots(curChar)) {
            const nowMs = Date.now();
            if (!respectHelperFilter) {
              addFloat(world.playerX, world.playerY, '¡Inventario Lleno!', '#f87171', 1.0);
            }
            if (nowMs - lastInvFullNoticeRef.current > 8000) {
              lastInvFullNoticeRef.current = nowMs;
              enqueueGlobalNotice('¡Inventario lleno! Vende o guarda ítems en tu baúl.', 3600);
              pushChat('Botín', 'Sistema', '¡Tu inventario está lleno! Vende ítems o guárdalos en el baúl para recoger más equipo.');
            }
            continue;
          }
          pickedIds.add(drop.uid);
          setChar((prev) => {
            if (prev.inventory.length >= getMaxInventorySlots(prev)) return prev;
            return syncCharDerivedInventory({ ...prev, inventory: [drop.item!, ...prev.inventory] });
          });
          pushChat('Botín', 'Botín', `Obtuviste ${drop.label}`);
        } else {
          continue;
        }
        sfx8Bit.playLootPickup();
        addFloat(
          drop.x,
          drop.y,
          drop.label,
          drop.kind === 'kundun_box' || drop.kind === 'archangel_weapon' ? '#facc15' : '#fde047',
          0.9
        );
      }
      if (pickedIds.size > 0) {
        world.loot = world.loot.filter((d) => !pickedIds.has(d.uid));
      }
    },
    [addFloat, pushChat]
  );

  const triggerNearestAttack = useCallback((overrideSkillIdx?: number) => {
    const world = worldRef.current;
    if (!world) return;
    const curChar = charRef.current;
    const skills = SKILLS_BY_CLASS[curChar.classId];
    const targetIdx = overrideSkillIdx ?? selectedSkillIdxRef.current;
    const activeSkill = skills[targetIdx] || skills[0];
    const searchRange = Math.max(180, activeSkill.range + 60);
    let aimX = world.playerX + Math.cos(world.facing) * 80;
    let aimY = world.playerY + Math.sin(world.facing) * 80;
    let bestDist = Infinity;

    for (const m of world.monsters) {
      if (m.hp <= 0) continue;
      const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
      if (d <= searchRange && d < bestDist && hasLineOfSight(world.tiles, world.playerX, world.playerY, m.x, m.y)) {
        bestDist = d;
        aimX = m.x;
        aimY = m.y;
        world.targetMobUid = m.uid;
      }
    }
    if (pvpEnabledRef.current) {
      for (const oth of world.others) {
        if (oth.hp <= 0) continue;
        const d = Math.hypot(oth.x - world.playerX, oth.y - world.playerY);
        if (d <= searchRange && d < bestDist && hasLineOfSight(world.tiles, world.playerX, world.playerY, oth.x, oth.y)) {
          bestDist = d;
          aimX = oth.x;
          aimY = oth.y;
        }
      }
    }
    castSkill(targetIdx, aimX, aimY);
  }, [castSkill]);

  const castBuffGlobe = useCallback(
    (buff: BuffGlobeDef) => {
      if (buff.kind === 'special_aura') {
        castSpecialAbility();
        return;
      }
      const world = worldRef.current;
      if (!world || world.deathUntil) return;
      const curChar = charRef.current;
      if (curChar.level < buff.unlockLevel) {
        addFloat(world.playerX, world.playerY, `Req. Nv.${buff.unlockLevel}`, '#f87171', 0.95);
        return;
      }

      const now = performance.now();
      const der = computeDerivedStats(curChar, activeBuffsRef.current);
      const effCd = Math.max(800, Math.floor(buff.cooldownMs * der.cooldownFactor));
      const readyAt = world.lastSkillCooldowns[buff.id] || 0;
      if (now < readyAt) return;

      const manaNeeded = Math.max(2, Math.floor(buff.manaCost * der.manaCostFactor));
      let currentMp = curChar.mp;
      if (currentMp < manaNeeded) {
        if (curChar.potions.mp > 0) {
          usePotion('mp');
          lastAutoMpPotAtRef.current = now;
          currentMp = Math.min(der.maxMp, currentMp + Math.floor(der.maxMp * 0.45));
        }
        if (currentMp < manaNeeded) {
          addFloat(world.playerX, world.playerY, 'Sin Maná', '#60a5fa', 0.9);
          return;
        }
      }

      world.lastSkillCooldowns[buff.id] = now + effCd;
      setCooldowns({ ...world.lastSkillCooldowns });
      setChar((prev) => ({ ...prev, mp: Math.max(0, prev.mp - manaNeeded) }));
      charRef.current = { ...charRef.current, mp: Math.max(0, currentMp - manaNeeded) };

      if (buff.kind === 'teleport') {
        const angle = world.facing;
        const bcWaiting =
          world.zoneId === 'blood_castle' && (world.dungeonRun?.bcPreStartSec || 0) > 0;
        const gateAlive =
          world.zoneId === 'blood_castle' &&
          world.monsters.some((m) => m.bcPhase === 'gate' && m.hp > 0);
        let bestX = world.playerX;
        let bestY = world.playerY;
        for (let step = 16; step <= 185; step += 14) {
          const nx = world.playerX + Math.cos(angle) * step;
          const ny = world.playerY + Math.sin(angle) * step;
          const r = Math.floor(ny / TILE_SIZE);
          const c = Math.floor(nx / TILE_SIZE);
          const tile = world.tiles[r]?.[c];
          const blockedBridge = bcWaiting && nx > (BLOOD_CASTLE_BRIDGE_START_COL - 0.35) * TILE_SIZE;
          const blockedGate = blockedBridge || (gateAlive && nx > (BLOOD_CASTLE_GATE_COL - 0.25) * TILE_SIZE);
          if (tile === undefined || tile === 1 || blockedGate) break;
          bestX = nx;
          bestY = ny;
        }
        world.vfx.push({
          id: `vfx_tp_from_${now}`,
          x: world.playerX,
          y: world.playerY,
          radius: 42,
          color: buff.color,
          secondaryColor: buff.secondaryColor,
          kind: 'buff',
          createdAt: now,
          duration: 420,
        });
        world.playerX = bestX;
        world.playerY = bestY;
        world.moveTarget = null;
        world.autoPath = [];
        world.attackKind = 'ranged';
        world.attackDuration = 0.25;
        world.attackAnim = 1;
        world.vfx.push({
          id: `vfx_tp_to_${now}`,
          x: bestX,
          y: bestY,
          radius: 46,
          color: '#38bdf8',
          secondaryColor: '#e0f2fe',
          kind: 'buff',
          createdAt: now,
          duration: 480,
        });
        sfx8Bit.playAttack('magic');
        addFloat(bestX, bestY - 20, 'TELEPORT', '#60a5fa', 1.15);
        return;
      }

      if (buff.kind === 'hook_pull') {
        const pr = Math.floor(world.playerY / TILE_SIZE);
        const pc = Math.floor(world.playerX / TILE_SIZE);
        if (world.tiles[pr]?.[pc] === 2) {
          addFloat(world.playerX, world.playerY, 'Zona Segura', '#94a3b8', 0.9);
          return;
        }

        const pullRange = 275;
        const candidates = world.monsters
          .filter(
            (m) =>
              m.hp > 0 &&
              m.speed > 0 &&
              Math.hypot(m.x - world.playerX, m.y - world.playerY) <= pullRange &&
              hasLineOfSight(world.tiles, world.playerX, world.playerY, m.x, m.y)
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - world.playerX, a.y - world.playerY) -
              Math.hypot(b.x - world.playerX, b.y - world.playerY)
          )
          .slice(0, 8);

        world.attackKind = 'heavy';
        world.attackDuration = 0.42;
        world.attackAnim = 1;
        sfx8Bit.playAttack('sword');

        if (candidates.length === 0) {
          world.vfx.push({
            id: `vfx_hook_miss_${now}`,
            x: world.playerX,
            y: world.playerY,
            targetX: world.playerX + Math.cos(world.facing) * 165,
            targetY: world.playerY + Math.sin(world.facing) * 165,
            radius: 165,
            color: buff.color,
            secondaryColor: buff.secondaryColor,
            kind: 'hook_chain',
            angle: world.facing,
            createdAt: now,
            duration: 360,
          });
          addFloat(world.playerX, world.playerY - 18, 'Gancho (sin mobs)', '#94a3b8', 0.9);
          return;
        }

        world.facing = Math.atan2(candidates[0].y - world.playerY, candidates[0].x - world.playerX);
        const hookDmg = Math.max(6, Math.floor((der.minDmg + der.maxDmg) * 0.42));

        candidates.forEach((mob, idx) => {
          const ang = Math.atan2(mob.y - world.playerY, mob.x - world.playerX);
          world.vfx.push({
            id: `vfx_hook_${now}_${idx}`,
            x: world.playerX,
            y: world.playerY,
            targetX: mob.x,
            targetY: mob.y,
            radius: Math.hypot(mob.x - world.playerX, mob.y - world.playerY),
            color: buff.color,
            secondaryColor: buff.secondaryColor,
            kind: 'hook_chain',
            angle: ang,
            createdAt: now,
            duration: 380,
          });

          // Pull mob right around DK's melee/Twisting Slash spot
          const destDist = 34 + (idx % 3) * 8;
          const destAng = ang + ((idx % 3) - 1) * 0.25;
          const nx = world.playerX + Math.cos(destAng) * destDist;
          const ny = world.playerY + Math.sin(destAng) * destDist;
          const tr = Math.floor(ny / TILE_SIZE);
          const tc = Math.floor(nx / TILE_SIZE);
          if (world.tiles[tr]?.[tc] === 0 || world.tiles[tr]?.[tc] === 3) {
            mob.x = nx;
            mob.y = ny;
          } else {
            const pTile = world.tiles[pr]?.[pc];
            if (pTile === 0 || pTile === 3) {
              mob.x = world.playerX;
              mob.y = world.playerY;
            }
          }
          mob.frozenUntil = now + 1300;
          mob.armorBrokenUntil = now + 3000;
          damageMonster(mob, hookDmg, false, false, false, 'armor_break');
        });

        addFloat(
          world.playerX,
          world.playerY - 24,
          `¡GANCHO x${candidates.length}!`,
          '#f59e0b',
          1.2
        );
        return;
      }

      // Timed 30s Buff
      const until = Date.now() + buff.durationMs;
      const entry: ActiveBuffEntry = {
        id: buff.id,
        name: buff.shortLabel,
        color: buff.color,
        until,
      };
      const nextBuffs = { ...activeBuffsRef.current, [buff.id]: entry };
      activeBuffsRef.current = nextBuffs;
      setActiveBuffs(nextBuffs);

      world.attackKind = 'aura';
      world.attackDuration = 0.52;
      world.attackAnim = 1;
      if (curChar.classId === 'fe') {
        sfx8Bit.playKnightDefense();
      } else {
        sfx8Bit.playChaosSuccess();
      }

      if (buff.id === 'fe_greater_dmg') {
        const healAmt = Math.floor(der.maxHp * 0.25);
        setChar((prev) => ({ ...prev, hp: Math.min(der.maxHp, prev.hp + healAmt) }));
        addFloat(world.playerX, world.playerY - 20, `+${healAmt} HP`, '#34d399', 1.1);
      } else if (buff.id === 'dk_fortitude') {
        const nextDer = computeDerivedStats(charRef.current, nextBuffs);
        const bonusPct = 15 + Math.floor(curChar.stats.ene / 12);
        const addedHp = Math.max(15, nextDer.maxHp - der.maxHp);
        setChar((prev) => ({ ...prev, hp: Math.min(nextDer.maxHp, prev.hp + addedHp) }));
        charRef.current = { ...charRef.current, hp: Math.min(nextDer.maxHp, charRef.current.hp + addedHp) };
        addFloat(world.playerX, world.playerY - 24, `¡INNER +${bonusPct}% HP!`, '#ef4444', 1.2);
      } else if (buff.id === 'dk_swift_rush') {
        addFloat(world.playerX, world.playerY - 24, '¡VELOCIDAD +45%!', '#38bdf8', 1.15);
      } else if (buff.id === 'dw_soul_barrier') {
        addFloat(world.playerX, world.playerY - 24, '¡MANA SHIELD (30s)!', '#38bdf8', 1.2);
      } else if (buff.id === 'dw_evasion_aura') {
        addFloat(world.playerX, world.playerY - 24, '¡EVASIÓN +70% (30s)!', '#34d399', 1.2);
      } else {
        addFloat(world.playerX, world.playerY - 24, `¡${buff.name.toUpperCase()}!`, buff.color, 1.15);
      }

      world.vfx.push({
        id: `vfx_buff_${buff.id}_${now}`,
        x: world.playerX,
        y: world.playerY,
        radius: 48,
        color: buff.color,
        secondaryColor: buff.secondaryColor,
        kind: 'buff',
        createdAt: now,
        duration: 600,
      });
    },
    [addFloat, castSpecialAbility, damageMonster, usePotion]
  );

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      keysRef.current.add(k);

      const clsSkills = SKILLS_BY_CLASS[charRef.current.classId];
      const clsBuffs = BUFF_GLOBES_BY_CLASS[charRef.current.classId];

      if (k === '1' && clsSkills.length >= 1) { setSelectedSkillIdx(0); castSkill(0); }
      else if (k === '2' && clsSkills.length >= 2) { setSelectedSkillIdx(1); castSkill(1); }
      else if (k === '3' && clsSkills.length >= 3) { setSelectedSkillIdx(2); castSkill(2); }
      else if (k === '4' && clsSkills.length >= 4) { setSelectedSkillIdx(3); castSkill(3); }
      else if (k === '5' && clsSkills.length >= 5) { setSelectedSkillIdx(4); castSkill(4); }
      else if (k === 'f' && clsBuffs[0]) castBuffGlobe(clsBuffs[0]);
      else if (k === 'g' && clsBuffs[1]) castBuffGlobe(clsBuffs[1]);
      else if ((k === 'h' || k === '6') && clsBuffs[2]) castBuffGlobe(clsBuffs[2]);
      else if (k === 'q') usePotion('hp');
      else if (k === 'e') usePotion('mp');
      else if (k === 'r') usePotion('antidote');
      else if (k === ' ') { e.preventDefault(); pickupLootNearPlayer(); }
      else if (k === 'z') setAutoHunt((v) => !v);
      else if (k === 'p') setPvpEnabled((v) => !v);
      else if (k === 'c') {
        setCharInitialTab('stats');
        setActiveModal((m) => (m === 'char' ? 'none' : 'char'));
      }
      else if (k === 'i' || k === 'v') {
        setCharInitialTab('gear');
        setActiveModal((m) => (m === 'char' ? 'none' : 'char'));
      }
      else if (k === 't') setActiveModal((m) => (m === 'talents' ? 'none' : 'talents'));
      else if (k === 'k') setActiveModal((m) => (m === 'skills' ? 'none' : 'skills'));
      else if (k === 'm') {
        setChaosInitialTab('wings');
        setActiveModal((m) => (m === 'chaos' ? 'none' : 'chaos'));
      }
      else if (k === 'u') setActiveModal((m) => (m === 'dungeon' ? 'none' : 'dungeon'));
      else if (k === 'j') {
        setFocusNpcId(null);
        setActiveModal((m) => (m === 'quest' ? 'none' : 'quest'));
      }
      else if (k === 'b') {
        setAuctionInitialTab('browse');
        setActiveModal((m) => (m === 'auction' ? 'none' : 'auction'));
      }
      else if (k === 'n') {
        setAuctionInitialTab('mail');
        setActiveModal((m) => (m === 'auction' ? 'none' : 'auction'));
      }
      else if (k === 'tab') {
        e.preventDefault();
        setActiveModal((m) => (m === 'map' ? 'none' : 'map'));
      }
      else if (k === 'escape') setActiveModal('none');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [castBuffGlobe, castSkill, pickupLootNearPlayer, usePotion]);

  // Main 60 FPS Simulation & Pixel Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let botChatTimer = lastTime + 5000;
    let secondTimer = lastTime + 1000;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const canvas = canvasRef.current;
      const world = worldRef.current;

      if (canvas && world) {
        // Resize canvas cleanly to container
        const rect = canvas.getBoundingClientRect();
        if (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height)) {
          canvas.width = Math.max(320, Math.floor(rect.width));
          canvas.height = Math.max(240, Math.floor(rect.height));
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          let curChar = charRef.current;
          const der = computeDerivedStats(curChar, activeBuffsRef.current);

          // Complete death delay -> respawn in safe city zone
          if (world.deathUntil && now >= world.deathUntil) {
            const respawnZone = getValidSafeZone(curChar.lastSafeZoneId, curChar.level);
            world.deathStartedAt = null;
            world.deathUntil = null;
            world.deathMessage = null;
            const revivedChar = {
              ...curChar,
              hp: der.maxHp,
              mp: der.maxMp,
              sd: der.maxSd,
              ag: der.maxAg,
            };
            charRef.current = revivedChar;
            curChar = revivedChar;
            setChar((prev) => ({
              ...prev,
              hp: der.maxHp,
              mp: der.maxMp,
              sd: der.maxSd,
              ag: der.maxAg,
            }));
            if (ZONES[world.zoneId].isDynamicDungeon) {
              loadZone(respawnZone, 1, true);
            } else {
              world.playerX = world.safeSpawnX;
              world.playerY = world.safeSpawnY;
              world.moveTarget = null;
              world.autoPath = [];
              world.targetMobUid = null;
              world.vfx.push({
                id: `vfx_revive_${now}`,
                x: world.playerX,
                y: world.playerY,
                radius: 44,
                color: '#38bdf8',
                secondaryColor: '#fde047',
                kind: 'buff',
                createdAt: now,
                duration: 500,
              });
              addFloat(world.playerX, world.playerY - 14, 'En Ciudad Segura', '#fde047', 1.15);
            }
          }

          const isDying = Boolean(world.deathUntil && now < world.deathUntil);
          const applyHitToPlayer = (rawHit: number, isPvpHit: boolean) => {
            if (world.deathUntil !== null) return;
            const snap = charRef.current;
            const absorbSd = Math.min(snap.sd, Math.floor(rawHit * 0.5));
            const hpLoss = rawHit - absorbSd;
            const nextHp = snap.hp - hpLoss;
            if (nextHp <= 0) {
              const respawnZone = getValidSafeZone(snap.lastSafeZoneId);
              world.deathStartedAt = now;
              world.deathUntil = now + 2500;
              world.deathMessage = isPvpHit ? '¡Derrotado en PvP!' : '¡Has caído en combate!';
              world.moveTarget = null;
              world.autoPath = [];
              world.targetMobUid = null;
              world.isMoving = false;
              world.attackAnim = 0;
              mouseDownRef.current = false;
              attackBtnDownRef.current = false;
              if (snap.classId === 'fe') {
                sfx8Bit.playElfDeath();
              } else {
                sfx8Bit.playMaleDeath();
              }
              addFloat(
                world.playerX,
                world.playerY - 14,
                `¡Has caído! Volviendo a ${ZONES[respawnZone].name}...`,
                '#ef4444',
                1.3
              );
              pushChat(
                'Sistema',
                'Sistema',
                isPvpHit
                  ? `Has caído en combate PvP. Regresando a la zona segura de ${ZONES[respawnZone].name}...`
                  : `Has sido derrotado. Regresando a la zona segura de ${ZONES[respawnZone].name}...`
              );
              charRef.current = { ...snap, hp: 0, sd: 0 };
              setChar((prev) => ({ ...prev, hp: 0, sd: 0 }));
            } else {
              const nextSd = Math.max(0, snap.sd - absorbSd);
              if (hpLoss > 0) {
                if (snap.classId === 'fe') {
                  sfx8Bit.playElfHurt();
                } else {
                  sfx8Bit.playMaleHurt();
                }
              }
              charRef.current = { ...snap, hp: nextHp, sd: nextSd };
              setChar((prev) => ({ ...prev, hp: nextHp, sd: nextSd }));
            }
          };

          // 1. Player Movement (disabled while playing death animation & pause)
          let mx = 0;
          let my = 0;
          const helperCfg: HelperConfig = { ...DEFAULT_HELPER_CONFIG, ...(curChar.helperConfig || {}) };
          if (!isDying) {
            mx = joyVecRef.current.x;
            my = joyVecRef.current.y;
            const keys = keysRef.current;
            if (keys.has('w') || keys.has('arrowup')) my -= 1;
            if (keys.has('s') || keys.has('arrowdown')) my += 1;
            if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
            if (keys.has('d') || keys.has('arrowright')) mx += 1;

            // Passive Helper Auto-Pickup (picks up configured categories when walking near drops)
            if (helperCfg.autoPickup && now - lastHelperPickRef.current > 320) {
              lastHelperPickRef.current = now;
              const hasMatch = world.loot.some(
                (l) =>
                  Math.hypot(l.x - world.playerX, l.y - world.playerY) <= 64 &&
                  matchesHelperFilter(l, helperCfg)
              );
              if (hasMatch) {
                pickupLootNearPlayer(true);
              }
            }

            // Auto-consume MP potion whenever mana gets low (both manual play & Auto-Hunt)
            if (
              curChar.mp < der.maxMp * 0.25 &&
              curChar.potions.mp > 0 &&
              now - lastAutoMpPotAtRef.current >= 500
            ) {
              lastAutoMpPotAtRef.current = now;
              usePotion('mp');
            }

            if (Math.hypot(mx, my) > 0.05) {
              world.moveTarget = null;
              world.autoPath = [];
            } else {
              const hasDestination = world.autoPath.length > 0 || Boolean(world.moveTarget);
              let interceptedOnRoute = false;

              if (autoHuntRef.current) {
                if (helperCfg.autoPotions) {
                  if (
                    curChar.hp < der.maxHp * 0.45 &&
                    curChar.potions.hp > 0 &&
                    now - lastAutoHpPotAtRef.current >= 500
                  ) {
                    lastAutoHpPotAtRef.current = now;
                    usePotion('hp');
                  }
                }

                // While walking to a destination with Auto-Hunt ON, kill any monster that crosses our path
                if (hasDestination) {
                  const prNow = Math.floor(world.playerY / TILE_SIZE);
                  const pcNow = Math.floor(world.playerX / TILE_SIZE);
                  const inSafeZone = (world.tiles[prNow]?.[pcNow] ?? 0) === 2;
                  const bcWaitingNow =
                    world.zoneId === 'blood_castle' && (world.dungeonRun?.bcPreStartSec || 0) > 0;

                  if (!inSafeZone && !bcWaitingNow) {
                    const skills = SKILLS_BY_CLASS[curChar.classId];
                    const activeSkill = skills[selectedSkillIdxRef.current] || skills[0];
                    const engageRange = Math.max(62, activeSkill.range * 0.78);
                    const interceptRadius = Math.max(210, activeSkill.range * 1.15);
                    const bcSt = world.zoneId === 'blood_castle' ? world.dungeonRun?.bcStage || 1 : 0;

                    let crossingMob: MonsterEntity | null = null;
                    let bestCrossD = Infinity;
                    for (const m of world.monsters) {
                      if (m.hp <= 0) continue;
                      if (bcSt === 1 && m.bcPhase !== 'bridge') continue;
                      if (bcSt === 2 && m.bcPhase !== 'gate') continue;
                      if (bcSt === 3 && m.bcPhase !== 'courtyard') continue;
                      if (bcSt === 4 && m.bcPhase !== 'statue') continue;
                      const mRow = Math.floor(m.y / TILE_SIZE);
                      const mCol = Math.floor(m.x / TILE_SIZE);
                      if ((world.tiles[mRow]?.[mCol] ?? 0) === 2) continue;
                      const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
                      if (d > interceptRadius || d >= bestCrossD) continue;
                      if (!hasLineOfSight(world.tiles, world.playerX, world.playerY, m.x, m.y)) continue;
                      bestCrossD = d;
                      crossingMob = m;
                    }

                    if (crossingMob) {
                      interceptedOnRoute = true;
                      world.targetMobUid = crossingMob.uid;
                      if (bestCrossD > engageRange) {
                        const a = Math.atan2(crossingMob.y - world.playerY, crossingMob.x - world.playerX);
                        mx = Math.cos(a);
                        my = Math.sin(a);
                      } else {
                        castSkill(selectedSkillIdxRef.current, crossingMob.x, crossingMob.y);
                      }
                    }
                  }
                }
              }

              if (!interceptedOnRoute) {
                if (world.autoPath.length > 0) {
                  const wp = world.autoPath[0];
                  const dx = wp.x - world.playerX;
                  const dy = wp.y - world.playerY;
                  const dist = Math.hypot(dx, dy);
                  if (dist < 14) {
                    world.autoPath.shift();
                    if (world.autoPath.length === 0) {
                      addFloat(world.playerX, world.playerY, 'Zona alcanzada', '#fde047', 1.05);
                    }
                  } else {
                    mx = dx / dist;
                    my = dy / dist;
                  }
                } else if (world.moveTarget) {
                  const dx = world.moveTarget.x - world.playerX;
                  const dy = world.moveTarget.y - world.playerY;
                  const dist = Math.hypot(dx, dy);
                  if (dist < 8) {
                    world.moveTarget = null;
                  } else {
                    mx = dx / dist;
                    my = dy / dist;
                  }
                } else if (autoHuntRef.current) {
                  // MU Helper AI: pick up filtered loot, hunt nearest monster!
                  const nearLoot = helperCfg.autoPickup
                    ? world.loot.find(
                        (l) =>
                          Math.hypot(l.x - world.playerX, l.y - world.playerY) < 135 &&
                          matchesHelperFilter(l, helperCfg) &&
                          canPickupLootDrop(l, curChar)
                      )
                    : undefined;
                  if (nearLoot) {
                    if (Math.hypot(nearLoot.x - world.playerX, nearLoot.y - world.playerY) < 55) {
                      pickupLootNearPlayer(true);
                    } else {
                      const a = Math.atan2(nearLoot.y - world.playerY, nearLoot.x - world.playerX);
                      mx = Math.cos(a);
                      my = Math.sin(a);
                    }
                  } else if (world.zoneId === 'blood_castle' && world.dungeonRun?.bcHasWeapon && !world.dungeonRun.completed) {
                    const angelNpc = world.npcs.find((n) => n.id === 'npc_archangel');
                    if (angelNpc) {
                      const d = Math.hypot(angelNpc.x - world.playerX, angelNpc.y - world.playerY);
                      if (d > 58) {
                        const a = Math.atan2(angelNpc.y - world.playerY, angelNpc.x - world.playerX);
                        mx = Math.cos(a);
                        my = Math.sin(a);
                      } else {
                        completeBloodCastleTurnIn();
                      }
                    }
                  } else if (world.zoneId === 'blood_castle' && (world.dungeonRun?.bcPreStartSec || 0) > 0) {
                    // Wait safely at the altar until the 30-second countdown completes
                  } else {
                    // Find nearest living monster (respecting Blood Castle stage sequence)
                    let nearest: MonsterEntity | null = null;
                    let bestD = Infinity;
                    const bcSt = world.zoneId === 'blood_castle' ? world.dungeonRun?.bcStage || 1 : 0;
                    for (const m of world.monsters) {
                      if (m.hp <= 0) continue;
                      if (bcSt === 1 && m.bcPhase !== 'bridge') continue;
                      if (bcSt === 2 && m.bcPhase !== 'gate') continue;
                      if (bcSt === 3 && m.bcPhase !== 'courtyard') continue;
                      if (bcSt === 4 && m.bcPhase !== 'statue') continue;
                      const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
                      if (d < bestD) {
                        bestD = d;
                        nearest = m;
                      }
                    }
                    if (nearest) {
                      world.targetMobUid = nearest.uid;
                      const skills = SKILLS_BY_CLASS[curChar.classId];
                      const activeSkill = skills[selectedSkillIdxRef.current] || skills[0];
                      const engageRange = Math.max(62, activeSkill.range * 0.78);
                      const canSee = hasLineOfSight(world.tiles, world.playerX, world.playerY, nearest.x, nearest.y);
                      if (bestD > engageRange || !canSee) {
                        if (!canSee) {
                          if (world.autoPath.length === 0) {
                            world.autoPath = findTilePath(world.tiles, world.playerX, world.playerY, nearest.x, nearest.y);
                          }
                          const nextNode = world.autoPath[0];
                          if (nextNode) {
                            const nd = Math.hypot(nextNode.x - world.playerX, nextNode.y - world.playerY);
                            if (nd < 10) world.autoPath.shift();
                            else {
                              mx = (nextNode.x - world.playerX) / nd;
                              my = (nextNode.y - world.playerY) / nd;
                            }
                          }
                        } else {
                          const a = Math.atan2(nearest.y - world.playerY, nearest.x - world.playerX);
                          mx = Math.cos(a);
                          my = Math.sin(a);
                        }
                      } else {
                        world.autoPath = [];
                        castSkill(selectedSkillIdxRef.current, nearest.x, nearest.y);
                      }
                    }
                  }
                }
              }
            }
          } // end !isDying input block

          if (!isDying && (mx !== 0 || my !== 0)) {
            world.isMoving = true;
            const len = Math.hypot(mx, my);
            const vx = (mx / len) * der.moveSpeed * dt;
            const vy = (my / len) * der.moveSpeed * dt;
            const tryX = world.playerX + vx;
            const tryY = world.playerY + vy;

            const rows = world.tiles.length || MAP_ROWS;
            const cols = world.tiles[0]?.length || MAP_COLS;
            const maxX = cols * TILE_SIZE - TILE_SIZE / 2;
            const maxY = rows * TILE_SIZE - TILE_SIZE / 2;
            const clampedTryX = Math.max(TILE_SIZE / 2, Math.min(maxX, tryX));
            const clampedTryY = Math.max(TILE_SIZE / 2, Math.min(maxY, tryY));

            const cTry = Math.floor(clampedTryX / TILE_SIZE);
            const rCur = Math.floor(world.playerY / TILE_SIZE);
            const bcWaiting =
              world.zoneId === 'blood_castle' && (world.dungeonRun?.bcPreStartSec || 0) > 0;
            const blockedByBridgeStart =
              bcWaiting && clampedTryX > (BLOOD_CASTLE_BRIDGE_START_COL - 0.35) * TILE_SIZE;
            const gateAlive =
              world.zoneId === 'blood_castle' &&
              world.monsters.some((m) => m.bcPhase === 'gate' && m.hp > 0);
            const blockedByGate =
              blockedByBridgeStart || (gateAlive && clampedTryX > (BLOOD_CASTLE_GATE_COL - 0.25) * TILE_SIZE);
            const tileX = world.tiles[rCur]?.[cTry];
            if (tileX !== undefined && tileX !== 1 && !blockedByGate) world.playerX = clampedTryX;

            const cCur = Math.floor(world.playerX / TILE_SIZE);
            const rTry = Math.floor(clampedTryY / TILE_SIZE);
            const tileY = world.tiles[rTry]?.[cCur];
            if (tileY !== undefined && tileY !== 1) world.playerY = clampedTryY;

            world.facing = Math.atan2(vy, vx);
            world.walkPhase += dt * 14;
          } else {
            world.isMoving = false;
          }

          // Auto-deliver Archangel Weapon when walking close to Messenger of Archangel in Blood Castle
          if (
            !isDying &&
            world.zoneId === 'blood_castle' &&
            world.dungeonRun?.bcStage === 5 &&
            world.dungeonRun.bcHasWeapon &&
            !world.dungeonRun.completed &&
            !world.dungeonRun.failed
          ) {
            const angelNpc = world.npcs.find((n) => n.id === 'npc_archangel');
            if (angelNpc && Math.hypot(angelNpc.x - world.playerX, angelNpc.y - world.playerY) <= 64) {
              completeBloodCastleTurnIn();
            }
          }

          // Continuous attack when holding left mouse button OR right-hand Attack button
          if (!isDying) {
            if (mouseDownRef.current && !autoHuntRef.current) {
              castSkill(selectedSkillIdxRef.current, mouseWorldRef.current.x, mouseWorldRef.current.y);
            } else if (attackBtnDownRef.current && !autoHuntRef.current) {
              triggerNearestAttack();
            }
          }

          // Decay attack swing animation over action duration
          if (world.attackAnim > 0) {
            world.attackAnim = Math.max(0, world.attackAnim - dt / Math.max(0.2, world.attackDuration));
          }

          // Tile interactions (Shrine heal, Chest open, Poison trap)
          const pRow = Math.floor(world.playerY / TILE_SIZE);
          const pCol = Math.floor(world.playerX / TILE_SIZE);
          const tileHere = world.tiles[pRow]?.[pCol] ?? 0;

          if (!isDying && tileHere === 5) {
            // Open Chest scaled by zone & floor!
            world.tiles[pRow][pCol] = 0;
            sfx8Bit.playJewelDrop();
            const chestMod = getZoneExpModifier(world.zoneId, curChar.level, world.dungeonRun?.floor || 1);
            const rewardDrop = rollEquipmentDrop(
              curChar.classId,
              Math.max(curChar.level, ZONES[world.zoneId].recommendedLevel) + 10,
              true,
              Math.min(0.25, (chestMod.dropMult - 1) * 0.12)
            );
            const chestZen = Math.round((500 + curChar.level * 25) * chestMod.zenMult);
            world.loot.push({
              uid: `chest_eq_${now}`,
              x: world.playerX + 18,
              y: world.playerY,
              kind: 'item',
              item: rewardDrop,
              label: `${rewardDrop.name} +${rewardDrop.level}`,
              createdAt: now,
            });
            world.loot.push({
              uid: `chest_zen_${now}`,
              x: world.playerX - 18,
              y: world.playerY,
              kind: 'zen',
              zenAmount: chestZen,
              label: `${chestZen} Zen`,
              createdAt: now,
            });
            addFloat(world.playerX, world.playerY, '¡Cofre Antiguo!', '#fde047', 1.25);
          } else if (!isDying && tileHere === 3 && now - world.lastPoisonTick > 1000) {
            world.lastPoisonTick = now;
            const trapHp = Math.max(1, charRef.current.hp - Math.floor(der.maxHp * 0.04));
            charRef.current = { ...charRef.current, hp: trapHp };
            setChar((prev) => ({ ...prev, hp: Math.max(1, prev.hp - Math.floor(der.maxHp * 0.04)) }));
            addFloat(world.playerX, world.playerY, 'Trampa!', '#4ade80', 0.9);
          }

          // Passive HP/MP/SD/AG regen + Healing Shrine (paused while dead)
          if (!isDying && now - world.lastRegenTick > 1000) {
            world.lastRegenTick = now;
            const inTownOrShrine = tileHere === 2 || tileHere === 4;
            const rSnap = charRef.current;
            const rHp = Math.min(der.maxHp, rSnap.hp + Math.floor(der.maxHp * (inTownOrShrine ? 0.14 : 0.02)));
            const rMp = Math.min(der.maxMp, rSnap.mp + Math.floor(der.maxMp * (inTownOrShrine ? 0.18 : 0.035)));
            const rSd = Math.min(der.maxSd, rSnap.sd + Math.floor(der.maxSd * 0.05));
            const rAg = Math.min(der.maxAg, rSnap.ag + 6);
            charRef.current = { ...rSnap, hp: rHp, mp: rMp, sd: rSd, ag: rAg };
            setChar((prev) => ({
              ...prev,
              hp: Math.min(der.maxHp, prev.hp + Math.floor(der.maxHp * (inTownOrShrine ? 0.14 : 0.02))),
              mp: Math.min(der.maxMp, prev.mp + Math.floor(der.maxMp * (inTownOrShrine ? 0.18 : 0.035))),
              sd: Math.min(der.maxSd, prev.sd + Math.floor(der.maxSd * 0.05)),
              ag: Math.min(der.maxAg, prev.ag + 6),
            }));
          }

          // Dark Lord's Dark Raven Auto-Attack (scales with CMD + Cuervo Oscuro item + Critical Aura)!
          const ravenEnabled =
            !isDying &&
            curChar.classId === 'dl' &&
            (!curChar.equipped.pet || curChar.equipped.pet.ravenDmgBonus !== undefined);
          const ravenInterval = (activeBuffsRef.current['dl_crit_aura']?.until || 0) > Date.now() ? 820 : 1200;
          if (ravenEnabled && now - world.lastRavenAttack > ravenInterval) {
            const target = world.monsters.find(
              (m) =>
                m.hp > 0 &&
                Math.hypot(m.x - world.playerX, m.y - world.playerY) < 245 &&
                hasLineOfSight(world.tiles, world.playerX, world.playerY, m.x, m.y)
            );
            if (target) {
              world.lastRavenAttack = now;
              const ravenDmg = der.ravenDmg || Math.floor(18 + curChar.stats.cmd * 1.65 + curChar.level * 1.25);
              world.vfx.push({
                id: `raven_${now}_${Math.random()}`,
                x: target.x,
                y: target.y,
                radius: 26,
                color: '#a855f7',
                secondaryColor: '#ef4444',
                kind: 'slash_arc',
                angle: Math.atan2(target.y - world.playerY, target.x - world.playerX),
                createdAt: now,
                duration: 180,
              });
              damageMonster(target, ravenDmg, Math.random() * 100 < der.critChance, false, false);
            }
          }

          // 2. Projectiles Update (sub-stepped so fast projectiles cannot tunnel through walls)
          const aliveProjectiles: ActiveProjectile[] = [];
          for (const prj of world.projectiles) {
            if (now - prj.createdAt > prj.ttl) continue;
            const moveDx = prj.vx * dt;
            const moveDy = prj.vy * dt;
            const steps = Math.max(1, Math.ceil(Math.hypot(moveDx, moveDy) / 10));
            const stepX = moveDx / steps;
            const stepY = moveDy / steps;

            let hitWall = false;
            let hitConsumed = false;
            for (let s = 0; s < steps; s++) {
              prj.x += stepX;
              prj.y += stepY;
              const prRow = Math.floor(prj.y / TILE_SIZE);
              const prCol = Math.floor(prj.x / TILE_SIZE);
              const pt = world.tiles[prRow]?.[prCol];
              if (prj.skillId !== 'fe_penetration' && (pt === undefined || pt === 1)) {
                hitWall = true;
                break;
              }
              for (const mob of world.monsters) {
                if (mob.hp <= 0 || prj.hitUids.has(mob.uid)) continue;
                if (Math.hypot(mob.x - prj.x, mob.y - prj.y) <= prj.radius + mob.size) {
                  prj.hitUids.add(mob.uid);
                  damageMonster(mob, prj.damage, prj.isCrit, prj.isExc, prj.isDouble, prj.effectType);
                  if (prj.skillId === 'fe_penetration') {
                    world.vfx.push({
                      id: `vfx_pen_hit_${now}_${mob.uid}_${Math.random()}`,
                      x: mob.x,
                      y: mob.y - 6,
                      radius: 36,
                      color: '#38bdf8',
                      secondaryColor: '#e0f2fe',
                      kind: 'penetration_impact',
                      angle: Math.atan2(prj.vy, prj.vx),
                      createdAt: now,
                      duration: 340,
                    });
                  } else if (prj.skillId === 'fe_ice_arrow') {
                    world.vfx.push({
                      id: `vfx_ice_hit_${now}_${mob.uid}_${Math.random()}`,
                      x: mob.x,
                      y: mob.y - 6,
                      radius: 38,
                      color: '#67e8f9',
                      secondaryColor: '#ecfeff',
                      kind: 'ice_arrow_impact',
                      angle: Math.atan2(prj.vy, prj.vx),
                      createdAt: now,
                      duration: 420,
                    });
                  } else if (prj.skillId === 'fe_triple_shot') {
                    world.vfx.push({
                      id: `vfx_ts_hit_${now}_${mob.uid}_${Math.random()}`,
                      x: mob.x,
                      y: mob.y - 6,
                      radius: 38,
                      color: '#facc15',
                      secondaryColor: '#fef9c3',
                      kind: 'triple_shoot_impact',
                      angle: Math.atan2(prj.vy, prj.vx),
                      createdAt: now,
                      duration: 420,
                    });
                  }
                  const sk = SKILLS_BY_CLASS[curChar.classId].find((skl) => skl.id === prj.skillId);
                  if (sk) recordSkillUsage(sk, 1);
                  if (prj.hitUids.size >= prj.pierce) {
                    hitConsumed = true;
                    break;
                  }
                }
              }
              if (hitConsumed) break;
              if (pvpEnabledRef.current) {
                for (const oth of world.others) {
                  if (oth.hp <= 0 || prj.hitUids.has(oth.id)) continue;
                  if (Math.hypot(oth.x - prj.x, oth.y - prj.y) <= prj.radius + 16) {
                    prj.hitUids.add(oth.id);
                    damageSimulatedPlayer(oth, prj.damage, prj.isCrit, prj.isExc, prj.isDouble);
                    if (prj.skillId === 'fe_penetration') {
                      world.vfx.push({
                        id: `vfx_pen_pvp_${now}_${oth.id}_${Math.random()}`,
                        x: oth.x,
                        y: oth.y - 6,
                        radius: 36,
                        color: '#38bdf8',
                        secondaryColor: '#e0f2fe',
                        kind: 'penetration_impact',
                        angle: Math.atan2(prj.vy, prj.vx),
                        createdAt: now,
                        duration: 340,
                      });
                    } else if (prj.skillId === 'fe_ice_arrow') {
                      world.vfx.push({
                        id: `vfx_ice_pvp_${now}_${oth.id}_${Math.random()}`,
                        x: oth.x,
                        y: oth.y - 6,
                        radius: 38,
                        color: '#67e8f9',
                        secondaryColor: '#ecfeff',
                        kind: 'ice_arrow_impact',
                        angle: Math.atan2(prj.vy, prj.vx),
                        createdAt: now,
                        duration: 420,
                      });
                    } else if (prj.skillId === 'fe_triple_shot') {
                      world.vfx.push({
                        id: `vfx_ts_pvp_${now}_${oth.id}_${Math.random()}`,
                        x: oth.x,
                        y: oth.y - 6,
                        radius: 38,
                        color: '#facc15',
                        secondaryColor: '#fef9c3',
                        kind: 'triple_shoot_impact',
                        angle: Math.atan2(prj.vy, prj.vx),
                        createdAt: now,
                        duration: 420,
                      });
                    }
                    const sk = SKILLS_BY_CLASS[curChar.classId].find((skl) => skl.id === prj.skillId);
                    if (sk) recordSkillUsage(sk, 1);
                    if (prj.hitUids.size >= prj.pierce) {
                      hitConsumed = true;
                      break;
                    }
                  }
                }
                if (hitConsumed) break;
              }
            }
            if (!hitWall && !hitConsumed) aliveProjectiles.push(prj);
          }
          world.projectiles = aliveProjectiles;

          // 3. Monsters AI & Combat
          const playerInSafe = tileHere === 2;
          for (const mob of world.monsters) {
            if (mob.hp <= 0) continue;

            // Poison / Burn DoT every second
            if ((mob.poisonUntil > now || mob.burnUntil > now) && Math.random() < dt * 1.2) {
              const dot = Math.max(5, Math.floor(der.minDmg * 0.25));
              mob.hp -= dot;
              addFloat(mob.x, mob.y - 10, `${dot}`, mob.poisonUntil > now ? '#4ade80' : '#fb923c', 0.85);
              if (mob.hp <= 0) {
                grantKillRewards(mob);
                continue;
              }
            }

            if (mob.speed <= 0) continue; // Gate / Crystal Statue

            const dist = Math.hypot(world.playerX - mob.x, world.playerY - mob.y);
            const frozenFactor = mob.frozenUntil > now ? 0.35 : 1;

            const bcWaitFreeze =
              world.zoneId === 'blood_castle' && (world.dungeonRun?.bcPreStartSec || 0) > 0;
            if (!isDying && !playerInSafe && !bcWaitFreeze && dist <= mob.aggroRange) {
              const mobCanSee = hasLineOfSight(world.tiles, mob.x, mob.y, world.playerX, world.playerY);
              const aToPlayer = Math.atan2(world.playerY - mob.y, world.playerX - mob.x);
              mob.facing = aToPlayer;
              if (dist > mob.attackRange || !mobCanSee) {
                const nx = mob.x + Math.cos(aToPlayer) * mob.speed * frozenFactor * dt;
                const ny = mob.y + Math.sin(aToPlayer) * mob.speed * frozenFactor * dt;
                const mr = Math.floor(ny / TILE_SIZE);
                const mc = Math.floor(nx / TILE_SIZE);
                const mt = world.tiles[mr]?.[mc];
                if (mt !== undefined && mt !== 1 && mt !== 2) {
                  mob.x = nx;
                  mob.y = ny;
                  mob.vx = Math.cos(aToPlayer) * mob.speed * frozenFactor;
                  mob.vy = Math.sin(aToPlayer) * mob.speed * frozenFactor;
                } else {
                  mob.vx = 0;
                  mob.vy = 0;
                }
              } else {
                mob.vx = 0;
                mob.vy = 0;
                if (now - mob.lastAttackAt > (mob.isBoss || mob.isElite ? 860 : 990)) {
                  mob.lastAttackAt = now;
                  if (mob.spriteKind === 'white_wizard') {
                    world.vfx.push({
                      id: `ww_beam_${now}_${Math.random()}`,
                      x: world.playerX,
                      y: world.playerY,
                      radius: 28,
                      color: '#a855f7',
                      secondaryColor: '#f3e8ff',
                      kind: 'slash_arc',
                      angle: aToPlayer,
                      createdAt: now,
                      duration: 240,
                    });
                  } else if (mob.spriteKind === 'ice_queen') {
                    sfx8Bit.playIceQueenAttack();
                    if (!mob.lastSkillAt || now - mob.lastSkillAt > 4800) {
                      const skills: Array<'freeze' | 'storm' | 'prison'> = ['freeze', 'storm', 'prison'];
                      mob.skillKind = skills[Math.floor(Math.random() * skills.length)];
                      mob.lastSkillAt = now;
                      sfx8Bit.playIceQueenLaugh();
                    }
                    world.vfx.push({
                      id: `iq_ice_${now}_${Math.random()}`,
                      x: world.playerX,
                      y: world.playerY,
                      radius: 26,
                      color: '#38bdf8',
                      secondaryColor: '#e0f2fe',
                      kind: 'slash_arc',
                      angle: aToPlayer,
                      createdAt: now,
                      duration: 240,
                    });
                  } else if (mob.spriteKind === 'orc_archer') {
                    world.vfx.push({
                      id: `orc_arr_${now}_${Math.random()}`,
                      x: world.playerX,
                      y: world.playerY,
                      radius: 20,
                      color: '#e2e8f0',
                      secondaryColor: '#94a3b8',
                      kind: 'slash_arc',
                      angle: aToPlayer,
                      createdAt: now,
                      duration: 180,
                    });
                  }
                  if (der.dodgeChancePct && Math.random() * 100 < der.dodgeChancePct) {
                    addFloat(world.playerX, world.playerY - 8, '¡ESQUIVO!', '#34d399', 1.0);
                    continue;
                  }
                  if (der.defSuccessRatePct > 0 && Math.random() * 100 < Math.min(42, der.defSuccessRatePct * 0.42)) {
                    addFloat(world.playerX, world.playerY, 'MISS', '#38bdf8', 0.9);
                    continue;
                  }
                  const preAbsorbHit = Math.max(2, mob.damage - Math.floor(der.defense * 0.48));
                  const afterDmgDec = Math.max(
                    1,
                    Math.floor(preAbsorbHit * (1 - der.dmgDecreasePct / 100))
                  );
                  const afterWingAbsorb = Math.max(
                    1,
                    Math.floor(afterDmgDec * (1 - (der.wingAbsorbPct || 0) / 100))
                  );
                  const afterHorseAbsorb = Math.max(
                    1,
                    Math.floor(afterWingAbsorb * (1 - (der.horseAbsorbPct || 0) / 100))
                  );
                  const rawHit = Math.max(
                    1,
                    Math.floor(afterHorseAbsorb * (1 - (der.manaShieldAbsorbPct || 0) / 100))
                  );
                  applyHitToPlayer(rawHit, false);
                  addFloat(world.playerX, world.playerY, `-${rawHit}`, '#f87171', 0.95);

                  // Reflect damage
                  if (der.reflectPct > 0) {
                    const refDmg = Math.max(2, Math.floor((rawHit * der.reflectPct) / 100));
                    mob.hp -= refDmg;
                    if (mob.hp <= 0) grantKillRewards(mob);
                  }
                }
              }
            } else {
              mob.vx = 0;
              mob.vy = 0;
            }
          }

          // Respawn open-world monsters using exact Boss/Elite/mob respawn timers
          if (!ZONES[world.zoneId].isDynamicDungeon) {
            for (const mob of world.monsters) {
              if (mob.hp <= 0 && mob.respawnAt && now >= mob.respawnAt) {
                mob.hp = mob.maxHp;
                mob.x = mob.homeX;
                mob.y = mob.homeY;
                mob.respawnAt = undefined;
                mob.deadAt = undefined;
                mob.frozenUntil = 0;
                mob.poisonUntil = 0;
                mob.burnUntil = 0;
                mob.armorBrokenUntil = 0;
                if (mob.templateId === 'ice_queen') {
                  pushChat('Invasión', 'Sistema', '¡La Reina de Hielo ha reaparecido en lo alto de Devias!');
                  sfx8Bit.playIceQueenLaugh();
                } else if (mob.isBoss) {
                  pushChat('Radar', 'Sistema', `¡ATENCIÓN! ${mob.name} ha reaparecido en ${ZONES[world.zoneId].name}!`);
                  sfx8Bit.playJewelDrop();
                } else if (mob.isElite) {
                  pushChat('Radar', 'Sistema', `${mob.name} ha reaparecido.`);
                }
              }
            }
          }

          // 4. Simulated MMORPG Adventurers wandering, PvP retaliation, respawn & chatting
          for (const oth of world.others) {
            if (oth.hp <= 0) {
              if (oth.respawnAt && now >= oth.respawnAt) {
                oth.hp = oth.maxHp;
                oth.respawnAt = undefined;
                oth.hitFlashUntil = 0;
              }
              continue;
            }

            const distToPlayer = Math.hypot(world.playerX - oth.x, world.playerY - oth.y);
            const isProvoked = !isDying && pvpEnabledRef.current && oth.hp < oth.maxHp && !playerInSafe && distToPlayer < 260;

            if (isProvoked) {
              if (distToPlayer > 46) {
                const a = Math.atan2(world.playerY - oth.y, world.playerX - oth.x);
                const nx = oth.x + Math.cos(a) * 105 * dt;
                const ny = oth.y + Math.sin(a) * 105 * dt;
                const otTile = world.tiles[Math.floor(ny / TILE_SIZE)]?.[Math.floor(nx / TILE_SIZE)];
                if (otTile !== 1 && otTile !== 2) {
                  oth.x = nx;
                  oth.y = ny;
                  oth.facing = a;
                  oth.walkPhase += dt * 12;
                }
              } else if (now - oth.lastAttackAt > 1350) {
                oth.lastAttackAt = now;
                oth.facing = Math.atan2(world.playerY - oth.y, world.playerX - oth.x);
                if (der.dodgeChancePct && Math.random() * 100 < der.dodgeChancePct) {
                  addFloat(world.playerX, world.playerY - 8, '¡ESQUIVO!', '#34d399', 1.0);
                  continue;
                }
                const preAbsorbHit = Math.max(3, oth.damage - Math.floor(der.defense * 0.45));
                const afterWingAbsorb = Math.max(
                  1,
                  Math.floor(preAbsorbHit * (1 - (der.wingAbsorbPct || 0) / 100))
                );
                const afterHorseAbsorb = Math.max(
                  1,
                  Math.floor(afterWingAbsorb * (1 - (der.horseAbsorbPct || 0) / 100))
                );
                const rawHit = Math.max(
                  1,
                  Math.floor(afterHorseAbsorb * (1 - (der.manaShieldAbsorbPct || 0) / 100))
                );
                applyHitToPlayer(rawHit, true);
                addFloat(world.playerX, world.playerY, `-${rawHit}`, '#fb7185', 0.95);
              }
              continue;
            }

            const d = Math.hypot(oth.targetX - oth.x, oth.targetY - oth.y);
            if (d < 8) {
              if (Math.random() < dt * 0.8) {
                const wRows = world.tiles.length || MAP_ROWS;
                const wCols = world.tiles[0]?.length || MAP_COLS;
                oth.targetX = Math.max(120, Math.min(wCols * TILE_SIZE - 120, oth.x + (Math.random() - 0.5) * 240));
                oth.targetY = Math.max(120, Math.min(wRows * TILE_SIZE - 120, oth.y + (Math.random() - 0.5) * 200));
              }
            } else {
              const a = Math.atan2(oth.targetY - oth.y, oth.targetX - oth.x);
              const nx = oth.x + Math.cos(a) * 85 * dt;
              const ny = oth.y + Math.sin(a) * 85 * dt;
              const nextTile = world.tiles[Math.floor(ny / TILE_SIZE)]?.[Math.floor(nx / TILE_SIZE)];
              if (nextTile !== 1 && nextTile !== 2) {
                oth.x = nx;
                oth.y = ny;
                oth.facing = a;
                oth.walkPhase += dt * 10;
              } else {
                oth.targetX = oth.x;
                oth.targetY = oth.y;
              }
            }
          }

          // 4b. Town Wandering NPCs (Potion Girl Amy in Lorencia Safe Zone — Idle / Walk / Run / Attack / Cast, no Death)
          for (const npc of world.npcs) {
            if (npc.id !== 'npc_amy') continue;
            const state = npc.animState || 'idle';

            if (state === 'attack' || state === 'cast') {
              if (now >= (npc.stateUntil || 0)) {
                npc.animState = 'idle';
                npc.stateUntil = now + 1600 + Math.random() * 1800;
              }
              continue;
            }

            if (state === 'idle') {
              if (now >= (npc.stateUntil || 0)) {
                const roll = Math.random();
                if (roll < 0.3) {
                  npc.animState = roll < 0.15 ? 'attack' : 'cast';
                  npc.stateUntil = now + 1000;
                } else {
                  const candidates: { x: number; y: number }[] = [];
                  for (let r = 24; r <= 31; r++) {
                    for (let c = 35; c <= 44; c++) {
                      if (world.tiles[r]?.[c] === 2) {
                        const tx = (c + 0.5) * TILE_SIZE;
                        const ty = (r + 0.5) * TILE_SIZE;
                        if (Math.hypot(tx - npc.x, ty - npc.y) >= 42) {
                          candidates.push({ x: tx, y: ty });
                        }
                      }
                    }
                  }
                  if (candidates.length > 0) {
                    const pick = candidates[Math.floor(Math.random() * candidates.length)];
                    const distToPick = Math.hypot(pick.x - npc.x, pick.y - npc.y);
                    npc.targetX = pick.x;
                    npc.targetY = pick.y;
                    npc.facing = pick.x >= npc.x ? 1 : -1;
                    npc.animState = distToPick > 165 || Math.random() < 0.35 ? 'run' : 'walk';
                    npc.stateUntil = now + 5200;
                  } else {
                    npc.stateUntil = now + 1500;
                  }
                }
              }
              continue;
            }

            // Moving ('walk' or 'run') strictly on Lorencia safe-zone tiles (tile === 2)
            const tx = npc.targetX ?? npc.x;
            const ty = npc.targetY ?? npc.y;
            const dx = tx - npc.x;
            const dy = ty - npc.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 6 || now >= (npc.stateUntil || 0)) {
              const showRoll = Math.random();
              if (showRoll < 0.42) {
                npc.animState = showRoll < 0.2 ? 'attack' : 'cast';
                npc.stateUntil = now + 1000;
              } else {
                npc.animState = 'idle';
                npc.stateUntil = now + 1800 + Math.random() * 2000;
              }
            } else {
              const spd = state === 'run' ? 96 : 52;
              const nx = npc.x + (dx / dist) * spd * dt;
              const ny = npc.y + (dy / dist) * spd * dt;
              const nextTile = world.tiles[Math.floor(ny / TILE_SIZE)]?.[Math.floor(nx / TILE_SIZE)];
              if (nextTile === 2) {
                npc.x = nx;
                npc.y = ny;
                if (Math.abs(dx) > 1.5) {
                  npc.facing = dx >= 0 ? 1 : -1;
                }
                npc.walkPhase = (npc.walkPhase || 0) + dt * (state === 'run' ? 9.5 : 6.2);
              } else {
                npc.animState = 'idle';
                npc.stateUntil = now + 1100 + Math.random() * 1200;
              }
            }
          }

          if (now > botChatTimer && world.others.length > 0) {
            botChatTimer = now + 9000 + Math.random() * 8000;
            const livingBots = world.others.filter((b) => b.hp > 0);
            if (livingBots.length > 0) {
              const speaker = livingBots[Math.floor(Math.random() * livingBots.length)];
              const phrase = BOT_PHRASES[Math.floor(Math.random() * BOT_PHRASES.length)];
              speaker.chatBubble = { text: phrase, until: now + 4500 };
              pushChat(speaker.name, 'Mundo', phrase);
            }
          }

          // Timed Dungeon Countdown + 15-Minute Global Invasion Scheduler
          if (now > secondTimer) {
            secondTimer = now + 1000;

            const wallNow = Date.now();
            if (wallNow >= nextInvasionAtRef.current) {
              invasionWaveIdRef.current += 1;
              invasionStartedAtRef.current = wallNow;
              nextInvasionAtRef.current = wallNow + INVASION_INTERVAL_MS;
              localStorage.setItem('mu8bit_next_invasion_at', String(nextInvasionAtRef.current));

              // Remove stale unkilled golden invasion mobs from previous wave & spawn fresh wave for current map
              world.monsters = world.monsters.filter(
                (m) =>
                  !(
                    m.isInvasion &&
                    m.invasionKind !== 'white_wizard' &&
                    m.invasionKind !== 'golden_rabbit'
                  )
              );
              zoneWaveSpawnedRef.current[world.zoneId] = invasionWaveIdRef.current;
              const cfg = INVASION_CONFIG_BY_ZONE[world.zoneId];
              const zLv = Math.max(ZONES[world.zoneId].recommendedLevel, curChar.level);
              const candidates: { x: number; y: number }[] = [];
              const wRows = world.tiles.length || MAP_ROWS;
              const wCols = world.tiles[0]?.length || MAP_COLS;
              for (let r = 3; r < wRows - 3; r++) {
                for (let c = 3; c < wCols - 3; c++) {
                  if (world.tiles[r]?.[c] === 0) {
                    const wx = c * TILE_SIZE + TILE_SIZE / 2;
                    const wy = r * TILE_SIZE + TILE_SIZE / 2;
                    if (Math.hypot(wx - world.playerX, wy - world.playerY) > 150) {
                      candidates.push({ x: wx, y: wy });
                    }
                  }
                }
              }
              for (let i = 0; i < cfg.count && candidates.length > 0; i++) {
                const idx = Math.floor(Math.random() * candidates.length);
                const pos = candidates.splice(idx, 1)[0];
                const tier = cfg.tiers[i % cfg.tiers.length];
                const invHp = Math.round((360 + zLv * 52) * cfg.hpMult * (1 + Math.min(curChar.resets, 3) * 0.08));
                const invDmg = Math.round((18 + zLv * 2.05) * cfg.dmgMult);
                world.monsters.push({
                  uid: `inv_${world.zoneId}_${invasionWaveIdRef.current}_${i}`,
                  templateId: 'golden_dragon',
                  name: `${cfg.mobName} (+${tier})`,
                  x: pos.x,
                  y: pos.y,
                  vx: 0,
                  vy: 0,
                  hp: invHp,
                  maxHp: invHp,
                  damage: invDmg,
                  defense: Math.round((world.zoneId === 'lorencia' ? 24 : 14) + zLv * 1.05),
                  xpReward: Math.round((450 + zLv * 45) * cfg.hpMult),
                  zenReward: Math.round(1200 * tier),
                  speed: 78,
                  attackRange: 54,
                  aggroRange: 270,
                  color: cfg.color,
                  accentColor: cfg.accentColor,
                  size: cfg.size,
                  isBoss: true,
                  isInvasion: true,
                  invasionBoxTier: tier,
                  spriteKind: cfg.spriteKind,
                  lastAttackAt: 0,
                  hitFlashUntil: 0,
                  frozenUntil: 0,
                  poisonUntil: 0,
                  burnUntil: 0,
                  armorBrokenUntil: 0,
                  facing: 0,
                  homeX: pos.x,
                  homeY: pos.y,
                });
              }
              sfx8Bit.playJewelDrop();
              addFloat(world.playerX, world.playerY - 36, '¡INVASIÓN DORADA!', '#facc15', 1.35);
              pushChat(
                'Invasión',
                'Sistema',
                `¡INVASIÓN DORADA en todos los mapas! En ${ZONES[world.zoneId].name} aparecieron ${cfg.mobName} con Cajas de Kundun +${cfg.tiers.join('/+')}.`
              );
            }

            if (wallNow >= nextWwInvasionAtRef.current) {
              wwWaveIdRef.current += 1;
              wwStartedAtRef.current = wallNow;
              nextWwInvasionAtRef.current = wallNow + WHITE_WIZARD_INTERVAL_MS;
              localStorage.setItem('mu8bit_next_ww_invasion_at', String(nextWwInvasionAtRef.current));

              world.monsters = world.monsters.filter((m) => m.invasionKind !== 'white_wizard');
              wwZoneWaveSpawnedRef.current[world.zoneId] = wwWaveIdRef.current;
              spawnWhiteWizardSquad(
                world.monsters,
                world.tiles,
                world.playerX,
                world.playerY,
                world.zoneId,
                curChar,
                wwWaveIdRef.current
              );
              sfx8Bit.playJewelDrop();
              enqueueGlobalNotice('El mago blanco y sus orcos han invadido', 5200);
              pushChat(
                'Invasión',
                'Sistema',
                `¡El mago blanco y sus orcos han invadido ${ZONES[world.zoneId].name}! (1 Mago Blanco BOSS + 6 Orcos con Espada + 6 Orcos Arqueros)`
              );
            }

            if (wallNow >= nextRabbitInvasionAtRef.current) {
              rabbitWaveIdRef.current += 1;
              rabbitStartedAtRef.current = wallNow;
              nextRabbitInvasionAtRef.current = wallNow + RABBIT_INVASION_INTERVAL_MS;
              const chosenZone =
                RABBIT_INVASION_ZONES[Math.floor(Math.random() * RABBIT_INVASION_ZONES.length)];
              rabbitTargetZoneRef.current = chosenZone;
              setRabbitZoneId(chosenZone);
              localStorage.setItem(
                'mu8bit_next_rabbit_invasion_at',
                String(nextRabbitInvasionAtRef.current)
              );
              localStorage.setItem('mu8bit_rabbit_zone', chosenZone);

              world.monsters = world.monsters.filter((m) => m.invasionKind !== 'golden_rabbit');
              if (world.zoneId === chosenZone) {
                rabbitZoneWaveSpawnedRef.current[chosenZone] = rabbitWaveIdRef.current;
                spawnGoldenRabbits(
                  world.monsters,
                  world.tiles,
                  world.playerX,
                  world.playerY,
                  chosenZone,
                  curChar,
                  rabbitWaveIdRef.current
                );
              }
              sfx8Bit.playJewelDrop();
              addFloat(
                world.playerX,
                world.playerY - 40,
                `¡CONEJOS EN ${ZONES[chosenZone].name.toUpperCase()}!`,
                '#fde047',
                1.3
              );
              enqueueGlobalNotice(
                `¡Invasión de ${RABBIT_INVASION_COUNT} Conejos Dorados en ${ZONES[chosenZone].name}!`,
                5400
              );
              pushChat(
                'Invasión',
                'Sistema',
                `¡Invasión de Conejos Dorados! Aparecieron ${RABBIT_INVASION_COUNT} conejos en ${ZONES[chosenZone].name} (3 joyas aleatorias c/u).`
              );
            }

            setInvasionCountdownSec(Math.max(0, Math.ceil((nextInvasionAtRef.current - wallNow) / 1000)));
            setActiveInvasionCount(
              world.monsters.filter(
                (m) =>
                  m.isInvasion &&
                  m.invasionKind !== 'white_wizard' &&
                  m.invasionKind !== 'golden_rabbit' &&
                  m.hp > 0
              ).length
            );
            setWwCountdownSec(Math.max(0, Math.ceil((nextWwInvasionAtRef.current - wallNow) / 1000)));
            setActiveWwCount(
              world.monsters.filter((m) => m.invasionKind === 'white_wizard' && m.hp > 0).length
            );
            setRabbitCountdownSec(
              Math.max(0, Math.ceil((nextRabbitInvasionAtRef.current - wallNow) / 1000))
            );
            setActiveRabbitCount(
              world.monsters.filter((m) => m.invasionKind === 'golden_rabbit' && m.hp > 0).length
            );

            // Global center-screen queue processor
            if (globalNoticeRef.current && wallNow >= globalNoticeRef.current.until) {
              const nextQueued = globalNoticeQueueRef.current.shift();
              if (nextQueued) {
                const activated = {
                  text: nextQueued.text,
                  until: wallNow + nextQueued.durationMs,
                };
                globalNoticeRef.current = activated;
                setGlobalNotice(activated);
              } else {
                globalNoticeRef.current = null;
                setGlobalNotice(null);
              }
            }

            // Golden Invasion minute-by-minute center-screen announcements (5 min active window)
            const invActiveUntil = invasionStartedAtRef.current + 5 * 60 * 1000;
            const isInvActive = wallNow < invActiveUntil;
            if (isInvActive) {
              const invMinsLeft = Math.max(1, Math.min(5, Math.ceil((invActiveUntil - wallNow) / 60000)));
              if (lastInvNoticeMinuteRef.current !== invMinsLeft) {
                lastInvNoticeMinuteRef.current = invMinsLeft;
                if (invMinsLeft === 5) {
                  enqueueGlobalNotice('Invasión Dorada iniciada! Termina en 5 minutos.', 5000);
                } else if (invMinsLeft === 1) {
                  enqueueGlobalNotice('Invasión Dorada activa! Termina en 1 minuto!', 5000);
                  pushChat('Invasión', 'Sistema', '¡Último aviso! La Invasión Dorada termina en 1 minuto.');
                } else {
                  enqueueGlobalNotice(`Invasión Dorada activa! Termina en ${invMinsLeft} minutos.`, 4800);
                  pushChat('Invasión', 'Sistema', `Invasión Dorada activa — termina en ${invMinsLeft} minutos.`);
                }
              }
            } else {
              if (wasInvActiveRef.current === true) {
                enqueueGlobalNotice('Invasión Dorada finalizada!', 4500);
                pushChat('Invasión', 'Sistema', 'La Invasión Dorada ha finalizado.');
              }
              lastInvNoticeMinuteRef.current = null;
            }
            wasInvActiveRef.current = isInvActive;
            setInvLive(
              isInvActive ||
                world.monsters.some(
                  (m) =>
                    m.isInvasion &&
                    m.invasionKind !== 'white_wizard' &&
                    m.invasionKind !== 'golden_rabbit' &&
                    m.hp > 0
                )
            );
            setInvLiveSec(isInvActive ? Math.max(0, Math.ceil((invActiveUntil - wallNow) / 1000)) : 0);

            // White Wizard & Orcs minute-by-minute notices
            const wwActiveUntil = wwStartedAtRef.current + WHITE_WIZARD_ACTIVE_WINDOW_MS;
            const isWwActive = wallNow < wwActiveUntil;
            if (isWwActive) {
              const wwMinsLeft = Math.max(1, Math.min(5, Math.ceil((wwActiveUntil - wallNow) / 60000)));
              if (lastWwNoticeMinuteRef.current !== wwMinsLeft) {
                lastWwNoticeMinuteRef.current = wwMinsLeft;
                if (wwMinsLeft === 5) {
                  enqueueGlobalNotice('El mago blanco y sus orcos han invadido', 5200);
                } else if (wwMinsLeft === 1) {
                  enqueueGlobalNotice('El mago blanco y sus orcos se retiran en 1 minuto!', 4800);
                } else {
                  enqueueGlobalNotice(
                    `El mago blanco y sus orcos han invadido! Termina en ${wwMinsLeft} min.`,
                    4500
                  );
                }
              }
            } else {
              if (wasWwActiveRef.current === true) {
                enqueueGlobalNotice('La invasión del Mago Blanco ha finalizado!', 4200);
                pushChat('Invasión', 'Sistema', 'La invasión del Mago Blanco y sus orcos ha finalizado.');
              }
              lastWwNoticeMinuteRef.current = null;
            }
            wasWwActiveRef.current = isWwActive;
            setWwLive(isWwActive || world.monsters.some((m) => m.invasionKind === 'white_wizard' && m.hp > 0));
            setWwLiveSec(isWwActive ? Math.max(0, Math.ceil((wwActiveUntil - wallNow) / 1000)) : 0);

            // Golden Rabbit Invasion minute-by-minute notices (5 min active window)
            const rabbitActiveUntil = rabbitStartedAtRef.current + RABBIT_INVASION_ACTIVE_WINDOW_MS;
            const isRabbitActive = wallNow < rabbitActiveUntil;
            const rabbitZoneName = ZONES[rabbitTargetZoneRef.current].name;
            if (isRabbitActive) {
              const rMinsLeft = Math.max(1, Math.min(5, Math.ceil((rabbitActiveUntil - wallNow) / 60000)));
              if (lastRabbitNoticeMinuteRef.current !== rMinsLeft) {
                lastRabbitNoticeMinuteRef.current = rMinsLeft;
                if (rMinsLeft === 5) {
                  enqueueGlobalNotice(
                    `¡Invasión de Conejos Dorados en ${rabbitZoneName}!`,
                    5200
                  );
                } else if (rMinsLeft === 1) {
                  enqueueGlobalNotice(
                    `¡Los Conejos Dorados de ${rabbitZoneName} huyen en 1 minuto!`,
                    4800
                  );
                } else {
                  enqueueGlobalNotice(
                    `Conejos Dorados en ${rabbitZoneName} — termina en ${rMinsLeft} min.`,
                    4400
                  );
                }
              }
            } else {
              if (wasRabbitActiveRef.current === true) {
                enqueueGlobalNotice('La invasión de Conejos Dorados ha finalizado!', 4200);
                pushChat('Invasión', 'Sistema', 'La invasión de Conejos Dorados ha finalizado.');
                world.monsters = world.monsters.filter((m) => m.invasionKind !== 'golden_rabbit');
              }
              lastRabbitNoticeMinuteRef.current = null;
            }
            wasRabbitActiveRef.current = isRabbitActive;
            setRabbitLive(
              isRabbitActive ||
                world.monsters.some((m) => m.invasionKind === 'golden_rabbit' && m.hp > 0)
            );
            setRabbitLiveSec(
              isRabbitActive ? Math.max(0, Math.ceil((rabbitActiveUntil - wallNow) / 1000)) : 0
            );

            const curBuffEntries = Object.entries(activeBuffsRef.current);
            if (curBuffEntries.some(([, b]) => b.until <= wallNow)) {
              const filtered: Record<string, ActiveBuffEntry> = {};
              for (const [k, b] of curBuffEntries) {
                if (b.until > wallNow) filtered[k] = b;
              }
              activeBuffsRef.current = filtered;
              setActiveBuffs(filtered);
            }

            // 15-Minute Blood Castle Event Scheduler + global minute-by-minute countdown (5,4,3,2,1)
            if (wallNow >= bcNextCycleAtRef.current) {
              bcOpenUntilRef.current = wallNow + BLOOD_CASTLE_OPEN_WINDOW_MS;
              bcNextCycleAtRef.current = wallNow + BLOOD_CASTLE_INTERVAL_MS;
              lastBcNoticeMinuteRef.current = null;
              localStorage.setItem('mu8bit_bc_open_until', String(bcOpenUntilRef.current));
              localStorage.setItem('mu8bit_bc_next_at', String(bcNextCycleAtRef.current));
              sfx8Bit.playJewelDrop();
              addFloat(world.playerX, world.playerY - 40, '¡BLOOD CASTLE ABIERTO!', '#fb7185', 1.3);
              pushChat(
                'Blood Castle',
                'Sistema',
                '¡BLOOD CASTLE ABIERTO por 5 minutos! Crea tu Capa de Invisibilidad en el Chaos Goblin y entra desde Eventos o el Mapa.'
              );
            }
            const isBcNowOpen = wallNow < bcOpenUntilRef.current;
            if (isBcNowOpen) {
              const bcMinsLeft = Math.max(1, Math.min(5, Math.ceil((bcOpenUntilRef.current - wallNow) / 60000)));
              if (lastBcNoticeMinuteRef.current !== bcMinsLeft) {
                lastBcNoticeMinuteRef.current = bcMinsLeft;
                const noticeText =
                  bcMinsLeft === 5
                    ? 'Blood Castle abierto! Blood Castle cierra en 5 minutos.'
                    : bcMinsLeft === 1
                    ? 'Blood Castle cierra en 1 minuto!'
                    : `Blood Castle cierra en ${bcMinsLeft} minutos.`;
                enqueueGlobalNotice(noticeText, 5200);
                pushChat('Blood Castle', 'Mundo', noticeText);
              }
            } else {
              if (wasBcOpenRef.current === true) {
                enqueueGlobalNotice('Blood Castle ha cerrado!', 4500);
                pushChat('Blood Castle', 'Mundo', 'Blood Castle ha cerrado.');
              }
              lastBcNoticeMinuteRef.current = null;
            }
            wasBcOpenRef.current = isBcNowOpen;

            setBcOpen(isBcNowOpen);
            setBcTimerSec(
              Math.max(0, Math.ceil(((isBcNowOpen ? bcOpenUntilRef.current : bcNextCycleAtRef.current) - wallNow) / 1000))
            );

            // Continuous Blood Castle Orc Swarm reinforcements along the 100-arch bridge
            if (
              world.zoneId === 'blood_castle' &&
              world.dungeonRun &&
              !world.dungeonRun.completed &&
              !world.dungeonRun.failed &&
              world.dungeonRun.bcStage === 1 &&
              (world.dungeonRun.bcPreStartSec || 0) <= 0
            ) {
              const bGoal = world.dungeonRun.bcBridgeGoal || BLOOD_CASTLE_BRIDGE_KILL_GOAL;
              const bKills = world.dungeonRun.bcBridgeKills || 0;
              const remQuota = Math.max(0, bGoal - bKills);
              let aliveBridge = 0;
              for (const m of world.monsters) {
                if (m.bcPhase === 'bridge' && m.hp > 0) aliveBridge += 1;
              }
              // Prune dead bridge corpses so 300+ kills stays smoothly at 60 FPS
              if (world.monsters.length > 140) {
                world.monsters = world.monsters.filter((m) => !(m.bcPhase === 'bridge' && m.hp <= 0));
              }
              const targetAlive = Math.min(72, remQuota);
              if (aliveBridge < targetAlive) {
                const toSpawn = Math.min(10, targetAlive - aliveBridge);
                const pCol = Math.floor(world.playerX / TILE_SIZE);
                const scale = Math.max(1, curChar.level / 38 + ((world.dungeonRun.floor || 1) - 1) * 0.35);
                for (let s = 0; s < toSpawn; s++) {
                  const minC = Math.max(BLOOD_CASTLE_BRIDGE_START_COL + 1, pCol - 4);
                  const maxC = Math.min(BLOOD_CASTLE_GATE_COL - 2, pCol + 14);
                  const sc = minC + Math.random() * Math.max(2, maxC - minC);
                  const sr =
                    BLOOD_CASTLE_BRIDGE_ROW_TOP +
                    0.75 +
                    Math.random() * (BLOOD_CASTLE_BRIDGE_ROW_BOT - BLOOD_CASTLE_BRIDGE_ROW_TOP - 1.5);
                  const isArcher = Math.random() < 0.45;
                  world.monsters.push(
                    createBloodCastleOrc(
                      sc * TILE_SIZE,
                      sr * TILE_SIZE,
                      scale,
                      isArcher,
                      Math.random() < 0.06,
                      false
                    )
                  );
                }
              }
            }

            if (
              world.zoneId === 'blood_castle' &&
              world.dungeonRun &&
              !world.dungeonRun.completed &&
              !world.dungeonRun.failed &&
              (world.dungeonRun.bcPreStartSec || 0) > 0
            ) {
              const nextPreSec = Math.max(0, (world.dungeonRun.bcPreStartSec || 0) - 1);
              world.dungeonRun.bcPreStartSec = nextPreSec;
              if (nextPreSec > 0) {
                world.dungeonRun.objectiveLabel = `Blood Castle comenzará en ${nextPreSec} ${
                  nextPreSec === 1 ? 'segundo' : 'segundos'
                }`;
                // Play crow sound every 10 seconds during the 30-second countdown (30s on entry, 20s, 10s)
                if (nextPreSec === 20 || nextPreSec === 10) {
                  sfx8Bit.playCrow();
                }
              } else {
                const bGoal = world.dungeonRun.bcBridgeGoal || BLOOD_CASTLE_BRIDGE_KILL_GOAL;
                world.dungeonRun.objectiveLabel = `Fase 1/5: Mata Orcos (${world.dungeonRun.bcBridgeKills || 0}/${bGoal})`;
                sfx8Bit.stopCrow();
                sfx8Bit.playBloodCastleStart();
                enqueueGlobalNotice('¡Blood Castle ha comenzado!', 3200);
                pushChat(
                  'Blood Castle',
                  'Sistema',
                  `¡Blood Castle ha comenzado! Cruza el puente y derrota a los ${bGoal} Orcos.`
                );
              }
              setDungeonRun({ ...world.dungeonRun });
            } else if (world.dungeonRun && world.dungeonRun.timeRemainingSec !== undefined && !world.dungeonRun.completed && !world.dungeonRun.failed) {
              world.dungeonRun.timeRemainingSec = Math.max(0, world.dungeonRun.timeRemainingSec - 1);
              if (world.dungeonRun.timeRemainingSec === 0) {
                world.dungeonRun.failed = true;
                if (world.zoneId === 'blood_castle') {
                  sfx8Bit.stopBloodCastleAudio();
                }
                pushChat('Sistema', 'Sistema', 'Se acabó el tiempo del evento. Vuelve a intentarlo desde el Mapa.');
              }
              if (
                world.zoneId === 'devil_square' &&
                !world.dungeonRun.completed &&
                !world.dungeonRun.failed &&
                (world.dungeonRun.dsWaveCountdownSec || 0) > 0
              ) {
                const nextSec = Math.max(0, (world.dungeonRun.dsWaveCountdownSec || 0) - 1);
                world.dungeonRun.dsWaveCountdownSec = nextSec;
                const nextWave = (world.dungeonRun.dsWave || 1) + 1;
                const maxWaves = world.dungeonRun.dsMaxWaves || 5;
                if (nextSec > 0) {
                  world.dungeonRun.objectiveLabel = `¡Siguiente oleada (${nextWave}/${maxWaves}) en ${nextSec}s!`;
                  setGlobalNotice({
                    text: `¡Devil Square! Oleada ${nextWave}/${maxWaves} comienza en ${nextSec}s`,
                    until: wallNow + 1400,
                  });
                } else {
                  const spawned = spawnDevilSquareWave(
                    world.tiles,
                    40 * TILE_SIZE,
                    28 * TILE_SIZE,
                    nextWave,
                    curChar.level,
                    curChar.resets
                  );
                  world.monsters = spawned;
                  world.dungeonRun.dsWave = nextWave;
                  world.dungeonRun.dsWaveRemaining = spawned.length;
                  world.dungeonRun.dsWaveTotal = spawned.length;
                  world.dungeonRun.progress = 0;
                  world.dungeonRun.goal = spawned.length;
                  world.dungeonRun.objectiveLabel =
                    nextWave === maxWaves
                      ? `¡OLEADA FINAL ${nextWave}/${maxWaves}! Élites, Dorados y Kundun`
                      : `Oleada ${nextWave}/${maxWaves}: Derrota a la horda (${spawned.length} enemigos)`;
                  sfx8Bit.playChaosSuccess();
                  enqueueGlobalNotice(
                    nextWave === maxWaves
                      ? '¡OLEADA FINAL! Élites, Dragones Dorados y Kundun han invadido Devil Square!'
                      : `¡Devil Square Oleada ${nextWave}/${maxWaves} ha comenzado! (${spawned.length} enemigos)`,
                    4800
                  );
                  pushChat(
                    'Devil Square',
                    'Sistema',
                    nextWave === maxWaves
                      ? `¡OLEADA FINAL (${spawned.length} enemigos): Élites escalados, 4 Dragones Dorados e Ilusión de Kundun!`
                      : `¡Oleada ${nextWave}/${maxWaves} iniciada con ${spawned.length} enemigos más fuertes!`
                  );
                }
              }
              setDungeonRun({ ...world.dungeonRun });
            }
          }

          // Cleanup expired VFX, Floats & Ground Loot (disappears after 1 minute)
          world.loot = world.loot.filter((d) => now - d.createdAt < 60_000);
          world.vfx = world.vfx.filter((v) => now - v.createdAt < v.duration);
          world.floats = world.floats.filter((f) => now - f.createdAt < f.duration);
          for (const f of world.floats) {
            f.y += f.vy * dt;
          }

          // ================= RENDER 8-BIT WORLD =================
          const zDef = ZONES[world.zoneId];
          const mapRows = world.tiles.length || MAP_ROWS;
          const mapCols = world.tiles[0]?.length || MAP_COLS;
          const worldPxW = mapCols * TILE_SIZE;
          const worldPxH = mapRows * TILE_SIZE;
          const shakeX = world.shakeUntil > now ? (Math.random() - 0.5) * 6 : 0;
          const shakeY = world.shakeUntil > now ? (Math.random() - 0.5) * 6 : 0;
          const rawCamX = world.playerX - canvas.width / 2;
          const rawCamY = world.playerY - canvas.height / 2;
          const clampedCamX =
            worldPxW > canvas.width
              ? Math.max(0, Math.min(worldPxW - canvas.width, rawCamX))
              : (worldPxW - canvas.width) / 2;
          const clampedCamY =
            worldPxH > canvas.height
              ? Math.max(0, Math.min(worldPxH - canvas.height, rawCamY))
              : (worldPxH - canvas.height) / 2;
          const camX = Math.round(clampedCamX + shakeX);
          const camY = Math.round(clampedCamY + shakeY);

          ctx.fillStyle = '#07070b';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          ctx.save();
          ctx.translate(-camX, -camY);

          // Visible tile bounds (dynamic for 112x78 dungeons and 80x56 open maps)
          const startC = Math.max(0, Math.floor(camX / TILE_SIZE));
          const endC = Math.min(mapCols - 1, Math.ceil((camX + canvas.width) / TILE_SIZE));
          const startR = Math.max(0, Math.floor(camY / TILE_SIZE));
          const endR = Math.min(mapRows - 1, Math.ceil((camY + canvas.height) / TILE_SIZE));

          const isBloodCastle = world.zoneId === 'blood_castle';
          if (isBloodCastle) {
            ctx.fillStyle = '#020204';
            ctx.fillRect(camX, camY, canvas.width, canvas.height);

            const bcCanvas = getBloodCastlePixelBg(worldPxW, worldPxH);
            if (bcCanvas) {
              const prevSmooth = ctx.imageSmoothingEnabled;
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(bcCanvas, 0, 0, worldPxW, worldPxH);
              ctx.imageSmoothingEnabled = prevSmooth;
            }

            drawBloodCastleAnimatedLights(
              ctx,
              worldPxW,
              worldPxH,
              camX,
              camY,
              canvas.width,
              canvas.height,
              now
            );

            const topY = BLOOD_CASTLE_BRIDGE_ROW_TOP * TILE_SIZE;
            const botY = (BLOOD_CASTLE_BRIDGE_ROW_BOT + 1) * TILE_SIZE;
            const spanH = botY - topY;

            // Glowing blood seal barrier across the bridge entrance during 30s pre-event countdown
            if ((world.dungeonRun?.bcPreStartSec || 0) > 0) {
              const bx = BLOOD_CASTLE_BRIDGE_START_COL * TILE_SIZE;
              const pulse = 0.42 + Math.sin(now * 0.008) * 0.2;
              ctx.fillStyle = `rgba(225, 29, 72, ${pulse})`;
              ctx.fillRect(bx - 5, topY, 10, spanH);
              ctx.strokeStyle = '#fde68a';
              ctx.lineWidth = 2;
              ctx.strokeRect(bx - 5, topY, 10, spanH);
              ctx.font = 'bold 10px monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = 'rgba(0,0,0,0.78)';
              ctx.fillRect(bx - 42, topY - 20, 84, 15);
              ctx.fillStyle = '#fde68a';
              ctx.fillText(`INICIA ${world.dungeonRun?.bcPreStartSec}s`, bx, topY - 9);
            }

            // Glowing blood seal barrier across the Castle Gate opening until 400 Orcs are defeated
            if ((world.dungeonRun?.bcStage || 1) < 2) {
              const gx = BLOOD_CASTLE_GATE_COL * TILE_SIZE;
              const pulse = 0.45 + Math.sin(now * 0.01) * 0.2;
              ctx.fillStyle = `rgba(225, 29, 72, ${pulse})`;
              ctx.fillRect(gx - 6, topY, 12, spanH);
              ctx.strokeStyle = '#fda4af';
              ctx.lineWidth = 2;
              ctx.strokeRect(gx - 6, topY, 12, spanH);
            }
          } else {
            const lorenciaPack = world.zoneId === 'lorencia' ? getLorenciaTilePack() : null;
            const deviasPack = world.zoneId === 'devias' ? getDeviasTilePack() : null;
            const noriaPack = world.zoneId === 'noria' ? getNoriaTilePack() : null;
            const atlansPack = world.zoneId === 'atlans' ? getAtlansTilePack() : null;
            const activePack =
              lorenciaPack && lorenciaPack.ready
                ? {
                    groundGrid: lorenciaPack.grassGrid,
                    cobbleGrid: lorenciaPack.cobbleGrid,
                    wallTile: lorenciaPack.wallTile,
                    treeProp: lorenciaPack.treeProp,
                    fountainProp: lorenciaPack.fountainProp,
                    chestProp: lorenciaPack.chestProp,
                    shadowColor: 'rgba(8, 12, 8, 0.36)',
                    shrineGlow: 'rgba(14, 165, 233, 0.18)',
                    sparkleColor: '#e0f2fe',
                  }
                : deviasPack && deviasPack.ready
                ? {
                    groundGrid: deviasPack.groundGrid,
                    cobbleGrid: deviasPack.cobbleGrid,
                    wallTile: deviasPack.wallTile,
                    treeProp: deviasPack.treeProp,
                    fountainProp: deviasPack.fountainProp,
                    chestProp: deviasPack.chestProp,
                    shadowColor: 'rgba(15, 35, 65, 0.30)',
                    shrineGlow: 'rgba(56, 189, 248, 0.24)',
                    sparkleColor: '#ffffff',
                  }
                : noriaPack && noriaPack.ready
                ? {
                    groundGrid: noriaPack.groundGrid,
                    cobbleGrid: noriaPack.cobbleGrid,
                    wallTile: noriaPack.wallTile,
                    treeProp: noriaPack.treeProp,
                    fountainProp: noriaPack.fountainProp,
                    chestProp: noriaPack.chestProp,
                    shadowColor: 'rgba(6, 28, 14, 0.34)',
                    shrineGlow: 'rgba(52, 211, 153, 0.24)',
                    sparkleColor: '#d1fae5',
                  }
                : atlansPack && atlansPack.ready
                ? {
                    groundGrid: atlansPack.groundGrid,
                    cobbleGrid: atlansPack.cobbleGrid,
                    wallTile: atlansPack.wallTile,
                    treeProp: atlansPack.treeProp,
                    fountainProp: atlansPack.fountainProp,
                    chestProp: atlansPack.chestProp,
                    shadowColor: 'rgba(4, 24, 40, 0.42)',
                    shrineGlow: 'rgba(34, 211, 238, 0.28)',
                    sparkleColor: '#cffafe',
                  }
                : null;
            const hasSafeNeighbor = (rr: number, cc: number): boolean => {
              for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                  if (dr === 0 && dc === 0) continue;
                  if (world.tiles[rr + dr]?.[cc + dc] === 2) return true;
                }
              }
              return false;
            };

            for (let r = startR; r <= endR; r++) {
              for (let c = startC; c <= endC; c++) {
                const t = world.tiles[r][c];
                const tx = c * TILE_SIZE;
                const ty = r * TILE_SIZE;
                const checker = (r + c) % 2 === 0;
                const macroIdx = (r % 3) * 3 + (c % 3);

                if (t === 1) {
                  if (activePack) {
                    if (hasSafeNeighbor(r, c) && activePack.wallTile) {
                      // Stone fortress rampart wall bordering the safe plaza
                      ctx.drawImage(activePack.wallTile, tx, ty, TILE_SIZE, TILE_SIZE);
                      ctx.fillStyle = 'rgba(0,0,0,0.34)';
                      ctx.fillRect(tx, ty + TILE_SIZE - 5, TILE_SIZE, 5);
                    } else {
                      // Biome tree canopy (oak in Lorencia, snow-covered pine in Devias) over seamless ground
                      const gTile = activePack.groundGrid[macroIdx];
                      if (gTile) ctx.drawImage(gTile, tx, ty, TILE_SIZE, TILE_SIZE);
                      ctx.fillStyle = activePack.shadowColor;
                      ctx.beginPath();
                      ctx.ellipse(tx + TILE_SIZE / 2, ty + TILE_SIZE - 7, 15, 7, 0, 0, Math.PI * 2);
                      ctx.fill();
                      if (activePack.treeProp) {
                        const flipTree = ((r * 7 + c * 13) & 1) === 1;
                        if (flipTree) {
                          ctx.save();
                          ctx.translate(tx + TILE_SIZE / 2, ty + TILE_SIZE / 2 - 4);
                          ctx.scale(-1, 1);
                          ctx.drawImage(activePack.treeProp, -23, -23, 46, 46);
                          ctx.restore();
                        } else {
                          ctx.drawImage(activePack.treeProp, tx - 5, ty - 9, 46, 46);
                        }
                      }
                    }
                  } else if (world.zoneId === 'noria') {
                    // Lush ancient forest tree / elven hedge wall
                    ctx.fillStyle = '#18331e';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#3b2818';
                    ctx.fillRect(tx + 12, ty + 20, 12, 14);
                    ctx.fillStyle = checker ? '#1f5e34' : '#266b3c';
                    ctx.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 12);
                    ctx.fillStyle = '#4ade80';
                    ctx.fillRect(tx + 6, ty + 4, 8, 5);
                    ctx.fillRect(tx + 22, ty + 8, 6, 4);
                    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
                    ctx.fillRect(tx + 14, ty + 14, 3, 3);
                  } else if (world.zoneId === 'atlans') {
                    // Atlantean coral & sunken temple pillar wall
                    ctx.fillStyle = '#0c4a6e';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = checker ? '#155e75' : '#0e7490';
                    ctx.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 8);
                    ctx.fillStyle = '#22d3ee';
                    ctx.fillRect(tx + 5, ty + 4, TILE_SIZE - 10, 3);
                    ctx.fillStyle = (r + c) % 3 === 0 ? '#f472b6' : '#67e8f9';
                    ctx.fillRect(tx + 8, ty + 14, 5, 6);
                    ctx.fillRect(tx + 22, ty + 18, 4, 5);
                    ctx.fillStyle = 'rgba(0,0,0,0.38)';
                    ctx.fillRect(tx, ty + TILE_SIZE - 6, TILE_SIZE, 6);
                  } else if (world.zoneId === 'tarkan') {
                    // Tarkan layered desert sandstone mesa wall
                    ctx.fillStyle = '#5c2f14';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = checker ? '#9a4d21' : '#85401a';
                    ctx.fillRect(tx + 1, ty + 2, TILE_SIZE - 2, TILE_SIZE - 10);
                    ctx.fillStyle = '#d97706';
                    ctx.fillRect(tx + 3, ty + 3, TILE_SIZE - 6, 5);
                    ctx.fillStyle = '#fde68a';
                    ctx.fillRect(tx + 6, ty + 4, 10, 2);
                    ctx.fillStyle = 'rgba(0,0,0,0.42)';
                    ctx.fillRect(tx, ty + TILE_SIZE - 7, TILE_SIZE, 7);
                  } else {
                    ctx.fillStyle = zDef.wallColor;
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = 'rgba(0,0,0,0.35)';
                    ctx.fillRect(tx, ty + TILE_SIZE - 6, TILE_SIZE, 6);
                    ctx.fillStyle = 'rgba(255,255,255,0.08)';
                    ctx.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, 4);
                  }
                } else if (t === 2) {
                  // Safe Zone Cobblestone (biome-themed for Lorencia, Devias, Noria, Atlans, Tarkan)
                  if (activePack) {
                    const cTile = activePack.cobbleGrid[macroIdx];
                    if (cTile) ctx.drawImage(cTile, tx, ty, TILE_SIZE, TILE_SIZE);
                    // Subtle carved plaza edge lip where stone meets open terrain
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
                    if (world.tiles[r - 1]?.[c] === 0) ctx.fillRect(tx, ty, TILE_SIZE, 3);
                    if (world.tiles[r + 1]?.[c] === 0) ctx.fillRect(tx, ty + TILE_SIZE - 3, TILE_SIZE, 3);
                    if (world.tiles[r]?.[c - 1] === 0) ctx.fillRect(tx, ty, 3, TILE_SIZE);
                    if (world.tiles[r]?.[c + 1] === 0) ctx.fillRect(tx + TILE_SIZE - 3, ty, 3, TILE_SIZE);
                  } else if (world.zoneId === 'noria') {
                    ctx.fillStyle = checker ? '#2d4638' : '#263c30';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = 'rgba(110, 231, 183, 0.16)';
                    ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
                  } else if (world.zoneId === 'atlans') {
                    ctx.fillStyle = checker ? '#164e63' : '#114154';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = 'rgba(103, 232, 249, 0.24)';
                    ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
                  } else if (world.zoneId === 'tarkan') {
                    ctx.fillStyle = checker ? '#6b4423' : '#5e3a1d';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = 'rgba(253, 224, 71, 0.18)';
                    ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
                  } else {
                    ctx.fillStyle = checker ? '#36323c' : '#2f2b35';
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
                    ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
                  }
                } else {
                  if (activePack) {
                    const gTile = activePack.groundGrid[macroIdx];
                    if (gTile) ctx.drawImage(gTile, tx, ty, TILE_SIZE, TILE_SIZE);
                  } else {
                    ctx.fillStyle = checker ? zDef.floorColor : zDef.floorAltColor;
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    if (world.zoneId === 'noria' && (r * 7 + c * 13) % 19 === 0) {
                      // Delicate wildflowers & glowing moss motes
                      ctx.fillStyle = (r + c) % 4 === 0 ? 'rgba(167, 243, 208, 0.35)' : 'rgba(253, 224, 71, 0.32)';
                      ctx.fillRect(tx + 8, ty + 14, 3, 3);
                      ctx.fillRect(tx + 22, ty + 24, 2, 2);
                    } else if (world.zoneId === 'atlans' && (r * 11 + c * 17) % 17 === 0) {
                      // Underwater caustic ripples & tiny glowing shells/bubbles
                      ctx.fillStyle = 'rgba(103, 232, 249, 0.28)';
                      ctx.fillRect(tx + 6, ty + 10, 10, 2);
                      ctx.fillRect(tx + 20, ty + 22, 3, 3);
                    } else if (world.zoneId === 'tarkan' && (r * 13 + c * 7) % 15 === 0) {
                      // Desert wind-swept sand ridges & bleached pebbles
                      ctx.fillStyle = (r + c) % 3 === 0 ? 'rgba(253, 230, 138, 0.2)' : 'rgba(120, 53, 15, 0.32)';
                      ctx.fillRect(tx + 5, ty + 16, 12, 2);
                      ctx.fillRect(tx + 22, ty + 9, 4, 3);
                    }
                  }
                  if (t === 3) {
                    // Trap
                    ctx.fillStyle = '#14532d';
                    ctx.fillRect(tx + 6, ty + 6, TILE_SIZE - 12, TILE_SIZE - 12);
                    ctx.fillStyle = '#4ade80';
                    ctx.fillRect(tx + 12, ty + 12, 4, 4);
                    ctx.fillRect(tx + 20, ty + 20, 4, 4);
                  } else if (t === 4) {
                    // Healing Fountain Shrine
                    if (activePack && activePack.fountainProp) {
                      const cTile = activePack.cobbleGrid[macroIdx];
                      if (cTile) ctx.drawImage(cTile, tx, ty, TILE_SIZE, TILE_SIZE);
                      ctx.fillStyle = activePack.shrineGlow;
                      ctx.beginPath();
                      ctx.arc(tx + TILE_SIZE / 2, ty + TILE_SIZE / 2, 22, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.drawImage(activePack.fountainProp, tx - 2, ty - 2, 40, 40);
                      const sparkle = Math.sin(now * 0.007 + r + c) > 0.2;
                      if (sparkle) {
                        ctx.fillStyle = activePack.sparkleColor;
                        ctx.fillRect(tx + 14, ty + 14, 2, 2);
                        ctx.fillRect(tx + 22, ty + 20, 2, 2);
                      }
                    } else {
                      ctx.fillStyle =
                        world.zoneId === 'noria'
                          ? '#0f766e'
                          : world.zoneId === 'atlans'
                          ? '#0284c7'
                          : world.zoneId === 'tarkan'
                          ? '#0e7490'
                          : '#0369a1';
                      ctx.fillRect(tx + 4, ty + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                      ctx.fillStyle =
                        world.zoneId === 'noria'
                          ? '#5eead4'
                          : world.zoneId === 'atlans'
                          ? '#a5f3fc'
                          : world.zoneId === 'tarkan'
                          ? '#22d3ee'
                          : '#38bdf8';
                      ctx.fillRect(tx + 10, ty + 10, TILE_SIZE - 20, TILE_SIZE - 20);
                    }
                  } else if (t === 5) {
                    // Treasure Chest
                    if (activePack && activePack.chestProp) {
                      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                      ctx.beginPath();
                      ctx.ellipse(tx + TILE_SIZE / 2, ty + TILE_SIZE - 6, 12, 5, 0, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.drawImage(activePack.chestProp, tx + 3, ty + 2, 30, 30);
                    } else {
                      ctx.fillStyle = '#78350f';
                      ctx.fillRect(tx + 7, ty + 9, TILE_SIZE - 14, TILE_SIZE - 16);
                      ctx.fillStyle = '#facc15';
                      ctx.fillRect(tx + 7, ty + 15, TILE_SIZE - 14, 4);
                    }
                  }
                }
              }
            }
          }

          // Click-to-move & Auto-Navigation Path Markers
          if (world.autoPath.length > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(world.playerX, world.playerY);
            for (const pt of world.autoPath) {
              ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            const dest = world.autoPath[world.autoPath.length - 1];
            const pulse = (now % 900) / 900;
            ctx.strokeStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(dest.x, dest.y, 8 + pulse * 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          if (world.moveTarget) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.strokeRect(world.moveTarget.x - 6, world.moveTarget.y - 6, 12, 12);
          }

          const activeQ = curChar.activeQuests || {};
          const completedQ = curChar.completedQuests || [];
          const questBlink = Math.sin(now * 0.012) > -0.2;
          const questPulse = (now % 900) / 900;

          // Loot Drops (+ Blinking Green Circle if item matches an active search quest)
          for (const drop of world.loot) {
            if (isQuestTargetLoot(drop, activeQ, completedQ, curChar.inventory, curChar.questItems)) {
              ctx.save();
              ctx.strokeStyle = questBlink ? '#4ade80' : '#15803d';
              ctx.lineWidth = questBlink ? 2.5 : 1.5;
              ctx.globalAlpha = questBlink ? 0.95 : 0.4;
              ctx.beginPath();
              ctx.arc(drop.x, drop.y, 12 + questPulse * 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            drawLootDrop(ctx, drop, now);
          }

          // NPCs with Quest markers (! / ?) + Blinking Green Circle when active quest ready to turn in
          for (const npc of world.npcs) {
            let marker: '!' | '?' | null = null;
            const npcQuests = QUESTS.filter((q) => q.npcId === npc.id);
            for (const q of npcQuests) {
              if (completedQ.includes(q.id)) continue;
              const isReadyNpc =
                q.id in activeQ &&
                (q.objectiveType === 'deliver_race_item'
                  ? Boolean(findMatchingRaceQuestItem(curChar.inventory, q))
                  : q.objectiveType === 'collect_quest_item'
                  ? isCollectQuestComplete(curChar.questItems, q)
                  : activeQ[q.id] >= q.goal);
              if (isReadyNpc) {
                marker = '?';
                break;
              }
              const prereqOk = !q.requiresQuestId || completedQ.includes(q.requiresQuestId);
              if (!(q.id in activeQ) && curChar.level >= q.minLevel && prereqOk) {
                marker = '!';
              }
            }
            if (isQuestTurnInNpc(npc.id, activeQ, completedQ, curChar.inventory, curChar.questItems)) {
              ctx.save();
              ctx.strokeStyle = questBlink ? '#4ade80' : '#15803d';
              ctx.lineWidth = questBlink ? 2.5 : 1.5;
              ctx.globalAlpha = questBlink ? 0.92 : 0.4;
              ctx.beginPath();
              ctx.ellipse(npc.x, npc.y + 10, 18 + questPulse * 5, 10 + questPulse * 3, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            const charlyBubble =
              npc.id === 'npc_charlym3n'
                ? CHARLY_JOKES[Math.floor(now / 4500) % CHARLY_JOKES.length]
                : null;
            drawNpcPixelSprite(ctx, npc, now, marker, charlyBubble);
          }

          // Other Adventurers
          for (const oth of world.others) {
            drawOtherAdventurer(ctx, oth, now, pvpEnabledRef.current);
          }

          // Monsters + Blinking Green Quest Target Circle (strictly active quests)
          for (const mob of world.monsters) {
            if (mob.hp > 0) {
              if (
                isQuestTargetMonster(
                  mob,
                  world.zoneId,
                  activeQ,
                  completedQ,
                  curChar.inventory,
                  curChar.questItems
                )
              ) {
                ctx.save();
                ctx.strokeStyle = questBlink ? '#4ade80' : '#15803d';
                ctx.lineWidth = questBlink ? 2.5 : 1.5;
                ctx.globalAlpha = questBlink ? 0.92 : 0.4;
                ctx.beginPath();
                ctx.ellipse(
                  mob.x,
                  mob.y + 8,
                  mob.size + 6 + questPulse * 5,
                  (mob.size + 6 + questPulse * 5) * 0.55,
                  0,
                  0,
                  Math.PI * 2
                );
                ctx.stroke();
                ctx.restore();
              }
              drawMonsterPixelSprite(ctx, mob, now, mob.uid === world.targetMobUid);
            } else if (
              (mob.spriteKind === 'ice_queen' && mob.deadAt && now - mob.deadAt < 2400) ||
              (mob.spriteKind === 'spider' && mob.deadAt && now - mob.deadAt < 1150) ||
              (mob.spriteKind === 'yeti' &&
                mob.templateId !== 'forest_monster' &&
                mob.deadAt &&
                now - mob.deadAt < 1200) ||
              (mob.spriteKind === 'goblin' && mob.deadAt && now - mob.deadAt < 1200) ||
              (mob.spriteKind === 'skeleton' && mob.deadAt && now - mob.deadAt < 1400) ||
              (mob.spriteKind === 'ghost' && mob.deadAt && now - mob.deadAt < 1150) ||
              (mob.spriteKind === 'cyclops' && mob.deadAt && now - mob.deadAt < 1100) ||
              (mob.spriteKind === 'lich' && mob.deadAt && now - mob.deadAt < 1150) ||
              (mob.spriteKind === 'hound' && mob.deadAt && now - mob.deadAt < 950) ||
              (mob.spriteKind === 'statue' && mob.deadAt && now - mob.deadAt < 1750)
            ) {
              drawMonsterPixelSprite(ctx, mob, now, false);
            }
          }

          // Player Hero Sprite (with 9-frame death animation, wings, +7/+9/+11/+13 glow, PK aura, and Dark Raven!)
          const weaponLv = curChar.equipped.weapon?.level || 0;
          const armorLv = curChar.equipped.armor?.level || 0;
          const maxGearLv = Math.max(weaponLv, armorLv);
          const deathProgress =
            isDying && world.deathStartedAt !== null
              ? Math.min(1, Math.max(0, (now - world.deathStartedAt) / 1450))
              : undefined;

          drawHeroPixelSprite(ctx, {
            x: world.playerX,
            y: world.playerY,
            classId: curChar.classId,
            armorTint: curChar.appearance.armorTint,
            hairTint: curChar.appearance.hairTint,
            hasWings: Boolean(curChar.equipped.wings),
            wingColor: curChar.equipped.wings?.iconColor,
            wingTier: curChar.equipped.wings?.wingTier,
            gearLevel: maxGearLv,
            walkPhase: world.walkPhase,
            attackAnim: world.attackAnim,
            actionKind: world.attackKind,
            isMoving: world.isMoving,
            specialAuraActive: Boolean((activeBuffsRef.current['special_aura']?.until || 0) > Date.now()),
            elfBuffActive: Boolean((activeBuffsRef.current['elf_soldier']?.until || 0) > Date.now()),
            manaShieldActive: Boolean((activeBuffsRef.current['dw_soul_barrier']?.until || 0) > Date.now()),
            facing: world.facing,
            name: `${curChar.name} [Nv.${curChar.level}]`,
            isSelf: true,
            hasRaven:
              curChar.classId === 'dl' &&
              (!curChar.equipped.pet || curChar.equipped.pet.ravenDmgBonus !== undefined),
            hasHorse: curChar.classId === 'dl' && Boolean(curChar.equipped.horse),
            horseColor: curChar.equipped.horse?.iconColor,
            pkLevel: curChar.pkLevel || 0,
            deathProgress,
            time: now,
          });

          // Green Quest Objective Directional Arrow above hero's head (ONLY for active quests)
          if (!isDying) {
            let arrowTarget: { x: number; y: number; color: string } | null = null;

            // 1. Active quest ready to turn in on this map -> green arrow to quest NPC
            for (const q of QUESTS) {
              const prog = activeQ[q.id];
              const isReady =
                prog !== undefined &&
                !completedQ.includes(q.id) &&
                (q.objectiveType === 'deliver_race_item'
                  ? Boolean(findMatchingRaceQuestItem(curChar.inventory, q))
                  : q.objectiveType === 'collect_quest_item'
                  ? isCollectQuestComplete(curChar.questItems, q)
                  : prog >= q.goal);
              if (isReady) {
                const npc = world.npcs.find((n) => n.id === q.npcId);
                if (npc) {
                  arrowTarget = { x: npc.x, y: npc.y, color: '#22c55e' };
                  break;
                }
              }
            }

            // 2. Active in-progress quest target (monster to kill or item/objective to seek)
            if (!arrowTarget) {
              for (const q of QUESTS) {
                const prog = activeQ[q.id];
                if (prog === undefined || completedQ.includes(q.id)) continue;

                if (q.objectiveType === 'kill_monsters' && prog < q.goal) {
                  let bestMob: MonsterEntity | null = null;
                  let bestD = Infinity;
                  for (const m of world.monsters) {
                    if (m.hp <= 0) continue;
                    const matches = !q.targetTemplateIds || q.targetTemplateIds.includes(m.templateId);
                    if (!matches) continue;
                    const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
                    if (d < bestD) {
                      bestD = d;
                      bestMob = m;
                    }
                  }
                  if (bestMob) {
                    arrowTarget = { x: bestMob.x, y: bestMob.y, color: '#22c55e' };
                    break;
                  }
                } else if (
                  (q.objectiveType === 'clear_dungeon' || q.objectiveType === 'clear_event') &&
                  prog < q.goal &&
                  ZONES[world.zoneId].isDynamicDungeon &&
                  isZoneMatchingQuest(world.zoneId, q)
                ) {
                  let bestMob: MonsterEntity | null = null;
                  let bestD = Infinity;
                  for (const m of world.monsters) {
                    if (m.hp <= 0) continue;
                    const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
                    if (d < bestD) {
                      bestD = d;
                      bestMob = m;
                    }
                  }
                  if (bestMob) {
                    arrowTarget = { x: bestMob.x, y: bestMob.y, color: '#22c55e' };
                    break;
                  }
                } else if (
                  q.objectiveType === 'deliver_race_item' &&
                  !findMatchingRaceQuestItem(curChar.inventory, q)
                ) {
                  // Priority: dropped matching item on ground
                  let bestDrop: LootDrop | null = null;
                  let bestDropD = Infinity;
                  for (const drop of world.loot) {
                    if (drop.kind === 'item' && drop.item && findMatchingRaceQuestItem([drop.item], q)) {
                      const d = Math.hypot(drop.x - world.playerX, drop.y - world.playerY);
                      if (d < bestDropD) {
                        bestDropD = d;
                        bestDrop = drop;
                      }
                    }
                  }
                  if (bestDrop) {
                    arrowTarget = { x: bestDrop.x, y: bestDrop.y, color: '#22c55e' };
                    break;
                  }
                  // Otherwise point to nearest living mob ONLY if in the quest's target map
                  if (isZoneMatchingQuest(world.zoneId, q)) {
                    let bestMob: MonsterEntity | null = null;
                    let bestD = Infinity;
                    for (const m of world.monsters) {
                      if (m.hp <= 0) continue;
                      const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
                      if (d < bestD) {
                        bestD = d;
                        bestMob = m;
                      }
                    }
                    if (bestMob) {
                      arrowTarget = { x: bestMob.x, y: bestMob.y, color: '#22c55e' };
                      break;
                    }
                  }
                } else if (
                  q.objectiveType === 'collect_quest_item' &&
                  q.requiredQuestItems &&
                  !isCollectQuestComplete(curChar.questItems, q)
                ) {
                  let bestDrop: LootDrop | null = null;
                  let bestDropD = Infinity;
                  for (const drop of world.loot) {
                    if (
                      drop.kind === 'quest_item' &&
                      drop.questItemId &&
                      q.requiredQuestItems.some(
                        (r) =>
                          r.itemId === drop.questItemId &&
                          (curChar.questItems?.[r.itemId] || 0) < r.count
                      )
                    ) {
                      const d = Math.hypot(drop.x - world.playerX, drop.y - world.playerY);
                      if (d < bestDropD) {
                        bestDropD = d;
                        bestDrop = drop;
                      }
                    }
                  }
                  if (bestDrop) {
                    arrowTarget = { x: bestDrop.x, y: bestDrop.y, color: '#facc15' };
                    break;
                  }
                  let bestMob: MonsterEntity | null = null;
                  let bestD = Infinity;
                  for (const m of world.monsters) {
                    if (m.hp <= 0) continue;
                    const needsFromMob = q.requiredQuestItems.some(
                      (req) =>
                        (curChar.questItems?.[req.itemId] || 0) < req.count &&
                        doesMonsterMatchQuestDrop(m, world.zoneId, req)
                    );
                    if (!needsFromMob) continue;
                    const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
                    if (d < bestD) {
                      bestD = d;
                      bestMob = m;
                    }
                  }
                  if (bestMob) {
                    arrowTarget = { x: bestMob.x, y: bestMob.y, color: '#22c55e' };
                    break;
                  }
                }
              }
            }

            if (arrowTarget && Math.hypot(arrowTarget.x - world.playerX, arrowTarget.y - world.playerY) > 36) {
              const ang = Math.atan2(arrowTarget.y - world.playerY, arrowTarget.x - world.playerX);
              const bobArrow = Math.sin(now * 0.008) * 2;
              const ax = Math.round(world.playerX);
              const ay = Math.round(world.playerY - 46 + bobArrow);

              ctx.save();
              ctx.translate(ax, ay);
              ctx.rotate(ang);
              // 8-bit Green Quest Arrow pointing along +X
              ctx.fillStyle = '#09090d';
              ctx.fillRect(-9, -4, 11, 8);
              ctx.beginPath();
              ctx.moveTo(12, 0);
              ctx.lineTo(1, -8);
              ctx.lineTo(1, 8);
              ctx.closePath();
              ctx.fill();

              ctx.fillStyle = '#22c55e';
              ctx.fillRect(-7, -2, 8, 4);
              ctx.beginPath();
              ctx.moveTo(9, 0);
              ctx.lineTo(1, -5);
              ctx.lineTo(1, 5);
              ctx.closePath();
              ctx.fill();

              ctx.fillStyle = '#86efac';
              ctx.fillRect(-5, -1, 6, 2);
              ctx.restore();
            }
          }

          // Projectiles & VFX
          for (const prj of world.projectiles) {
            drawProjectilePixel(ctx, prj, now);
          }
          for (const vfx of world.vfx) {
            drawVfxPixel(ctx, vfx, now);
          }

          // Floating Combat Text
          for (const f of world.floats) {
            const p = (now - f.createdAt) / f.duration;
            ctx.save();
            ctx.globalAlpha = 1 - p;
            ctx.font = `bold ${Math.round(13 * f.scale)}px "Pixelify Sans", monospace`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#09090d';
            ctx.fillText(f.text, f.x + 1, f.y + 1);
            ctx.fillStyle = f.color;
            ctx.fillText(f.text, f.x, f.y);
            ctx.restore();
          }

          ctx.restore();

          // Ambient Dungeon Tint
          ctx.fillStyle = zDef.ambientTint;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Death Overlay Vignette & Countdown Banner during collapse pause
          if (isDying && world.deathUntil !== null) {
            const remMs = Math.max(0, world.deathUntil - now);
            const fadeEnd = remMs < 320 ? ((320 - remMs) / 320) * 0.72 : 0;
            ctx.fillStyle = `rgba(45, 8, 12, ${0.26 + fadeEnd})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const respawnZone = getValidSafeZone(curChar.lastSafeZoneId);
            const secLeft = Math.max(1, Math.ceil(remMs / 1000));
            const bannerW = Math.min(340, canvas.width - 32);
            const bx = Math.round((canvas.width - bannerW) / 2);
            const by = 64;
            ctx.save();
            ctx.fillStyle = 'rgba(9, 9, 13, 0.88)';
            ctx.fillRect(bx, by, bannerW, 50);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.strokeRect(bx, by, bannerW, 50);
            ctx.textAlign = 'center';
            ctx.font = 'bold 15px "Pixelify Sans", monospace';
            ctx.fillStyle = '#fca5a5';
            ctx.fillText(world.deathMessage || '¡Has caído en combate!', canvas.width / 2, by + 21);
            ctx.font = 'bold 11px "Pixelify Sans", monospace';
            ctx.fillStyle = '#fde047';
            ctx.fillText(
              `Regresando a ${ZONES[respawnZone].name} en ${secLeft}s...`,
              canvas.width / 2,
              by + 39
            );
            ctx.restore();
          }

          // Top-Right 8-bit Minimap Radar (Clickable -> TacticalMapModal, minimizable)
          if (!minimapMinimizedRef.current) {
          const mmW = 152;
          const mmH = 106;
          const mmX = canvas.width - mmW - 14;
          const mmY = 14;
          ctx.fillStyle = 'rgba(9, 9, 13, 0.88)';
          ctx.fillRect(mmX, mmY, mmW, mmH);
          ctx.strokeStyle = '#b48a3e';
          ctx.lineWidth = 2;
          ctx.strokeRect(mmX, mmY, mmW, mmH);

          const scaleX = mmW / (mapCols * TILE_SIZE);
          const scaleY = mmH / (mapRows * TILE_SIZE);
          const tilePxW = Math.max(2, Math.ceil(TILE_SIZE * scaleX * 2));
          const tilePxH = Math.max(2, Math.ceil(TILE_SIZE * scaleY * 2));

          for (let r = 0; r < mapRows; r += 2) {
            for (let c = 0; c < mapCols; c += 2) {
              if (world.tiles[r]?.[c] === 1) {
                ctx.fillStyle = '#44403c';
                ctx.fillRect(mmX + c * TILE_SIZE * scaleX, mmY + r * TILE_SIZE * scaleY, tilePxW, tilePxH);
              } else if (world.tiles[r]?.[c] === 2) {
                ctx.fillStyle = '#334155';
                ctx.fillRect(mmX + c * TILE_SIZE * scaleX, mmY + r * TILE_SIZE * scaleY, tilePxW, tilePxH);
              }
            }
          }

          for (const sp of world.huntingSpots) {
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(mmX + sp.x * scaleX, mmY + sp.y * scaleY, 4, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (world.autoPath.length > 0) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(mmX + world.playerX * scaleX, mmY + world.playerY * scaleY);
            for (const pt of world.autoPath) {
              ctx.lineTo(mmX + pt.x * scaleX, mmY + pt.y * scaleY);
            }
            ctx.stroke();
          }

          for (const npc of world.npcs) {
            const isTurnIn = isQuestTurnInNpc(npc.id, activeQ, completedQ, curChar.inventory, curChar.questItems);
            ctx.fillStyle = isTurnIn ? '#22c55e' : '#38bdf8';
            ctx.fillRect(mmX + npc.x * scaleX - 1, mmY + npc.y * scaleY - 1, 2, 2);
            if (isTurnIn && questBlink) {
              ctx.save();
              ctx.strokeStyle = '#4ade80';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(mmX + npc.x * scaleX, mmY + npc.y * scaleY, 2.5 + questPulse * 4.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          for (const mob of world.monsters) {
            if (mob.hp <= 0) continue;
            const isQMob = isQuestTargetMonster(
              mob,
              world.zoneId,
              activeQ,
              completedQ,
              curChar.inventory,
              curChar.questItems
            );
            if (!mob.isBoss && !mob.isElite) {
              ctx.fillStyle = isQMob ? '#22c55e' : '#ef4444';
              ctx.fillRect(mmX + mob.x * scaleX - 1, mmY + mob.y * scaleY - 1, 2, 2);
            }
            if (isQMob && questBlink) {
              ctx.save();
              ctx.strokeStyle = '#4ade80';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(mmX + mob.x * scaleX, mmY + mob.y * scaleY, 2.5 + questPulse * 4.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Eye-catching Boss, Elite & Golden Rabbit markers + respawn countdowns on minimap
          for (const mob of world.monsters) {
            const isRabbit = mob.invasionKind === 'golden_rabbit';
            if (!mob.isBoss && !mob.isElite && !isRabbit) continue;
            if (isRabbit && mob.hp <= 0) continue;
            const mxPos = mmX + (mob.hp > 0 ? mob.x : mob.homeX) * scaleX;
            const myPos = mmY + (mob.hp > 0 ? mob.y : mob.homeY) * scaleY;
            if (mob.hp > 0) {
              const pulse = (now % 1000) / 1000;
              ctx.save();
              ctx.strokeStyle =
                mob.isBoss || isRabbit
                  ? `rgba(250, 204, 21, ${1 - pulse})`
                  : `rgba(192, 132, 252, ${1 - pulse})`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(mxPos, myPos, 2 + pulse * (mob.isBoss ? 8 : 6), 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = mob.isBoss || isRabbit ? '#facc15' : '#c084fc';
              const sz = mob.isBoss ? 3 : 2.5;
              ctx.fillRect(mxPos - sz, myPos - sz, sz * 2, sz * 2);
              ctx.restore();
            } else if (!ZONES[world.zoneId].isDynamicDungeon && mob.respawnAt && mob.respawnAt > now) {
              const sec = Math.max(0, Math.ceil((mob.respawnAt - now) / 1000));
              const cd = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
              ctx.save();
              ctx.fillStyle = 'rgba(9, 9, 13, 0.92)';
              ctx.fillRect(mxPos - 12, myPos - 6, 24, 11);
              ctx.strokeStyle = mob.isBoss ? '#facc15' : '#c084fc';
              ctx.lineWidth = 1;
              ctx.strokeRect(mxPos - 12, myPos - 6, 24, 11);
              ctx.font = 'bold 8px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#fca5a5';
              ctx.fillText(cd, mxPos, myPos + 2.5);
              ctx.restore();
            }
          }

          ctx.fillStyle = '#34d399';
          ctx.fillRect(mmX + world.playerX * scaleX - 2, mmY + world.playerY * scaleY - 2, 4, 4);
          }
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [addFloat, castSkill, completeBloodCastleTurnIn, damageMonster, damageSimulatedPlayer, enqueueGlobalNotice, grantKillRewards, loadZone, pickupLootNearPlayer, pushChat, recordSkillUsage, triggerNearestAttack, usePotion]);

  // Canvas Mouse Handlers
  const updateMouseWorld = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const world = worldRef.current;
    if (!canvas || !world) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const mapRows = world.tiles.length || MAP_ROWS;
    const mapCols = world.tiles[0]?.length || MAP_COLS;
    const worldPxW = mapCols * TILE_SIZE;
    const worldPxH = mapRows * TILE_SIZE;
    const rawCamX = world.playerX - canvas.width / 2;
    const rawCamY = world.playerY - canvas.height / 2;
    const camX =
      worldPxW > canvas.width
        ? Math.max(0, Math.min(worldPxW - canvas.width, rawCamX))
        : (worldPxW - canvas.width) / 2;
    const camY =
      worldPxH > canvas.height
        ? Math.max(0, Math.min(worldPxH - canvas.height, rawCamY))
        : (worldPxH - canvas.height) / 2;
    mouseWorldRef.current = {
      x: sx + camX,
      y: sy + camY,
    };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    updateMouseWorld(e);
    const world = worldRef.current;
    if (!world || world.deathUntil) return;
    const { x, y } = mouseWorldRef.current;

    if (e.button === 2) {
      // Right-click move
      world.autoPath = [];
      world.moveTarget = { x, y };
      return;
    }

    // Check if clicked NPC
    const clickedNpc = world.npcs.find((n) => Math.hypot(n.x - x, n.y - y) < 34);
    if (clickedNpc) {
      if (clickedNpc.action === 'blood_castle_npc') {
        if (world.zoneId === 'blood_castle') {
          if (world.dungeonRun?.bcStage === 5 && world.dungeonRun.bcHasWeapon && !world.dungeonRun.completed) {
            completeBloodCastleTurnIn();
          } else if (world.dungeonRun?.completed) {
            setBcVictoryDialogOpen(true);
          } else {
            pushChat(
              'Arcángel',
              'Sistema',
              'Despeja el puente, destruye la Puerta y la Estatua del Santo, y tráeme el Arma Divina del Arcángel.'
            );
          }
        } else {
          setActiveModal('dungeon');
        }
      } else if (clickedNpc.action === 'chaos_machine') {
        setChaosInitialTab('wings');
        setActiveModal('chaos');
      } else if (clickedNpc.action === 'shop') {
        if (clickedNpc.id === 'npc_amy') {
          clickedNpc.animState = Math.random() < 0.5 ? 'cast' : 'attack';
          clickedNpc.stateUntil = performance.now() + 1000;
          clickedNpc.facing = world.playerX >= clickedNpc.x ? 1 : -1;
        }
        setChaosInitialTab('shop');
        setActiveModal('chaos');
      } else if (clickedNpc.action === 'vault') {
        setActiveModal('vault');
      } else if (clickedNpc.action === 'auction') {
        setAuctionInitialTab('browse');
        setActiveModal('auction');
      } else if (clickedNpc.action === 'quest') {
        setFocusNpcId(clickedNpc.id);
        setActiveModal('quest');
      } else if (clickedNpc.action === 'evolution') {
        setActiveModal('char');
      } else if (clickedNpc.action === 'elf_soldier') {
        if (charRef.current.resets >= 3) {
          pushChat('Soldado Elfa', 'Sistema', 'Ya no necesitas mi ayuda');
          addFloat(clickedNpc.x, clickedNpc.y - 18, 'Ya no necesitas mi ayuda', '#fde047', 1.15);
        }
        setActiveModal('elf_soldier');
      } else if (clickedNpc.action === 'troll_npc') {
        const nextIdx = Math.floor(Math.random() * CHARLY_JOKES.length);
        setCharlyJokeIdx(nextIdx);
        if (!('q_charlym3n_troll' in (charRef.current.activeQuests || {}))) {
          pushChat('charlym3n', 'Sistema', CHARLY_JOKES[nextIdx]);
        }
        setActiveModal('charlym3n');
      } else {
        setActiveModal('dungeon');
      }
      return;
    }

    // Check if clicked Loot
    const clickedLoot = world.loot.find((l) => Math.hypot(l.x - x, l.y - y) < 28);
    if (clickedLoot) {
      if (Math.hypot(clickedLoot.x - world.playerX, clickedLoot.y - world.playerY) < 75) {
        pickupLootNearPlayer();
      } else {
        world.moveTarget = { x: clickedLoot.x, y: clickedLoot.y };
      }
      return;
    }

    // Check if clicked Simulated Player in PvP mode
    if (pvpEnabledRef.current) {
      const clickedOther = world.others.find((o) => o.hp > 0 && Math.hypot(o.x - x, o.y - y) <= 24);
      if (clickedOther) {
        mouseDownRef.current = true;
        castSkill(selectedSkillIdx, clickedOther.x, clickedOther.y);
        return;
      }
    }

    // Check if clicked Monster
    const clickedMob = world.monsters.find((m) => m.hp > 0 && Math.hypot(m.x - x, m.y - y) <= m.size + 14);
    if (clickedMob) {
      world.targetMobUid = clickedMob.uid;
      mouseDownRef.current = true;
      castSkill(selectedSkillIdx, clickedMob.x, clickedMob.y);
      return;
    }

    // Otherwise move OR attack toward cursor if holding Shift
    mouseDownRef.current = true;
    world.autoPath = [];
    const pr = Math.floor(world.playerY / TILE_SIZE);
    const pc = Math.floor(world.playerX / TILE_SIZE);
    if (world.tiles[pr]?.[pc] === 2) {
      world.moveTarget = { x, y };
    } else {
      castSkill(selectedSkillIdx, x, y);
    }
  };

  // UI Handlers for Modals
  const handleAddStat = (stat: keyof CharacterStats, amount: number) => {
    setChar((prev) => {
      if (prev.statPoints < amount) return prev;
      return {
        ...prev,
        statPoints: prev.statPoints - amount,
        stats: { ...prev.stats, [stat]: prev.stats[stat] + amount },
      };
    });
  };

  const handleAutoAllocateStats = () => {
    let applied = 0;
    setChar((prev) => {
      if (prev.statPoints < 1) return prev;
      const delta = allocateRecommendedStats(prev.classId, prev.stats, prev.statPoints);
      applied = prev.statPoints;
      return {
        ...prev,
        statPoints: 0,
        stats: {
          str: prev.stats.str + delta.str,
          agi: prev.stats.agi + delta.agi,
          vit: prev.stats.vit + delta.vit,
          ene: prev.stats.ene + delta.ene,
          cmd: prev.stats.cmd + delta.cmd,
        },
      };
    });
    if (applied > 0) {
      sfx8Bit.playLootPickup();
      pushChat('Sistema', 'Sistema', `Se distribuyeron ${applied} puntos recomendados para tu clase.`);
    }
  };

  const handleEquipItem = (item: EquipmentItem, targetSlot?: ItemSlot) => {
    setChar((prev) => {
      if (!item.allowedClasses.includes(prev.classId)) return prev;
      if (item.reqLevel && prev.level < item.reqLevel) {
        pushChat('Sistema', 'Sistema', `Necesitas Nivel ${item.reqLevel} para equipar ${item.name}.`);
        return prev;
      }
      if (item.slot === 'helm' && prev.classId === 'mg') return prev;
      if (item.slot === 'horse' && prev.classId !== 'dl') return prev;
      if (item.slot === 'jewel' || item.slot === 'fragment' || item.slot === 'box') return prev;
      const resolvedSlot: ItemSlot =
        item.slot === 'bag' || item.slot === 'bag2'
          ? targetSlot === 'bag2'
            ? 'bag2'
            : targetSlot === 'bag'
            ? 'bag'
            : !prev.equipped.bag
            ? 'bag'
            : !prev.equipped.bag2
            ? 'bag2'
            : 'bag'
          : item.slot;
      const currentlyEquipped = prev.equipped[resolvedSlot];
      let nextInv = prev.inventory.filter((i) => i.id !== item.id);
      if (currentlyEquipped) nextInv.push(currentlyEquipped);
      let nextEquipped: CharacterState['equipped'] = { ...prev.equipped, [resolvedSlot]: item };

      if (resolvedSlot === 'abyssal') {
        const dep = depositInventoryFragmentsToAbyssal(nextEquipped, nextInv);
        nextEquipped = dep.nextEquipped;
        nextInv = dep.nextInventory;
      }

      sfx8Bit.playGetItem();
      return syncCharDerivedInventory({
        ...prev,
        equipped: nextEquipped,
        inventory: nextInv,
      });
    });
  };

  const handleUnequipItem = (slot: ItemSlot) => {
    setChar((prev) => {
      const equippedItem = prev.equipped[slot];
      if (!equippedItem) return prev;
      if (slot === 'bag' || slot === 'bag2') {
        const otherExtra = Math.min(
          20,
          (slot === 'bag' ? prev.equipped.bag2?.extraSlots : prev.equipped.bag?.extraSlots) || 0
        );
        if (prev.inventory.length >= BASE_INVENTORY_SLOTS + otherExtra) return prev;
      } else if (prev.inventory.length >= getMaxInventorySlots(prev)) {
        return prev;
      }
      const nextEquipped = { ...prev.equipped };
      delete nextEquipped[slot];
      sfx8Bit.playGetItem();
      return syncCharDerivedInventory({
        ...prev,
        equipped: nextEquipped,
        inventory: [equippedItem, ...prev.inventory],
      });
    });
  };

  const handleSellItem = (itemId: string) => {
    setChar((prev) => {
      const target = prev.inventory.find((i) => i.id === itemId);
      const price = target
        ? target.slot === 'box'
          ? (target.kundunTier || target.level || 1) * 450
          : target.slot === 'jewel'
          ? (target.stackCount || 1) * 400
          : target.slot === 'abyssal'
          ? 1200
          : target.slot === 'fragment'
          ? 150
          : 180 + target.level * 90 + (target.rarity === 'excellent' ? 350 : 0) + (target.extraSlots ? target.extraSlots * 150 : 0)
        : 100;
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen + price,
        inventory: prev.inventory.filter((i) => i.id !== itemId),
      });
    });
  };

  const handleSellMultipleItems = (itemIds: string[]) => {
    if (itemIds.length === 0) return;
    const idSet = new Set(itemIds);
    setChar((prev) => {
      let totalZen = 0;
      const remaining: EquipmentItem[] = [];
      for (const item of prev.inventory) {
        if (idSet.has(item.id)) {
          totalZen +=
            item.slot === 'box'
              ? (item.kundunTier || item.level || 1) * 450
              : item.slot === 'jewel'
              ? (item.stackCount || 1) * 400
              : item.slot === 'abyssal'
              ? 1200
              : item.slot === 'fragment'
              ? 150
              : 180 +
                item.level * 90 +
                (item.rarity === 'excellent' ? 350 : 0) +
                (item.extraSlots ? item.extraSlots * 150 : 0);
        } else {
          remaining.push(item);
        }
      }
      if (totalZen > 0) sfx8Bit.playLootPickup();
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen + totalZen,
        inventory: remaining,
      });
    });
  };

  const handleMergeJewelStacks = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setChar((prev) => {
      const src = prev.inventory.find((i) => i.id === sourceId);
      const dst = prev.inventory.find((i) => i.id === targetId);
      if (!src || !dst || src.slot !== 'jewel' || dst.slot !== 'jewel' || src.jewelType !== dst.jewelType) {
        return prev;
      }
      const dstCount = dst.stackCount || 1;
      const srcCount = src.stackCount || 1;
      if (dstCount >= MAX_JEWEL_STACK) return prev;
      const transfer = Math.min(srcCount, MAX_JEWEL_STACK - dstCount);
      const nextInv = prev.inventory
        .map((item) => {
          if (item.id === targetId) return { ...item, stackCount: dstCount + transfer };
          if (item.id === sourceId) {
            const rem = srcCount - transfer;
            return rem > 0 ? { ...item, stackCount: rem } : null;
          }
          return item;
        })
        .filter((i): i is EquipmentItem => Boolean(i));
      sfx8Bit.playLootPickup();
      return syncCharDerivedInventory({ ...prev, inventory: nextInv });
    });
  };

  const handleDepositFragments = () => {
    setChar((prev) => {
      const dep = depositInventoryFragmentsToAbyssal(prev.equipped, prev.inventory);
      if (dep.movedCount === 0) return prev;
      sfx8Bit.playGetItem();
      pushChat(
        'Bolsa Abisal',
        'Botín',
        `Guardaste ${dep.movedCount} fragmentos en tu Bolsa Abisal (hasta 99 por cuadro).`
      );
      return syncCharDerivedInventory({
        ...prev,
        equipped: dep.nextEquipped,
        inventory: dep.nextInventory,
      });
    });
  };

  const handleDepositToVault = (itemId: string) => {
    const curChar = charRef.current;
    const item = curChar.inventory.find((i) => i.id === itemId);
    if (!item) return;

    const curVault = vaultRef.current;
    if (item.slot === 'jewel' && item.jewelType) {
      const jt = item.jewelType;
      const amt = item.stackCount || 1;
      const res = addJewelsToInventory(curVault.items, jt, amt, MAX_VAULT_SLOTS);
      if (res.added === 0) {
        pushChat('Baúl', 'Sistema', `El Baúl Compartido está lleno (${MAX_VAULT_SLOTS}/${MAX_VAULT_SLOTS}).`);
        return;
      }
      const leftover = amt - res.added;
      onUpdateVault({ ...curVault, items: sortInventoryByCategory(res.inventory) });
      setChar((prev) =>
        syncCharDerivedInventory({
          ...prev,
          inventory:
            leftover > 0
              ? prev.inventory.map((i) => (i.id === itemId ? { ...i, stackCount: leftover } : i))
              : prev.inventory.filter((i) => i.id !== itemId),
        })
      );
      sfx8Bit.playGetItem();
      pushChat('Baúl', 'Botín', `Guardaste ${item.name} (x${res.added}) en el Baúl Compartido.`);
      return;
    }

    if (curVault.items.length >= MAX_VAULT_SLOTS) {
      pushChat('Baúl', 'Sistema', `El Baúl Compartido está lleno (${MAX_VAULT_SLOTS}/${MAX_VAULT_SLOTS}).`);
      return;
    }

    onUpdateVault({
      ...curVault,
      items: sortInventoryByCategory([...curVault.items, item]),
    });
    setChar((prev) =>
      syncCharDerivedInventory({
        ...prev,
        inventory: prev.inventory.filter((i) => i.id !== itemId),
      })
    );
    sfx8Bit.playGetItem();
    pushChat('Baúl', 'Botín', `Guardaste ${item.name} en el Baúl Compartido de tu cuenta.`);
  };

  const handleWithdrawFromVault = (itemId: string) => {
    const curVault = vaultRef.current;
    const item = curVault.items.find((i) => i.id === itemId);
    if (!item) return;

    const curChar = charRef.current;
    const maxCap = getMaxInventorySlots(curChar);

    if (item.slot === 'jewel' && item.jewelType) {
      const jt = item.jewelType;
      const amt = item.stackCount || 1;
      const res = addJewelsToInventory(curChar.inventory, jt, amt, maxCap);
      if (res.added === 0) {
        pushChat('Baúl', 'Sistema', 'Tu mochila está llena. Libera un espacio para retirar del Baúl.');
        return;
      }
      const leftover = amt - res.added;
      onUpdateVault({
        ...curVault,
        items:
          leftover > 0
            ? sortInventoryByCategory(
                curVault.items.map((i) => (i.id === itemId ? { ...i, stackCount: leftover } : i))
              )
            : curVault.items.filter((i) => i.id !== itemId),
      });
      setChar((prev) => syncCharDerivedInventory({ ...prev, inventory: res.inventory }));
      sfx8Bit.playGetItem();
      pushChat('Baúl', 'Botín', `Retiraste ${item.name} (x${res.added}) a tu mochila.`);
      return;
    }

    if (curChar.inventory.length >= maxCap) {
      pushChat('Baúl', 'Sistema', 'Tu mochila está llena. Libera un espacio para retirar del Baúl.');
      return;
    }

    onUpdateVault({
      ...curVault,
      items: curVault.items.filter((i) => i.id !== itemId),
    });
    setChar((prev) =>
      syncCharDerivedInventory({
        ...prev,
        inventory: [...prev.inventory, item],
      })
    );
    sfx8Bit.playGetItem();
    pushChat('Baúl', 'Botín', `Retiraste ${item.name} a tu mochila.`);
  };

  const handleDepositVaultZen = (amount: number) => {
    const cur = charRef.current;
    const move = Math.min(cur.zen, Math.max(0, amount));
    if (move <= 0) return;
    setChar((prev) => ({ ...prev, zen: prev.zen - move }));
    onUpdateVault((prev) => ({ ...prev, zen: prev.zen + move }));
    sfx8Bit.playLootPickup();
  };

  const handleWithdrawVaultZen = (amount: number) => {
    const curVault = vaultRef.current;
    const move = Math.min(curVault.zen, Math.max(0, amount));
    if (move <= 0) return;
    onUpdateVault((prev) => ({ ...prev, zen: prev.zen - move }));
    setChar((prev) => ({ ...prev, zen: prev.zen + move }));
    sfx8Bit.playLootPickup();
  };

  const handleOpenKundunBox = (itemId: string) => {
    const cur = charRef.current;
    const box = cur.inventory.find((i) => i.id === itemId && i.slot === 'box');
    if (!box) return;
    const tier = (box.kundunTier || Math.min(5, Math.max(1, box.level)) || 1) as 1 | 2 | 3 | 4 | 5;
    const reward = openKundunBoxReward(cur.classId, cur.level, tier);

    setChar((prev) => {
      const idx = prev.inventory.findIndex((i) => i.id === itemId);
      if (idx === -1) return prev;
      const maxCap = getMaxInventorySlots(prev);
      let nextInv = prev.inventory.filter((i) => i.id !== itemId);
      nextInv.unshift(reward.item);
      if (reward.extraBag && nextInv.length < maxCap) {
        nextInv.unshift(reward.extraBag);
      }
      if (reward.abyssalBag && nextInv.length < maxCap) {
        nextInv.unshift(reward.abyssalBag);
      }
      if (reward.jewelBonus) {
        nextInv = addJewelsToInventory(nextInv, reward.jewelBonus, 1, maxCap).inventory;
      }
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen + reward.zenBonus,
        inventory: nextInv,
      });
    });

    sfx8Bit.playChaosSuccess();
    if (worldRef.current) {
      addFloat(
        worldRef.current.playerX,
        worldRef.current.playerY - 28,
        reward.extraBag
          ? `¡${reward.item.name} + ${reward.extraBag.name}!`
          : reward.abyssalBag
          ? `¡${reward.item.name} + Bolsa Abisal!`
          : `¡${reward.item.name} +${reward.item.level}!`,
        '#34d399',
        1.25
      );
    }
    pushChat(
      'Caja Kundun',
      'Botín',
      `¡Abriste ${box.name} y obtuviste ${reward.item.name} +${reward.item.level} (${reward.item.excellentOpts.join(', ')}) + ${reward.zenBonus.toLocaleString()} Zen${
        reward.jewelBonus ? ` + 1 Jewel of ${reward.jewelBonus.toUpperCase()}` : ''
      }${reward.extraBag ? ` + ${reward.extraBag.name}` : ''}${reward.abyssalBag ? ' + Bolsa Abisal' : ''}!`
    );
  };

  const handleUpgradeTalent = (node: TalentNode) => {
    setChar((prev) => {
      if (prev.talentPoints < 1) return prev;
      const cur = prev.talents[node.id] || 0;
      if (cur >= node.maxRanks) return prev;
      return {
        ...prev,
        talentPoints: prev.talentPoints - 1,
        talents: { ...prev.talents, [node.id]: cur + 1 },
      };
    });
  };

  const handleResetTalents = () => {
    setChar((prev) => {
      const refunded = Object.values(prev.talents).reduce((a, b) => a + b, 0);
      return {
        ...prev,
        talentPoints: prev.talentPoints + refunded,
        talents: {},
      };
    });
  };

  const handleUpgradeMasterTalent = (node: ElfMasterNode) => {
    setChar((prev) => {
      if (!hasUnlockedMasterTree(prev)) return prev;
      const pts = prev.masterPoints || 0;
      if (pts < 1) return prev;
      const curMap = prev.masterTalents || {};
      const cur = curMap[node.id] || 0;
      if (cur >= node.maxRanks) return prev;
      if (!isMasterNodeUnlocked(node, curMap, prev.stats.ene)) return prev;
      sfx8Bit.playSkillMasteryUp();
      const next = {
        ...prev,
        masterPoints: pts - 1,
        masterTalents: { ...curMap, [node.id]: cur + 1 },
      };
      charRef.current = next;
      onSaveChar(next);
      return next;
    });
  };

  const handleResetMasterTalents = () => {
    setChar((prev) => {
      const curMap = prev.masterTalents || {};
      const refunded = Object.values(curMap).reduce((a, b) => a + b, 0);
      if (refunded === 0) return prev;
      const next = {
        ...prev,
        masterPoints: (prev.masterPoints || 0) + refunded,
        masterTalents: {},
      };
      charRef.current = next;
      onSaveChar(next);
      return next;
    });
  };

  const handleUpgradeItem = (source: 'equipped' | 'inventory', keyOrId: string, jewel: JewelType) => {
    setChar((prev) => {
      const targetItem =
        source === 'equipped'
          ? prev.equipped[keyOrId as keyof CharacterState['equipped']]
          : prev.inventory.find((i) => i.id === keyOrId);
      if (
        !targetItem ||
        targetItem.slot === 'bag' ||
        targetItem.slot === 'bag2' ||
        targetItem.slot === 'abyssal' ||
        targetItem.slot === 'fragment' ||
        targetItem.slot === 'jewel' ||
        targetItem.slot === 'box'
      ) {
        return prev;
      }

      const costMap: Partial<Record<JewelType, number>> =
        jewel === 'chaos' ? { chaos: 1, bless: 1, soul: 1 } : { [jewel]: 1 };

      if (jewel === 'bless' && targetItem.level >= 6) return prev;
      if (jewel === 'soul' && (targetItem.level < 6 || targetItem.level >= 9)) return prev;
      if (jewel === 'chaos' && (targetItem.level < 9 || targetItem.level >= 13)) return prev;

      const consumedInv = consumeJewelsFromInventory(prev.inventory, costMap);
      if (!consumedInv) return prev;

      let nextItem = { ...targetItem };
      let success = true;

      if (jewel === 'bless') {
        nextItem.level += 1;
      } else if (jewel === 'soul') {
        const rate = nextItem.hasLuck ? 0.8 : 0.55;
        success = Math.random() < rate;
        nextItem.level = success ? nextItem.level + 1 : Math.max(0, nextItem.level - 1);
      } else if (jewel === 'chaos') {
        success = Math.random() < 0.72;
        if (success) nextItem.level += 1;
      } else if (jewel === 'life') {
        const curAdd = nextItem.addOpt || 0;
        if (curAdd >= 16) {
          success = true;
          const lifePool = getExcellentOptionsForSlot(nextItem.slot);
          const missing = lifePool.find((opt) => !nextItem.excellentOpts.includes(opt));
          if (missing) {
            nextItem.excellentOpts = [...nextItem.excellentOpts, missing];
            if (nextItem.rarity === 'normal') nextItem.rarity = 'excellent';
          }
        } else {
          success = Math.random() < (nextItem.hasLuck ? 0.85 : 0.72);
          if (success) {
            nextItem.addOpt = Math.min(16, curAdd + 4);
          } else {
            nextItem.addOpt = Math.max(0, curAdd - 4);
          }
        }
      }

      if (success) {
        sfx8Bit.playItemUpgrade();
        const effNext = getEffectiveItemStats(nextItem);
        const statParts: string[] = [];
        if (effNext.minDmg !== undefined && effNext.maxDmg !== undefined) {
          statParts.push(`DMG ${effNext.minDmg}~${effNext.maxDmg}`);
        }
        if (effNext.wizDmg) statParts.push(`WIZ +${effNext.wizDmg}`);
        if (effNext.defense) statParts.push(`DEF +${effNext.defense}`);
        const statSuffix = statParts.length > 0 ? ` (${statParts.join(' · ')})` : '';
        pushChat(
          'Inventario',
          'Sistema',
          jewel === 'life'
            ? `¡Éxito! ${nextItem.name} ahora es +${nextItem.level} +${nextItem.addOpt || 0}add${statSuffix}!`
            : `¡Éxito! ${nextItem.name} ahora es +${nextItem.level}${statSuffix}!`
        );
      } else {
        sfx8Bit.playChaosFail();
        pushChat('Inventario', 'Sistema', `Falló la mejora de ${nextItem.name}.`);
      }

      if (source === 'equipped') {
        return syncCharDerivedInventory({
          ...prev,
          inventory: consumedInv,
          equipped: { ...prev.equipped, [keyOrId]: nextItem },
        });
      }
      return syncCharDerivedInventory({
        ...prev,
        inventory: consumedInv.map((i) => (i.id === keyOrId ? nextItem : i)),
      });
    });
  };

  const handleCraftChaosWeapon = (payload: ChaosMixPayload) => {
    setChar((prev) => {
      const zenCost = 10000;
      if (prev.zen < zenCost) return prev;
      const primary = prev.inventory.find((i) => i.id === payload.primaryItemId);
      if (!primary || !isItemPlus4Add4(primary)) return prev;
      const extras = prev.inventory.filter(
        (i) => payload.extraItemIds.includes(i.id) && i.id !== primary.id && isItemPlus4Add4(i)
      );
      const rate = calcChaosMixRate(
        'chaos_weapon',
        primary,
        extras,
        payload.extraBless,
        payload.extraSoul,
        payload.extraChaos
      );
      const jewelCost = {
        chaos: 1 + Math.max(0, payload.extraChaos),
        bless: Math.max(0, payload.extraBless),
        soul: Math.max(0, payload.extraSoul),
      };
      const afterJewels = consumeJewelsFromInventory(prev.inventory, jewelCost);
      if (!afterJewels) return prev;
      const removeIds = new Set([primary.id, ...extras.map((e) => e.id)]);
      const remainingInv = afterJewels.filter((i) => !removeIds.has(i.id));

      const ok = Math.random() * 100 < rate;
      if (ok) {
        const crafted = createRandomChaosWeapon();
        sfx8Bit.playChaosSuccess();
        enqueueGlobalNotice(`¡Chaos Goblin! Creaste ${crafted.name} +${crafted.level} +${crafted.addOpt || 0}add!`, 4800);
        pushChat(
          'Chaos Goblin',
          'Sistema',
          `¡Éxito (${rate}%)! Forjaste ${crafted.name} +${crafted.level} +${crafted.addOpt || 0}add${crafted.hasLuck ? ' (Suerte)' : ''}.`
        );
        return syncCharDerivedInventory({
          ...prev,
          zen: prev.zen - zenCost,
          inventory: [crafted, ...remainingInv],
        });
      }
      sfx8Bit.playChaosFail();
      pushChat('Chaos Goblin', 'Sistema', `¡Falló la forja del Arma del Caos (${rate}%)! Los materiales fueron destruidos.`);
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen - zenCost,
        inventory: remainingInv,
      });
    });
  };

  const handleCraftS1Wings = (payload: ChaosMixPayload) => {
    setChar((prev) => {
      const zenCost = 25000;
      if (prev.zen < zenCost) return prev;
      const primary = prev.inventory.find((i) => i.id === payload.primaryItemId);
      if (!primary || !isChaosWeaponItem(primary) || !isItemPlus4Add4(primary)) return prev;
      const extras = prev.inventory.filter(
        (i) => payload.extraItemIds.includes(i.id) && i.id !== primary.id && isItemPlus4Add4(i)
      );
      const rate = calcChaosMixRate(
        'wings_s1',
        primary,
        extras,
        payload.extraBless,
        payload.extraSoul,
        payload.extraChaos
      );
      const jewelCost = {
        chaos: 1 + Math.max(0, payload.extraChaos),
        bless: Math.max(0, payload.extraBless),
        soul: Math.max(0, payload.extraSoul),
      };
      const afterJewels = consumeJewelsFromInventory(prev.inventory, jewelCost);
      if (!afterJewels) return prev;
      const removeIds = new Set([primary.id, ...extras.map((e) => e.id)]);
      const remainingInv = afterJewels.filter((i) => !removeIds.has(i.id));

      const ok = Math.random() * 100 < rate;
      if (ok) {
        const wings = createRandomS1Wings();
        sfx8Bit.playChaosSuccess();
        enqueueGlobalNotice(`¡ALAS S1 FORJADAS! Creaste ${wings.name} (Req. Nv. 180)!`, 5200);
        pushChat(
          'Chaos Goblin',
          'Sistema',
          `¡Éxito (${rate}%)! Creaste ${wings.name}${wings.addOpt ? ` +${wings.addOpt}add` : ''}${wings.hasLuck ? ' (Suerte)' : ''} · Nivel requerido: 180.`
        );
        return syncCharDerivedInventory({
          ...prev,
          zen: prev.zen - zenCost,
          inventory: [wings, ...remainingInv],
        });
      }
      sfx8Bit.playChaosFail();
      pushChat('Chaos Goblin', 'Sistema', `¡Falló la creación de Alas S1 (${rate}%)! Los materiales fueron destruidos.`);
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen - zenCost,
        inventory: remainingInv,
      });
    });
  };

  const handleCraftWings = (tier: 1 | 2 | 3) => {
    setChar((prev) => {
      const wMeta = WINGS_BY_CLASS[prev.classId];
      const maxSlots = getMaxInventorySlots(prev);
      if (prev.equipped.wings && prev.inventory.length >= maxSlots) {
        pushChat('Chaos Goblin', 'Sistema', 'Tu inventario está lleno para guardar tus alas actuales al forjar nuevas.');
        return prev;
      }

      const costZen = tier === 3 ? 50000 : tier === 2 ? 10000 : 2500;
      const jewelCost =
        tier === 3
          ? { chaos: 2, bless: 5, soul: 5, life: 3 }
          : tier === 2
          ? { chaos: 1, bless: 2, soul: 2 }
          : { chaos: 1 };
      if (prev.zen < costZen) return prev;
      const nextInv = consumeJewelsFromInventory(prev.inventory, jewelCost);
      if (!nextInv) return prev;

      sfx8Bit.playChaosSuccess();
      const tpl = tier === 3 ? wMeta.tier3 : tier === 2 ? wMeta.tier2 : wMeta.tier1;
      const crafted = { ...tpl, id: `w${tier}_${Date.now()}` };
      const finalInv = prev.equipped.wings ? [prev.equipped.wings, ...nextInv] : nextInv;
      pushChat(
        'Chaos Goblin',
        'Sistema',
        tier === 3
          ? `¡FORJA LEGENDARIA S3! Creaste ${crafted.name}!`
          : tier === 2
          ? `¡Combinación Legendaria! Creaste ${crafted.name}!`
          : `¡Combinación exitosa! Creaste ${crafted.name}!`
      );
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen - costZen,
        inventory: finalInv,
        equipped: { ...prev.equipped, wings: crafted },
      });
    });
  };

  const handleCraftBloodCloak = () => {
    setChar((prev) => {
      if (prev.zen < 1500) return prev;
      const fragConsumed = consumeFragmentsFromChar(prev, { blood_scroll: 1, blood_bone: 1 });
      if (!fragConsumed) return prev;
      const jewelConsumed = consumeJewelsFromInventory(fragConsumed.nextInventory, { chaos: 1 });
      if (!jewelConsumed) return prev;
      sfx8Bit.playChaosSuccess();
      pushChat(
        'Chaos Goblin',
        'Sistema',
        '¡Combinación exitosa! Creaste 1x Capa de Invisibilidad para entrar al Blood Castle.'
      );
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen - 1500,
        equipped: fragConsumed.nextEquipped,
        inventory: jewelConsumed,
        bloodMaterials: {
          scrollArchangel: prev.bloodMaterials?.scrollArchangel ?? 0,
          bloodBone: prev.bloodMaterials?.bloodBone ?? 0,
          invisibilityCloak: (prev.bloodMaterials?.invisibilityCloak ?? 0) + 1,
          devilEye: prev.bloodMaterials?.devilEye ?? 0,
          devilKey: prev.bloodMaterials?.devilKey ?? 0,
          devilInvitation: prev.bloodMaterials?.devilInvitation ?? 0,
        },
      });
    });
  };

  const handleCraftDevilInvitation = () => {
    setChar((prev) => {
      if (prev.zen < 1500) return prev;
      const fragConsumed = consumeFragmentsFromChar(prev, { devil_eye: 1, devil_key: 1 });
      if (!fragConsumed) return prev;
      const jewelConsumed = consumeJewelsFromInventory(fragConsumed.nextInventory, { chaos: 1 });
      if (!jewelConsumed) return prev;
      sfx8Bit.playChaosSuccess();
      pushChat(
        'Chaos Goblin',
        'Sistema',
        '¡Combinación exitosa! Creaste 1x Invitación de Devil Square.'
      );
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen - 1500,
        equipped: fragConsumed.nextEquipped,
        inventory: jewelConsumed,
        bloodMaterials: {
          scrollArchangel: prev.bloodMaterials?.scrollArchangel ?? 0,
          bloodBone: prev.bloodMaterials?.bloodBone ?? 0,
          invisibilityCloak: prev.bloodMaterials?.invisibilityCloak ?? 0,
          devilEye: prev.bloodMaterials?.devilEye ?? 0,
          devilKey: prev.bloodMaterials?.devilKey ?? 0,
          devilInvitation: (prev.bloodMaterials?.devilInvitation ?? 0) + 1,
        },
      });
    });
  };

  const handleBuyDevilTicketFromCharly = () => {
    const costBless = 20;
    const costSoul = 20;
    const curCounts = getJewelCounts(charRef.current.inventory);
    if (curCounts.bless < costBless || curCounts.soul < costSoul) {
      sfx8Bit.playButtonClose();
      pushChat('charlym3n', 'Sistema', 'vo quereh todo fácil ? No viteh , acá hay que farmear');
      return;
    }
    setChar((prev) => {
      const consumed = consumeJewelsFromInventory(prev.inventory, {
        bless: costBless,
        soul: costSoul,
      });
      if (!consumed) {
        return prev;
      }
      sfx8Bit.playChaosSuccess();
      pushChat(
        'charlym3n',
        'Sistema',
        'vo quereh todo fácil ? No viteh , acá hay que farmear. ¡Toma tu entrada a Devil Square!'
      );
      return syncCharDerivedInventory({
        ...prev,
        inventory: consumed,
        bloodMaterials: {
          scrollArchangel: prev.bloodMaterials?.scrollArchangel ?? 0,
          bloodBone: prev.bloodMaterials?.bloodBone ?? 0,
          invisibilityCloak: prev.bloodMaterials?.invisibilityCloak ?? 0,
          devilEye: prev.bloodMaterials?.devilEye ?? 0,
          devilKey: prev.bloodMaterials?.devilKey ?? 0,
          devilInvitation: (prev.bloodMaterials?.devilInvitation ?? 0) + 1,
        },
      });
    });
  };

  const handleBuyBloodCloakFromCharly = () => {
    const costBless = 20;
    const costSoul = 20;
    const curCounts = getJewelCounts(charRef.current.inventory);
    if (curCounts.bless < costBless || curCounts.soul < costSoul) {
      sfx8Bit.playButtonClose();
      pushChat('charlym3n', 'Sistema', 'para eso farmeas ? Para llorar que no te alcanza ?? Pt');
      return;
    }
    setChar((prev) => {
      const consumed = consumeJewelsFromInventory(prev.inventory, {
        bless: costBless,
        soul: costSoul,
      });
      if (!consumed) {
        return prev;
      }
      sfx8Bit.playChaosSuccess();
      pushChat(
        'charlym3n',
        'Sistema',
        'para eso farmeas ? Para llorar que no te alcanza ?? Pt. ¡Toma tu Capa de Invisibilidad para Blood Castle!'
      );
      return syncCharDerivedInventory({
        ...prev,
        inventory: consumed,
        bloodMaterials: {
          scrollArchangel: prev.bloodMaterials?.scrollArchangel ?? 0,
          bloodBone: prev.bloodMaterials?.bloodBone ?? 0,
          invisibilityCloak: (prev.bloodMaterials?.invisibilityCloak ?? 0) + 1,
          devilEye: prev.bloodMaterials?.devilEye ?? 0,
          devilKey: prev.bloodMaterials?.devilKey ?? 0,
          devilInvitation: prev.bloodMaterials?.devilInvitation ?? 0,
        },
      });
    });
  };

  const handleCraftAbyssalBag = () => {
    setChar((prev) => {
      if (prev.zen < 2000) return prev;
      if (prev.inventory.length >= getMaxInventorySlots(prev)) {
        pushChat('Chaos Goblin', 'Sistema', 'Libera 1 espacio en tu mochila para forjar la Bolsa Abisal.');
        return prev;
      }
      const jewelConsumed = consumeJewelsFromInventory(prev.inventory, { chaos: 1 });
      if (!jewelConsumed) return prev;
      const newBag = createAbyssalBagItem();
      sfx8Bit.playChaosSuccess();
      pushChat(
        'Chaos Goblin',
        'Sistema',
        '¡Forjaste una Bolsa Abisal (4 espacios x 99 fragmentos)! Equípala desde tu Mochila [I].'
      );
      return syncCharDerivedInventory({
        ...prev,
        zen: prev.zen - 2000,
        inventory: [newBag, ...jewelConsumed],
      });
    });
  };

  const handleBuyShopItem = (kind: ShopItemKind) => {
    const prices: Record<ShopItemKind, number> = {
      hp: 100_000,
      mp: 100_000,
      antidote: 100_000,
      eliteHp: 500_000,
      eliteMp: 500_000,
    };
    const cost = prices[kind];
    setChar((prev) => {
      if ((prev.pkLevel || 0) >= 3) {
        pushChat('Comercio', 'Sistema', 'Asesino Serial (Grado 3): No puedes comprar en tiendas.');
        return prev;
      }
      if (prev.zen < cost) return prev;
      sfx8Bit.playLootPickup();
      if (kind === 'hp') return { ...prev, zen: prev.zen - cost, potions: { ...prev.potions, hp: prev.potions.hp + 5 } };
      if (kind === 'mp') return { ...prev, zen: prev.zen - cost, potions: { ...prev.potions, mp: prev.potions.mp + 5 } };
      if (kind === 'eliteHp') {
        return {
          ...prev,
          zen: prev.zen - cost,
          potions: { ...prev.potions, eliteHp: (prev.potions.eliteHp || 0) + 1 },
        };
      }
      if (kind === 'eliteMp') {
        return {
          ...prev,
          zen: prev.zen - cost,
          potions: { ...prev.potions, eliteMp: (prev.potions.eliteMp || 0) + 1 },
        };
      }
      return { ...prev, zen: prev.zen - cost, potions: { ...prev.potions, antidote: prev.potions.antidote + 3 } };
    });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    setChatInput('');
    if (txt === '/clear') {
      setChatMessages([]);
      return;
    }
    pushChat(char.name, 'Mundo', txt);
  };

  const handleAcceptQuest = (q: QuestDef) => {
    const prevCheck = charRef.current;
    const compCheck = prevCheck.completedQuests || [];
    if (prevCheck.level < q.minLevel) {
      pushChat('Misión', 'Sistema', `Necesitas Nivel ${q.minLevel} para aceptar "${q.title}".`);
      return;
    }
    if (q.requiresQuestId && !compCheck.includes(q.requiresQuestId)) {
      pushChat('Misión', 'Sistema', `Primero debes completar la parte anterior para aceptar "${q.title}".`);
      return;
    }
    setChar((prev) => {
      const act = prev.activeQuests || {};
      const comp = prev.completedQuests || [];
      if (q.id in act || comp.includes(q.id)) return prev;
      if (prev.level < q.minLevel) return prev;
      if (q.requiresQuestId && !comp.includes(q.requiresQuestId)) return prev;
      const next = {
        ...prev,
        activeQuests: { ...act, [q.id]: 0 },
      };
      charRef.current = next;
      onSaveChar(next);
      return next;
    });
    sfx8Bit.playLootPickup();
    pushChat(q.npcName, 'Sistema', `Misión aceptada: ${q.title}`);
  };

  const handleClaimQuest = (q: QuestDef) => {
    const prev = charRef.current;
    const act = { ...(prev.activeQuests || {}) };
    const comp = prev.completedQuests || [];
    if (!(q.id in act) || comp.includes(q.id)) return;

    let nextInv = [...prev.inventory];
    let nextQuestItems = { ...(prev.questItems || {}) };

    if (q.objectiveType === 'deliver_race_item') {
      const matched = findMatchingRaceQuestItem(nextInv, q);
      if (!matched) return;
      nextInv = nextInv.filter((it) => it.id !== matched.id);
    } else if (q.objectiveType === 'collect_quest_item') {
      if (!isCollectQuestComplete(nextQuestItems, q)) return;
      for (const req of q.requiredQuestItems || []) {
        nextQuestItems[req.itemId] = Math.max(0, (nextQuestItems[req.itemId] || 0) - req.count);
      }
    } else if (act[q.id] < q.goal) {
      return;
    }

    delete act[q.id];

    let nextXp = prev.xp + q.rewards.xp;
    let nextLv = prev.level;
    let nextXpNeed = prev.xpToNext;
    let nextStatPts = prev.statPoints + (q.rewards.statPoints || 0);
    let nextTalentPts = prev.talentPoints + (q.rewards.talentPoints || 0);
    const ptsPerLv = CLASS_META[prev.classId].pointsPerLevel;
    while (nextXp >= nextXpNeed && nextLv < 400) {
      nextXp -= nextXpNeed;
      nextLv += 1;
      nextXpNeed = xpRequiredForLevel(nextLv);
      nextStatPts += ptsPerLv;
      if (nextLv % 2 === 0) nextTalentPts += 1;
    }

    const maxCap = getMaxInventorySlots(prev);
    if (q.rewards.jewels) {
      for (const [k, v] of Object.entries(q.rewards.jewels)) {
        const jt = k as JewelType;
        if ((v || 0) > 0) {
          nextInv = addJewelsToInventory(nextInv, jt, v || 0, maxCap).inventory;
        }
      }
    }
    if (q.rewards.kundunBoxTier && nextInv.length < maxCap) {
      nextInv.unshift(createKundunBoxItem(q.rewards.kundunBoxTier));
    }
    if (q.rewards.excellentItem && nextInv.length < maxCap) {
      nextInv.unshift(rollEquipmentDrop(prev.classId, prev.level + 8, true));
    }

    const unlocksMaster = Boolean(q.rewards.unlocksMaster);
    const nextMasterPoints = (prev.masterPoints || 0) + (q.rewards.masterPoints || 0);
    const nextMasterLevel = unlocksMaster ? Math.max(1, prev.masterLevel || 0) : prev.masterLevel;
    const nextMasterXp = unlocksMaster ? prev.masterXp || 0 : prev.masterXp;
    const nextMasterXpToNext = unlocksMaster
      ? prev.masterXpToNext || masterXpRequiredForLevel(Math.max(1, nextMasterLevel || 1))
      : prev.masterXpToNext;

    const updated = syncCharDerivedInventory({
      ...prev,
      level: nextLv,
      evolutionTier: unlocksMaster ? 2 : prev.evolutionTier,
      xp: nextXp,
      xpToNext: nextXpNeed,
      statPoints: nextStatPts,
      talentPoints: nextTalentPts,
      masterLevel: nextMasterLevel,
      masterXp: nextMasterXp,
      masterXpToNext: nextMasterXpToNext,
      masterPoints: nextMasterPoints,
      zen: prev.zen + q.rewards.zen,
      potions: {
        ...prev.potions,
        hp: prev.potions.hp + (q.rewards.potionsHp || 0),
      },
      inventory: nextInv,
      questItems: nextQuestItems,
      activeQuests: act,
      completedQuests: [...comp, q.id],
    });

    charRef.current = updated;
    setChar(updated);
    onSaveChar(updated);

    sfx8Bit.playChaosSuccess();
    if (q.id === 'q_master_part1') {
      pushChat(
        'Master',
        'Sistema',
        '¡Parte 1/2 de la Quest 400 completada! Recibiste +20 Pts de Atributo. Ya puedes aceptar la Parte 2/2 con Sacerdota Devin.'
      );
    }
    if (unlocksMaster) {
      sfx8Bit.playLevelUp();
      pushChat(
        'Master',
        'Sistema',
        `¡Quest 400 completada! Activaste la 3.ª Evolución, el Árbol Master, +${q.rewards.statPoints || 0} Pts de Atributo, +${q.rewards.masterPoints || 0} Pts Master y la EXP Master (x10).`
      );
    }
    pushChat(
      q.npcName,
      'Botín',
      `¡Misión "${q.title}" completada!${
        q.rewards.kundunBoxTier ? ` (+1 Caja de Kundun +${q.rewards.kundunBoxTier})` : ''
      }`
    );
  };

  const handleGoToQuest = (q: QuestDef) => {
    if (q.objectiveType === 'clear_event') {
      setActiveModal('events');
      pushChat(
        'Misión',
        'Sistema',
        `Abre Blood Castle o Devil Square para completar "${q.title}".`
      );
      return;
    }
    const targetZone = q.targetZone;
    if (!targetZone) return;

    const currentZone = worldRef.current?.zoneId || zoneId;
    if (currentZone !== targetZone) {
      if ((charRef.current.pkLevel || 0) >= 3) {
        pushChat(
          'Sistema',
          'Sistema',
          `¡Asesino Serial (Grado 3)! No puedes moverte a ${ZONES[targetZone].name}. Mata ${charRef.current.pkClearKills || 0} bichos para bajar de grado.`
        );
        return;
      }
      const reqLevel = ZONES[targetZone].recommendedLevel;
      if (targetZone !== 'lorencia' && charRef.current.level < reqLevel) {
        pushChat(
          'Misión',
          'Sistema',
          `Necesitas Nivel ${reqLevel} para viajar a ${ZONES[targetZone].name} (tienes Nivel ${charRef.current.level}).`
        );
        return;
      }
      setActiveModal('none');
      loadZone(targetZone, 1);
      pushChat(
        'Misión',
        'Sistema',
        `Viajando a ${ZONES[targetZone].name} para "${q.title}"...`
      );
    } else {
      setActiveModal('none');
    }

    const world = worldRef.current;
    if (!world || world.zoneId !== targetZone) return;

    // Guide directly toward nearest matching loot, target monster, or hunting spot
    let goalPos: { x: number; y: number } | null = null;
    let targetMobUid: string | null = null;
    let label = ZONES[targetZone].name;

    if (q.objectiveType === 'deliver_race_item') {
      let bestDropD = Infinity;
      for (const drop of world.loot) {
        if (drop.kind === 'item' && drop.item && findMatchingRaceQuestItem([drop.item], q)) {
          const d = Math.hypot(drop.x - world.playerX, drop.y - world.playerY);
          if (d < bestDropD) {
            bestDropD = d;
            goalPos = { x: drop.x, y: drop.y };
            label = drop.item.name;
          }
        }
      }
    } else if (q.objectiveType === 'collect_quest_item' && q.requiredQuestItems) {
      let bestDropD = Infinity;
      for (const drop of world.loot) {
        if (
          drop.kind === 'quest_item' &&
          drop.questItemId &&
          q.requiredQuestItems.some(
            (r) =>
              r.itemId === drop.questItemId &&
              (charRef.current.questItems?.[r.itemId] || 0) < r.count
          )
        ) {
          const d = Math.hypot(drop.x - world.playerX, drop.y - world.playerY);
          if (d < bestDropD) {
            bestDropD = d;
            goalPos = { x: drop.x, y: drop.y };
            label = drop.label;
          }
        }
      }
    }

    if (!goalPos) {
      let bestMobD = Infinity;
      for (const m of world.monsters) {
        if (m.hp <= 0) continue;
        const matches =
          q.objectiveType === 'kill_monsters'
            ? !q.targetTemplateIds || q.targetTemplateIds.includes(m.templateId)
            : q.objectiveType === 'collect_quest_item' && q.requiredQuestItems
            ? q.requiredQuestItems.some(
                (req) =>
                  (charRef.current.questItems?.[req.itemId] || 0) < req.count &&
                  doesMonsterMatchQuestDrop(m, world.zoneId, req)
              )
            : true;
        if (!matches) continue;
        const d = Math.hypot(m.x - world.playerX, m.y - world.playerY);
        if (d < bestMobD) {
          bestMobD = d;
          goalPos = { x: m.x, y: m.y };
          targetMobUid = m.uid;
          label = m.name;
        }
      }
    }

    if (!goalPos && world.huntingSpots.length > 0) {
      const sp = world.huntingSpots[0];
      goalPos = { x: sp.x, y: sp.y };
      label = sp.name || ZONES[targetZone].name;
    }

    if (goalPos) {
      world.autoPath = findTilePath(world.tiles, world.playerX, world.playerY, goalPos.x, goalPos.y);
      world.moveTarget = null;
      if (targetMobUid) world.targetMobUid = targetMobUid;
      if (currentZone === targetZone) {
        pushChat('Misión', 'Sistema', `Guiando hacia ${label} para "${q.title}"...`);
      }
    }
  };

  const handlePadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = joyPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 2 ? Math.cos(ang) * (clamped / maxR) : 0;
    const ny = dist > 2 ? Math.sin(ang) * (clamped / maxR) : 0;
    joyVecRef.current = { x: nx, y: ny };
    setJoyNub({ x: Math.cos(ang) * clamped, y: Math.sin(ang) * clamped, active: true });
  };

  const resetPadPointer = () => {
    joyVecRef.current = { x: 0, y: 0 };
    setJoyNub({ x: 0, y: 0, active: false });
  };

  const derived = useMemo(() => computeDerivedStats(char, activeBuffs), [char, activeBuffs]);
  const skills = SKILLS_BY_CLASS[char.classId];
  const buffGlobes = BUFF_GLOBES_BY_CLASS[char.classId];
  const safeSelectedSkillIdx = selectedSkillIdx < skills.length ? selectedSkillIdx : 0;
  const hpPct = Math.max(0, Math.min(100, (char.hp / derived.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (char.mp / derived.maxMp) * 100));
  const sdPct = Math.max(0, Math.min(100, (char.sd / Math.max(1, derived.maxSd)) * 100));
  const agPct = Math.max(0, Math.min(100, (char.ag / Math.max(1, derived.maxAg)) * 100));
  const xpPct = Math.max(0, Math.min(100, (char.xp / char.xpToNext) * 100));

  return (
    <div className="mu-game-shell flex h-dvh w-screen flex-col overflow-hidden bg-[#09090d] text-[#ece6d8] select-none">
      {/* Top Bar: Compact MU Online Icon Dock */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-1.5 border-b-2 border-[#4d3d28] bg-[#0d0d13] px-2 sm:px-3">
        {/* Classic MU Online Top Icon Buttons (Visible Mochila, Personaje, Skills, Talentos, Teleport, Alas, Misiones, Helper, PvP) */}
        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
          {/* Mochila / Inventario [I] - Extra prominent */}
          {(() => {
            const maxInv = getMaxInventorySlots(char);
            const isFull = char.inventory.length >= maxInv;
            return (
              <button
                type="button"
                onClick={() => { setCharInitialTab('gear'); setActiveModal('char'); }}
                title={`Mochila e Inventario [I] (${char.inventory.length}/${maxInv})${isFull ? ' — ¡INVENTARIO LLENO!' : ''}`}
                className={`relative flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  isFull
                    ? 'border-rose-400 bg-rose-950/70 text-rose-100 animate-pulse'
                    : activeModal === 'char' && charInitialTab === 'gear'
                    ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100'
                    : 'border-emerald-500/70 bg-emerald-950/35 text-emerald-200 hover:border-emerald-300 hover:bg-emerald-900/45'
                }`}
              >
                <Backpack className={`h-3.5 w-3.5 ${isFull ? 'text-rose-300' : 'text-emerald-300'}`} />
                <span className="font-pixel text-[11px] font-bold">{isFull ? '¡LLENO!' : 'Mochila'}</span>
                <span className={`px-1 font-mono-tabular text-[9px] font-bold ${isFull ? 'bg-rose-500/35 text-rose-100' : 'bg-emerald-400/20 text-emerald-200'}`}>
                  {char.inventory.length}/{maxInv}
                </span>
              </button>
            );
          })()}

          {/* Personaje / Subir Puntos [C] */}
          <button
            type="button"
            onClick={() => { setCharInitialTab('stats'); setActiveModal('char'); }}
            title={`Personaje y Puntos [C]${char.statPoints > 0 ? ` (${char.statPoints} disponibles)` : ''}`}
            className={`relative flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'char' && charInitialTab === 'stats'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline font-pixel text-[11px]">PJ</span>
            {char.statPoints > 0 && (
              <span className="bg-amber-400 px-1 font-mono-tabular text-[9px] font-bold leading-tight text-black">
                +{char.statPoints}
              </span>
            )}
          </button>

          {/* Skills [K] */}
          <button
            type="button"
            onClick={() => setActiveModal('skills')}
            title="Habilidades / Skills [K]"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'skills'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden md:inline font-pixel text-[11px]">Skills</span>
          </button>

          {/* Talentos [T] */}
          <button
            type="button"
            onClick={() => setActiveModal('talents')}
            title={`Árbol de Talentos [T]${char.talentPoints > 0 ? ` (${char.talentPoints} disponibles)` : ''}`}
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'talents'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5 text-purple-300" />
            <span className="hidden lg:inline font-pixel text-[11px]">Talentos</span>
            {char.talentPoints > 0 && (
              <span className="bg-purple-400 px-1 font-mono-tabular text-[9px] font-bold leading-tight text-black">
                +{char.talentPoints}
              </span>
            )}
          </button>

          {/* Teleport a otro mapa / Mazmorras [U] */}
          <button
            type="button"
            onClick={() => setActiveModal('dungeon')}
            title="Teleport a Mapas y Mazmorras [U]"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'dungeon'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 text-cyan-300" />
            <span className="hidden md:inline font-pixel text-[11px]">Mapa</span>
          </button>

          {/* Chaos Machine & Tienda [M] */}
          <button
            type="button"
            onClick={() => { setChaosInitialTab('wings'); setActiveModal('chaos'); }}
            title="Alas y Tienda de Lorencia [M]"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'chaos'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <Hammer className="h-3.5 w-3.5 text-rose-300" />
            <span className="hidden lg:inline font-pixel text-[11px]">Tienda</span>
          </button>

          {/* Misiones [J] */}
          <button
            type="button"
            onClick={() => { setFocusNpcId(null); setActiveModal('quest'); }}
            title="Misiones [J]"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'quest'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <ScrollText className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden lg:inline font-pixel text-[11px]">Misiones</span>
          </button>

          {/* Casa de Subastas [B] */}
          <button
            type="button"
            onClick={() => { setAuctionInitialTab('browse'); setActiveModal('auction'); }}
            title="Casa de Subastas [B] (Subastador Balthor en Lorencia)"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'auction' && auctionInitialTab !== 'mail'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <Gavel className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden lg:inline font-pixel text-[11px]">Subasta</span>
          </button>

          {/* Buzón / Correo [N] */}
          <button
            type="button"
            onClick={() => { setAuctionInitialTab('mail'); setActiveModal('auction'); }}
            title="Buzón de Correo [N]"
            className={`relative flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'auction' && auctionInitialTab === 'mail'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <Mail className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden xl:inline font-pixel text-[11px]">Buzón</span>
            {unreadMailCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center border border-rose-200 bg-rose-600 px-0.5 font-mono-tabular text-[9px] font-bold text-white">
                {unreadMailCount}
              </span>
            )}
          </button>

          {/* MU Helper Filter Config */}
          <button
            type="button"
            onClick={() => setActiveModal('helper')}
            title="Configurar MU Helper (qué ítems recoger automático)"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'helper'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : (char.helperConfig?.autoPickup ?? true)
                ? 'border-amber-500/65 bg-amber-950/30 text-amber-200 hover:border-amber-300'
                : 'border-[#6b532e] bg-[#16131c] text-stone-200 hover:border-amber-400'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline font-pixel text-[11px] font-bold">Helper</span>
          </button>

          {/* PvP ON / OFF Toggle [P] */}
          <button
            type="button"
            onClick={() => setPvpEnabled((v) => !v)}
            title="Activar/Desactivar PvP contra otros jugadores [P]"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              pvpEnabled
                ? 'border-red-500 bg-red-600/25 text-red-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-200 hover:border-red-400'
            }`}
          >
            {pvpEnabled ? (
              <Swords className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <Shield className="h-3.5 w-3.5 text-stone-400" />
            )}
            <span className="font-pixel text-[10px] font-bold">
              {pvpEnabled ? 'PvP ON' : 'PvP'}
            </span>
          </button>

          {/* Changelog (Últimos 10 cambios) */}
          <button
            type="button"
            onClick={() => setActiveModal('changelog')}
            title="Ver Changelog (Últimos 10 cambios)"
            className={`flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'changelog'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <History className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline font-pixel text-[11px] font-bold">Log</span>
          </button>

          {/* Compact Zone / Dungeon Badge on wider screens */}
          <span className="hidden xl:flex items-center gap-1.5 ml-1.5 border-l border-stone-700 pl-2 text-[11px] text-stone-300 whitespace-nowrap shrink-0">
            <span>{ZONES[zoneId].name}</span>
            {(() => {
              const zm = getZoneExpModifier(zoneId, char.level, floorNum);
              if (zm.status === 'capped') {
                return (
                  <span className="border border-rose-500/60 bg-rose-950/60 px-1 py-0.5 font-mono-tabular text-[9px] font-bold text-rose-300">
                    0% EXP
                  </span>
                );
              }
              if (zm.status === 'reduced') {
                return (
                  <span className="border border-amber-500/60 bg-amber-950/50 px-1 py-0.5 font-mono-tabular text-[9px] font-bold text-amber-300">
                    EXP {Math.round(zm.penaltyRatio * 100)}%
                  </span>
                );
              }
              if (zm.expMult > 1) {
                return (
                  <span className="border border-emerald-500/50 bg-emerald-950/45 px-1 py-0.5 font-mono-tabular text-[9px] font-bold text-emerald-300">
                    EXP x{zm.expMult.toFixed(2)}
                  </span>
                );
              }
              return null;
            })()}
          </span>
          {dungeonRun && (
            <span className="flex items-center gap-1 border border-amber-500/45 bg-amber-950/35 px-1.5 py-0.5 font-mono-tabular text-[9px] text-amber-200 whitespace-nowrap shrink-0">
              {dungeonRun.zoneId === 'blood_castle' ? (
                <>
                  <span className="text-rose-300 font-bold">
                    BC F{dungeonRun.bcStage || 1}/5
                  </span>
                  <span className="text-emerald-300 font-bold">
                    {(dungeonRun.bcPreStartSec || 0) > 0
                      ? `Inicia ${dungeonRun.bcPreStartSec}s`
                      : (dungeonRun.bcStage || 1) === 1
                      ? `Orcos ${dungeonRun.bcBridgeKills || 0}/${dungeonRun.bcBridgeGoal || BLOOD_CASTLE_BRIDGE_KILL_GOAL}`
                      : (dungeonRun.bcStage || 1) === 2
                      ? 'Puerta'
                      : (dungeonRun.bcStage || 1) === 3
                      ? `${dungeonRun.bcCourtyardKills || 0}/${dungeonRun.bcCourtyardGoal || 12}`
                      : (dungeonRun.bcStage || 1) === 4
                      ? 'Estatua'
                      : dungeonRun.completed
                      ? '¡Listo!'
                      : 'Entregar'}
                  </span>
                </>
              ) : dungeonRun.zoneId === 'devil_square' && dungeonRun.dsWave ? (
                <>
                  <span className="text-amber-300 font-bold">
                    Ol.{dungeonRun.dsWave}/{dungeonRun.dsMaxWaves || 5}
                  </span>
                  <span className="text-emerald-300 font-bold">
                    {(dungeonRun.dsWaveCountdownSec || 0) > 0
                      ? `${dungeonRun.dsWaveCountdownSec}s`
                      : `${dungeonRun.progress}/${dungeonRun.goal}`}
                  </span>
                </>
              ) : (
                <>
                  <span>P{dungeonRun.floor}</span>
                  <span className="text-emerald-300 font-bold">
                    {dungeonRun.progress}/{dungeonRun.goal}
                  </span>
                </>
              )}
              {dungeonRun.timeRemainingSec !== undefined && (
                <span className="text-rose-300 font-bold">
                  {Math.floor(dungeonRun.timeRemainingSec / 60)}:
                  {String(dungeonRun.timeRemainingSec % 60).padStart(2, '0')}
                </span>
              )}
              {dungeonRun.completed && dungeonRun.zoneId !== 'blood_castle' && (
                <button
                  type="button"
                  onClick={() => loadZone(dungeonRun.zoneId, dungeonRun.floor + 1)}
                  className="border border-emerald-400/70 bg-emerald-500/20 px-1 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/35"
                >
                  Sig.({dungeonRun.floor + 1})
                </button>
              )}
              {dungeonRun.failed && (
                <button
                  type="button"
                  onClick={() => loadZone(dungeonRun.zoneId, dungeonRun.floor)}
                  className="border border-rose-400/70 bg-rose-500/20 px-1 py-0.5 font-bold text-rose-200 hover:bg-rose-500/35"
                >
                  Reint.
                </button>
              )}
              {(dungeonRun.completed || dungeonRun.failed) && (
                <button
                  type="button"
                  onClick={() => loadZone(getValidSafeZone(char.lastSafeZoneId, char.level), 1, true)}
                  className="border border-stone-600 bg-stone-900/80 px-1 py-0.5 text-stone-200 hover:border-amber-300"
                >
                  Salir
                </button>
              )}
            </span>
          )}
        </nav>

        <div className="flex items-center gap-1 shrink-0">
          <FullscreenButton compact />
          <button
            type="button"
            onClick={() => {
              const nowMuted = sfx8Bit.toggleMute();
              setMuted(nowMuted);
              if (!nowMuted) {
                if (worldRef.current?.zoneId === 'blood_castle') {
                  const r = worldRef.current.dungeonRun;
                  if (
                    r &&
                    (r.bcPreStartSec || 0) <= 0 &&
                    (r.bcStage || 1) < 5 &&
                    !r.completed &&
                    !r.failed
                  ) {
                    sfx8Bit.playBloodCastleStart();
                  }
                } else {
                  sfx8Bit.startMusic();
                }
              }
            }}
            title={muted ? 'Activar Audio 8-Bit' : 'Silenciar Audio'}
            className="flex h-7 w-7 items-center justify-center border border-[#6b532e] bg-[#16131c] text-stone-300 hover:border-amber-400 hover:text-white"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveChar(char);
              onExitToTitle();
            }}
            title="Cambiar de Personaje"
            className="pixel-btn flex h-7 items-center gap-1 px-1.5 text-[10px] text-stone-300 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3 w-3" />
            <span className="hidden xl:inline">PJ</span>
          </button>
        </div>
      </header>

      {/* Main Playable Canvas Viewport */}
      <div className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseMove={updateMouseWorld}
          onMouseDown={handleCanvasMouseDown}
          onMouseUp={() => { mouseDownRef.current = false; }}
          onContextMenu={(e) => e.preventDefault()}
          className="pixelated h-full w-full cursor-crosshair block"
        />

        {/* Top-Right Minimap (Minimizable) & Events Stack */}
        <div className="pointer-events-none absolute right-[14px] top-[14px] z-20 flex flex-col items-end gap-1.5">
          {minimapMinimized ? (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex h-7 items-center border border-[#6b532e] bg-[#09090d]/92 font-pixel text-[11px] text-amber-300"
            >
              <button
                type="button"
                onClick={() => setMinimapMinimized(false)}
                title="Mostrar minimapa"
                aria-label="Mostrar minimapa"
                className="flex h-full items-center gap-1 px-2 hover:bg-amber-500/15 hover:text-amber-200"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Mapa</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('map')}
                title="Abrir mapa táctico [TAB]"
                aria-label="Abrir mapa táctico"
                className="flex h-full items-center border-l border-[#6b532e]/70 px-1.5 hover:bg-amber-500/15 hover:text-amber-200"
              >
                <Maximize2 className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto relative h-[106px] w-[152px]"
            >
              <button
                type="button"
                onClick={() => setActiveModal('map')}
                title="Tocar para ampliar mapa táctico, ver Bosses/Élites y auto-navegar [TAB]"
                className="group flex h-full w-full cursor-pointer flex-col justify-end border border-transparent hover:border-amber-300/80"
              >
                <span className="flex w-full items-center justify-between bg-[#09090d]/85 px-1.5 py-0.5 font-pixel text-[10px] text-amber-300 group-hover:text-amber-200">
                  <span>Mapa [TAB]</span>
                  <Maximize2 className="h-2.5 w-2.5" />
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMinimapMinimized(true);
                }}
                title="Minimizar mapa"
                aria-label="Minimizar mapa"
                className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center border border-[#6b532e]/90 bg-[#09090d]/90 text-amber-300 hover:border-amber-300 hover:bg-amber-500/20"
              >
                <Minus className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Events Button (Below Top-Right Minimap) */}
          <button
            type="button"
            onClick={() => setActiveModal('events')}
            onMouseDown={(e) => e.stopPropagation()}
            title="Ver eventos en vivo y próximos eventos"
            className={`pointer-events-auto flex items-center justify-center gap-1.5 border px-2 py-1 font-pixel text-[11px] font-bold transition-colors ${
              minimapMinimized ? 'w-auto' : 'w-[152px] py-1.5 text-xs'
            } ${
              invLive || wwLive || rabbitLive || bcOpen
                ? 'border-amber-400 bg-[#18120c]/90 text-amber-200 hover:border-amber-300 hover:text-amber-100'
                : 'border-[#6b532e] bg-[#09090d]/90 text-stone-100 hover:border-amber-400 hover:text-amber-300'
            }`}
          >
            <Flame className={`h-3.5 w-3.5 ${invLive || wwLive || rabbitLive || bcOpen ? 'text-amber-400 animate-pulse' : 'text-amber-300'}`} />
            <span>Eventos</span>
            {(invLive || wwLive || rabbitLive || bcOpen) && (
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        </div>

        {/* Blood Castle 30-Second Pre-Event Top Countdown (keeps character unobstructed) */}
        {dungeonRun &&
          dungeonRun.zoneId === 'blood_castle' &&
          !dungeonRun.completed &&
          !dungeonRun.failed &&
          (dungeonRun.bcPreStartSec || 0) > 0 && (
            <div className="pointer-events-none absolute left-1/2 top-4 sm:top-5 z-30 w-[86%] max-w-sm -translate-x-1/2 border-2 border-rose-500/80 bg-[#14070b]/90 px-4 py-2.5 text-center shadow-[0_0_24px_rgba(225,29,72,0.45)]">
              <div className="font-pixel text-[10px] uppercase tracking-[0.22em] text-rose-300">
                Blood Castle
              </div>
              <div className="mt-0.5 font-pixel text-sm sm:text-base font-bold text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                Comenzará en{' '}
                <span className="font-mono-tabular text-amber-300">
                  {dungeonRun.bcPreStartSec}
                </span>{' '}
                {dungeonRun.bcPreStartSec === 1 ? 'segundo' : 'segundos'}
              </div>
              <div className="mt-1 font-mono-tabular text-2xl sm:text-3xl font-black leading-none text-rose-200 drop-shadow-[0_0_10px_rgba(244,63,94,0.85)]">
                {dungeonRun.bcPreStartSec}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden border border-rose-500/50 bg-[#2a0c14]">
                <div
                  className={`h-full bg-gradient-to-r from-rose-600 via-amber-400 to-rose-500 transition-all duration-700 ${
                    (dungeonRun.bcPreStartSec || 0) % 10 === 0 ? 'brightness-125' : ''
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(0, ((dungeonRun.bcPreStartSec || 0) / 30) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

        {/* Classic MU Online Center-Screen Floating Yellow Blinking Notice */}
        {globalNotice && (
          <div className="pointer-events-none absolute left-1/2 top-[54%] z-30 w-[92%] max-w-2xl -translate-x-1/2 -translate-y-1/2 px-4 text-center">
            <span className="mu-notice-blink inline-block font-pixel text-base sm:text-xl font-bold tracking-wide">
              {globalNotice.text}
            </span>
          </div>
        )}

        {/* Top-Left HUD Stack directly below MU REVOL */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-col items-start gap-2">
          {/* Compact Auto-Attack Green Play Button (~half size) */}
          <button
            type="button"
            onClick={() => setAutoHunt((v) => !v)}
            onMouseDown={(e) => e.stopPropagation()}
            title="Ataque Automático / MU Helper Auto-Caza (Tecla Z)"
            className={`pointer-events-auto flex h-6 items-center gap-1 border px-1.5 font-pixel text-[10px] font-bold leading-none transition-all whitespace-nowrap ${
              autoHunt
                ? 'border-emerald-200 bg-emerald-500 text-[#052e16] shadow-[0_0_8px_rgba(16,185,129,0.75)] hover:bg-emerald-400'
                : 'border-emerald-400 bg-emerald-600/95 text-white shadow-[0_0_6px_rgba(16,185,129,0.45)] hover:bg-emerald-500'
            }`}
          >
            {autoHunt ? (
              <Pause className="h-2.5 w-2.5 shrink-0 fill-current" />
            ) : (
              <Play className="h-2.5 w-2.5 shrink-0 translate-x-[0.5px] fill-current" />
            )}
            <span>{autoHunt ? 'ON' : 'Auto'}</span>
          </button>

          {/* Active Quest Mini-Tracker (Minimizable) */}
          {Object.keys(char.activeQuests || {}).length > 0 && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className={`pixel-panel pointer-events-auto opacity-90 hover:opacity-100 ${
                questsMinimized ? 'px-2 py-1' : 'max-w-xs px-3 py-2'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFocusNpcId(null);
                    setActiveModal('quest');
                  }}
                  title="Ver misiones activas [J]"
                  className="flex items-center gap-1.5 font-pixel text-[11px] sm:text-xs font-bold text-amber-300 hover:text-amber-200 whitespace-nowrap"
                >
                  <ScrollText className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Misiones{questsMinimized ? ` (${Object.keys(char.activeQuests || {}).length})` : ' Activas'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuestsMinimized((v) => !v);
                  }}
                  title={questsMinimized ? 'Expandir misiones activas' : 'Minimizar misiones activas'}
                  aria-label={questsMinimized ? 'Expandir misiones activas' : 'Minimizar misiones activas'}
                  className="flex h-5 w-5 shrink-0 items-center justify-center border border-[#6b532e]/80 bg-[#0d0d14] text-amber-300 hover:border-amber-300 hover:bg-amber-500/20"
                >
                  {questsMinimized ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronUp className="h-3 w-3" />
                  )}
                </button>
              </div>
              {!questsMinimized && (
                <div
                  onClick={() => {
                    setFocusNpcId(null);
                    setActiveModal('quest');
                  }}
                  className="mt-1 cursor-pointer space-y-1"
                >
                  {QUESTS.filter((q) => q.id in (char.activeQuests || {})).map((q) => {
                    const collectProg =
                      q.objectiveType === 'collect_quest_item'
                        ? getCollectQuestProgress(char.questItems, q)
                        : null;
                    const prog =
                      q.objectiveType === 'deliver_race_item'
                        ? findMatchingRaceQuestItem(char.inventory, q)
                          ? 1
                          : 0
                        : q.objectiveType === 'collect_quest_item'
                        ? collectProg?.current || 0
                        : (char.activeQuests || {})[q.id] || 0;
                    const goalTotal =
                      q.objectiveType === 'collect_quest_item'
                        ? collectProg?.total || q.goal
                        : q.goal;
                    const done =
                      q.objectiveType === 'collect_quest_item'
                        ? isCollectQuestComplete(char.questItems, q)
                        : prog >= goalTotal;
                    return (
                      <div key={q.id} className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="truncate text-stone-200">{q.title}</span>
                        <span className={`font-mono-tabular font-bold ${done ? 'text-emerald-400' : 'text-amber-300'}`}>
                          {done ? 'Listo!' : `${prog}/${goalTotal}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* PK / Murderer Status Indicator */}
          {(char.pkLevel || 0) > 0 && (
            <div
              className={`border-2 px-3 py-1.5 ${
                (char.pkLevel || 0) >= 3
                  ? 'border-red-500 bg-red-950/85 text-red-200'
                  : (char.pkLevel || 0) === 2
                  ? 'border-rose-500 bg-rose-950/80 text-rose-200'
                  : 'border-orange-400 bg-orange-950/80 text-orange-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-pixel text-xs font-bold">
                <Skull className="h-3.5 w-3.5" />
                <span>
                  {PK_LABELS[(char.pkLevel || 0) as 0 | 1 | 2 | 3]} (Grado {char.pkLevel})
                </span>
              </div>
              <div className="font-mono-tabular text-[11px]">
                Purificar: {char.pkClearKills || 0} bichos
                {(char.pkLevel || 0) >= 3 && ' · Sin Teleport/Tienda'}
              </div>
            </div>
          )}
        </div>

        {/* Semi-Invisible Bottom-Left Virtual Movement Pad (out of the way) */}
        <div
          ref={joyPadRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            handlePadPointer(e);
          }}
          onPointerMove={(e) => {
            if (joyNub.active) {
              e.stopPropagation();
              handlePadPointer(e);
            }
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            resetPadPointer();
          }}
          onPointerCancel={resetPadPointer}
          title="Pad direccional táctil / ratón"
          className={`absolute left-2.5 bottom-2.5 z-20 flex h-20 w-20 touch-none items-center justify-center rounded-full border border-white/15 bg-white/[0.04] backdrop-blur-[1px] transition-opacity duration-150 ${
            joyNub.active ? 'opacity-75 border-amber-300/60' : 'opacity-30 hover:opacity-70'
          }`}
        >
          {/* Subtle crosshairs */}
          <div className="pointer-events-none absolute inset-x-3.5 h-px bg-white/10" />
          <div className="pointer-events-none absolute inset-y-3.5 w-px bg-white/10" />
          {/* Movable thumb nub */}
          <div
            className="pointer-events-none h-7 w-7 rounded-full border border-white/30 bg-white/15"
            style={{
              transform: `translate(${joyNub.x}px, ${joyNub.y}px)`,
            }}
          />
        </div>

        {/* Bottom-Right 3 Buff/Utility Globes + Primary Attack Button */}
        <div className="absolute right-2.5 bottom-2.5 z-20 flex flex-col items-end gap-1.5">
          <div className="flex items-end gap-2">
            {/* 3 Circular Buff / Utility Globes */}
            <div className="flex items-center gap-1.5">
              {buffGlobes.map((buff, bIdx) => {
                const unlocked = char.level >= buff.unlockLevel;
                const wallNow = Date.now();
                const perfNow = performance.now();
                const activeEntry = activeBuffs[buff.id];
                const isActive = Boolean(activeEntry && activeEntry.until > wallNow);
                const remActiveSec = isActive ? Math.max(1, Math.ceil((activeEntry.until - wallNow) / 1000)) : 0;
                const cdUntil = cooldowns[buff.id] || 0;
                const onCd = cdUntil > perfNow;
                const cdSec = onCd ? Math.max(1, Math.ceil((cdUntil - perfNow) / 1000)) : 0;
                const hotkeyLabel = bIdx === 0 ? 'F' : bIdx === 1 ? 'G' : 'H';

                return (
                  <button
                    key={buff.id}
                    type="button"
                    disabled={!unlocked}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      castBuffGlobe(buff);
                    }}
                    title={`${buff.name} [${hotkeyLabel}] · ${buff.description} (${buff.manaCost} MP)`}
                    style={{ borderColor: isActive ? '#34d399' : buff.color }}
                    className={`relative flex h-14 w-14 flex-col items-center justify-center overflow-hidden rounded-full border-2 px-1 transition-transform active:scale-95 select-none ${
                      isActive
                        ? 'bg-[#122620]/90 ring-2 ring-emerald-400/75'
                        : 'bg-[#0d0d13]/85 hover:bg-[#191724]/95'
                    } ${!unlocked ? 'opacity-45' : ''}`}
                  >
                    <span
                      className="w-full truncate text-center font-pixel text-[9px] font-bold leading-tight drop-shadow"
                      style={{ color: isActive ? '#6ee7b7' : buff.color }}
                    >
                      {buff.shortLabel}
                    </span>
                    <span className="mt-0.5 font-mono-tabular text-[9px] font-bold text-stone-200">
                      {isActive ? `${remActiveSec}s` : hotkeyLabel}
                    </span>
                    {onCd && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/65 font-mono-tabular text-[11px] font-bold text-amber-300">
                        {cdSec}s
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Primary Attack Button (Same height h-20 w-20 as Left Pad) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                attackBtnDownRef.current = true;
                triggerNearestAttack();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                attackBtnDownRef.current = false;
              }}
              onPointerLeave={() => {
                attackBtnDownRef.current = false;
              }}
              onPointerCancel={() => {
                attackBtnDownRef.current = false;
              }}
              title="Mantén apretado o toca para atacar al objetivo más cercano"
              className="flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 border-rose-400/65 bg-rose-950/45 text-rose-100 backdrop-blur-[1px] transition-colors hover:border-rose-300 hover:bg-rose-900/65 active:scale-95 select-none"
            >
              <Swords className="h-7 w-7 text-rose-300" />
              <span className="mt-1 font-pixel text-[10px] font-bold tracking-wide text-amber-200">
                ATACAR
              </span>
            </button>
          </div>
        </div>

        {/* World Chat Box (shifted neatly beside the bottom-left pad) */}
        <div className="absolute left-[104px] bottom-2.5 hidden sm:flex w-64 flex-col border border-stone-800/85 bg-[#09090d]/80">
          <div className="h-24 overflow-y-auto p-1.5 space-y-0.5 text-[11px]">
            {chatMessages.map((m) => (
              <div key={m.id} className="leading-snug">
                <span
                  className={
                    m.channel === 'Sistema'
                      ? 'text-amber-400 font-semibold'
                      : m.channel === 'Botín'
                      ? 'text-emerald-400 font-semibold'
                      : m.channel === 'Combate'
                      ? 'text-sky-400 font-semibold'
                      : 'text-stone-300 font-semibold'
                  }
                >
                  [{m.sender}]:
                </span>{' '}
                <span className="text-stone-200">{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="flex border-t border-stone-800">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Chat de mundo..."
              className="flex-1 bg-transparent px-2 py-1 text-xs text-white placeholder:text-stone-500 focus:outline-none"
            />
            <button type="submit" className="px-2 text-amber-400 hover:text-amber-300" aria-label="Enviar">
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Bottom MU Online Classic HUD (Flush to Bottom, Left & Right Screen Edges) */}
      <footer className="w-full shrink-0 border-t-2 border-[#5c4829] bg-[#0e0c13]">
        <div className="flex w-full items-stretch justify-between gap-2">
          {/* Flush Left: Classic MU Crimson HP Orb + Life & SD Bars */}
          <div className="flex items-center gap-2 border-r border-[#33291b] bg-[#130b10] px-2 py-1.5">
            <div className="relative flex h-12 w-12 shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 border-red-500/80 bg-[#1a070a] font-mono-tabular shadow-[inset_0_0_10px_rgba(0,0,0,0.8)]">
              <div
                className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-red-700 via-red-600 to-rose-400 transition-all duration-150"
                style={{ height: `${hpPct}%` }}
              />
              <span className="relative z-10 text-[9px] font-bold text-white drop-shadow">VIDA</span>
              <span className="relative z-10 text-[10px] font-bold text-white drop-shadow">
                {char.hp}
              </span>
            </div>

            <div className="hidden md:flex w-32 flex-col gap-1 font-mono-tabular">
              <div className="flex items-center justify-between text-[10px] text-amber-300 font-pixel">
                <span className="truncate font-bold">{char.name}</span>
                <span>Nv.{char.level}</span>
              </div>
              <div>
                <div className="flex justify-between text-[9px] text-red-300">
                  <span>HP</span>
                  <span>{char.hp}/{derived.maxHp}</span>
                </div>
                <div className="h-2 w-full border border-red-950 bg-[#090609]">
                  <div className="h-full bg-gradient-to-r from-red-700 to-rose-400 transition-all duration-150" style={{ width: `${hpPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[9px] text-amber-200">
                  <span>SD</span>
                  <span>{char.sd}/{derived.maxSd}</span>
                </div>
                <div className="h-1.5 w-full border border-amber-950 bg-[#090609]">
                  <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${sdPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Center: Potions + Class Skills (expanded into freed 4th slot space) */}
          <div className="flex flex-1 max-w-2xl items-center justify-center gap-1.5 sm:gap-2">
            {/* Potions */}
            <button
              type="button"
              onClick={() => usePotion('hp')}
              className="pixel-btn flex h-12 w-11 shrink-0 flex-col items-center justify-center text-[10px] font-mono-tabular"
              title="Poción HP (Tecla Q)"
            >
              <span className="font-bold text-red-400">Q·HP</span>
              <span className="text-white">{char.potions.hp}</span>
            </button>
            <button
              type="button"
              onClick={() => usePotion('mp')}
              className="pixel-btn flex h-12 w-11 shrink-0 flex-col items-center justify-center text-[10px] font-mono-tabular"
              title="Poción MP (Tecla E)"
            >
              <span className="font-bold text-sky-400">E·MP</span>
              <span className="text-white">{char.potions.mp}</span>
            </button>

            <div className="mx-1 h-9 w-px shrink-0 bg-stone-800" />

            {/* Class Attack Skills */}
            {skills.map((sk, idx) => {
              const prog = char.skillProgress[sk.id] || { rank: 1, uses: 0, xp: 0, xpToNext: 25 };
              const unlocked = char.level >= sk.unlockLevel;
              const isSelected = safeSelectedSkillIdx === idx;
              const onCd = (cooldowns[sk.id] || 0) > performance.now();

              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => {
                    setSelectedSkillIdx(idx);
                    castSkill(idx);
                  }}
                  title={`${sk.name} (Rango ${prog.rank}) · ${sk.description}`}
                  className={`relative flex h-12 flex-1 min-w-[56px] max-w-[140px] flex-col items-center justify-center border-2 px-1.5 transition-colors ${
                    isSelected
                      ? 'border-amber-400 bg-[#231d29]'
                      : 'border-stone-700 bg-[#14141c] hover:border-stone-500'
                  } ${!unlocked ? 'opacity-45' : ''}`}
                >
                  <span className="absolute left-1 top-0.5 font-mono-tabular text-[9px] text-stone-400">
                    {idx + 1}
                  </span>
                  <span className="absolute right-1 top-0.5 font-mono-tabular text-[9px] font-bold text-amber-300">
                    R{prog.rank}
                  </span>
                  <span
                    className="mt-2 w-full truncate text-center font-pixel text-[11px] font-bold"
                    style={{ color: sk.color }}
                  >
                    {sk.name}
                  </span>
                  {onCd && <div className="absolute inset-0 bg-black/55" />}
                </button>
              );
            })}

            {/* Habilidad Especial (hidden for DW and DK so only 3 attack powers appear below) */}
            {char.classId !== 'dw' && char.classId !== 'dk' && (
              <button
                type="button"
                onClick={castSpecialAbility}
                title={`${SPECIAL_ABILITY_SKILL.name} (Tecla 6 o H) · ${SPECIAL_ABILITY_SKILL.description}`}
                className="relative flex h-12 flex-1 min-w-[60px] max-w-[120px] flex-col items-center justify-center border-2 border-amber-400 bg-gradient-to-b from-amber-500/25 to-orange-950/50 px-1.5 transition-colors hover:border-yellow-300"
              >
                <span className="absolute left-1 top-0.5 font-mono-tabular text-[9px] font-bold text-amber-200">
                  H
                </span>
                <span className="absolute right-1 top-0.5 font-mono-tabular text-[9px] font-bold text-orange-300">
                  ESP
                </span>
                <span className="mt-2 w-full truncate text-center font-pixel text-[11px] font-bold text-yellow-300">
                  Aura Dorada
                </span>
                {(cooldowns[SPECIAL_ABILITY_SKILL.id] || 0) > performance.now() && (
                  <div className="absolute inset-0 bg-black/60" />
                )}
              </button>
            )}

            <div className="mx-1 h-9 w-px bg-stone-800" />

            {/* Helper Config + Quick Warp */}
            <button
              type="button"
              onClick={() => setActiveModal('helper')}
              className="pixel-btn flex h-12 items-center gap-1 px-2 text-xs font-pixel font-bold text-amber-300 whitespace-nowrap"
              title="Configurar MU Helper (Auto-Recoger Joyas, Excelentes, Cajas...)"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden xl:inline">Helper</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('dungeon')}
              className="pixel-btn flex h-12 items-center gap-1.5 px-2.5 text-xs font-pixel font-bold text-amber-300 whitespace-nowrap"
              title="Mazmorras y Mapa (Tecla U)"
            >
              <Compass className="h-4 w-4" />
              <span className="hidden lg:inline">Mapa [U]</span>
            </button>

            <button
              type="button"
              onClick={() => { setFocusNpcId(null); setActiveModal('quest'); }}
              className="pixel-btn flex h-12 items-center gap-1 px-2 text-xs font-pixel font-bold text-amber-300 md:hidden"
              title="Misiones"
            >
              <ScrollText className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('char')}
              className="pixel-btn flex h-12 items-center gap-1 px-2 text-xs font-pixel font-bold text-stone-200 md:hidden"
              title="Personaje"
            >
              <Shield className="h-4 w-4" />
            </button>
          </div>

          {/* Flush Right: Classic MU Energy (MP + AG) Bars & Sapphire Orb */}
          <div className="flex items-center gap-2 border-l border-[#33291b] bg-[#0b1019] px-2 py-1.5">
            {Object.values(activeBuffs)
              .filter((b) => b.until > Date.now())
              .map((b) => {
                const remSec = Math.max(1, Math.ceil((b.until - Date.now()) / 1000));
                const remLabel =
                  remSec >= 60 ? `${Math.floor(remSec / 60)}m ${remSec % 60}s` : `${remSec}s`;
                const isElfBuff = b.id === 'elf_soldier';
                return (
                  <div
                    key={b.id}
                    style={
                      isElfBuff
                        ? { borderImage: 'linear-gradient(90deg, #ef4444, #22c55e) 1' }
                        : { borderColor: b.color }
                    }
                    className={`${isElfBuff ? 'hidden sm:flex' : 'hidden xl:flex'} items-center gap-1 border bg-[#0d111a] px-2 py-1 text-[10px] font-pixel text-stone-100`}
                  >
                    {isElfBuff ? (
                      <span className="flex items-center gap-1">
                        <span className="text-red-400 font-bold">+35%DMG</span>
                        <span className="text-stone-500">/</span>
                        <span className="text-emerald-400 font-bold">+35%DEF</span>
                      </span>
                    ) : (
                      <span style={{ color: b.color }}>{b.name}</span>
                    )}
                    <span className="font-mono-tabular text-stone-300">{remLabel}</span>
                  </div>
                );
              })}

            <div className="hidden md:flex w-32 flex-col gap-1 font-mono-tabular">
              <div className="flex items-center justify-between text-[10px] text-amber-300">
                <span>Zen {char.zen.toLocaleString()}</span>
              </div>
              <div>
                <div className="flex justify-between text-[9px] text-sky-300">
                  <span>ENERGÍA</span>
                  <span>{char.mp}/{derived.maxMp}</span>
                </div>
                <div className="h-2 w-full border border-sky-950 bg-[#060911]">
                  <div className="h-full bg-gradient-to-r from-blue-700 to-sky-400 transition-all duration-150" style={{ width: `${mpPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[9px] text-purple-300">
                  <span>AG</span>
                  <span>{char.ag}/{derived.maxAg}</span>
                </div>
                <div className="h-1.5 w-full border border-purple-950 bg-[#060911]">
                  <div className="h-full bg-purple-400 transition-all duration-150" style={{ width: `${agPct}%` }} />
                </div>
              </div>
            </div>

            <div className="relative flex h-12 w-12 shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 border-sky-500/80 bg-[#07101f] font-mono-tabular shadow-[inset_0_0_10px_rgba(0,0,0,0.8)]">
              <div
                className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-blue-700 via-sky-500 to-cyan-300 transition-all duration-150"
                style={{ height: `${mpPct}%` }}
              />
              <span className="relative z-10 text-[9px] font-bold text-white drop-shadow">MP</span>
              <span className="relative z-10 text-[10px] font-bold text-white drop-shadow">
                {char.mp}
              </span>
            </div>
          </div>
        </div>

        {/* Flush Bottom Edge: Classic Full-Width Life, Energy & EXP Margin Strip */}
        <div className="grid w-full grid-cols-12 border-t border-stone-900 bg-[#07070b]">
          {/* Vida Bar */}
          <div className="col-span-3 relative h-2.5 border-r border-stone-900 bg-[#18070a]">
            <div className="h-full bg-gradient-to-r from-red-700 to-rose-400 transition-all duration-150" style={{ width: `${hpPct}%` }} />
            <span className="absolute inset-0 flex items-center justify-center font-mono-tabular text-[8px] font-bold text-white drop-shadow">
              VIDA {char.hp}/{derived.maxHp}
            </span>
          </div>
          {/* EXP Bar */}
          <div className="col-span-6 relative h-2.5 border-r border-stone-900 bg-[#0a090d]">
            <div className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200 transition-all duration-200" style={{ width: `${xpPct}%` }} />
            <span className="absolute inset-0 flex items-center justify-center font-mono-tabular text-[8px] font-bold text-white drop-shadow">
              EXP {xpPct.toFixed(1)}%
            </span>
          </div>
          {/* Energía (MP) Bar */}
          <div className="col-span-3 relative h-2.5 bg-[#07101f]">
            <div className="h-full bg-gradient-to-r from-blue-700 to-sky-400 transition-all duration-150" style={{ width: `${mpPct}%` }} />
            <span className="absolute inset-0 flex items-center justify-center font-mono-tabular text-[8px] font-bold text-white drop-shadow">
              ENERGÍA {char.mp}/{derived.maxMp}
            </span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {activeModal === 'char' && (
        <CharacterPanel
          char={char}
          initialTab={charInitialTab}
          onAddStat={handleAddStat}
          onAutoAllocateStats={handleAutoAllocateStats}
          onEquipItem={handleEquipItem}
          onUnequipItem={handleUnequipItem}
          onSellItem={handleSellItem}
          onSellMultipleItems={handleSellMultipleItems}
          onUpgradeItem={handleUpgradeItem}
          onOpenKundunBox={handleOpenKundunBox}
          onMergeJewelStacks={handleMergeJewelStacks}
          onDepositFragments={handleDepositFragments}
          onUsePotion={usePotion}
          onCustomizeClass={(patch) =>
            setChar((prev) => ({
              ...prev,
              subclassSpec: patch.subclassSpec ?? prev.subclassSpec,
              appearance: {
                ...prev.appearance,
                armorTint: patch.armorTint ?? prev.appearance.armorTint,
                hairTint: patch.hairTint ?? prev.appearance.hairTint,
                auraStyle: patch.auraStyle ?? prev.appearance.auraStyle,
              },
            }))
          }
          onEvolveClass={() => {
            setChar((prev) => {
              if (prev.evolutionTier === 0 && prev.level >= 150 && prev.zen >= 5000) {
                sfx8Bit.playLevelUp();
                return { ...prev, evolutionTier: 1, zen: prev.zen - 5000, talentPoints: prev.talentPoints + 3 };
              }
              if (prev.evolutionTier === 1 && prev.level >= 400 && prev.zen >= 25000) {
                sfx8Bit.playLevelUp();
                return { ...prev, evolutionTier: 2, zen: prev.zen - 25000, talentPoints: prev.talentPoints + 5 };
              }
              return prev;
            });
          }}
          onResetChar={() => {
            const prev = charRef.current;
            if (prev.level < 350) return;
            sfx8Bit.playChaosSuccess();
            const nextResets = prev.resets + 1;
            const nextStatPoints = nextResets * RESET_STAT_POINTS;
            const resetStats = { ...CLASS_META[prev.classId].baseStats };
            const reborn: CharacterState = {
              ...prev,
              level: 1,
              xp: 0,
              xpToNext: xpRequiredForLevel(1),
              resets: nextResets,
              stats: resetStats,
              statPoints: nextStatPoints,
              talentPoints: prev.talentPoints + 3,
              lastSafeZoneId: 'lorencia',
            };
            const nextDer = computeDerivedStats(reborn, activeBuffsRef.current);
            reborn.hp = nextDer.maxHp;
            reborn.mp = nextDer.maxMp;
            reborn.ag = nextDer.maxAg;
            reborn.sd = nextDer.maxSd;
            charRef.current = reborn;
            setAutoHunt(false);
            setChar(reborn);
            onSaveChar(reborn);
            loadZone('lorencia', 1, true);
            if (worldRef.current) {
              addFloat(
                worldRef.current.playerX,
                worldRef.current.playerY,
                `¡RENACIMIENTO #${nextResets}! (${nextStatPoints} Pts)`,
                '#fde047',
                1.5
              );
            }
            pushChat(
              'Renacimiento',
              'Sistema',
              `¡Renacimiento #${nextResets} completado! Volviste a Nivel 1 en Lorencia, se reiniciaron tus atributos base y tienes ${nextStatPoints} puntos acumulativos para repartir (+3 talentos).`
            );
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'talents' && (
        <TalentTreeModal
          char={char}
          onUpgradeTalent={handleUpgradeTalent}
          onResetTalents={handleResetTalents}
          onUpgradeMasterTalent={handleUpgradeMasterTalent}
          onResetMasterTalents={handleResetMasterTalents}
          onOpenQuests={() => setActiveModal('quest')}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'skills' && (
        <SkillsMasteryModal
          char={char}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'chaos' && (
        <ChaosMachineModal
          char={char}
          initialTab={chaosInitialTab}
          onCraftChaosWeapon={handleCraftChaosWeapon}
          onCraftS1Wings={handleCraftS1Wings}
          onCraftBloodCloak={handleCraftBloodCloak}
          onCraftDevilInvitation={handleCraftDevilInvitation}
          onCraftAbyssalBag={handleCraftAbyssalBag}
          onBuyShopItem={handleBuyShopItem}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'dungeon' && (
        <DungeonSelectorModal
          currentZone={zoneId}
          playerLevel={char.level}
          pkLevel={char.pkLevel || 0}
          pkClearKills={char.pkClearKills || 0}
          bloodCastleOpen={bcOpen}
          bloodCastleCountdownSec={bcTimerSec}
          invisibilityCloaks={char.bloodMaterials?.invisibilityCloak ?? 0}
          devilInvitations={char.bloodMaterials?.devilInvitation ?? 0}
          onOpenChaos={() => {
            setChaosInitialTab('wings');
            setActiveModal('chaos');
          }}
          onWarp={(z, fl) => {
            if ((charRef.current.pkLevel || 0) >= 3) {
              pushChat('Sistema', 'Sistema', 'Asesino Serial (Grado 3): No puedes moverte a otros mapas.');
              return;
            }
            const reqLevel = ZONES[z].recommendedLevel;
            if (z !== 'lorencia' && charRef.current.level < reqLevel) {
              pushChat(
                'Sistema',
                'Sistema',
                `Nivel insuficiente para ${ZONES[z].name}. Requiere Nivel ${reqLevel} (tienes Nivel ${charRef.current.level}).`
              );
              return;
            }
            loadZone(z, fl);
            setActiveModal('none');
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'quest' && (
        <QuestModal
          char={char}
          currentZoneId={zoneId}
          focusNpcId={focusNpcId}
          onAcceptQuest={handleAcceptQuest}
          onClaimQuest={handleClaimQuest}
          onGoToQuest={handleGoToQuest}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'map' && worldRef.current && (
        <TacticalMapModal
          zoneId={zoneId}
          playerLevel={char.level}
          tiles={worldRef.current.tiles}
          monsters={worldRef.current.monsters}
          npcs={worldRef.current.npcs}
          huntingSpots={worldRef.current.huntingSpots}
          activeQuests={char.activeQuests}
          completedQuests={char.completedQuests}
          inventory={char.inventory}
          playerX={worldRef.current.playerX}
          playerY={worldRef.current.playerY}
          autoPath={worldRef.current.autoPath}
          onNavigateTo={(wx, wy, label, targetMobUid) => {
            const world = worldRef.current;
            if (!world) return;
            world.autoPath = findTilePath(world.tiles, world.playerX, world.playerY, wx, wy);
            world.moveTarget = null;
            if (targetMobUid) world.targetMobUid = targetMobUid;
            setActiveModal('none');
            pushChat('Navegación', 'Sistema', `Caminando automáticamente hacia ${label || 'Zona de Caza'}...`);
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'helper' && (
        <HelperModal
          config={char.helperConfig}
          autoHunt={autoHunt}
          onToggleAutoHunt={() => setAutoHunt((v) => !v)}
          onUpdateConfig={(nextCfg) => setChar((prev) => ({ ...prev, helperConfig: nextCfg }))}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'vault' && (
        <VaultModal
          char={char}
          vault={vault}
          onDepositItem={handleDepositToVault}
          onWithdrawItem={handleWithdrawFromVault}
          onDepositZen={handleDepositVaultZen}
          onWithdrawZen={handleWithdrawVaultZen}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'auction' && (
        <AuctionMailboxModal
          char={char}
          authUser={authUser}
          authReady={authReady}
          onSignInGoogle={onSignInGoogle}
          activeAuctions={activeAuctions}
          myAuctions={myAuctions}
          mailMessages={mailMessages}
          initialTab={auctionInitialTab}
          onDeductForListing={handleDeductForListing}
          onRefundFailedListing={handleRefundFailedListing}
          onDeductForPurchase={handleDeductForPurchase}
          onRefundFailedPurchase={handleRefundFailedPurchase}
          onClaimMail={handleClaimMail}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'changelog' && (
        <ChangelogModal onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'events' && (
        <EventsModal
          currentZone={zoneId}
          playerLevel={char.level}
          pkLevel={char.pkLevel || 0}
          pkClearKills={char.pkClearKills || 0}
          bloodCastleOpen={bcOpen}
          bloodCastleCountdownSec={bcTimerSec}
          invasionLive={invLive}
          invasionLiveSec={invLiveSec}
          invasionCountdownSec={invasionCountdownSec}
          activeInvasionCount={activeInvasionCount}
          wwLive={wwLive}
          wwLiveSec={wwLiveSec}
          wwCountdownSec={wwCountdownSec}
          activeWwCount={activeWwCount}
          rabbitLive={rabbitLive}
          rabbitLiveSec={rabbitLiveSec}
          rabbitCountdownSec={rabbitCountdownSec}
          activeRabbitCount={activeRabbitCount}
          rabbitZoneId={rabbitZoneId}
          invisibilityCloaks={char.bloodMaterials?.invisibilityCloak ?? 0}
          devilInvitations={char.bloodMaterials?.devilInvitation ?? 0}
          onWarpEvent={(evZone) => {
            if ((charRef.current.pkLevel || 0) >= 3) {
              pushChat('Sistema', 'Sistema', 'Asesino Serial (Grado 3): No puedes moverte a otros mapas.');
              return;
            }
            const reqLevel = ZONES[evZone].recommendedLevel;
            if (evZone !== 'lorencia' && charRef.current.level < reqLevel) {
              pushChat(
                'Sistema',
                'Sistema',
                `Nivel insuficiente para ${ZONES[evZone].name}. Requiere Nivel ${reqLevel} (tienes Nivel ${charRef.current.level}).`
              );
              return;
            }
            loadZone(evZone, 1);
            setActiveModal('none');
          }}
          onOpenChaos={() => {
            setChaosInitialTab('wings');
            setActiveModal('chaos');
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'elf_soldier' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="w-full max-w-md border-2 border-sky-400/70 bg-[#10121c] p-5 text-stone-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div>
                <h2 className="font-pixel text-lg font-bold text-sky-300">
                  Soldado Elfa
                </h2>
                <p className="text-[11px] text-stone-400">
                  Guardiana de Entrada de Ciudad · Bendición de Inicio
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="border border-stone-700 bg-stone-900 px-2.5 py-1 text-xs font-bold text-stone-300 hover:bg-stone-800"
              >
                Cerrar
              </button>
            </div>

            {char.resets >= 3 ? (
              <div className="mt-4 space-y-4">
                <div className="border border-amber-500/50 bg-amber-950/30 p-4 text-center">
                  <p className="font-pixel text-base font-bold text-amber-300">
                    &ldquo;Ya no necesitas mi ayuda&rdquo;
                  </p>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Alcanzaste <span className="font-bold text-white">{char.resets} resets</span>. Mi aura protectora solo asiste a guerreros con menos de 3 resets.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('none')}
                  className="pixel-btn w-full py-2 font-pixel text-xs font-bold text-stone-200"
                >
                  Entendido
                </button>
              </div>
            ) : char.level > 150 ? (
              <div className="mt-4 space-y-4">
                <div className="border border-rose-500/40 bg-rose-950/25 p-4 text-center">
                  <p className="font-pixel text-sm font-bold text-rose-300">
                    Nivel actual: {char.level} (Límite Nv. 150)
                  </p>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Mi bendición de combate solo protege a aventureros hasta el <span className="font-bold text-white">Nivel 150</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('none')}
                  className="pixel-btn w-full py-2 font-pixel text-xs font-bold text-stone-200"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-stone-300">
                  ¡Saludos, <span className="font-bold text-amber-300">{char.name}</span>! Puedo bendecirte en las puertas de la ciudad hasta el <span className="font-bold text-white">Nivel 150</span> (máximo hasta antes de los 3 resets).
                </p>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="border border-red-500/60 bg-red-950/30 p-3">
                    <div className="font-pixel text-xs font-bold text-red-400">
                      Aura Roja · Daño
                    </div>
                    <div className="mt-1 font-mono-tabular text-sm font-bold text-white">
                      +35% Daño Extra
                    </div>
                  </div>
                  <div className="border border-emerald-500/60 bg-emerald-950/30 p-3">
                    <div className="font-pixel text-xs font-bold text-emerald-400">
                      Aura Verde · Defensa
                    </div>
                    <div className="mt-1 font-mono-tabular text-sm font-bold text-white">
                      +35% Defensa Extra
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border border-stone-800 bg-[#0b0d14] px-3 py-2 text-[11px] text-stone-300">
                  <span>Duración del Buff: <strong className="text-sky-300">5 minutos</strong></span>
                  <span>Resets: <strong className="text-amber-300">{char.resets}/2 permitidos</strong></span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const until = Date.now() + 5 * 60 * 1000;
                      const entry: ActiveBuffEntry = {
                        id: 'elf_soldier',
                        name: 'Soldado Elfa',
                        color: '#ef4444',
                        until,
                      };
                      const nextBuffs = { ...activeBuffsRef.current, elf_soldier: entry };
                      activeBuffsRef.current = nextBuffs;
                      setActiveBuffs(nextBuffs);
                      sfx8Bit.playKnightDefense();
                      const w = worldRef.current;
                      if (w) {
                        const nowMs = performance.now();
                        w.vfx.push(
                          {
                            id: `vfx_elf_red_${nowMs}`,
                            x: w.playerX,
                            y: w.playerY,
                            kind: 'buff',
                            color: '#ef4444',
                            secondaryColor: '#fca5a5',
                            radius: 44,
                            createdAt: nowMs,
                            duration: 750,
                          },
                          {
                            id: `vfx_elf_green_${nowMs}`,
                            x: w.playerX,
                            y: w.playerY,
                            kind: 'buff',
                            color: '#22c55e',
                            secondaryColor: '#bbf7d0',
                            radius: 34,
                            createdAt: nowMs,
                            duration: 750,
                          }
                        );
                        addFloat(w.playerX, w.playerY - 12, '+35% DMG (Rojo) · +35% DEF (Verde) · 5m', '#4ade80', 1.25);
                      }
                      pushChat(
                        'Soldado Elfa',
                        'Sistema',
                        'Bendición aceptada: Aura Roja (+35% Daño) y Aura Verde (+35% Defensa) activas por 5 minutos.'
                      );
                      setActiveModal('none');
                    }}
                    className="pixel-btn flex-1 border-emerald-500/70 bg-emerald-950/50 py-2 font-pixel text-xs font-bold text-emerald-200 hover:bg-emerald-900/60"
                  >
                    Aceptar Buff (5 min)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('none')}
                    className="border border-stone-700 bg-stone-900 px-4 py-2 font-pixel text-xs font-bold text-stone-300 hover:bg-stone-800"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {activeModal === 'charlym3n' && (() => {
        const charlyQuests = QUESTS.filter((q) => q.npcId === 'npc_charlym3n').sort(
          (a, b) => a.minLevel - b.minLevel
        );
        const activeQ = char.activeQuests || {};
        const completedQ = char.completedQuests || [];
        const availableRandomQuests = charlyQuests.filter(
          (q) =>
            char.level >= q.minLevel &&
            !(q.id in activeQ) &&
            !completedQ.includes(q.id)
        );
        const currentJoke = CHARLY_JOKES[charlyJokeIdx % CHARLY_JOKES.length];

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
            onClick={() => setActiveModal('none')}
          >
            <div
              className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden border-2 border-rose-500/70 bg-[#10121c] p-5 text-stone-100 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                <div>
                  <h2 className="font-pixel text-lg font-bold text-rose-400">
                    charlym3n
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Leyenda Invicta de TFT &amp; Dota · Misiones Troll Random
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('none')}
                  className="border border-stone-700 bg-stone-900 px-2.5 py-1 text-xs font-bold text-stone-300 hover:bg-stone-800"
                >
                  Cerrar
                </button>
              </div>

              <div className="mt-4 flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
                {/* Random Gamer Joke Box */}
                <div className="border border-amber-500/50 bg-amber-950/25 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    charlym3n dice:
                  </div>
                  <p className="mt-1 font-pixel text-sm font-bold text-yellow-200">
                    &ldquo;{currentJoke}&rdquo;
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCharlyJokeIdx((prev) => (prev + 1) % CHARLY_JOKES.length)}
                      className="border border-amber-500/60 bg-amber-900/35 px-3 py-1 font-pixel text-[11px] font-bold text-amber-200 hover:bg-amber-800/45"
                    >
                      Otro chiste / frase
                    </button>
                    {availableRandomQuests.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const pick =
                            availableRandomQuests[
                              Math.floor(Math.random() * availableRandomQuests.length)
                            ];
                          handleAcceptQuest(pick);
                          pushChat(
                            'charlym3n',
                            'Sistema',
                            `Hola viteh, te tocó la misión troll "${pick.title}". ¡Dormir no da EXP! Jojojo.`
                          );
                        }}
                        className="border border-rose-500/70 bg-rose-950/45 px-3 py-1 font-pixel text-[11px] font-bold text-rose-200 hover:bg-rose-900/55"
                      >
                        Misión troll random ({availableRandomQuests.length})
                      </button>
                    )}
                  </div>
                </div>

                {/* Charly's Event Tickets Shop (Devil Square & Blood Castle) */}
                {(() => {
                  const jCounts = getJewelCounts(char.inventory);
                  const canAffordTicket = jCounts.bless >= 20 && jCounts.soul >= 20;
                  const curTickets = char.bloodMaterials?.devilInvitation ?? 0;
                  const curCloaks = char.bloodMaterials?.invisibilityCloak ?? 0;
                  return (
                    <div className="space-y-3">
                      <div className="space-y-2.5 border border-orange-500/60 bg-orange-950/20 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-pixel text-xs font-bold text-orange-300">
                              Entrada Devil Square
                            </div>
                            <p className="mt-0.5 text-[11px] italic text-amber-200/90">
                              &ldquo;vo quereh todo fácil ? No viteh , acá hay que farmear&rdquo;
                            </p>
                          </div>
                          <div className="shrink-0 border border-orange-400/40 bg-black/40 px-2 py-1 text-center font-mono-tabular text-[11px]">
                            <div className="text-[9px] uppercase text-stone-400">Tienes</div>
                            <div className="font-bold text-orange-200">{curTickets}x</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[11px]">
                          <span className={jCounts.bless >= 20 ? 'text-emerald-300' : 'text-rose-300'}>
                            Bless: {jCounts.bless}/20
                          </span>
                          <span className={jCounts.soul >= 20 ? 'text-emerald-300' : 'text-rose-300'}>
                            Souls: {jCounts.soul}/20
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleBuyDevilTicketFromCharly}
                          className={`pixel-btn w-full py-2 font-pixel text-xs font-bold ${
                            canAffordTicket
                              ? 'border-orange-400 text-orange-200 hover:bg-orange-950/50'
                              : 'border-stone-600 text-stone-300 hover:border-rose-400 hover:text-rose-200'
                          }`}
                        >
                          Comprar 1x Entrada Devil Square (20 Bless + 20 Souls)
                        </button>
                      </div>

                      <div className="space-y-2.5 border border-rose-500/60 bg-rose-950/20 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-pixel text-xs font-bold text-rose-300">
                              Entrada Blood Castle (Capa de Invisibilidad)
                            </div>
                            <p className="mt-0.5 text-[11px] italic text-amber-200/90">
                              &ldquo;para eso farmeas ? Para llorar que no te alcanza ?? Pt&rdquo;
                            </p>
                          </div>
                          <div className="shrink-0 border border-rose-400/40 bg-black/40 px-2 py-1 text-center font-mono-tabular text-[11px]">
                            <div className="text-[9px] uppercase text-stone-400">Tienes</div>
                            <div className="font-bold text-rose-200">{curCloaks}x</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[11px]">
                          <span className={jCounts.bless >= 20 ? 'text-emerald-300' : 'text-rose-300'}>
                            Bless: {jCounts.bless}/20
                          </span>
                          <span className={jCounts.soul >= 20 ? 'text-emerald-300' : 'text-rose-300'}>
                            Souls: {jCounts.soul}/20
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleBuyBloodCloakFromCharly}
                          className={`pixel-btn w-full py-2 font-pixel text-xs font-bold ${
                            canAffordTicket
                              ? 'border-rose-400 text-rose-200 hover:bg-rose-950/50'
                              : 'border-stone-600 text-stone-300 hover:border-rose-400 hover:text-rose-200'
                          }`}
                        >
                          Comprar 1x Entrada Blood Castle (20 Bless + 20 Souls)
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Troll Quests List */}
                <div className="space-y-3">
                  {charlyQuests.map((trollQuest) => {
                    const isCompleted = completedQ.includes(trollQuest.id);
                    const isActive = trollQuest.id in activeQ;
                    const prog = isActive ? activeQ[trollQuest.id] || 0 : 0;
                    const isReady = isActive && prog >= trollQuest.goal;
                    const zoneLabel = trollQuest.targetZone
                      ? ZONES[trollQuest.targetZone].name
                      : trollQuest.mapTierLabel || 'Mapa';

                    return (
                      <div
                        key={trollQuest.id}
                        className={`space-y-2.5 border p-3.5 ${
                          isCompleted
                            ? 'border-stone-800 bg-[#0b0d14]/70 opacity-65'
                            : isReady
                            ? 'border-emerald-500/60 bg-emerald-950/20'
                            : isActive
                            ? 'border-amber-500/60 bg-[#0b0d14]'
                            : 'border-stone-800 bg-[#0b0d14]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-pixel text-sm font-bold text-white">
                            {trollQuest.title}
                          </span>
                          <span className="shrink-0 font-mono-tabular text-[11px] font-bold text-rose-300">
                            Nv. {trollQuest.minLevel}+
                          </span>
                        </div>

                        {char.level < trollQuest.minLevel ? (
                          <p className="text-xs leading-relaxed text-stone-400">
                            Todavía estás muy pollo (<strong className="text-white">Nv. {char.level}/{trollQuest.minLevel}</strong>). ¡Dormir no da EXP! Sube de nivel y vuelve. Jojojo.
                          </p>
                        ) : isCompleted ? (
                          <div className="space-y-1">
                            <div className="font-pixel text-xs font-bold text-emerald-400">
                              ¡Misión Troll Completada! (GG WP)
                            </div>
                            <p className="text-xs text-stone-300">
                              &ldquo;Hola viteh, no eres tan bot... pero igual sigo sin cortarme el pelo.&rdquo;
                            </p>
                          </div>
                        ) : isReady ? (
                          <div className="space-y-2">
                            <p className="text-xs text-emerald-300">
                              ¡Completaste {prog}/{trollQuest.goal}! Reclama tu botín troll.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                handleClaimQuest(trollQuest);
                                pushChat(
                                  'charlym3n',
                                  'Sistema',
                                  '¡GG WP! Jojojo, casi llegas a mi nivel en Dota... pero dormir no da EXP.'
                                );
                              }}
                              className="pixel-btn w-full border-emerald-400 py-2 font-pixel text-xs font-bold text-emerald-300"
                            >
                              Entregar ({prog}/{trollQuest.goal})
                            </button>
                          </div>
                        ) : isActive ? (
                          <div className="space-y-2">
                            <p className="text-xs italic text-stone-300">
                              &ldquo;{trollQuest.dialogue}&rdquo;
                            </p>
                            <div className="flex justify-between font-mono-tabular text-xs font-bold text-amber-300">
                              <span>Progreso ({zoneLabel}):</span>
                              <span>{prog} / {trollQuest.goal}</span>
                            </div>
                            <div className="h-2 w-full border border-stone-700 bg-[#09090d]">
                              <div
                                className="h-full bg-rose-500"
                                style={{ width: `${Math.min(100, (prog / trollQuest.goal) * 100)}%` }}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleGoToQuest(trollQuest)}
                              className="pixel-btn flex w-full items-center justify-center gap-1.5 border-sky-400/80 py-1.5 font-pixel text-xs font-bold text-sky-300 hover:bg-sky-950/40"
                            >
                              <Compass className="h-3.5 w-3.5" />
                              {trollQuest.targetZone && zoneId === trollQuest.targetZone
                                ? `Guiar al objetivo (${zoneLabel})`
                                : `Ir a la búsqueda (${zoneLabel})`}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-xs italic leading-relaxed text-stone-300">
                              &ldquo;{trollQuest.dialogue}&rdquo;
                            </p>
                            <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono-tabular text-[11px] text-emerald-300">
                              <span>+{trollQuest.rewards.zen.toLocaleString()} Zen</span>
                              <span>+{trollQuest.rewards.xp.toLocaleString()} EXP</span>
                              {trollQuest.rewards.talentPoints && (
                                <span className="text-purple-300">+{trollQuest.rewards.talentPoints} Talento</span>
                              )}
                              {trollQuest.rewards.jewels?.bless && <span>+{trollQuest.rewards.jewels.bless} Bless</span>}
                              {trollQuest.rewards.jewels?.soul && <span>+{trollQuest.rewards.jewels.soul} Soul</span>}
                              {trollQuest.rewards.jewels?.chaos && <span>+{trollQuest.rewards.jewels.chaos} Chaos</span>}
                              {trollQuest.rewards.jewels?.life && <span>+{trollQuest.rewards.jewels.life} Life</span>}
                              {trollQuest.rewards.kundunBoxTier && (
                                <span className="text-yellow-300">Kundun +{trollQuest.rewards.kundunBoxTier}</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAcceptQuest(trollQuest)}
                              className="pixel-btn w-full py-2 font-pixel text-xs font-bold text-amber-300"
                            >
                              Aceptar Misión Troll ({zoneLabel})
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Blood Castle Victory NPC Dialogue (Mensajero del Arcángel) */}
      {bcVictoryDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
          onClick={() => setBcVictoryDialogOpen(false)}
        >
          <div
            className="pixel-panel w-full max-w-md border-2 border-amber-400/90 bg-[#140e18] p-4 shadow-[0_0_32px_rgba(250,204,21,0.3)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-amber-500/40 pb-2">
              <div>
                <div className="font-pixel text-[10px] uppercase tracking-[0.2em] text-amber-300/80">
                  Blood Castle
                </div>
                <h3 className="font-pixel text-sm sm:text-base font-bold text-amber-200">
                  Mensajero del Arcángel
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBcVictoryDialogOpen(false)}
                className="border border-stone-600 bg-stone-900 px-2 py-0.5 font-pixel text-xs text-stone-300 hover:border-amber-300 hover:text-white"
              >
                X
              </button>
            </div>
            <div className="mt-3 space-y-2.5 border border-amber-500/30 bg-[#0c0810] p-3">
              <p className="font-pixel text-base sm:text-lg font-bold text-yellow-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                &ldquo;¡Felicidades! Has terminado vencedor.&rdquo;
              </p>
              <p className="text-xs leading-relaxed text-stone-200">
                Has devuelto el Arma Divina del Arcángel y salvado el santuario. ¡Tu valentía ha sido recompensada!
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-stone-700/70 pt-2 font-mono-tabular text-[11px] text-emerald-300">
                <span>+8,000 Zen</span>
                <span>+2 Chaos</span>
                <span>+2 Bless</span>
                <span>+1 Soul</span>
                <span className="text-purple-300">+2 Talentos</span>
                <span className="text-yellow-300">Caja de Kundun</span>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBcVictoryDialogOpen(false);
                  loadZone(getValidSafeZone(charRef.current.lastSafeZoneId, charRef.current.level), 1, true);
                }}
                className="pixel-btn flex-1 border-amber-400 py-2 font-pixel text-xs font-bold text-amber-200 hover:bg-amber-950/50"
              >
                Regresar a Lorencia
              </button>
              <button
                type="button"
                onClick={() => setBcVictoryDialogOpen(false)}
                className="pixel-btn border-stone-600 px-4 py-2 font-pixel text-xs text-stone-300 hover:border-stone-400 hover:text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
