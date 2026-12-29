export type ClassId = 'dk' | 'dw' | 'fe' | 'mg' | 'dl';

export type ZoneId =
  | 'lorencia'
  | 'noria'
  | 'devias'
  | 'dungeon1'
  | 'dungeon2'
  | 'dungeon3'
  | 'lost_tower1'
  | 'lost_tower2'
  | 'lost_tower3'
  | 'lost_tower4'
  | 'lost_tower5'
  | 'lost_tower6'
  | 'lost_tower7'
  | 'atlans'
  | 'tarkan'
  | 'blood_castle'
  | 'devil_square';

export type ItemSlot =
  | 'weapon'
  | 'armor'
  | 'helm'
  | 'gloves'
  | 'boots'
  | 'wings'
  | 'pet'
  | 'horse'
  | 'ring'
  | 'pendant'
  | 'bag'
  | 'bag2'
  | 'abyssal'
  | 'fragment'
  | 'jewel'
  | 'box';

export type ItemRarity = 'normal' | 'excellent' | 'ancient';

export type JewelType = 'bless' | 'soul' | 'chaos' | 'life';

export type FragmentType = 'blood_scroll' | 'blood_bone' | 'devil_eye' | 'devil_key';

export interface AbyssalSlotEntry {
  fragmentType: FragmentType;
  count: number; // 1..99 per slot
}

export interface EquipmentItem {
  id: string;
  name: string;
  slot: ItemSlot;
  level: number; // +0 to +13
  rarity: ItemRarity;
  allowedClasses: ClassId[];
  minDmg?: number;
  maxDmg?: number;
  wizDmg?: number;
  defense?: number;
  attackSpeed?: number;
  hpBonus?: number;
  mpBonus?: number;
  extraSlots?: number; // For 'bag' slot: +6 to +20 extra inventory spaces
  kundunTier?: 1 | 2 | 3 | 4 | 5; // For 'box' slot: Box of Kundun +1..+5
  stackCount?: number; // Stackable jewels (up to 100) or unstacked fragments (1)
  jewelType?: JewelType; // For 'jewel' slot
  fragmentType?: FragmentType; // For 'fragment' slot
  abyssalSlots?: AbyssalSlotEntry[]; // For 'abyssal' slot: 4 spaces x 99 max fragments
  ravenDmgBonus?: number; // For Dark Raven pet items
  damageAbsorbPct?: number; // For Wings / Dark Horse / Guardian Angel
  wingTier?: 1 | 2 | 3; // For S1 / S2 / S3 wings
  wingDmgPct?: number; // Base % damage increase for wings
  accessoryKind?: 'magic' | 'fire' | 'poison' | 'earth' | 'wind' | 'ice' | 'lightning' | 'ability' | 'water' | 'wizard';
  excellentOpts: string[]; // e.g., '+DMG 2%', '+HP/8', 'Excelente +10%', 'Suerte +5%'
  hasLuck?: boolean;
  addOpt?: number; // Jewel of Life additional option: 0, 4, 8, 12, 16 (+4 add each)
  reqLevel?: number; // Minimum character level to equip (e.g. 180 for S1 wings)
  isChaosWeapon?: boolean; // True for Chaos Dragon Axe, Chaos Nature Bow, Chaos Lightning Staff
  iconColor: string;
}

export interface ActiveBuffEntry {
  id: string;
  name: string;
  color: string;
  until: number;
}

export interface BuffGlobeDef {
  id: string;
  classId: ClassId;
  name: string;
  shortLabel: string;
  description: string;
  kind: 'buff' | 'teleport' | 'hook_pull' | 'special_aura';
  durationMs: number;
  cooldownMs: number;
  manaCost: number;
  color: string;
  secondaryColor: string;
  unlockLevel: number;
}

export interface SkillDef {
  id: string;
  classId: ClassId;
  name: string;
  description: string;
  type: 'melee_arc' | 'aoe_self' | 'projectile' | 'nova' | 'buff';
  basePower: number; // % multiplier of weapon/wiz damage
  manaCost: number;
  agCost: number;
  cooldownMs: number;
  range: number; // in pixels
  aoeRadius?: number;
  projectileCount?: number;
  color: string;
  secondaryColor: string;
  unlockLevel: number;
  effectType?: 'freeze' | 'poison' | 'burn' | 'armor_break' | 'buff_life' | 'buff_shield' | 'buff_atk' | 'buff_crit';
  masteryPerks: {
    rank: number;
    label: string;
  }[];
}

export interface SkillProgress {
  rank: number;
  uses: number;
  xp: number;
  xpToNext: number;
}

export interface TalentNode {
  id: string;
  classId: ClassId;
  branch: 0 | 1 | 2;
  tier: 0 | 1 | 2 | 3 | 4;
  name: string;
  description: string;
  maxRanks: number;
  requires?: string;
  isKeystone?: boolean;
  statEffects: {
    dmgPct?: number;
    wizPct?: number;
    defPct?: number;
    hpPct?: number;
    mpPct?: number;
    critChance?: number;
    excChance?: number;
    doubleDmgChance?: number;
    atkSpeed?: number;
    cooldownPct?: number;
    manaCostPct?: number;
    skillMasteryGainPct?: number;
    lifeStealPct?: number;
    reflectPct?: number;
    moveSpeedPct?: number;
    ravenDmgPct?: number;
    dodgeChancePct?: number;
    ignoreDefChance?: number;
    dmgDecreasePct?: number;
  };
}

export type ElfMasterBranch = 'archer' | 'support' | 'summon' | 'master';

export interface ElfMasterNode {
  id: string;
  branch: ElfMasterBranch;
  row: 0 | 1 | 2 | 3;
  col: number;
  name: string;
  description: string;
  maxRanks: number;
  requiresAny?: string[];
  minEnergy?: number;
  icon:
    | 'triple'
    | 'multi'
    | 'pierce'
    | 'ice'
    | 'target'
    | 'infinite'
    | 'heal'
    | 'def'
    | 'dmg'
    | 'party_heal'
    | 'blessing'
    | 'purify'
    | 'goblin'
    | 'golem'
    | 'assassin'
    | 'yeti'
    | 'dk'
    | 'bali'
    | 'soldier'
    | 'master_atk'
    | 'master_def'
    | 'master_bow'
    | 'master_xbow'
    | 'master_ice'
    | 'master_eva';
  statEffects: TalentNode['statEffects'];
}

export interface AppearanceConfig {
  armorTint: string;
  hairTint: string;
  auraStyle: 'classic' | 'crimson' | 'arcane' | 'emerald' | 'shadow';
}

export interface CharacterStats {
  str: number;
  agi: number;
  vit: number;
  ene: number;
  cmd: number;
}

export interface HelperConfig {
  autoPickup: boolean;
  pickZen: boolean;
  pickPotions: boolean;
  pickJewels: boolean;
  pickNormalItems: boolean;
  pickExcellentItems: boolean;
  pickKundunBoxes: boolean;
  pickBags: boolean;
  pickBloodFragments: boolean;
  autoPotions: boolean;
}

export interface CharacterState {
  id: string;
  name: string;
  classId: ClassId;
  evolutionTier: 0 | 1 | 2; // 0: base, 1: 2nd job (Lv150), 2: 3rd Master (Lv400)
  subclassSpec: string; // e.g., 'Berserker', 'Bastión', etc.
  level: number;
  resets: number;
  xp: number;
  xpToNext: number;
  statPoints: number;
  talentPoints: number;
  masterLevel?: number;
  masterXp?: number;
  masterXpToNext?: number;
  masterPoints?: number;
  masterTalents?: Record<string, number>;
  stats: CharacterStats;
  hp: number;
  mp: number;
  ag: number;
  sd: number;
  zen: number;
  potions: {
    hp: number;
    mp: number;
    antidote: number;
    eliteHp?: number;
    eliteMp?: number;
  };
  jewels: Record<JewelType, number>;
  equipped: Partial<Record<ItemSlot, EquipmentItem>>;
  inventory: EquipmentItem[];
  skillProgress: Record<string, SkillProgress>;
  talents: Record<string, number>;
  appearance: AppearanceConfig;
  kills: number;
  dungeonsCleared: number;
  activeQuests?: Record<string, number>;
  completedQuests?: string[];
  questItems?: Record<string, number>;
  pkLevel?: 0 | 1 | 2 | 3; // 0: Normal, 1: Murder, 2: Asesino, 3: Asesino Serial
  pkClearKills?: number; // Monster kills remaining to lower current PK level
  bloodMaterials?: {
    scrollArchangel: number;
    bloodBone: number;
    invisibilityCloak: number;
    devilEye?: number;
    devilKey?: number;
    devilInvitation?: number;
  };
  helperConfig?: HelperConfig;
  lastSafeZoneId?: ZoneId;
  createdAt: number;
}

export interface AccountVaultState {
  items: EquipmentItem[];
  zen: number;
}

export interface QuestItemRequirement {
  itemId: string;
  label: string;
  count: number;
  dropZones?: ZoneId[];
  dropFromTemplates?: string[];
  dropRate: number; // 0..1 base drop chance on matching kill
  eliteDropRate?: number; // optional higher rate for elites/bosses
  hint?: string;
}

export interface QuestDef {
  id: string;
  npcId: string;
  npcName: string;
  title: string;
  dialogue: string;
  objectiveType: 'kill_monsters' | 'clear_dungeon' | 'clear_event' | 'deliver_race_item' | 'collect_quest_item';
  targetTemplateIds?: string[];
  requiredRace?: ClassId;
  requiredItemSlot?: 'armor' | 'weapon' | 'helm' | 'gloves' | 'boots';
  requiredQuestItems?: QuestItemRequirement[];
  requiresQuestId?: string;
  mapTierLabel?: string;
  targetZone?: ZoneId;
  goal: number;
  minLevel: number;
  rewards: {
    zen: number;
    xp: number;
    statPoints?: number;
    talentPoints?: number;
    masterPoints?: number;
    unlocksMaster?: boolean;
    jewels?: Partial<Record<JewelType, number>>;
    potionsHp?: number;
    excellentItem?: boolean;
    kundunBoxTier?: 1 | 2 | 3 | 4 | 5;
  };
}

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  maxAg: number;
  maxSd: number;
  minDmg: number;
  maxDmg: number;
  wizMin: number;
  wizMax: number;
  defense: number;
  attackSpeed: number;
  moveSpeed: number;
  critChance: number;
  excChance: number;
  doubleDmgChance: number;
  lifeStealPct: number;
  reflectPct: number;
  dmgDecreasePct: number;
  defSuccessRatePct: number;
  zenHuntBonusPct: number;
  lifeOnKillCount: number;
  manaOnKillCount: number;
  cooldownFactor: number;
  manaCostFactor: number;
  skillMasteryGainFactor: number;
  mgBuildMode?: 'str' | 'ene' | 'hybrid';
  ravenDmg?: number;
  horseAbsorbPct?: number;
  wingDmgBonusPct?: number;
  wingAbsorbPct?: number;
  ignoreDefChance?: number;
  dodgeChancePct?: number;
  manaShieldAbsorbPct?: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  maxExpLevel: number;
  expZoneBonus: number;
  zenBonusMult: number;
  dropRateMult: number;
  rewardSummary: string;
  isDynamicDungeon: boolean;
  type: 'open' | 'dungeon' | 'event';
  floorColor: string;
  floorAltColor: string;
  wallColor: string;
  ambientTint: string;
  description: string;
}

export interface MonsterTemplate {
  id: string;
  name: string;
  level: number;
  maxHp: number;
  damage: number;
  defense: number;
  xpReward: number;
  zenReward: number;
  speed: number;
  attackRange: number;
  aggroRange: number;
  color: string;
  accentColor: string;
  size: number;
  isBoss?: boolean;
  spriteKind:
    | 'spider'
    | 'larva'
    | 'cyclops'
    | 'ghost'
    | 'dragon'
    | 'bull'
    | 'hound'
    | 'lich'
    | 'skeleton'
    | 'yeti'
    | 'gorgon'
    | 'devil'
    | 'balrog'
    | 'gate'
    | 'statue'
    | 'kundun'
    | 'white_wizard'
    | 'ice_queen'
    | 'orc_sword'
    | 'orc_archer'
    | 'golden_rabbit'
    | 'goblin'
    | 'beetle_monster'
    | 'bahamut'
    | 'vepar'
    | 'valkyrie'
    | 'lizard_king'
    | 'hydra'
    | 'mutant'
    | 'bloody_wolf'
    | 'iron_wheel'
    | 'tantalos'
    | 'beam_knight'
    | 'zaikan';
}

export interface MonsterEntity {
  uid: string;
  templateId: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  defense: number;
  xpReward: number;
  zenReward: number;
  speed: number;
  attackRange: number;
  aggroRange: number;
  color: string;
  accentColor: string;
  size: number;
  isBoss?: boolean;
  isElite?: boolean;
  isHardElite?: boolean;
  isInvasion?: boolean;
  invasionKind?: 'golden' | 'white_wizard' | 'golden_rabbit';
  invasionBoxTier?: 1 | 2 | 3 | 4 | 5;
  bcPhase?: 'bridge' | 'gate' | 'courtyard' | 'statue';
  eliteMod?: 'Vampírico' | 'Frenético' | 'Acorazado' | 'Arcano';
  spriteKind: MonsterTemplate['spriteKind'];
  lastAttackAt: number;
  hitFlashUntil: number;
  frozenUntil: number;
  poisonUntil: number;
  burnUntil: number;
  armorBrokenUntil: number;
  facing: number;
  homeX: number;
  homeY: number;
  respawnAt?: number;
  respawnMs?: number;
  deadAt?: number;
  lastSkillAt?: number;
  skillKind?: 'freeze' | 'storm' | 'prison';
}

export interface LootDrop {
  uid: string;
  x: number;
  y: number;
  kind:
    | 'zen'
    | 'potion_hp'
    | 'potion_mp'
    | 'jewel'
    | 'item'
    | 'kundun_box'
    | 'blood_scroll'
    | 'blood_bone'
    | 'devil_eye'
    | 'devil_key'
    | 'abyssal_bag'
    | 'archangel_weapon'
    | 'quest_item';
  zenAmount?: number;
  jewelType?: JewelType;
  boxTier?: 1 | 2 | 3 | 4 | 5;
  item?: EquipmentItem;
  questItemId?: string;
  label: string;
  createdAt: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  createdAt: number;
  duration: number;
}

export interface ActiveProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  secondaryColor: string;
  damage: number;
  isCrit: boolean;
  isExc: boolean;
  isDouble: boolean;
  skillId: string;
  pierce: number;
  hitUids: Set<string>;
  createdAt: number;
  ttl: number;
  effectType?: SkillDef['effectType'];
  kind: 'arrow' | 'orb' | 'spirit' | 'wave' | 'fire';
  isVolleyCenter?: boolean;
}

export interface ActiveVfx {
  id: string;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  radius: number;
  color: string;
  secondaryColor: string;
  kind:
    | 'slash_arc'
    | 'nova'
    | 'twisting'
    | 'evil_spirit'
    | 'horse_stomp'
    | 'buff'
    | 'levelup'
    | 'chest'
    | 'hook_chain'
    | 'penetration_cast'
    | 'penetration_impact'
    | 'ice_arrow_cast'
    | 'ice_arrow_impact'
    | 'triple_shoot_cast'
    | 'triple_shoot_impact';
  angle?: number;
  createdAt: number;
  duration: number;
}

export interface OtherPlayerEntity {
  id: string;
  name: string;
  classId: ClassId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  level: number;
  hp: number;
  maxHp: number;
  defense: number;
  damage: number;
  hasWings: boolean;
  gearLevel: number;
  facing: number;
  walkPhase: number;
  hitFlashUntil: number;
  lastAttackAt: number;
  respawnAt?: number;
  chatBubble?: { text: string; until: number };
}

export interface ChatMessage {
  id: string;
  sender: string;
  channel: 'Mundo' | 'Sistema' | 'Combate' | 'Botín';
  text: string;
  timestamp: string;
}

export interface DungeonRunState {
  zoneId: ZoneId;
  floor: number;
  seed: number;
  modifier: string;
  objectiveLabel: string;
  progress: number;
  goal: number;
  timeRemainingSec?: number;
  completed: boolean;
  failed: boolean;
  bcStage?: 1 | 2 | 3 | 4 | 5;
  bcPreStartSec?: number;
  bcGateSpotsRevived?: boolean;
  bcBridgeKills?: number;
  bcBridgeGoal?: number;
  bcCourtyardKills?: number;
  bcCourtyardGoal?: number;
  bcHasWeapon?: boolean;
  dsWave?: number;
  dsMaxWaves?: number;
  dsWaveCountdownSec?: number;
  dsWaveRemaining?: number;
  dsWaveTotal?: number;
}

export interface HuntingSpot {
  id: string;
  name: string;
  levelLabel: string;
  minLevel: number;
  maxLevel: number;
  x: number;
  y: number;
  color: string;
}

export type AuctionCurrency = 'zen' | JewelType;

export type AuctionDurationHours = 12 | 24 | 48;

export type AuctionStatus = 'active' | 'sold' | 'cancelled' | 'expired';

export interface AuctionListing {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerClassId: ClassId;
  item: EquipmentItem;
  itemName: string;
  itemSlot: ItemSlot;
  itemRarity: ItemRarity;
  itemLevel: number;
  currency: AuctionCurrency;
  price: number;
  depositZen: number;
  durationHours: AuctionDurationHours;
  status: AuctionStatus;
  buyerUid?: string;
  buyerName?: string;
  createdAtMs: number;
  expiresAtMs: number;
}

export type MailKind = 'purchase' | 'sale_payout' | 'return_cancelled' | 'return_expired';

export interface MailMessage {
  id: string;
  recipientUid: string;
  auctionId: string;
  kind: MailKind;
  title: string;
  body: string;
  item?: EquipmentItem;
  payoutCurrency?: AuctionCurrency;
  payoutAmount?: number;
  refundDepositZen?: number;
  claimed: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}
