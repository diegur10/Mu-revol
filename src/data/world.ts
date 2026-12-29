import {
  AbyssalSlotEntry,
  CharacterState,
  ClassId,
  EquipmentItem,
  FragmentType,
  ItemRarity,
  ItemSlot,
  JewelType,
  MonsterTemplate,
  ZoneDef,
  ZoneId,
} from '../types/game';

export const ZONES: Record<ZoneId, ZoneDef> = {
  lorencia: {
    id: 'lorencia',
    name: 'Lorencia',
    subtitle: 'Ciudad Segura & Campos del Alba',
    recommendedLevel: 1,
    maxExpLevel: 25,
    expZoneBonus: 1.0,
    zenBonusMult: 1.0,
    dropRateMult: 1.0,
    rewardSummary: 'EXP x1.0 · Zen x1.0 · Kundun +1',
    isDynamicDungeon: false,
    type: 'open',
    floorColor: '#253322',
    floorAltColor: '#1f2b1c',
    wallColor: '#453b34',
    ambientTint: 'rgba(15, 22, 14, 0.08)',
    description:
      'El corazón del continente MU. Zona inicial óptima hasta Nv. 25; al superar Nv. 35 deja de otorgar EXP y debes avanzar a Noria o Devias.',
  },
  noria: {
    id: 'noria',
    name: 'Noria',
    subtitle: 'Ciudad de las Elfas & Bosque Sagrado',
    recommendedLevel: 10,
    maxExpLevel: 35,
    expZoneBonus: 1.22,
    zenBonusMult: 1.25,
    dropRateMult: 1.18,
    rewardSummary: 'EXP x1.22 · Zen x1.25 · Joyas/Exc +18%',
    isDynamicDungeon: false,
    type: 'open',
    floorColor: '#1f3b26',
    floorAltColor: '#18301e',
    wallColor: '#254d2b',
    ambientTint: 'rgba(52, 211, 153, 0.06)',
    description:
      'La ancestral ciudad élfica del bosque (hogar del Chaos Goblin). Más fuerte que Lorencia para leveo (Nv. 10–35), poblada por Goblins, Chain Scorpions, Beetle Monsters, Hunters, Forest Monsters, Agons y Stone Golems.',
  },
  devias: {
    id: 'devias',
    name: 'Devias',
    subtitle: 'Llanuras Heladas & Fortaleza',
    recommendedLevel: 20,
    maxExpLevel: 48,
    expZoneBonus: 1.35,
    zenBonusMult: 1.45,
    dropRateMult: 1.3,
    rewardSummary: 'EXP x1.35 · Zen x1.45 · Joyas/Exc +30%',
    isDynamicDungeon: false,
    type: 'open',
    floorColor: '#2e3e52',
    floorAltColor: '#263547',
    wallColor: '#4f647d',
    ambientTint: 'rgba(120, 175, 255, 0.06)',
    description:
      'Tierras nevadas custodiadas por Gusanos de Hielo, Yetis Élite y la Reina de Hielo. Mejores gemas y equipo que Lorencia (óptimo Nv. 20–48).',
  },
  dungeon1: {
    id: 'dungeon1',
    name: 'Dungeon 1',
    subtitle: 'Catacumbas · Mapa Amplio (Nv. 26–44)',
    recommendedLevel: 26,
    maxExpLevel: 44,
    expZoneBonus: 1.55,
    zenBonusMult: 1.65,
    dropRateMult: 1.45,
    rewardSummary: 'EXP x1.55 · Zen x1.65 · Kundun +2/+3',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#231e29',
    floorAltColor: '#1b1721',
    wallColor: '#43384d',
    ambientTint: 'rgba(55, 25, 75, 0.12)',
    description:
      'Primer nivel de las vastas catacumbas de MU Online (mapa amplio). Habitado por Skeletons, Larvas y Cyclops.',
  },
  dungeon2: {
    id: 'dungeon2',
    name: 'Dungeon 2',
    subtitle: 'Galerías Profundas · Mapa Amplio (Nv. 34–54)',
    recommendedLevel: 34,
    maxExpLevel: 54,
    expZoneBonus: 1.75,
    zenBonusMult: 1.85,
    dropRateMult: 1.65,
    rewardSummary: 'EXP x1.75 · Zen x1.85 · Kundun +3',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#211b2a',
    floorAltColor: '#191421',
    wallColor: '#483857',
    ambientTint: 'rgba(70, 22, 92, 0.14)',
    description:
      'Segundo nivel de Dungeon con salas extensas. Protegido por Cyclops, Ghosts, Skeleton Archers y Hell Hounds.',
  },
  dungeon3: {
    id: 'dungeon3',
    name: 'Dungeon 3',
    subtitle: 'Cámara de Gorgon · Mapa Amplio (Nv. 44–68)',
    recommendedLevel: 44,
    maxExpLevel: 68,
    expZoneBonus: 1.98,
    zenBonusMult: 2.1,
    dropRateMult: 1.85,
    rewardSummary: 'EXP x1.98 · Zen x2.10 · Boss Gorgon',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#251929',
    floorAltColor: '#1c1220',
    wallColor: '#52345c',
    ambientTint: 'rgba(85, 20, 95, 0.15)',
    description:
      'El corazón más extenso y letal de Dungeon. Hogar de Hell Spiders, Chief Skeletons, Thunder Lichs, Poison Bulls, Dark Knights y el Jefe Gorgon.',
  },
  lost_tower1: {
    id: 'lost_tower1',
    name: 'Lost Tower 1',
    subtitle: 'Umbral de la Torre Maldita (Nv. 50–72)',
    recommendedLevel: 50,
    maxExpLevel: 72,
    expZoneBonus: 2.1,
    zenBonusMult: 2.25,
    dropRateMult: 1.95,
    rewardSummary: 'EXP x2.10 · Zen x2.25 · Kundun +3/+4',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#291c22',
    floorAltColor: '#20151b',
    wallColor: '#4f323b',
    ambientTint: 'rgba(100, 24, 38, 0.11)',
    description:
      'Entrada de Lost Tower donde acechan Shadows y Poison Shadows. Primer escalón hacia los salones demoníacos.',
  },
  lost_tower2: {
    id: 'lost_tower2',
    name: 'Lost Tower 2',
    subtitle: 'Salones Malditos (Nv. 56–82)',
    recommendedLevel: 56,
    maxExpLevel: 82,
    expZoneBonus: 2.22,
    zenBonusMult: 2.4,
    dropRateMult: 2.05,
    rewardSummary: 'EXP x2.22 · Zen x2.40 · Kundun +4',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#2a1b20',
    floorAltColor: '#201418',
    wallColor: '#523038',
    ambientTint: 'rgba(108, 24, 35, 0.12)',
    description:
      'Segunda planta de la torre: Shadows, Poison Shadows y Cursed Wizards con hechizos oscuros.',
  },
  lost_tower3: {
    id: 'lost_tower3',
    name: 'Lost Tower 3',
    subtitle: 'Corredores de Muerte (Nv. 62–95)',
    recommendedLevel: 62,
    maxExpLevel: 95,
    expZoneBonus: 2.35,
    zenBonusMult: 2.55,
    dropRateMult: 2.15,
    rewardSummary: 'EXP x2.35 · Zen x2.55 · Kundun +4',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#2b1a1e',
    floorAltColor: '#211316',
    wallColor: '#552e34',
    ambientTint: 'rgba(115, 25, 32, 0.12)',
    description:
      'Tercera planta custodiada por Cursed Wizards y feroces Death Cows de gran resistencia.',
  },
  lost_tower4: {
    id: 'lost_tower4',
    name: 'Lost Tower 4',
    subtitle: 'Bastión Demoníaco (Nv. 70–115)',
    recommendedLevel: 70,
    maxExpLevel: 115,
    expZoneBonus: 2.5,
    zenBonusMult: 2.75,
    dropRateMult: 2.28,
    rewardSummary: 'EXP x2.50 · Zen x2.75 · Kundun +4',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#2d191c',
    floorAltColor: '#221215',
    wallColor: '#592c31',
    ambientTint: 'rgba(122, 24, 28, 0.13)',
    description:
      'Cuarta planta donde las Death Cows combaten junto a los letales Devils de Lost Tower.',
  },
  lost_tower5: {
    id: 'lost_tower5',
    name: 'Lost Tower 5',
    subtitle: 'Guardia de la Muerte (Nv. 82–150)',
    recommendedLevel: 82,
    maxExpLevel: 150,
    expZoneBonus: 2.68,
    zenBonusMult: 2.95,
    dropRateMult: 2.4,
    rewardSummary: 'EXP x2.68 · Zen x2.95 · Kundun +4/+5',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#2e181b',
    floorAltColor: '#231113',
    wallColor: '#5e2a2e',
    ambientTint: 'rgba(130, 22, 26, 0.14)',
    description:
      'Quinta planta dominada por Devils y Death Knights acorazados de altísimo poder.',
  },
  lost_tower6: {
    id: 'lost_tower6',
    name: 'Lost Tower 6',
    subtitle: 'Santuario Carmesí (Nv. 100–220)',
    recommendedLevel: 100,
    maxExpLevel: 220,
    expZoneBonus: 2.88,
    zenBonusMult: 3.2,
    dropRateMult: 2.55,
    rewardSummary: 'EXP x2.88 · Zen x3.20 · Kundun +5',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#30171a',
    floorAltColor: '#241012',
    wallColor: '#63272b',
    ambientTint: 'rgba(140, 20, 24, 0.15)',
    description:
      'Sexta planta con Devils, Death Knights y temibles Death Gorgons. Antesala directa del señor de la torre.',
  },
  lost_tower7: {
    id: 'lost_tower7',
    name: 'Lost Tower 7',
    subtitle: 'Cima de Balrog (Nv. 125–205)',
    recommendedLevel: 125,
    maxExpLevel: 205,
    expZoneBonus: 3.15,
    zenBonusMult: 3.55,
    dropRateMult: 2.75,
    rewardSummary: 'EXP x3.15 · Zen x3.55 · Boss Balrog · Kundun +5',
    isDynamicDungeon: false,
    type: 'dungeon',
    floorColor: '#341518',
    floorAltColor: '#270e11',
    wallColor: '#6b2327',
    ambientTint: 'rgba(155, 18, 22, 0.16)',
    description:
      'La cima de Lost Tower: Devils, Death Knights, Death Gorgons y el Boss Balrog. Al dominar esta torre, avanza a Atlans.',
  },
  atlans: {
    id: 'atlans',
    name: 'Atlans',
    subtitle: 'Reino Sumergido & Ruinas de Hydra (Nv. 145–265)',
    recommendedLevel: 145,
    maxExpLevel: 265,
    expZoneBonus: 3.65,
    zenBonusMult: 4.15,
    dropRateMult: 3.15,
    rewardSummary: 'EXP x3.65 · Zen x4.15 · Boss Hydra · Equipo Tier 6',
    isDynamicDungeon: false,
    type: 'open',
    floorColor: '#0d3b4c',
    floorAltColor: '#0a3140',
    wallColor: '#135d6e',
    ambientTint: 'rgba(14, 165, 233, 0.11)',
    description:
      'El océano ancestral de MU Online tras Lost Tower. Hogar de Bahamuts, Vepars, Valkyries, Great Bahamuts, Silver Valkyries, Lizard Kings y la temible Boss Hydra.',
  },
  tarkan: {
    id: 'tarkan',
    name: 'Tarkan',
    subtitle: 'Desierto Carmesí & Guarida de Zaikan (Nv. 195+)',
    recommendedLevel: 195,
    maxExpLevel: 400,
    expZoneBonus: 4.35,
    zenBonusMult: 5.0,
    dropRateMult: 3.65,
    rewardSummary: 'EXP x4.35 · Zen x5.00 · Boss Zaikan · Equipo Tier 7',
    isDynamicDungeon: false,
    type: 'open',
    floorColor: '#5c3d24',
    floorAltColor: '#4f331d',
    wallColor: '#7c4a26',
    ambientTint: 'rgba(245, 158, 11, 0.1)',
    description:
      'El árido desierto de alto nivel tras Atlans. Sin límite de EXP: Mutants, Bloody Wolfs, Iron Wheels, Tantalos, Beam Knights, Death Beam Knights y el legendario Boss Zaikan.',
  },
  blood_castle: {
    id: 'blood_castle',
    name: 'Blood Castle',
    subtitle: 'Evento cada 15 min · Capa de Invisibilidad',
    recommendedLevel: 35,
    maxExpLevel: 400,
    expZoneBonus: 2.5,
    zenBonusMult: 2.9,
    dropRateMult: 2.3,
    rewardSummary: 'EXP x2.5 · Zen x2.9 · Joyas & Bolsas Élite',
    isDynamicDungeon: true,
    type: 'event',
    floorColor: '#36191e',
    floorAltColor: '#2a1216',
    wallColor: '#69282e',
    ambientTint: 'rgba(175, 20, 35, 0.14)',
    description:
      'Evento oficial cada 15 min (requiere Capa de Invisibilidad). Grandes recompensas de EXP, Zen, Joyas y Bolsas Extras sin tope de nivel.',
  },
  devil_square: {
    id: 'devil_square',
    name: 'Devil Square',
    subtitle: 'Evento de Oleadas · Arena de EXP',
    recommendedLevel: 30,
    maxExpLevel: 400,
    expZoneBonus: 2.7,
    zenBonusMult: 2.5,
    dropRateMult: 2.1,
    rewardSummary: 'EXP x2.7 · Zen x2.5 · Kundun +4/+5',
    isDynamicDungeon: true,
    type: 'event',
    floorColor: '#1f1d2b',
    floorAltColor: '#181621',
    wallColor: '#3f3859',
    ambientTint: 'rgba(90, 60, 175, 0.12)',
    description:
      'Arena cerrada de supervivencia por oleadas. Multiplicador masivo de EXP, Joyas y jefes Kundun.',
  },
};

export function isCityZone(zoneId?: ZoneId): zoneId is 'lorencia' | 'noria' | 'devias' {
  return zoneId === 'lorencia' || zoneId === 'noria' || zoneId === 'devias';
}

export interface ZoneExpInfo {
  effectiveMaxLevel: number;
  penaltyRatio: number;
  expMult: number;
  zenMult: number;
  dropMult: number;
  floorMult: number;
  status: 'optimal' | 'bonus' | 'reduced' | 'capped';
  nextSuggestedZone: ZoneId | null;
}

export function getZoneExpModifier(
  zoneId: ZoneId,
  playerLevel: number,
  floor = 1
): ZoneExpInfo {
  const z = ZONES[zoneId];
  const floorMult = z.isDynamicDungeon ? 1 + Math.max(0, floor - 1) * 0.2 : 1;
  const effectiveMaxLevel = z.maxExpLevel;

  const over = playerLevel - effectiveMaxLevel;
  let penaltyRatio = 1;
  let status: ZoneExpInfo['status'] = 'optimal';

  if (over > 0) {
    if (over <= 4) {
      penaltyRatio = 0.35;
      status = 'reduced';
    } else if (over <= 9) {
      penaltyRatio = 0.1;
      status = 'reduced';
    } else {
      penaltyRatio = 0;
      status = 'capped';
    }
  } else if (z.expZoneBonus > 1 || floor > 1) {
    status = 'bonus';
  }

  const progressionChain: Record<ZoneId, ZoneId | null> = {
    lorencia: 'noria',
    noria: 'devias',
    devias: 'dungeon1',
    dungeon1: 'dungeon2',
    dungeon2: 'dungeon3',
    dungeon3: 'lost_tower1',
    lost_tower1: 'lost_tower2',
    lost_tower2: 'lost_tower3',
    lost_tower3: 'lost_tower4',
    lost_tower4: 'lost_tower5',
    lost_tower5: 'lost_tower6',
    lost_tower6: 'lost_tower7',
    lost_tower7: 'atlans',
    atlans: 'tarkan',
    tarkan: null,
    blood_castle: null,
    devil_square: null,
  };

  return {
    effectiveMaxLevel,
    penaltyRatio,
    expMult: penaltyRatio === 0 ? 0 : z.expZoneBonus * floorMult * penaltyRatio,
    zenMult: z.zenBonusMult * floorMult,
    dropMult: z.dropRateMult * floorMult,
    floorMult,
    status,
    nextSuggestedZone: progressionChain[zoneId] ?? null,
  };
}

export const MONSTERS: Record<string, MonsterTemplate> = {
  spider: {
    id: 'spider',
    name: 'Araña Gigante',
    level: 2,
    maxHp: 95,
    damage: 11,
    defense: 4,
    xpReward: 46,
    zenReward: 55,
    speed: 68,
    attackRange: 34,
    aggroRange: 195,
    color: '#4a433d',
    accentColor: '#a3e635',
    size: 14,
    spriteKind: 'spider',
  },
  budge_dragon: {
    id: 'budge_dragon',
    name: 'Budge Dragon',
    level: 5,
    maxHp: 170,
    damage: 16,
    defense: 7,
    xpReward: 78,
    zenReward: 105,
    speed: 80,
    attackRange: 38,
    aggroRange: 215,
    color: '#d97706',
    accentColor: '#fde047',
    size: 16,
    spriteKind: 'dragon',
  },
  bull_fighter: {
    id: 'bull_fighter',
    name: 'Bull Fighter',
    level: 9,
    maxHp: 270,
    damage: 25,
    defense: 11,
    xpReward: 135,
    zenReward: 170,
    speed: 78,
    attackRange: 40,
    aggroRange: 235,
    color: '#991b1b',
    accentColor: '#f59e0b',
    size: 18,
    spriteKind: 'bull',
  },
  hound: {
    id: 'hound',
    name: 'Hound de Lorencia',
    level: 13,
    maxHp: 380,
    damage: 34,
    defense: 15,
    xpReward: 190,
    zenReward: 235,
    speed: 96,
    attackRange: 40,
    aggroRange: 255,
    color: '#57534e',
    accentColor: '#ef4444',
    size: 17,
    spriteKind: 'hound',
  },
  lich: {
    id: 'lich',
    name: 'Lich Oscuro',
    level: 18,
    maxHp: 560,
    damage: 45,
    defense: 21,
    xpReward: 300,
    zenReward: 375,
    speed: 72,
    attackRange: 135,
    aggroRange: 265,
    color: '#6d28d9',
    accentColor: '#38bdf8',
    size: 18,
    spriteKind: 'lich',
  },
  // Authentic MU Online Noria monsters (tuned stronger than Lorencia for higher-level leveling)
  noria_goblin: {
    id: 'noria_goblin',
    name: 'Goblin de Noria',
    level: 10,
    maxHp: 290,
    damage: 24,
    defense: 10,
    xpReward: 145,
    zenReward: 175,
    speed: 78,
    attackRange: 36,
    aggroRange: 225,
    color: '#22c55e',
    accentColor: '#fde047',
    size: 15,
    spriteKind: 'goblin',
  },
  chain_scorpion: {
    id: 'chain_scorpion',
    name: 'Chain Scorpion',
    level: 13,
    maxHp: 380,
    damage: 31,
    defense: 13,
    xpReward: 195,
    zenReward: 225,
    speed: 82,
    attackRange: 38,
    aggroRange: 235,
    color: '#b45309',
    accentColor: '#fbbf24',
    size: 16,
    spriteKind: 'spider',
  },
  elite_goblin: {
    id: 'elite_goblin',
    name: 'Elite Goblin',
    level: 16,
    maxHp: 470,
    damage: 38,
    defense: 16,
    xpReward: 245,
    zenReward: 280,
    speed: 88,
    attackRange: 38,
    aggroRange: 245,
    color: '#15803d',
    accentColor: '#a3e635',
    size: 17,
    spriteKind: 'goblin',
  },
  beetle_monster: {
    id: 'beetle_monster',
    name: 'Beetle Monster',
    level: 19,
    maxHp: 590,
    damage: 45,
    defense: 19,
    xpReward: 310,
    zenReward: 350,
    speed: 76,
    attackRange: 40,
    aggroRange: 245,
    color: '#0f766e',
    accentColor: '#5eead4',
    size: 18,
    spriteKind: 'beetle_monster',
  },
  noria_hunter: {
    id: 'noria_hunter',
    name: 'Hunter',
    level: 22,
    maxHp: 720,
    damage: 52,
    defense: 22,
    xpReward: 380,
    zenReward: 425,
    speed: 84,
    attackRange: 110,
    aggroRange: 265,
    color: '#166534',
    accentColor: '#86efac',
    size: 18,
    spriteKind: 'orc_archer',
  },
  forest_monster: {
    id: 'forest_monster',
    name: 'Forest Monster',
    level: 25,
    maxHp: 890,
    damage: 60,
    defense: 26,
    xpReward: 460,
    zenReward: 515,
    speed: 74,
    attackRange: 44,
    aggroRange: 255,
    color: '#3f6212',
    accentColor: '#bef264',
    size: 20,
    spriteKind: 'yeti',
  },
  agon: {
    id: 'agon',
    name: 'Agon',
    level: 27,
    maxHp: 1050,
    damage: 68,
    defense: 30,
    xpReward: 540,
    zenReward: 610,
    speed: 90,
    attackRange: 44,
    aggroRange: 265,
    color: '#047857',
    accentColor: '#34d399',
    size: 19,
    spriteKind: 'hound',
  },
  stone_golem: {
    id: 'stone_golem',
    name: 'Stone Golem',
    level: 30,
    maxHp: 1350,
    damage: 78,
    defense: 36,
    xpReward: 680,
    zenReward: 780,
    speed: 62,
    attackRange: 48,
    aggroRange: 255,
    color: '#57534e',
    accentColor: '#6ee7b7',
    size: 22,
    spriteKind: 'bull',
  },
  noria_golem_boss: {
    id: 'noria_golem_boss',
    name: 'Ancient Stone Golem (Boss)',
    level: 34,
    maxHp: 3600,
    damage: 105,
    defense: 48,
    xpReward: 2400,
    zenReward: 4200,
    speed: 68,
    attackRange: 54,
    aggroRange: 295,
    color: '#334155',
    accentColor: '#34d399',
    size: 27,
    isBoss: true,
    spriteKind: 'bull',
  },
  golden_dragon: {
    id: 'golden_dragon',
    name: 'Dragón Dorado (Invasión)',
    level: 24,
    maxHp: 2150,
    damage: 74,
    defense: 42,
    xpReward: 1350,
    zenReward: 2500,
    speed: 88,
    attackRange: 58,
    aggroRange: 295,
    color: '#eab308',
    accentColor: '#fef08a',
    size: 25,
    isBoss: true,
    spriteKind: 'dragon',
  },
  white_wizard: {
    id: 'white_wizard',
    name: 'Mago Blanco',
    level: 40,
    maxHp: 3400,
    damage: 88,
    defense: 48,
    xpReward: 2600,
    zenReward: 4800,
    speed: 74,
    attackRange: 148,
    aggroRange: 310,
    color: '#e2e8f0',
    accentColor: '#a855f7',
    size: 32,
    isBoss: true,
    spriteKind: 'white_wizard',
  },
  golden_rabbit: {
    id: 'golden_rabbit',
    name: 'Conejo Dorado',
    level: 25,
    maxHp: 1100,
    damage: 28,
    defense: 18,
    xpReward: 750,
    zenReward: 1800,
    speed: 108,
    attackRange: 44,
    aggroRange: 250,
    color: '#d8c052',
    accentColor: '#fff7be',
    size: 20,
    spriteKind: 'golden_rabbit',
  },
  orc_sword: {
    id: 'orc_sword',
    name: 'Orco con Espada',
    level: 26,
    maxHp: 820,
    damage: 52,
    defense: 26,
    xpReward: 480,
    zenReward: 650,
    speed: 86,
    attackRange: 50,
    aggroRange: 280,
    color: '#64748b',
    accentColor: '#94a3b8',
    size: 22,
    spriteKind: 'orc_sword',
  },
  orc_archer: {
    id: 'orc_archer',
    name: 'Orco Arquero',
    level: 25,
    maxHp: 680,
    damage: 48,
    defense: 20,
    xpReward: 440,
    zenReward: 600,
    speed: 74,
    attackRange: 185,
    aggroRange: 295,
    color: '#475569',
    accentColor: '#cbd5e1',
    size: 21,
    spriteKind: 'orc_archer',
  },
  ice_worm: {
    id: 'ice_worm',
    name: 'Gusano de Hielo',
    level: 20,
    maxHp: 575,
    damage: 44,
    defense: 22,
    xpReward: 330,
    zenReward: 375,
    speed: 70,
    attackRange: 40,
    aggroRange: 225,
    color: '#93c5fd',
    accentColor: '#e0f2fe',
    size: 16,
    spriteKind: 'spider',
  },
  hommerd: {
    id: 'hommerd',
    name: 'Hommerd Glacial',
    level: 24,
    maxHp: 730,
    damage: 53,
    defense: 27,
    xpReward: 410,
    zenReward: 470,
    speed: 78,
    attackRange: 42,
    aggroRange: 240,
    color: '#60a5fa',
    accentColor: '#bae6fd',
    size: 18,
    spriteKind: 'bull',
  },
  assassin_ice: {
    id: 'assassin_ice',
    name: 'Asesino de Devias',
    level: 28,
    maxHp: 910,
    damage: 66,
    defense: 32,
    xpReward: 520,
    zenReward: 590,
    speed: 95,
    attackRange: 44,
    aggroRange: 260,
    color: '#475569',
    accentColor: '#38bdf8',
    size: 18,
    spriteKind: 'skeleton',
  },
  ice_yeti: {
    id: 'ice_yeti',
    name: 'Yeti de Devias',
    level: 32,
    maxHp: 1140,
    damage: 76,
    defense: 38,
    xpReward: 630,
    zenReward: 710,
    speed: 76,
    attackRange: 46,
    aggroRange: 260,
    color: '#cbd5e1',
    accentColor: '#38bdf8',
    size: 20,
    spriteKind: 'yeti',
  },
  elite_yeti: {
    id: 'elite_yeti',
    name: 'Yeti Guardián Helado',
    level: 38,
    maxHp: 1650,
    damage: 96,
    defense: 48,
    xpReward: 980,
    zenReward: 1150,
    speed: 82,
    attackRange: 50,
    aggroRange: 275,
    color: '#e2e8f0',
    accentColor: '#818cf8',
    size: 22,
    spriteKind: 'yeti',
  },
  ice_queen: {
    id: 'ice_queen',
    name: 'Reina de Hielo',
    level: 42,
    maxHp: 2650,
    damage: 114,
    defense: 56,
    xpReward: 1650,
    zenReward: 2200,
    speed: 86,
    attackRange: 145,
    aggroRange: 310,
    color: '#67e8f9',
    accentColor: '#ffffff',
    size: 30,
    isBoss: true,
    spriteKind: 'ice_queen',
  },
  skeleton: {
    id: 'skeleton',
    name: 'Skeleton',
    level: 19,
    maxHp: 1180,
    damage: 80,
    defense: 39,
    xpReward: 680,
    zenReward: 810,
    speed: 84,
    attackRange: 44,
    aggroRange: 265,
    color: '#e2e8f0',
    accentColor: '#ef4444',
    size: 18,
    spriteKind: 'skeleton',
  },
  larva: {
    id: 'larva',
    name: 'Larva de Dungeon',
    level: 25,
    maxHp: 1360,
    damage: 88,
    defense: 43,
    xpReward: 790,
    zenReward: 920,
    speed: 78,
    attackRange: 42,
    aggroRange: 250,
    color: '#9333ea',
    accentColor: '#facc15',
    size: 17,
    spriteKind: 'larva',
  },
  cyclops: {
    id: 'cyclops',
    name: 'Cyclops',
    level: 28,
    maxHp: 1580,
    damage: 98,
    defense: 49,
    xpReward: 940,
    zenReward: 1080,
    speed: 80,
    attackRange: 48,
    aggroRange: 270,
    color: '#9a3412',
    accentColor: '#fde047',
    size: 21,
    spriteKind: 'cyclops',
  },
  ghost: {
    id: 'ghost',
    name: 'Ghost',
    level: 32,
    maxHp: 1800,
    damage: 108,
    defense: 54,
    xpReward: 1080,
    zenReward: 1220,
    speed: 92,
    attackRange: 52,
    aggroRange: 280,
    color: '#cbd5e1',
    accentColor: '#38bdf8',
    size: 19,
    spriteKind: 'ghost',
  },
  skeleton_archer: {
    id: 'skeleton_archer',
    name: 'Skeleton Archer',
    level: 34,
    maxHp: 2020,
    damage: 118,
    defense: 58,
    xpReward: 1220,
    zenReward: 1360,
    speed: 88,
    attackRange: 135,
    aggroRange: 285,
    color: '#cbd5e1',
    accentColor: '#a855f7',
    size: 18,
    spriteKind: 'skeleton',
  },
  hell_hound: {
    id: 'hell_hound',
    name: 'Hell Hound',
    level: 38,
    maxHp: 2280,
    damage: 128,
    defense: 64,
    xpReward: 1380,
    zenReward: 1520,
    speed: 98,
    attackRange: 46,
    aggroRange: 290,
    color: '#7f1d1d',
    accentColor: '#fb923c',
    size: 19,
    spriteKind: 'hound',
  },
  hell_spider: {
    id: 'hell_spider',
    name: 'Hell Spider',
    level: 40,
    maxHp: 2540,
    damage: 138,
    defense: 69,
    xpReward: 1550,
    zenReward: 1700,
    speed: 92,
    attackRange: 46,
    aggroRange: 285,
    color: '#581c87',
    accentColor: '#f43f5e',
    size: 19,
    spriteKind: 'spider',
  },
  chief_skeleton: {
    id: 'chief_skeleton',
    name: 'Chief Skeleton Warrior',
    level: 42,
    maxHp: 2820,
    damage: 148,
    defense: 75,
    xpReward: 1740,
    zenReward: 1880,
    speed: 88,
    attackRange: 48,
    aggroRange: 290,
    color: '#f1f5f9',
    accentColor: '#f59e0b',
    size: 20,
    spriteKind: 'skeleton',
  },
  thunder_lich: {
    id: 'thunder_lich',
    name: 'Thunder Lich',
    level: 44,
    maxHp: 3120,
    damage: 162,
    defense: 81,
    xpReward: 1950,
    zenReward: 2100,
    speed: 82,
    attackRange: 145,
    aggroRange: 295,
    color: '#1d4ed8',
    accentColor: '#fde047',
    size: 20,
    spriteKind: 'lich',
  },
  poison_shadow: {
    id: 'poison_shadow',
    name: 'Sombra Venenosa',
    level: 45,
    maxHp: 2050,
    damage: 120,
    defense: 58,
    xpReward: 1220,
    zenReward: 1340,
    speed: 90,
    attackRange: 52,
    aggroRange: 275,
    color: '#22c55e',
    accentColor: '#a855f7',
    size: 19,
    spriteKind: 'ghost',
  },
  poison_bull: {
    id: 'poison_bull',
    name: 'Poison Bull Fighter',
    level: 46,
    maxHp: 3440,
    damage: 174,
    defense: 87,
    xpReward: 2180,
    zenReward: 2340,
    speed: 90,
    attackRange: 50,
    aggroRange: 295,
    color: '#4c1d95',
    accentColor: '#22c55e',
    size: 22,
    spriteKind: 'bull',
  },
  dark_knight_mob: {
    id: 'dark_knight_mob',
    name: 'Dark Knight',
    level: 48,
    maxHp: 3820,
    damage: 188,
    defense: 94,
    xpReward: 2450,
    zenReward: 2620,
    speed: 94,
    attackRange: 50,
    aggroRange: 300,
    color: '#7f1d1d',
    accentColor: '#f59e0b',
    size: 21,
    spriteKind: 'devil',
  },
  gorgon: {
    id: 'gorgon',
    name: 'Gorgon (Boss de Dungeon 3)',
    level: 55,
    maxHp: 6200,
    damage: 224,
    defense: 112,
    xpReward: 4200,
    zenReward: 5600,
    speed: 86,
    attackRange: 60,
    aggroRange: 315,
    color: '#dc2626',
    accentColor: '#fbbf24',
    size: 27,
    isBoss: true,
    spriteKind: 'gorgon',
  },
  shadow_tower: {
    id: 'shadow_tower',
    name: 'Shadow',
    level: 47,
    maxHp: 4100,
    damage: 198,
    defense: 98,
    xpReward: 2650,
    zenReward: 2850,
    speed: 92,
    attackRange: 50,
    aggroRange: 290,
    color: '#6b21a8',
    accentColor: '#f43f5e',
    size: 20,
    spriteKind: 'ghost',
  },
  poison_shadow_tower: {
    id: 'poison_shadow_tower',
    name: 'Poison Shadow',
    level: 50,
    maxHp: 4600,
    damage: 214,
    defense: 106,
    xpReward: 2980,
    zenReward: 3200,
    speed: 94,
    attackRange: 54,
    aggroRange: 295,
    color: '#15803d',
    accentColor: '#e879f9',
    size: 20,
    spriteKind: 'ghost',
  },
  cursed_wizard: {
    id: 'cursed_wizard',
    name: 'Cursed Wizard',
    level: 54,
    maxHp: 5200,
    damage: 234,
    defense: 116,
    xpReward: 3400,
    zenReward: 3650,
    speed: 88,
    attackRange: 145,
    aggroRange: 300,
    color: '#312e81',
    accentColor: '#c084fc',
    size: 21,
    spriteKind: 'lich',
  },
  death_cow: {
    id: 'death_cow',
    name: 'Death Cow',
    level: 57,
    maxHp: 5900,
    damage: 256,
    defense: 128,
    xpReward: 3900,
    zenReward: 4200,
    speed: 94,
    attackRange: 54,
    aggroRange: 305,
    color: '#7c2d12',
    accentColor: '#facc15',
    size: 23,
    spriteKind: 'bull',
  },
  devil: {
    id: 'devil',
    name: 'Devil',
    level: 60,
    maxHp: 6750,
    damage: 280,
    defense: 140,
    xpReward: 4550,
    zenReward: 4900,
    speed: 96,
    attackRange: 56,
    aggroRange: 310,
    color: '#991b1b',
    accentColor: '#fb923c',
    size: 22,
    spriteKind: 'devil',
  },
  death_knight: {
    id: 'death_knight',
    name: 'Death Knight',
    level: 62,
    maxHp: 7750,
    damage: 308,
    defense: 154,
    xpReward: 5300,
    zenReward: 5750,
    speed: 98,
    attackRange: 58,
    aggroRange: 315,
    color: '#b91c1c',
    accentColor: '#f8fafc',
    size: 24,
    spriteKind: 'devil',
  },
  death_gorgon: {
    id: 'death_gorgon',
    name: 'Death Gorgon',
    level: 64,
    maxHp: 8900,
    damage: 340,
    defense: 170,
    xpReward: 6200,
    zenReward: 6700,
    speed: 96,
    attackRange: 60,
    aggroRange: 320,
    color: '#881337',
    accentColor: '#fde047',
    size: 25,
    spriteKind: 'gorgon',
  },
  balrog: {
    id: 'balrog',
    name: 'Balrog (Boss de Lost Tower 7)',
    level: 67,
    maxHp: 14500,
    damage: 385,
    defense: 195,
    xpReward: 9800,
    zenReward: 14500,
    speed: 92,
    attackRange: 68,
    aggroRange: 335,
    color: '#b91c1c',
    accentColor: '#fef08a',
    size: 29,
    isBoss: true,
    spriteKind: 'balrog',
  },
  // Atlans Monsters (classic MU Online underwater realm, scaled above Lost Tower 7)
  bahamut: {
    id: 'bahamut',
    name: 'Bahamut',
    level: 72,
    maxHp: 10800,
    damage: 395,
    defense: 200,
    xpReward: 7600,
    zenReward: 8400,
    speed: 96,
    attackRange: 50,
    aggroRange: 300,
    color: '#0e7490',
    accentColor: '#67e8f9',
    size: 21,
    spriteKind: 'bahamut',
  },
  vepar: {
    id: 'vepar',
    name: 'Vepar',
    level: 75,
    maxHp: 12200,
    damage: 430,
    defense: 218,
    xpReward: 8600,
    zenReward: 9500,
    speed: 94,
    attackRange: 145,
    aggroRange: 310,
    color: '#0284c7',
    accentColor: '#f0abfc',
    size: 21,
    spriteKind: 'vepar',
  },
  valkyrie: {
    id: 'valkyrie',
    name: 'Valkyrie',
    level: 79,
    maxHp: 13800,
    damage: 468,
    defense: 236,
    xpReward: 9800,
    zenReward: 10800,
    speed: 98,
    attackRange: 155,
    aggroRange: 320,
    color: '#0891b2',
    accentColor: '#e0f2fe',
    size: 22,
    spriteKind: 'valkyrie',
  },
  great_bahamut: {
    id: 'great_bahamut',
    name: 'Great Bahamut',
    level: 83,
    maxHp: 15800,
    damage: 515,
    defense: 258,
    xpReward: 11400,
    zenReward: 12500,
    speed: 100,
    attackRange: 54,
    aggroRange: 320,
    color: '#0f766e',
    accentColor: '#f43f5e',
    size: 25,
    spriteKind: 'bahamut',
  },
  silver_valkyrie: {
    id: 'silver_valkyrie',
    name: 'Silver Valkyrie',
    level: 87,
    maxHp: 17900,
    damage: 560,
    defense: 282,
    xpReward: 13200,
    zenReward: 14500,
    speed: 102,
    attackRange: 160,
    aggroRange: 330,
    color: '#38bdf8',
    accentColor: '#f8fafc',
    size: 23,
    spriteKind: 'valkyrie',
  },
  lizard_king: {
    id: 'lizard_king',
    name: 'Lizard King',
    level: 91,
    maxHp: 20500,
    damage: 615,
    defense: 310,
    xpReward: 15500,
    zenReward: 17000,
    speed: 100,
    attackRange: 58,
    aggroRange: 330,
    color: '#115e59',
    accentColor: '#fbbf24',
    size: 25,
    spriteKind: 'lizard_king',
  },
  hydra: {
    id: 'hydra',
    name: 'Hydra (Boss de Atlans)',
    level: 98,
    maxHp: 36000,
    damage: 760,
    defense: 375,
    xpReward: 26000,
    zenReward: 36000,
    speed: 90,
    attackRange: 165,
    aggroRange: 350,
    color: '#06b6d4',
    accentColor: '#fef08a',
    size: 30,
    isBoss: true,
    spriteKind: 'hydra',
  },
  // Tarkan Monsters (classic MU Online desert endgame, scaled above Atlans)
  mutant: {
    id: 'mutant',
    name: 'Mutant',
    level: 96,
    maxHp: 23500,
    damage: 680,
    defense: 345,
    xpReward: 18200,
    zenReward: 19800,
    speed: 98,
    attackRange: 56,
    aggroRange: 325,
    color: '#b45309',
    accentColor: '#fca5a5',
    size: 24,
    spriteKind: 'mutant',
  },
  bloody_wolf: {
    id: 'bloody_wolf',
    name: 'Bloody Wolf',
    level: 101,
    maxHp: 26800,
    damage: 745,
    defense: 378,
    xpReward: 21200,
    zenReward: 23200,
    speed: 112,
    attackRange: 54,
    aggroRange: 335,
    color: '#991b1b',
    accentColor: '#fde047',
    size: 23,
    spriteKind: 'bloody_wolf',
  },
  iron_wheel: {
    id: 'iron_wheel',
    name: 'Iron Wheel',
    level: 106,
    maxHp: 30500,
    damage: 820,
    defense: 415,
    xpReward: 24800,
    zenReward: 27000,
    speed: 108,
    attackRange: 58,
    aggroRange: 335,
    color: '#71717a',
    accentColor: '#f97316',
    size: 24,
    spriteKind: 'iron_wheel',
  },
  tantalos: {
    id: 'tantalos',
    name: 'Tantalos',
    level: 112,
    maxHp: 35500,
    damage: 910,
    defense: 460,
    xpReward: 29500,
    zenReward: 32000,
    speed: 100,
    attackRange: 64,
    aggroRange: 340,
    color: '#9a3412',
    accentColor: '#facc15',
    size: 27,
    spriteKind: 'tantalos',
  },
  beam_knight: {
    id: 'beam_knight',
    name: 'Beam Knight',
    level: 118,
    maxHp: 41500,
    damage: 1010,
    defense: 512,
    xpReward: 35200,
    zenReward: 38500,
    speed: 104,
    attackRange: 170,
    aggroRange: 345,
    color: '#52525b',
    accentColor: '#38bdf8',
    size: 25,
    spriteKind: 'beam_knight',
  },
  death_beam_knight: {
    id: 'death_beam_knight',
    name: 'Death Beam Knight',
    level: 126,
    maxHp: 52000,
    damage: 1160,
    defense: 585,
    xpReward: 46000,
    zenReward: 52000,
    speed: 106,
    attackRange: 175,
    aggroRange: 355,
    color: '#7f1d1d',
    accentColor: '#f43f5e',
    size: 27,
    spriteKind: 'beam_knight',
  },
  zaikan: {
    id: 'zaikan',
    name: 'Zaikan (Boss de Tarkan)',
    level: 135,
    maxHp: 78000,
    damage: 1380,
    defense: 690,
    xpReward: 72000,
    zenReward: 90000,
    speed: 96,
    attackRange: 76,
    aggroRange: 365,
    color: '#dc2626',
    accentColor: '#fde047',
    size: 32,
    isBoss: true,
    spriteKind: 'zaikan',
  },
  blood_orc: {
    id: 'blood_orc',
    name: 'Orco Sangriento',
    level: 44,
    maxHp: 1850,
    damage: 115,
    defense: 56,
    xpReward: 1120,
    zenReward: 1260,
    speed: 88,
    attackRange: 48,
    aggroRange: 280,
    color: '#9f1239',
    accentColor: '#fbbf24',
    size: 20,
    spriteKind: 'bull',
  },
  blood_knight: {
    id: 'blood_knight',
    name: 'Caballero Sangriento',
    level: 58,
    maxHp: 2950,
    damage: 152,
    defense: 74,
    xpReward: 1780,
    zenReward: 1980,
    speed: 92,
    attackRange: 54,
    aggroRange: 290,
    color: '#be123c',
    accentColor: '#fef08a',
    size: 22,
    spriteKind: 'devil',
  },
  castle_gate: {
    id: 'castle_gate',
    name: 'Puerta de Blood Castle',
    level: 50,
    maxHp: 4600,
    damage: 0,
    defense: 58,
    xpReward: 2200,
    zenReward: 2400,
    speed: 0,
    attackRange: 0,
    aggroRange: 0,
    color: '#7f1d1d',
    accentColor: '#fca5a5',
    size: 32,
    isBoss: true,
    spriteKind: 'gate',
  },
  crystal_statue: {
    id: 'crystal_statue',
    name: 'Estatua de Cristal',
    level: 60,
    maxHp: 19200,
    damage: 0,
    defense: 72,
    xpReward: 4600,
    zenReward: 6000,
    speed: 0,
    attackRange: 0,
    aggroRange: 0,
    color: '#38bdf8',
    accentColor: '#f0abfc',
    size: 30,
    isBoss: true,
    spriteKind: 'statue',
  },
  kundun: {
    id: 'kundun',
    name: 'Ilusión de Kundun',
    level: 105,
    maxHp: 14200,
    damage: 325,
    defense: 160,
    xpReward: 11500,
    zenReward: 16800,
    speed: 96,
    attackRange: 145,
    aggroRange: 365,
    color: '#4c1d95',
    accentColor: '#facc15',
    size: 30,
    isBoss: true,
    spriteKind: 'kundun',
  },
};

export const ITEM_POOL: Omit<EquipmentItem, 'id' | 'level' | 'rarity' | 'excellentOpts'>[] = [
  // DK / MG Weapons
  {
    name: 'Espada de Hueso (Bone Blade)',
    slot: 'weapon',
    allowedClasses: ['dk', 'mg'],
    minDmg: 24,
    maxDmg: 38,
    attackSpeed: 14,
    iconColor: '#e2e8f0',
  },
  {
    name: 'Espada del Dragón Negro',
    slot: 'weapon',
    allowedClasses: ['dk'],
    minDmg: 38,
    maxDmg: 56,
    attackSpeed: 18,
    iconColor: '#ef4444',
  },
  {
    name: 'Espada Rúnica (Rune Blade)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 34,
    maxDmg: 52,
    wizDmg: 30,
    attackSpeed: 16,
    iconColor: '#a855f7',
  },
  {
    name: 'Espada Dark Reign (MG)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 44,
    maxDmg: 66,
    wizDmg: 28,
    attackSpeed: 19,
    iconColor: '#c084fc',
  },
  {
    name: 'Espada Explosión (MG)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 52,
    maxDmg: 76,
    wizDmg: 20,
    attackSpeed: 21,
    iconColor: '#fb7185',
  },
  {
    name: 'Bastón Rúnico de Tormenta (MG)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 16,
    maxDmg: 24,
    wizDmg: 56,
    mpBonus: 45,
    attackSpeed: 17,
    iconColor: '#38bdf8',
  },
  {
    name: 'Espada Bastarda del Abismo (MG)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 40,
    maxDmg: 58,
    wizDmg: 48,
    attackSpeed: 18,
    iconColor: '#e879f9',
  },
  // DW Staffs
  {
    name: 'Báculo Legendario',
    slot: 'weapon',
    allowedClasses: ['dw', 'mg'],
    minDmg: 12,
    maxDmg: 18,
    wizDmg: 32,
    attackSpeed: 12,
    iconColor: '#60a5fa',
  },
  {
    name: 'Báculo Kundun',
    slot: 'weapon',
    allowedClasses: ['dw'],
    minDmg: 18,
    maxDmg: 26,
    wizDmg: 54,
    attackSpeed: 15,
    iconColor: '#818cf8',
  },
  // FE Bows
  {
    name: 'Arco de Tigre',
    slot: 'weapon',
    allowedClasses: ['fe'],
    minDmg: 24,
    maxDmg: 36,
    attackSpeed: 18,
    iconColor: '#fbbf24',
  },
  {
    name: 'Arco Celestial (Albatross)',
    slot: 'weapon',
    allowedClasses: ['fe'],
    minDmg: 40,
    maxDmg: 58,
    attackSpeed: 22,
    iconColor: '#34d399',
  },
  // DL Scepters
  {
    name: 'Gran Cetro Real',
    slot: 'weapon',
    allowedClasses: ['dl'],
    minDmg: 28,
    maxDmg: 42,
    attackSpeed: 14,
    iconColor: '#f59e0b',
  },
  {
    name: 'Cetro del Emperador',
    slot: 'weapon',
    allowedClasses: ['dl'],
    minDmg: 44,
    maxDmg: 64,
    attackSpeed: 17,
    iconColor: '#fde047',
  },
  {
    name: 'Cetro Solei (Dark Lord)',
    slot: 'weapon',
    allowedClasses: ['dl'],
    minDmg: 54,
    maxDmg: 78,
    attackSpeed: 20,
    iconColor: '#fbbf24',
  },
  // Armors (Compartidas DW/MG vs Exclusivas DK / DW / FE / MG / DL)
  // 1) Sets Compartidos DW + MG (armadura, guantes y grebas compartidos; yelmos solo DW)
  {
    name: 'Túnica Pad (DW/MG)',
    slot: 'armor',
    allowedClasses: ['dw', 'mg'],
    defense: 14,
    mpBonus: 28,
    wizDmg: 4,
    iconColor: '#60a5fa',
  },
  {
    name: 'Túnica Sphinx (DW/MG)',
    slot: 'armor',
    allowedClasses: ['dw', 'mg'],
    defense: 19,
    mpBonus: 40,
    wizDmg: 7,
    iconColor: '#38bdf8',
  },
  {
    name: 'Armadura Legendaria (DW/MG)',
    slot: 'armor',
    allowedClasses: ['dw', 'mg'],
    defense: 25,
    hpBonus: 25,
    mpBonus: 52,
    wizDmg: 10,
    iconColor: '#818cf8',
  },
  // 2) Sets Exclusivos Dark Wizard (DW)
  {
    name: 'Túnica Grand Soul (DW)',
    slot: 'armor',
    allowedClasses: ['dw'],
    defense: 28,
    mpBonus: 65,
    wizDmg: 12,
    iconColor: '#3b82f6',
  },
  {
    name: 'Túnica Dark Soul (DW)',
    slot: 'armor',
    allowedClasses: ['dw'],
    defense: 34,
    hpBonus: 40,
    mpBonus: 85,
    wizDmg: 18,
    iconColor: '#4f46e5',
  },
  // 3) Sets Exclusivos Dark Knight (DK)
  {
    name: 'Armadura de Escamas (DK)',
    slot: 'armor',
    allowedClasses: ['dk'],
    defense: 20,
    hpBonus: 30,
    iconColor: '#ea580c',
  },
  {
    name: 'Armadura Dragón (DK)',
    slot: 'armor',
    allowedClasses: ['dk'],
    defense: 28,
    hpBonus: 45,
    iconColor: '#dc2626',
  },
  {
    name: 'Armadura Black Dragon (DK)',
    slot: 'armor',
    allowedClasses: ['dk'],
    defense: 35,
    hpBonus: 65,
    minDmg: 5,
    maxDmg: 8,
    iconColor: '#27272a',
  },
  {
    name: 'Armadura Fénix (DK)',
    slot: 'armor',
    allowedClasses: ['dk'],
    defense: 42,
    hpBonus: 90,
    minDmg: 10,
    maxDmg: 14,
    iconColor: '#f59e0b',
  },
  // 4) Sets Exclusivos Fairy Elf (ELF)
  {
    name: 'Cota de Seda (ELF)',
    slot: 'armor',
    allowedClasses: ['fe'],
    defense: 17,
    hpBonus: 22,
    iconColor: '#6ee7b7',
  },
  {
    name: 'Cota Espíritu (ELF)',
    slot: 'armor',
    allowedClasses: ['fe'],
    defense: 22,
    hpBonus: 32,
    attackSpeed: 4,
    iconColor: '#34d399',
  },
  {
    name: 'Cota Guardiana (ELF)',
    slot: 'armor',
    allowedClasses: ['fe'],
    defense: 28,
    hpBonus: 45,
    attackSpeed: 6,
    iconColor: '#10b981',
  },
  {
    name: 'Cota Divina (ELF)',
    slot: 'armor',
    allowedClasses: ['fe'],
    defense: 36,
    hpBonus: 70,
    attackSpeed: 9,
    minDmg: 6,
    maxDmg: 10,
    iconColor: '#2dd4bf',
  },
  // 5) Sets Exclusivos Magic Gladiator (MG)
  {
    name: 'Armadura Storm Crow (MG)',
    slot: 'armor',
    allowedClasses: ['mg'],
    defense: 24,
    hpBonus: 35,
    wizDmg: 8,
    iconColor: '#7e22ce',
  },
  {
    name: 'Armadura Thunder Hawk (MG)',
    slot: 'armor',
    allowedClasses: ['mg'],
    defense: 28,
    hpBonus: 42,
    mpBonus: 25,
    wizDmg: 10,
    iconColor: '#6366f1',
  },
  {
    name: 'Armadura Huracán (MG)',
    slot: 'armor',
    allowedClasses: ['mg'],
    defense: 32,
    hpBonus: 48,
    mpBonus: 35,
    wizDmg: 12,
    iconColor: '#9333ea',
  },
  {
    name: 'Armadura Volcán (MG)',
    slot: 'armor',
    allowedClasses: ['mg'],
    defense: 38,
    hpBonus: 65,
    mpBonus: 45,
    minDmg: 8,
    maxDmg: 12,
    wizDmg: 16,
    iconColor: '#e11d48',
  },
  // 6) Sets Exclusivos Dark Lord (DL)
  {
    name: 'Armadura Adamantine (DL)',
    slot: 'armor',
    allowedClasses: ['dl'],
    defense: 26,
    hpBonus: 45,
    iconColor: '#d97706',
  },
  {
    name: 'Armadura Dark Steel (DL)',
    slot: 'armor',
    allowedClasses: ['dl'],
    defense: 30,
    hpBonus: 55,
    iconColor: '#52525b',
  },
  {
    name: 'Armadura Dark Master (DL)',
    slot: 'armor',
    allowedClasses: ['dl'],
    defense: 34,
    hpBonus: 60,
    iconColor: '#eab308',
  },
  {
    name: 'Armadura Sunlight (DL)',
    slot: 'armor',
    allowedClasses: ['dl'],
    defense: 40,
    hpBonus: 80,
    iconColor: '#fde047',
  },
  // Helms (Exclusivos por raza; MG no usa yelmo)
  {
    name: 'Yelmo de Escamas (DK)',
    slot: 'helm',
    allowedClasses: ['dk'],
    defense: 12,
    hpBonus: 18,
    iconColor: '#ea580c',
  },
  {
    name: 'Yelmo Dragón (DK)',
    slot: 'helm',
    allowedClasses: ['dk'],
    defense: 16,
    hpBonus: 25,
    iconColor: '#dc2626',
  },
  {
    name: 'Yelmo Black Dragon (DK)',
    slot: 'helm',
    allowedClasses: ['dk'],
    defense: 20,
    hpBonus: 38,
    iconColor: '#27272a',
  },
  {
    name: 'Yelmo Fénix (DK)',
    slot: 'helm',
    allowedClasses: ['dk'],
    defense: 24,
    hpBonus: 52,
    iconColor: '#f59e0b',
  },
  {
    name: 'Capucha Pad (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 9,
    mpBonus: 18,
    iconColor: '#60a5fa',
  },
  {
    name: 'Capucha Sphinx (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 12,
    mpBonus: 24,
    iconColor: '#38bdf8',
  },
  {
    name: 'Yelmo Legendario (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 14,
    mpBonus: 30,
    wizDmg: 5,
    iconColor: '#818cf8',
  },
  {
    name: 'Capucha Grand Soul (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 16,
    mpBonus: 38,
    wizDmg: 8,
    iconColor: '#3b82f6',
  },
  {
    name: 'Capucha Dark Soul (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 20,
    mpBonus: 50,
    wizDmg: 12,
    iconColor: '#4f46e5',
  },
  {
    name: 'Tiara de Seda (ELF)',
    slot: 'helm',
    allowedClasses: ['fe'],
    defense: 10,
    hpBonus: 15,
    iconColor: '#6ee7b7',
  },
  {
    name: 'Tiara Espíritu (ELF)',
    slot: 'helm',
    allowedClasses: ['fe'],
    defense: 13,
    hpBonus: 20,
    iconColor: '#34d399',
  },
  {
    name: 'Tiara Guardiana (ELF)',
    slot: 'helm',
    allowedClasses: ['fe'],
    defense: 16,
    hpBonus: 26,
    iconColor: '#10b981',
  },
  {
    name: 'Tiara Divina (ELF)',
    slot: 'helm',
    allowedClasses: ['fe'],
    defense: 21,
    hpBonus: 42,
    attackSpeed: 4,
    iconColor: '#2dd4bf',
  },
  {
    name: 'Corona Adamantine (DL)',
    slot: 'helm',
    allowedClasses: ['dl'],
    defense: 15,
    hpBonus: 25,
    iconColor: '#d97706',
  },
  {
    name: 'Yelmo Dark Steel (DL)',
    slot: 'helm',
    allowedClasses: ['dl'],
    defense: 17,
    hpBonus: 30,
    iconColor: '#52525b',
  },
  {
    name: 'Corona Dark Master (DL)',
    slot: 'helm',
    allowedClasses: ['dl'],
    defense: 19,
    hpBonus: 35,
    iconColor: '#eab308',
  },
  {
    name: 'Corona Sunlight (DL)',
    slot: 'helm',
    allowedClasses: ['dl'],
    defense: 23,
    hpBonus: 45,
    iconColor: '#fde047',
  },
  // Gloves (Brazos)
  {
    name: 'Guantes Pad (DW/MG)',
    slot: 'gloves',
    allowedClasses: ['dw', 'mg'],
    defense: 7,
    wizDmg: 4,
    attackSpeed: 3,
    iconColor: '#60a5fa',
  },
  {
    name: 'Guantes Sphinx (DW/MG)',
    slot: 'gloves',
    allowedClasses: ['dw', 'mg'],
    defense: 9,
    wizDmg: 6,
    attackSpeed: 4,
    iconColor: '#38bdf8',
  },
  {
    name: 'Guantes Legendarios (DW/MG)',
    slot: 'gloves',
    allowedClasses: ['dw', 'mg'],
    defense: 11,
    wizDmg: 8,
    attackSpeed: 5,
    iconColor: '#818cf8',
  },
  {
    name: 'Guantes de Escamas (DK)',
    slot: 'gloves',
    allowedClasses: ['dk'],
    defense: 10,
    attackSpeed: 4,
    iconColor: '#ea580c',
  },
  {
    name: 'Guantes Dragón (DK)',
    slot: 'gloves',
    allowedClasses: ['dk'],
    defense: 14,
    attackSpeed: 5,
    iconColor: '#dc2626',
  },
  {
    name: 'Guantes Black Dragon (DK)',
    slot: 'gloves',
    allowedClasses: ['dk'],
    defense: 17,
    minDmg: 5,
    maxDmg: 8,
    attackSpeed: 7,
    iconColor: '#27272a',
  },
  {
    name: 'Guantes Fénix (DK)',
    slot: 'gloves',
    allowedClasses: ['dk'],
    defense: 21,
    minDmg: 8,
    maxDmg: 12,
    attackSpeed: 9,
    iconColor: '#f59e0b',
  },
  {
    name: 'Guantes Grand Soul (DW)',
    slot: 'gloves',
    allowedClasses: ['dw'],
    defense: 13,
    wizDmg: 10,
    attackSpeed: 6,
    iconColor: '#3b82f6',
  },
  {
    name: 'Guantes Dark Soul (DW)',
    slot: 'gloves',
    allowedClasses: ['dw'],
    defense: 16,
    wizDmg: 15,
    attackSpeed: 8,
    iconColor: '#4f46e5',
  },
  {
    name: 'Guantes de Seda (ELF)',
    slot: 'gloves',
    allowedClasses: ['fe'],
    defense: 8,
    attackSpeed: 5,
    iconColor: '#6ee7b7',
  },
  {
    name: 'Guantes Espíritu (ELF)',
    slot: 'gloves',
    allowedClasses: ['fe'],
    defense: 10,
    attackSpeed: 6,
    iconColor: '#34d399',
  },
  {
    name: 'Guantes Guardiana (ELF)',
    slot: 'gloves',
    allowedClasses: ['fe'],
    defense: 13,
    attackSpeed: 8,
    iconColor: '#10b981',
  },
  {
    name: 'Guantes Divinos (ELF)',
    slot: 'gloves',
    allowedClasses: ['fe'],
    defense: 17,
    minDmg: 6,
    maxDmg: 10,
    attackSpeed: 10,
    iconColor: '#2dd4bf',
  },
  {
    name: 'Guantes Storm Crow (MG)',
    slot: 'gloves',
    allowedClasses: ['mg'],
    defense: 12,
    minDmg: 5,
    maxDmg: 8,
    wizDmg: 6,
    attackSpeed: 5,
    iconColor: '#7e22ce',
  },
  {
    name: 'Guantes Thunder Hawk (MG)',
    slot: 'gloves',
    allowedClasses: ['mg'],
    defense: 14,
    minDmg: 7,
    maxDmg: 11,
    wizDmg: 9,
    attackSpeed: 7,
    iconColor: '#6366f1',
  },
  {
    name: 'Guantes Huracán (MG)',
    slot: 'gloves',
    allowedClasses: ['mg'],
    defense: 16,
    minDmg: 8,
    maxDmg: 13,
    wizDmg: 11,
    attackSpeed: 8,
    iconColor: '#9333ea',
  },
  {
    name: 'Guantes Volcán (MG)',
    slot: 'gloves',
    allowedClasses: ['mg'],
    defense: 19,
    minDmg: 11,
    maxDmg: 16,
    wizDmg: 15,
    attackSpeed: 10,
    iconColor: '#e11d48',
  },
  {
    name: 'Guantes Adamantine (DL)',
    slot: 'gloves',
    allowedClasses: ['dl'],
    defense: 12,
    attackSpeed: 5,
    iconColor: '#d97706',
  },
  {
    name: 'Guantes Dark Steel (DL)',
    slot: 'gloves',
    allowedClasses: ['dl'],
    defense: 14,
    attackSpeed: 6,
    iconColor: '#52525b',
  },
  {
    name: 'Guantes Dark Master (DL)',
    slot: 'gloves',
    allowedClasses: ['dl'],
    defense: 16,
    attackSpeed: 7,
    iconColor: '#eab308',
  },
  {
    name: 'Guantes Sunlight (DL)',
    slot: 'gloves',
    allowedClasses: ['dl'],
    defense: 20,
    minDmg: 8,
    maxDmg: 12,
    attackSpeed: 9,
    iconColor: '#fde047',
  },
  // Boots (Piernas)
  {
    name: 'Grebas Pad (DW/MG)',
    slot: 'boots',
    allowedClasses: ['dw', 'mg'],
    defense: 8,
    mpBonus: 18,
    iconColor: '#60a5fa',
  },
  {
    name: 'Grebas Sphinx (DW/MG)',
    slot: 'boots',
    allowedClasses: ['dw', 'mg'],
    defense: 10,
    mpBonus: 26,
    wizDmg: 4,
    iconColor: '#38bdf8',
  },
  {
    name: 'Grebas Legendarias (DW/MG)',
    slot: 'boots',
    allowedClasses: ['dw', 'mg'],
    defense: 12,
    mpBonus: 34,
    wizDmg: 6,
    iconColor: '#818cf8',
  },
  {
    name: 'Grebas de Escamas (DK)',
    slot: 'boots',
    allowedClasses: ['dk'],
    defense: 12,
    hpBonus: 20,
    iconColor: '#ea580c',
  },
  {
    name: 'Grebas Dragón (DK)',
    slot: 'boots',
    allowedClasses: ['dk'],
    defense: 16,
    hpBonus: 30,
    iconColor: '#b91c1c',
  },
  {
    name: 'Grebas Black Dragon (DK)',
    slot: 'boots',
    allowedClasses: ['dk'],
    defense: 19,
    hpBonus: 45,
    attackSpeed: 4,
    iconColor: '#27272a',
  },
  {
    name: 'Grebas Fénix (DK)',
    slot: 'boots',
    allowedClasses: ['dk'],
    defense: 23,
    hpBonus: 65,
    attackSpeed: 6,
    iconColor: '#f59e0b',
  },
  {
    name: 'Grebas Grand Soul (DW)',
    slot: 'boots',
    allowedClasses: ['dw'],
    defense: 14,
    mpBonus: 42,
    wizDmg: 7,
    iconColor: '#2563eb',
  },
  {
    name: 'Grebas Dark Soul (DW)',
    slot: 'boots',
    allowedClasses: ['dw'],
    defense: 18,
    mpBonus: 58,
    wizDmg: 11,
    attackSpeed: 5,
    iconColor: '#4f46e5',
  },
  {
    name: 'Botas de Seda (ELF)',
    slot: 'boots',
    allowedClasses: ['fe'],
    defense: 9,
    attackSpeed: 3,
    iconColor: '#6ee7b7',
  },
  {
    name: 'Botas Espíritu (ELF)',
    slot: 'boots',
    allowedClasses: ['fe'],
    defense: 12,
    attackSpeed: 4,
    iconColor: '#34d399',
  },
  {
    name: 'Botas Guardiana (ELF)',
    slot: 'boots',
    allowedClasses: ['fe'],
    defense: 15,
    attackSpeed: 6,
    iconColor: '#059669',
  },
  {
    name: 'Botas Divinas (ELF)',
    slot: 'boots',
    allowedClasses: ['fe'],
    defense: 19,
    hpBonus: 40,
    attackSpeed: 8,
    iconColor: '#2dd4bf',
  },
  {
    name: 'Grebas Storm Crow (MG)',
    slot: 'boots',
    allowedClasses: ['mg'],
    defense: 14,
    hpBonus: 20,
    wizDmg: 5,
    iconColor: '#6b21a8',
  },
  {
    name: 'Grebas Thunder Hawk (MG)',
    slot: 'boots',
    allowedClasses: ['mg'],
    defense: 16,
    hpBonus: 28,
    wizDmg: 8,
    attackSpeed: 5,
    iconColor: '#4f46e5',
  },
  {
    name: 'Grebas Huracán (MG)',
    slot: 'boots',
    allowedClasses: ['mg'],
    defense: 18,
    hpBonus: 35,
    wizDmg: 10,
    attackSpeed: 6,
    iconColor: '#7e22ce',
  },
  {
    name: 'Grebas Volcán (MG)',
    slot: 'boots',
    allowedClasses: ['mg'],
    defense: 22,
    hpBonus: 50,
    wizDmg: 14,
    attackSpeed: 8,
    iconColor: '#be123c',
  },
  {
    name: 'Grebas Adamantine (DL)',
    slot: 'boots',
    allowedClasses: ['dl'],
    defense: 14,
    hpBonus: 25,
    iconColor: '#d97706',
  },
  {
    name: 'Grebas Dark Steel (DL)',
    slot: 'boots',
    allowedClasses: ['dl'],
    defense: 16,
    hpBonus: 32,
    iconColor: '#52525b',
  },
  {
    name: 'Grebas Dark Master (DL)',
    slot: 'boots',
    allowedClasses: ['dl'],
    defense: 18,
    hpBonus: 40,
    iconColor: '#ca8a04',
  },
  {
    name: 'Grebas Sunlight (DL)',
    slot: 'boots',
    allowedClasses: ['dl'],
    defense: 22,
    hpBonus: 60,
    attackSpeed: 6,
    iconColor: '#facc15',
  },
  // Rings, Pendants & Pets
  {
    name: 'Anillo de Hielo (Magic)',
    slot: 'ring',
    accessoryKind: 'magic',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 8,
    hpBonus: 45,
    mpBonus: 35,
    iconColor: '#6366f1',
  },
  {
    name: 'Anillo de Fuego',
    slot: 'ring',
    accessoryKind: 'fire',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 9,
    hpBonus: 55,
    minDmg: 4,
    maxDmg: 8,
    iconColor: '#fb923c',
  },
  {
    name: 'Anillo de Veneno',
    slot: 'ring',
    accessoryKind: 'poison',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 10,
    hpBonus: 65,
    iconColor: '#ef4444',
  },
  {
    name: 'Anillo de Tierra',
    slot: 'ring',
    accessoryKind: 'earth',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 14,
    hpBonus: 80,
    iconColor: '#facc15',
  },
  {
    name: 'Anillo de Viento',
    slot: 'ring',
    accessoryKind: 'wind',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 11,
    hpBonus: 50,
    attackSpeed: 6,
    iconColor: '#c084fc',
  },
  {
    name: 'Colgante de Rayo',
    slot: 'pendant',
    accessoryKind: 'lightning',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    minDmg: 10,
    maxDmg: 16,
    wizDmg: 14,
    attackSpeed: 6,
    iconColor: '#38bdf8',
  },
  {
    name: 'Colgante de Hielo',
    slot: 'pendant',
    accessoryKind: 'ice',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    minDmg: 8,
    maxDmg: 14,
    wizDmg: 16,
    mpBonus: 45,
    iconColor: '#22d3ee',
  },
  {
    name: 'Colgante de Habilidad',
    slot: 'pendant',
    accessoryKind: 'ability',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    minDmg: 12,
    maxDmg: 18,
    wizDmg: 14,
    hpBonus: 40,
    iconColor: '#a855f7',
  },
  {
    name: 'Colgante de Viento',
    slot: 'pendant',
    accessoryKind: 'wind',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    minDmg: 9,
    maxDmg: 15,
    attackSpeed: 8,
    iconColor: '#4ade80',
  },
  {
    name: 'Colgante de Agua',
    slot: 'pendant',
    accessoryKind: 'water',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    wizDmg: 15,
    mpBonus: 65,
    hpBonus: 45,
    iconColor: '#86efac',
  },
  {
    name: 'Colgante de Fuego',
    slot: 'pendant',
    accessoryKind: 'fire',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    minDmg: 14,
    maxDmg: 20,
    attackSpeed: 5,
    iconColor: '#f472b6',
  },
  {
    name: 'Imp Guardián (+30% Daño)',
    slot: 'pet',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    minDmg: 12,
    maxDmg: 18,
    wizDmg: 14,
    iconColor: '#f87171',
  },
  {
    name: 'Ángel Guardián (+HP & DEF)',
    slot: 'pet',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 15,
    hpBonus: 80,
    damageAbsorbPct: 10,
    iconColor: '#bae6fd',
  },
  // Dark Lord Exclusive Companions (Dark Raven & Dark Horse)
  {
    name: 'Espíritu del Cuervo Oscuro (DL)',
    slot: 'pet',
    allowedClasses: ['dl'],
    ravenDmgBonus: 28,
    attackSpeed: 7,
    iconColor: '#27272a',
  },
  {
    name: 'Cuervo Oscuro Imperial (DL)',
    slot: 'pet',
    allowedClasses: ['dl'],
    ravenDmgBonus: 52,
    attackSpeed: 12,
    iconColor: '#7c3aed',
  },
  {
    name: 'Caballo Oscuro (Dark Horse)',
    slot: 'horse',
    allowedClasses: ['dl'],
    defense: 22,
    hpBonus: 95,
    damageAbsorbPct: 18,
    attackSpeed: 8,
    iconColor: '#3f3f46',
  },
  {
    name: 'Caballo Oscuro Imperial (DL)',
    slot: 'horse',
    allowedClasses: ['dl'],
    defense: 36,
    hpBonus: 160,
    damageAbsorbPct: 26,
    attackSpeed: 12,
    iconColor: '#ca8a04',
  },
  // =====================================
  // Tier 6 (Atlans) — Classic MU High Gear
  // =====================================
  {
    name: 'Espada Atlante (Destruction)',
    slot: 'weapon',
    allowedClasses: ['dk', 'mg'],
    minDmg: 68,
    maxDmg: 96,
    attackSpeed: 22,
    iconColor: '#06b6d4',
  },
  {
    name: 'Espada Rúnica Abisal (MG)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 64,
    maxDmg: 90,
    wizDmg: 68,
    attackSpeed: 22,
    iconColor: '#22d3ee',
  },
  {
    name: 'Báculo de Platino (DW)',
    slot: 'weapon',
    allowedClasses: ['dw'],
    minDmg: 26,
    maxDmg: 38,
    wizDmg: 74,
    mpBonus: 70,
    attackSpeed: 19,
    iconColor: '#38bdf8',
  },
  {
    name: 'Arco Celestial de Atlans (ELF)',
    slot: 'weapon',
    allowedClasses: ['fe'],
    minDmg: 62,
    maxDmg: 88,
    attackSpeed: 25,
    iconColor: '#2dd4bf',
  },
  {
    name: 'Cetro Maestro de Atlans (DL)',
    slot: 'weapon',
    allowedClasses: ['dl'],
    minDmg: 68,
    maxDmg: 98,
    attackSpeed: 22,
    iconColor: '#0ea5e9',
  },
  // Tier 6 Armors
  {
    name: 'Armadura Great Dragon (DK)',
    slot: 'armor',
    allowedClasses: ['dk'],
    defense: 54,
    hpBonus: 120,
    minDmg: 12,
    maxDmg: 18,
    iconColor: '#0891b2',
  },
  {
    name: 'Túnica Venom Atlante (DW)',
    slot: 'armor',
    allowedClasses: ['dw'],
    defense: 48,
    hpBonus: 80,
    mpBonus: 110,
    wizDmg: 24,
    iconColor: '#0ea5e9',
  },
  {
    name: 'Cota Red Spirit (ELF)',
    slot: 'armor',
    allowedClasses: ['fe'],
    defense: 50,
    hpBonus: 105,
    attackSpeed: 11,
    minDmg: 10,
    maxDmg: 16,
    iconColor: '#14b8a6',
  },
  {
    name: 'Armadura Valiant (MG)',
    slot: 'armor',
    allowedClasses: ['mg'],
    defense: 52,
    hpBonus: 100,
    mpBonus: 65,
    minDmg: 12,
    maxDmg: 18,
    wizDmg: 22,
    iconColor: '#06b6d4',
  },
  {
    name: 'Armadura Glorious (DL)',
    slot: 'armor',
    allowedClasses: ['dl'],
    defense: 53,
    hpBonus: 115,
    minDmg: 10,
    maxDmg: 16,
    iconColor: '#0284c7',
  },
  // Tier 6 Helms
  {
    name: 'Yelmo Great Dragon (DK)',
    slot: 'helm',
    allowedClasses: ['dk'],
    defense: 34,
    hpBonus: 72,
    iconColor: '#0891b2',
  },
  {
    name: 'Capucha Venom Atlante (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 29,
    mpBonus: 70,
    wizDmg: 16,
    iconColor: '#0ea5e9',
  },
  {
    name: 'Tiara Red Spirit (ELF)',
    slot: 'helm',
    allowedClasses: ['fe'],
    defense: 31,
    hpBonus: 62,
    attackSpeed: 6,
    iconColor: '#14b8a6',
  },
  {
    name: 'Corona Glorious (DL)',
    slot: 'helm',
    allowedClasses: ['dl'],
    defense: 33,
    hpBonus: 68,
    iconColor: '#0284c7',
  },
  // Tier 6 Gloves
  {
    name: 'Guantes Great Dragon (DK)',
    slot: 'gloves',
    allowedClasses: ['dk'],
    defense: 30,
    minDmg: 10,
    maxDmg: 15,
    attackSpeed: 10,
    iconColor: '#0891b2',
  },
  {
    name: 'Guantes Venom Atlante (DW)',
    slot: 'gloves',
    allowedClasses: ['dw'],
    defense: 26,
    wizDmg: 19,
    attackSpeed: 10,
    iconColor: '#0ea5e9',
  },
  {
    name: 'Guantes Red Spirit (ELF)',
    slot: 'gloves',
    allowedClasses: ['fe'],
    defense: 28,
    minDmg: 9,
    maxDmg: 14,
    attackSpeed: 12,
    iconColor: '#14b8a6',
  },
  {
    name: 'Guantes Valiant (MG)',
    slot: 'gloves',
    allowedClasses: ['mg'],
    defense: 29,
    minDmg: 13,
    maxDmg: 19,
    wizDmg: 19,
    attackSpeed: 12,
    iconColor: '#06b6d4',
  },
  {
    name: 'Guantes Glorious (DL)',
    slot: 'gloves',
    allowedClasses: ['dl'],
    defense: 29,
    minDmg: 10,
    maxDmg: 15,
    attackSpeed: 10,
    iconColor: '#0284c7',
  },
  // Tier 6 Boots
  {
    name: 'Grebas Great Dragon (DK)',
    slot: 'boots',
    allowedClasses: ['dk'],
    defense: 32,
    hpBonus: 82,
    attackSpeed: 7,
    iconColor: '#0891b2',
  },
  {
    name: 'Grebas Venom Atlante (DW)',
    slot: 'boots',
    allowedClasses: ['dw'],
    defense: 28,
    mpBonus: 78,
    wizDmg: 15,
    attackSpeed: 6,
    iconColor: '#0ea5e9',
  },
  {
    name: 'Botas Red Spirit (ELF)',
    slot: 'boots',
    allowedClasses: ['fe'],
    defense: 30,
    hpBonus: 68,
    attackSpeed: 10,
    iconColor: '#14b8a6',
  },
  {
    name: 'Grebas Valiant (MG)',
    slot: 'boots',
    allowedClasses: ['mg'],
    defense: 31,
    hpBonus: 72,
    wizDmg: 17,
    attackSpeed: 9,
    iconColor: '#06b6d4',
  },
  {
    name: 'Grebas Glorious (DL)',
    slot: 'boots',
    allowedClasses: ['dl'],
    defense: 31,
    hpBonus: 80,
    attackSpeed: 7,
    iconColor: '#0284c7',
  },
  // =====================================
  // Tier 7 (Tarkan) — Endgame Desert Gear
  // =====================================
  {
    name: 'Espada Dragon Knight (DK)',
    slot: 'weapon',
    allowedClasses: ['dk'],
    minDmg: 90,
    maxDmg: 126,
    attackSpeed: 26,
    iconColor: '#ea580c',
  },
  {
    name: 'Espada Imperial Volcano (MG)',
    slot: 'weapon',
    allowedClasses: ['mg'],
    minDmg: 86,
    maxDmg: 118,
    wizDmg: 92,
    attackSpeed: 26,
    iconColor: '#f97316',
  },
  {
    name: 'Báculo Grand Viper (DW)',
    slot: 'weapon',
    allowedClasses: ['dw'],
    minDmg: 36,
    maxDmg: 52,
    wizDmg: 102,
    mpBonus: 110,
    attackSpeed: 23,
    iconColor: '#f59e0b',
  },
  {
    name: 'Arco Sylph Wind (ELF)',
    slot: 'weapon',
    allowedClasses: ['fe'],
    minDmg: 84,
    maxDmg: 116,
    attackSpeed: 29,
    iconColor: '#fbbf24',
  },
  {
    name: 'Cetro Soleil Supremo (DL)',
    slot: 'weapon',
    allowedClasses: ['dl'],
    minDmg: 90,
    maxDmg: 128,
    attackSpeed: 26,
    iconColor: '#fde047',
  },
  // Tier 7 Armors
  {
    name: 'Armadura Dragon Knight (DK)',
    slot: 'armor',
    allowedClasses: ['dk'],
    defense: 72,
    hpBonus: 165,
    minDmg: 18,
    maxDmg: 26,
    iconColor: '#b91c1c',
  },
  {
    name: 'Túnica Venom Mist (DW)',
    slot: 'armor',
    allowedClasses: ['dw'],
    defense: 64,
    hpBonus: 115,
    mpBonus: 150,
    wizDmg: 34,
    iconColor: '#d97706',
  },
  {
    name: 'Cota Sylphid Ray (ELF)',
    slot: 'armor',
    allowedClasses: ['fe'],
    defense: 66,
    hpBonus: 140,
    attackSpeed: 14,
    minDmg: 16,
    maxDmg: 24,
    iconColor: '#f59e0b',
  },
  {
    name: 'Armadura Volcano Imperial (MG)',
    slot: 'armor',
    allowedClasses: ['mg'],
    defense: 69,
    hpBonus: 145,
    mpBonus: 95,
    minDmg: 18,
    maxDmg: 26,
    wizDmg: 32,
    iconColor: '#dc2626',
  },
  {
    name: 'Armadura Sunlight Suprema (DL)',
    slot: 'armor',
    allowedClasses: ['dl'],
    defense: 70,
    hpBonus: 160,
    minDmg: 16,
    maxDmg: 24,
    iconColor: '#eab308',
  },
  // Tier 7 Helms
  {
    name: 'Yelmo Dragon Knight (DK)',
    slot: 'helm',
    allowedClasses: ['dk'],
    defense: 46,
    hpBonus: 105,
    iconColor: '#b91c1c',
  },
  {
    name: 'Capucha Venom Mist (DW)',
    slot: 'helm',
    allowedClasses: ['dw'],
    defense: 40,
    mpBonus: 100,
    wizDmg: 24,
    iconColor: '#d97706',
  },
  {
    name: 'Tiara Sylphid Ray (ELF)',
    slot: 'helm',
    allowedClasses: ['fe'],
    defense: 42,
    hpBonus: 90,
    attackSpeed: 8,
    iconColor: '#f59e0b',
  },
  {
    name: 'Corona Sunlight Suprema (DL)',
    slot: 'helm',
    allowedClasses: ['dl'],
    defense: 45,
    hpBonus: 100,
    iconColor: '#eab308',
  },
  // Tier 7 Gloves
  {
    name: 'Guantes Dragon Knight (DK)',
    slot: 'gloves',
    allowedClasses: ['dk'],
    defense: 42,
    minDmg: 16,
    maxDmg: 23,
    attackSpeed: 13,
    iconColor: '#b91c1c',
  },
  {
    name: 'Guantes Venom Mist (DW)',
    slot: 'gloves',
    allowedClasses: ['dw'],
    defense: 36,
    wizDmg: 27,
    attackSpeed: 13,
    iconColor: '#d97706',
  },
  {
    name: 'Guantes Sylphid Ray (ELF)',
    slot: 'gloves',
    allowedClasses: ['fe'],
    defense: 38,
    minDmg: 14,
    maxDmg: 21,
    attackSpeed: 15,
    iconColor: '#f59e0b',
  },
  {
    name: 'Guantes Volcano Imperial (MG)',
    slot: 'gloves',
    allowedClasses: ['mg'],
    defense: 40,
    minDmg: 19,
    maxDmg: 27,
    wizDmg: 27,
    attackSpeed: 15,
    iconColor: '#dc2626',
  },
  {
    name: 'Guantes Sunlight Suprema (DL)',
    slot: 'gloves',
    allowedClasses: ['dl'],
    defense: 41,
    minDmg: 15,
    maxDmg: 22,
    attackSpeed: 13,
    iconColor: '#eab308',
  },
  // Tier 7 Boots
  {
    name: 'Grebas Dragon Knight (DK)',
    slot: 'boots',
    allowedClasses: ['dk'],
    defense: 44,
    hpBonus: 118,
    attackSpeed: 10,
    iconColor: '#b91c1c',
  },
  {
    name: 'Grebas Venom Mist (DW)',
    slot: 'boots',
    allowedClasses: ['dw'],
    defense: 38,
    mpBonus: 110,
    wizDmg: 22,
    attackSpeed: 9,
    iconColor: '#d97706',
  },
  {
    name: 'Botas Sylphid Ray (ELF)',
    slot: 'boots',
    allowedClasses: ['fe'],
    defense: 40,
    hpBonus: 98,
    attackSpeed: 12,
    iconColor: '#f59e0b',
  },
  {
    name: 'Grebas Volcano Imperial (MG)',
    slot: 'boots',
    allowedClasses: ['mg'],
    defense: 42,
    hpBonus: 105,
    wizDmg: 24,
    attackSpeed: 12,
    iconColor: '#dc2626',
  },
  {
    name: 'Grebas Sunlight Suprema (DL)',
    slot: 'boots',
    allowedClasses: ['dl'],
    defense: 43,
    hpBonus: 112,
    attackSpeed: 10,
    iconColor: '#eab308',
  },
  // Extra Bags (+6 to +20 slots)
  {
    name: 'Bolsa de Viajero (+6)',
    slot: 'bag',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    extraSlots: 6,
    iconColor: '#a16207',
  },
  {
    name: 'Bolsa de Mercader (+12)',
    slot: 'bag',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    extraSlots: 12,
    iconColor: '#0284c7',
  },
  {
    name: 'Bolsa Real de Lorencia (+20)',
    slot: 'bag',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    extraSlots: 20,
    iconColor: '#eab308',
  },
];

export const BASE_INVENTORY_SLOTS = 24;
export const MAX_EXTRA_BAG_SLOTS = 40;

export function getMaxInventorySlots(char: { equipped: Partial<Record<string, EquipmentItem>> }): number {
  const bag1 = Math.min(20, Math.max(0, char.equipped.bag?.extraSlots || 0));
  const bag2 = Math.min(20, Math.max(0, char.equipped.bag2?.extraSlots || 0));
  return BASE_INVENTORY_SLOTS + Math.min(MAX_EXTRA_BAG_SLOTS, bag1 + bag2);
}

export function createExtraBagItem(extraSlots: 6 | 12 | 20): EquipmentItem {
  const meta =
    extraSlots === 20
      ? { name: 'Bolsa Real de Lorencia (+20)', rarity: 'excellent' as const, iconColor: '#eab308' }
      : extraSlots === 12
      ? { name: 'Bolsa de Mercader (+12)', rarity: 'normal' as const, iconColor: '#0284c7' }
      : { name: 'Bolsa de Viajero (+6)', rarity: 'normal' as const, iconColor: '#a16207' };

  return {
    id: `bag_${extraSlots}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: meta.name,
    slot: 'bag',
    level: 0,
    rarity: meta.rarity,
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    extraSlots,
    excellentOpts: [`+${extraSlots} Espacios de Bolsa`],
    iconColor: meta.iconColor,
  };
}

export const WINGS_BY_CLASS: Record<
  ClassId,
  { tier1: EquipmentItem; tier2: EquipmentItem; tier3: EquipmentItem }
> = {
  dk: {
    tier1: {
      id: 'wings_satan',
      name: 'Alas de Satán (S1)',
      slot: 'wings',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dk', 'mg'],
      wingTier: 1,
      wingDmgPct: 10,
      damageAbsorbPct: 10,
      defense: 50,
      hpBonus: 100,
      reqLevel: 180,
      excellentOpts: [],
      iconColor: '#dc2626',
    },
    tier2: {
      id: 'wings_dragon',
      name: 'Alas de Dragón (S2)',
      slot: 'wings',
      level: 0,
      rarity: 'excellent',
      allowedClasses: ['dk'],
      wingTier: 2,
      wingDmgPct: 25,
      damageAbsorbPct: 20,
      defense: 100,
      hpBonus: 200,
      hasLuck: true,
      excellentOpts: ['Aumenta Daño +2%', 'Daño Excelente +10%'],
      iconColor: '#f97316',
    },
    tier3: {
      id: 'wings_storm',
      name: 'Alas de Tormenta (S3)',
      slot: 'wings',
      level: 0,
      rarity: 'ancient',
      allowedClasses: ['dk'],
      wingTier: 3,
      wingDmgPct: 40,
      damageAbsorbPct: 35,
      defense: 150,
      hpBonus: 300,
      hasLuck: true,
      excellentOpts: ['Ignora Defensa +5%', 'Daño Doble +5%', 'Daño Excelente +10%'],
      iconColor: '#ef4444',
    },
  },
  dw: {
    tier1: {
      id: 'wings_heaven',
      name: 'Alas Celestiales (S1)',
      slot: 'wings',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dw', 'mg'],
      wingTier: 1,
      wingDmgPct: 10,
      damageAbsorbPct: 10,
      defense: 50,
      hpBonus: 100,
      reqLevel: 180,
      excellentOpts: [],
      iconColor: '#60a5fa',
    },
    tier2: {
      id: 'wings_soul',
      name: 'Alas de Alma (S2)',
      slot: 'wings',
      level: 0,
      rarity: 'excellent',
      allowedClasses: ['dw'],
      wingTier: 2,
      wingDmgPct: 25,
      damageAbsorbPct: 20,
      defense: 100,
      hpBonus: 200,
      mpBonus: 100,
      hasLuck: true,
      excellentOpts: ['Aumenta Maná Máximo +4%', 'Daño Excelente +10%'],
      iconColor: '#818cf8',
    },
    tier3: {
      id: 'wings_eternal',
      name: 'Alas Eternas (S3)',
      slot: 'wings',
      level: 0,
      rarity: 'ancient',
      allowedClasses: ['dw'],
      wingTier: 3,
      wingDmgPct: 40,
      damageAbsorbPct: 35,
      defense: 150,
      hpBonus: 300,
      mpBonus: 200,
      hasLuck: true,
      excellentOpts: ['Ignora Defensa +5%', 'Daño Doble +5%', 'Daño Excelente +10%'],
      iconColor: '#38bdf8',
    },
  },
  fe: {
    tier1: {
      id: 'wings_elf',
      name: 'Alas de Elfa (S1)',
      slot: 'wings',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['fe'],
      wingTier: 1,
      wingDmgPct: 10,
      damageAbsorbPct: 10,
      defense: 50,
      hpBonus: 100,
      reqLevel: 180,
      excellentOpts: [],
      iconColor: '#34d399',
    },
    tier2: {
      id: 'wings_spirit',
      name: 'Alas de Espíritu (S2)',
      slot: 'wings',
      level: 0,
      rarity: 'excellent',
      allowedClasses: ['fe'],
      wingTier: 2,
      wingDmgPct: 25,
      damageAbsorbPct: 20,
      defense: 100,
      hpBonus: 200,
      attackSpeed: 10,
      hasLuck: true,
      excellentOpts: ['Vel. de Ataque +7', 'Aumenta HP Máximo +4%'],
      iconColor: '#2dd4bf',
    },
    tier3: {
      id: 'wings_illusion',
      name: 'Alas de Ilusión (S3)',
      slot: 'wings',
      level: 0,
      rarity: 'ancient',
      allowedClasses: ['fe'],
      wingTier: 3,
      wingDmgPct: 40,
      damageAbsorbPct: 35,
      defense: 150,
      hpBonus: 300,
      attackSpeed: 16,
      hasLuck: true,
      excellentOpts: ['Ignora Defensa +5%', 'Daño Doble +5%', 'Vel. de Ataque +7'],
      iconColor: '#10b981',
    },
  },
  mg: {
    tier1: {
      id: 'wings_satan_mg',
      name: 'Alas de Satán (S1)',
      slot: 'wings',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['mg', 'dk'],
      wingTier: 1,
      wingDmgPct: 10,
      damageAbsorbPct: 10,
      defense: 50,
      hpBonus: 100,
      reqLevel: 180,
      excellentOpts: [],
      iconColor: '#a855f7',
    },
    tier2: {
      id: 'wings_darkness',
      name: 'Alas de Oscuridad (S2)',
      slot: 'wings',
      level: 0,
      rarity: 'excellent',
      allowedClasses: ['mg'],
      wingTier: 2,
      wingDmgPct: 25,
      damageAbsorbPct: 20,
      defense: 100,
      hpBonus: 200,
      hasLuck: true,
      excellentOpts: ['Aumenta Daño +2%', 'Daño Excelente +10%'],
      iconColor: '#c084fc',
    },
    tier3: {
      id: 'wings_ruin',
      name: 'Alas de Ruina (S3)',
      slot: 'wings',
      level: 0,
      rarity: 'ancient',
      allowedClasses: ['mg'],
      wingTier: 3,
      wingDmgPct: 40,
      damageAbsorbPct: 35,
      defense: 150,
      hpBonus: 300,
      hasLuck: true,
      excellentOpts: ['Ignora Defensa +5%', 'Daño Doble +5%', 'Daño Excelente +10%'],
      iconColor: '#d946ef',
    },
  },
  dl: {
    tier1: {
      id: 'cape_lord_1',
      name: 'Capa de Lorencia (S1)',
      slot: 'wings',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dl'],
      wingTier: 1,
      wingDmgPct: 10,
      damageAbsorbPct: 10,
      defense: 50,
      hpBonus: 100,
      reqLevel: 180,
      excellentOpts: [],
      iconColor: '#eab308',
    },
    tier2: {
      id: 'cape_lord_2',
      name: 'Capa de Lord (S2)',
      slot: 'wings',
      level: 0,
      rarity: 'excellent',
      allowedClasses: ['dl'],
      wingTier: 2,
      wingDmgPct: 25,
      damageAbsorbPct: 20,
      defense: 100,
      hpBonus: 200,
      hasLuck: true,
      excellentOpts: ['Aumenta Daño +2%', 'Daño Excelente +10%'],
      iconColor: '#f59e0b',
    },
    tier3: {
      id: 'cape_emperor_3',
      name: 'Capa del Emperador (S3)',
      slot: 'wings',
      level: 0,
      rarity: 'ancient',
      allowedClasses: ['dl'],
      wingTier: 3,
      wingDmgPct: 40,
      damageAbsorbPct: 35,
      defense: 150,
      hpBonus: 300,
      hasLuck: true,
      excellentOpts: ['Ignora Defensa +5%', 'Daño Doble +5%', 'Daño Excelente +10%'],
      iconColor: '#fde047',
    },
  },
};

export const WEAPON_EXCELLENT_OPTIONS = [
  'Daño Excelente +10%',
  'Aumenta Daño +2%',
  'Aumenta Daño +Nivel/20',
  'Vel. de Ataque +7',
  'Vida al Matar +Vida/8',
  'Maná al Matar +Maná/8',
] as const;

export const ARMOR_EXCELLENT_OPTIONS = [
  'Reducción de Daño +4%',
  'Reflejo de Daño +5%',
  'Tasa de Defensa +10%',
  'Aumenta HP Máximo +4%',
  'Aumenta Maná Máximo +4%',
  'Aumenta Zen al Cazar +40%',
] as const;

export const WING_EXCELLENT_OPTIONS = [
  'Ignora Defensa +5%',
  'Daño Doble +5%',
  'Reflejo de Daño +5%',
  'Aumenta HP Máximo +4%',
  'Aumenta Maná Máximo +4%',
  'Daño Excelente +10%',
] as const;

export function getExcellentOptionsForSlot(slot: EquipmentItem['slot']): string[] {
  if (slot === 'weapon' || slot === 'pendant') return [...WEAPON_EXCELLENT_OPTIONS];
  if (slot === 'wings') return [...WING_EXCELLENT_OPTIONS];
  return [...ARMOR_EXCELLENT_OPTIONS];
}

export const CHAOS_WEAPONS: Omit<EquipmentItem, 'id' | 'level' | 'rarity' | 'excellentOpts'>[] = [
  {
    name: 'Chaos Dragon Axe',
    slot: 'weapon',
    allowedClasses: ['dk', 'mg'],
    minDmg: 48,
    maxDmg: 68,
    attackSpeed: 20,
    isChaosWeapon: true,
    iconColor: '#f59e0b',
  },
  {
    name: 'Chaos Nature Bow',
    slot: 'weapon',
    allowedClasses: ['fe'],
    minDmg: 44,
    maxDmg: 64,
    attackSpeed: 24,
    isChaosWeapon: true,
    iconColor: '#22c55e',
  },
  {
    name: 'Chaos Lightning Staff',
    slot: 'weapon',
    allowedClasses: ['dw', 'mg'],
    minDmg: 32,
    maxDmg: 48,
    wizDmg: 52,
    attackSpeed: 18,
    isChaosWeapon: true,
    iconColor: '#38bdf8',
  },
];

export function isChaosWeaponItem(item: EquipmentItem): boolean {
  if (item.isChaosWeapon) return true;
  const n = item.name.toLowerCase();
  return (
    n.includes('chaos dragon axe') ||
    n.includes('chaos nature bow') ||
    n.includes('chaos lightning staff')
  );
}

export function isItemPlus4Add4(item: EquipmentItem): boolean {
  if (!['weapon', 'armor', 'helm', 'gloves', 'boots'].includes(item.slot)) return false;
  return item.level >= 4 && ((item.addOpt || 0) >= 4 || item.excellentOpts.length > 0);
}

export function createRandomChaosWeapon(): EquipmentItem {
  const base = CHAOS_WEAPONS[Math.floor(Math.random() * CHAOS_WEAPONS.length)];
  const level = Math.floor(Math.random() * 5); // +0..+4 like classic MU
  const addRoll = [0, 4, 4, 8, 12];
  const addOpt = addRoll[Math.floor(Math.random() * addRoll.length)];
  return {
    ...base,
    id: `chaos_wpn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    level,
    addOpt,
    rarity: 'normal',
    hasLuck: Math.random() < 0.35,
    excellentOpts: [],
  };
}

export function createRandomS1Wings(): EquipmentItem {
  const pool = [WINGS_BY_CLASS.dk.tier1, WINGS_BY_CLASS.dw.tier1, WINGS_BY_CLASS.fe.tier1];
  const base = pool[Math.floor(Math.random() * pool.length)];
  const hasAdd = Math.random() < 0.5;
  return {
    ...base,
    id: `w1_mix_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    level: 0,
    addOpt: hasAdd ? 4 : 0,
    reqLevel: 180,
    hasLuck: Math.random() < 0.35,
    excellentOpts: [],
  };
}

export function getChaosItemRateBonus(item: EquipmentItem): number {
  const lvPart = Math.max(0, item.level - 3) * 3;
  const addPart = Math.floor((item.addOpt || 0) / 4) * 3;
  const excPart = item.rarity === 'excellent' || item.excellentOpts.length > 0 ? 10 : 0;
  const luckPart = item.hasLuck ? 3 : 0;
  return Math.min(28, 6 + lvPart + addPart + excPart + luckPart);
}

/**
 * Classic MU Online Chaos Machine success rate calculation:
 * - Chaos Weapon mix base: 40% (1x +4+4 item + 1x Chaos)
 * - Wings S1 mix base: 50% (1x Chaos Weapon +4+4 + 1x Chaos)
 * - Extra Bless: +5% each | Extra Soul: +3% each | Extra Chaos: +2% each
 * - Extra +4+4 items add bonus based on level, +addOpt, Luck and Excellent status
 * - Capped at 100%
 */
export function calcChaosMixRate(
  mode: 'chaos_weapon' | 'wings_s1',
  primaryItem: EquipmentItem | null,
  extraItems: EquipmentItem[],
  extraBless: number,
  extraSoul: number,
  extraChaos: number
): number {
  if (!primaryItem) return 0;
  let rate = mode === 'chaos_weapon' ? 40 : 50;
  // Bonus from primary item being higher than minimum +4+4 or excellent
  rate += Math.max(0, primaryItem.level - 4) * 2;
  rate += Math.max(0, Math.floor(((primaryItem.addOpt || 0) - 4) / 4)) * 2;
  if (primaryItem.rarity === 'excellent' || primaryItem.excellentOpts.length > 0) {
    rate += 8;
  }
  if (primaryItem.hasLuck) {
    rate += 2;
  }
  for (const ex of extraItems) {
    rate += getChaosItemRateBonus(ex);
  }
  rate += extraBless * 5 + extraSoul * 3 + extraChaos * 2;
  return Math.max(1, Math.min(100, Math.round(rate)));
}

export interface EffectiveItemStats {
  lvBonus: number;
  addBonus: number;
  atkAdd: number;
  defAdd: number;
  minDmg?: number;
  maxDmg?: number;
  wizDmg: number;
  defense: number;
  hpBonus: number;
  mpBonus: number;
}

/**
 * Shared upgrade formula used by BOTH combat derived stats and item tooltips:
 * - Bless (+1..+6): +4 ATK/WIZ & +4 DEF per level
 * - Soul (+7..+9): +6 ATK/WIZ & +6 DEF per level
 * - Chaos (+10..+13): +11 ATK/WIZ & +11 DEF per level
 * - Life (+4..+16 add): adds to ATK/WIZ on weapons and DEF on armor/helms/gloves/boots/wings/etc.
 */
export function getEffectiveItemStats(item: EquipmentItem): EffectiveItemStats {
  const lv = Math.max(0, item.level || 0);
  const lvBonus = lv * 4 + (lv > 6 ? (lv - 6) * 2 : 0) + (lv > 9 ? (lv - 9) * 5 : 0);
  const addBonus = Math.max(0, item.addOpt || 0);
  const atkAdd = item.slot === 'weapon' ? addBonus : 0;
  const defAdd = item.slot !== 'weapon' ? addBonus : 0;

  return {
    lvBonus,
    addBonus,
    atkAdd,
    defAdd,
    minDmg: item.minDmg !== undefined ? item.minDmg + lvBonus + atkAdd : undefined,
    maxDmg: item.maxDmg !== undefined ? item.maxDmg + lvBonus + atkAdd : undefined,
    wizDmg: item.wizDmg ? item.wizDmg + lvBonus + atkAdd : 0,
    defense: item.defense ? item.defense + lvBonus + defAdd : 0,
    hpBonus: item.hpBonus ? item.hpBonus + lv * 12 : 0,
    mpBonus: item.mpBonus ? item.mpBonus + lv * 8 : 0,
  };
}

function getItemDropTier(item: Omit<EquipmentItem, 'id' | 'level' | 'rarity' | 'excellentOpts'>): number {
  const n = item.name.toLowerCase();
  if (
    n.includes('dragon knight') ||
    n.includes('venom mist') ||
    n.includes('sylphid ray') ||
    n.includes('volcano imperial') ||
    n.includes('sunlight suprema') ||
    n.includes('grand viper') ||
    n.includes('sylph wind') ||
    n.includes('soleil supremo') ||
    n.includes('imperial volcano')
  ) {
    return 7;
  }
  if (
    n.includes('atlante') ||
    n.includes('atlans') ||
    n.includes('great dragon') ||
    n.includes('venom atlante') ||
    n.includes('red spirit') ||
    n.includes('valiant') ||
    n.includes('glorious') ||
    n.includes('platino')
  ) {
    return 6;
  }
  if (
    item.slot === 'wings' ||
    item.slot === 'horse' ||
    n.includes('fénix') ||
    n.includes('fenix') ||
    n.includes('phoenix') ||
    n.includes('hurricane') ||
    n.includes('grand soul') ||
    n.includes('dark soul') ||
    n.includes('red spirit') ||
    n.includes('dark master') ||
    n.includes('viper') ||
    n.includes('bone blade') ||
    n.includes('solei') ||
    n.includes('albatross') ||
    n.includes('sylph') ||
    n.includes('kundun') ||
    n.includes('daybreak')
  ) {
    return 5;
  }
  if (
    n.includes('black dragon') ||
    n.includes('dragón negro') ||
    n.includes('dragon negro') ||
    n.includes('thunder hawk') ||
    n.includes('dark steel') ||
    n.includes('divine') ||
    n.includes('dark reign') ||
    n.includes('platina') ||
    n.includes('adamantine') ||
    n.includes('storm crow')
  ) {
    return 4;
  }
  if (
    n.includes('dragón') ||
    n.includes('dragon') ||
    n.includes('legend') ||
    n.includes('spirit') ||
    n.includes('guardian') ||
    n.includes('rúnica') ||
    n.includes('rune') ||
    n.includes('chaos') ||
    n.includes('destruction') ||
    n.includes('crystal')
  ) {
    return 3;
  }
  if (item.slot === 'weapon') {
    const dmg = Math.max(item.maxDmg || 0, item.wizDmg || 0);
    if (dmg >= 112) return 7;
    if (dmg >= 86) return 6;
    if (dmg >= 64) return 5;
    if (dmg >= 52) return 4;
    if (dmg >= 42) return 3;
    if (dmg >= 30) return 2;
    return 1;
  }
  if (item.slot === 'armor' || item.slot === 'helm' || item.slot === 'gloves' || item.slot === 'boots') {
    const def = item.defense || 0;
    if (def >= 62) return 7;
    if (def >= 46) return 6;
    if (def >= 38) return 5;
    if (def >= 28) return 4;
    if (def >= 20) return 3;
    if (def >= 12) return 2;
    return 1;
  }
  if (item.slot === 'ring' || item.slot === 'pendant') {
    return 3;
  }
  return 2;
}

export function rollEquipmentDrop(
  classId: ClassId,
  monsterLevel: number,
  forceExcellent = false,
  excellentBonus = 0,
  allowExcellent = false
): EquipmentItem {
  const maxTier =
    monsterLevel >= 190
      ? 7
      : monsterLevel >= 140
      ? 6
      : monsterLevel >= 95
      ? 5
      : monsterLevel >= 72
      ? 4
      : monsterLevel >= 48
      ? 3
      : monsterLevel >= 26
      ? 2
      : 1;
  const minTier = Math.max(1, maxTier - 1);

  const allGearPool = ITEM_POOL.filter(
    (item) =>
      item.slot !== 'bag' &&
      item.slot !== 'bag2' &&
      item.slot !== 'box' &&
      item.slot !== 'abyssal' &&
      item.slot !== 'jewel' &&
      item.slot !== 'fragment' &&
      (item.slot !== 'horse' || (classId === 'dl' && monsterLevel >= 90)) &&
      (item.slot !== 'wings' || forceExcellent || monsterLevel >= 90)
  );

  // Strict tier filtering so maps drop appropriately strong gear scaled by level
  let tierPool = allGearPool.filter((item) => {
    const t = getItemDropTier(item);
    return t <= maxTier && t >= minTier;
  });
  if (tierPool.length === 0) {
    tierPool = allGearPool.filter((item) => getItemDropTier(item) <= maxTier);
  }
  if (tierPool.length === 0) {
    tierPool = allGearPool;
  }

  const matching = tierPool.filter((item) => item.allowedClasses.includes(classId));
  const otherRaces = tierPool.filter((item) => !item.allowedClasses.includes(classId));
  // 65% own class gear, 35% any race gear so players can find race items for quests
  const useOtherRace = otherRaces.length > 0 && Math.random() < 0.35;
  const pool = useOtherRace ? otherRaces : matching.length > 0 ? matching : tierPool;
  const base = pool[Math.floor(Math.random() * pool.length)];

  const isExcellent =
    forceExcellent ||
    (allowExcellent && Math.random() < Math.min(0.65, 0.22 + monsterLevel * 0.002 + excellentBonus));
  const rarity: ItemRarity = isExcellent ? 'excellent' : 'normal';
  const startLevel = isExcellent
    ? Math.min(9, Math.floor(1 + Math.random() * (2 + monsterLevel / 28)))
    : Math.min(5, Math.floor(Math.random() * (1 + monsterLevel / 38)));

  // Distinct per-drop quality scaling so higher rarity/tier/rolls clearly differ in ATK and DEF
  const qualityRoll = isExcellent ? 1.18 + Math.random() * 0.12 : 1 + Math.random() * 0.12;
  const tierScale = 1 + Math.max(0, getItemDropTier(base) - 1) * 0.04;
  const statMult = qualityRoll * tierScale;
  const scaleStat = (val?: number) =>
    val !== undefined ? Math.max(val + (isExcellent ? 3 : 0), Math.round(val * statMult)) : undefined;

  const optPool = getExcellentOptionsForSlot(base.slot);
  const optCount = isExcellent ? 1 + (Math.random() < 0.45 ? 1 : 0) : 0;
  const shuffledOpts = [...optPool].sort(() => Math.random() - 0.5);
  const opts = shuffledOpts.slice(0, optCount);

  return {
    ...base,
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `${isExcellent ? 'Excelente ' : ''}${base.name}`,
    level: startLevel,
    rarity,
    minDmg: scaleStat(base.minDmg),
    maxDmg: scaleStat(base.maxDmg),
    wizDmg: scaleStat(base.wizDmg),
    defense: scaleStat(base.defense),
    hpBonus: base.hpBonus !== undefined ? Math.round(base.hpBonus * (isExcellent ? 1.15 : 1)) : undefined,
    mpBonus: base.mpBonus !== undefined ? Math.round(base.mpBonus * (isExcellent ? 1.15 : 1)) : undefined,
    hasLuck: Math.random() < (isExcellent ? 0.45 : 0.25),
    excellentOpts: opts,
  };
}

export const INVASION_INTERVAL_MS = 15 * 60 * 1000; // Cada 15 minutos
export const WHITE_WIZARD_INTERVAL_MS = 15 * 60 * 1000; // El Mago Blanco y sus orcos cada 15 minutos
export const WHITE_WIZARD_ACTIVE_WINDOW_MS = 5 * 60 * 1000; // Ventana activa de 5 minutos
export const RABBIT_INVASION_INTERVAL_MS = 10 * 60 * 1000; // Invasión de Conejos cada 10 minutos
export const RABBIT_INVASION_ACTIVE_WINDOW_MS = 5 * 60 * 1000; // Ventana activa de 5 minutos
export const RABBIT_INVASION_COUNT = 10; // 10 conejos en todo el mapa
export const RABBIT_INVASION_ZONES: ('lorencia' | 'noria' | 'devias')[] = [
  'lorencia',
  'noria',
  'devias',
];
export const BLOOD_CASTLE_INTERVAL_MS = 15 * 60 * 1000; // Evento Blood Castle cada 15 minutos
export const BLOOD_CASTLE_OPEN_WINDOW_MS = 5 * 60 * 1000; // Ventana de entrada abierta 5 minutos

export interface InvasionZoneConfig {
  label: string;
  mobName: string;
  spriteKind: MonsterTemplate['spriteKind'];
  count: number;
  hpMult: number;
  dmgMult: number;
  tiers: (1 | 2 | 3 | 4 | 5)[];
  color: string;
  accentColor: string;
  size: number;
}

export const INVASION_CONFIG_BY_ZONE: Record<ZoneId, InvasionZoneConfig> = {
  lorencia: {
    label: 'Invasión Dorada (5x Fuerte)',
    mobName: 'Dragón Dorado Bebé',
    spriteKind: 'dragon',
    count: 4,
    hpMult: 13.5,
    dmgMult: 6.75,
    tiers: [1, 2],
    color: '#eab308',
    accentColor: '#fef08a',
    size: 22,
  },
  noria: {
    label: 'Invasión Dorada (Noria)',
    mobName: 'Goblin Dorado de Noria',
    spriteKind: 'goblin',
    count: 4,
    hpMult: 2.2,
    dmgMult: 1.15,
    tiers: [1, 2],
    color: '#eab308',
    accentColor: '#86efac',
    size: 20,
  },
  devias: {
    label: 'Invasión Dorada (Nivel Medio)',
    mobName: 'Yeti Dorado de Invasión',
    spriteKind: 'yeti',
    count: 4,
    hpMult: 2.3,
    dmgMult: 1.2,
    tiers: [2, 3],
    color: '#f59e0b',
    accentColor: '#bae6fd',
    size: 24,
  },
  dungeon1: {
    label: 'Invasión Dorada (Dungeon 1)',
    mobName: 'Cyclops Dorado',
    spriteKind: 'cyclops',
    count: 4,
    hpMult: 2.5,
    dmgMult: 1.32,
    tiers: [2, 3],
    color: '#facc15',
    accentColor: '#c084fc',
    size: 24,
  },
  dungeon2: {
    label: 'Invasión Dorada (Dungeon 2)',
    mobName: 'Hound Dorado de Catacumbas',
    spriteKind: 'hound',
    count: 4,
    hpMult: 2.75,
    dmgMult: 1.38,
    tiers: [3, 4],
    color: '#facc15',
    accentColor: '#fb923c',
    size: 25,
  },
  dungeon3: {
    label: 'Invasión Dorada (Dungeon 3)',
    mobName: 'Lich Dorado de Catacumbas',
    spriteKind: 'lich',
    count: 4,
    hpMult: 3.0,
    dmgMult: 1.45,
    tiers: [3, 4],
    color: '#facc15',
    accentColor: '#c084fc',
    size: 26,
  },
  lost_tower1: {
    label: 'Invasión Dorada (Lost Tower 1)',
    mobName: 'Shadow Dorado',
    spriteKind: 'ghost',
    count: 4,
    hpMult: 3.2,
    dmgMult: 1.5,
    tiers: [3, 4],
    color: '#fbbf24',
    accentColor: '#e879f9',
    size: 25,
  },
  lost_tower2: {
    label: 'Invasión Dorada (Lost Tower 2)',
    mobName: 'Mago Dorado Maldito',
    spriteKind: 'lich',
    count: 4,
    hpMult: 3.35,
    dmgMult: 1.55,
    tiers: [3, 4],
    color: '#fbbf24',
    accentColor: '#c084fc',
    size: 26,
  },
  lost_tower3: {
    label: 'Invasión Dorada (Lost Tower 3)',
    mobName: 'Death Cow Dorada',
    spriteKind: 'bull',
    count: 4,
    hpMult: 3.5,
    dmgMult: 1.6,
    tiers: [4, 5],
    color: '#f59e0b',
    accentColor: '#fde047',
    size: 26,
  },
  lost_tower4: {
    label: 'Invasión Dorada (Lost Tower 4)',
    mobName: 'Devil Dorado',
    spriteKind: 'devil',
    count: 4,
    hpMult: 3.65,
    dmgMult: 1.65,
    tiers: [4, 5],
    color: '#f59e0b',
    accentColor: '#fb7185',
    size: 27,
  },
  lost_tower5: {
    label: 'Invasión Dorada (Lost Tower 5)',
    mobName: 'Death Knight Dorado',
    spriteKind: 'devil',
    count: 4,
    hpMult: 3.8,
    dmgMult: 1.7,
    tiers: [4, 5],
    color: '#fde047',
    accentColor: '#f87171',
    size: 28,
  },
  lost_tower6: {
    label: 'Invasión Dorada (Lost Tower 6)',
    mobName: 'Gorgon Dorada de Torre',
    spriteKind: 'gorgon',
    count: 4,
    hpMult: 3.95,
    dmgMult: 1.75,
    tiers: [4, 5],
    color: '#fde047',
    accentColor: '#c084fc',
    size: 28,
  },
  lost_tower7: {
    label: 'Invasión Dorada (Suprema)',
    mobName: 'Señor Kundun Dorado',
    spriteKind: 'kundun',
    count: 4,
    hpMult: 4.2,
    dmgMult: 1.85,
    tiers: [4, 5],
    color: '#fde047',
    accentColor: '#a855f7',
    size: 29,
  },
  atlans: {
    label: 'Invasión Dorada (Atlans)',
    mobName: 'Lizard King Dorado',
    spriteKind: 'lizard_king',
    count: 4,
    hpMult: 4.5,
    dmgMult: 1.95,
    tiers: [4, 5],
    color: '#38bdf8',
    accentColor: '#fde047',
    size: 28,
  },
  tarkan: {
    label: 'Invasión Dorada (Tarkan)',
    mobName: 'Tantalos Dorado Supremo',
    spriteKind: 'tantalos',
    count: 4,
    hpMult: 4.85,
    dmgMult: 2.1,
    tiers: [5],
    color: '#f59e0b',
    accentColor: '#fde047',
    size: 30,
  },
  devil_square: {
    label: 'Invasión Dorada (Oleada Élite)',
    mobName: 'Tantallos Dorado',
    spriteKind: 'devil',
    count: 4,
    hpMult: 3.0,
    dmgMult: 1.45,
    tiers: [3, 4],
    color: '#fbbf24',
    accentColor: '#f87171',
    size: 26,
  },
  blood_castle: {
    label: 'Invasión Dorada (Soberano)',
    mobName: 'Caballero Dorado del Puente',
    spriteKind: 'gorgon',
    count: 3,
    hpMult: 3.4,
    dmgMult: 1.58,
    tiers: [4, 5],
    color: '#f59e0b',
    accentColor: '#fda4af',
    size: 27,
  },
};

export function createKundunBoxItem(tier: 1 | 2 | 3 | 4 | 5): EquipmentItem {
  const tierColors: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: '#b45309',
    2: '#d97706',
    3: '#eab308',
    4: '#a855f7',
    5: '#f43f5e',
  };
  return {
    id: `kbox_${tier}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `Caja de Kundun +${tier}`,
    slot: 'box',
    level: tier,
    kundunTier: tier,
    rarity: tier >= 3 ? 'excellent' : 'normal',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    excellentOpts: [`Tier +${tier} · Garantiza Ítem Excelente`],
    iconColor: tierColors[tier],
  };
}

export function openKundunBoxReward(
  classId: ClassId,
  playerLevel: number,
  tier: 1 | 2 | 3 | 4 | 5
): {
  item: EquipmentItem;
  zenBonus: number;
  jewelBonus?: JewelType;
  extraBag?: EquipmentItem;
  abyssalBag?: EquipmentItem;
} {
  // Higher tiers favor endgame gear and scale stats & +level upward!
  const matching = ITEM_POOL.filter(
    (item) => item.allowedClasses.includes(classId) && item.slot !== 'bag' && item.slot !== 'bag2' && item.slot !== 'box'
  );
  const elitePool =
    tier >= 3
      ? matching.filter(
          (item) =>
            (item.maxDmg || 0) >= 35 ||
            (item.wizDmg || 0) >= 28 ||
            (item.defense || 0) >= 15 ||
            (item.ravenDmgBonus || 0) >= 25
        )
      : matching;
  const pool = elitePool.length > 0 ? elitePool : matching;
  const base = pool[Math.floor(Math.random() * pool.length)];

  const statScale = 1 + (tier - 1) * 0.18 + Math.min(0.35, playerLevel * 0.0015);
  const minLevelByTier: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 1, 2: 3, 3: 5, 4: 7, 5: 9 };
  const rolledLevel = Math.min(13, minLevelByTier[tier] + Math.floor(Math.random() * 3));
  const optCount = tier === 1 ? 1 : tier <= 3 ? 2 : tier === 4 ? 3 : 4;

  const optPool = getExcellentOptionsForSlot(base.slot);
  const shuffledOpts = [...optPool].sort(() => Math.random() - 0.5);
  const opts = shuffledOpts.slice(0, optCount);

  const tierTag = tier >= 4 ? ` [Kundun +${tier}]` : '';
  const item: EquipmentItem = {
    ...base,
    id: `kdrop_${tier}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `Excelente ${base.name}${tierTag}`,
    level: rolledLevel,
    rarity: 'excellent',
    hasLuck: tier >= 2 || Math.random() < 0.7,
    excellentOpts: opts,
    minDmg: base.minDmg ? Math.round(base.minDmg * statScale) : undefined,
    maxDmg: base.maxDmg ? Math.round(base.maxDmg * statScale) : undefined,
    wizDmg: base.wizDmg ? Math.round(base.wizDmg * statScale) : undefined,
    defense: base.defense ? Math.round(base.defense * statScale) : undefined,
    hpBonus: base.hpBonus ? Math.round(base.hpBonus * statScale) : undefined,
    mpBonus: base.mpBonus ? Math.round(base.mpBonus * statScale) : undefined,
    ravenDmgBonus: base.ravenDmgBonus ? Math.round(base.ravenDmgBonus * statScale) : undefined,
    attackSpeed: base.attackSpeed ? base.attackSpeed + (tier >= 3 ? tier : 0) : undefined,
  };

  const zenTable: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 600,
    2: 1400,
    3: 3000,
    4: 6500,
    5: 14000,
  };
  let jewelBonus: JewelType | undefined;
  const jewelBonusChance = tier >= 3 ? 0.5 : 0.3;
  if (Math.random() < jewelBonusChance) {
    const jPool: JewelType[] = tier >= 4 ? ['bless', 'soul', 'chaos', 'life'] : ['bless', 'soul', 'life'];
    jewelBonus = jPool[Math.floor(Math.random() * jPool.length)];
  }

  let extraBag: EquipmentItem | undefined;
  const bagRoll = Math.random();
  if (
    (tier === 5 && bagRoll < 0.14) ||
    (tier === 4 && bagRoll < 0.09) ||
    (tier === 3 && bagRoll < 0.05) ||
    (tier <= 2 && bagRoll < 0.025)
  ) {
    const bagSize: 6 | 12 | 20 =
      tier >= 4 && Math.random() < 0.35
        ? 20
        : tier >= 3 && Math.random() < 0.45
        ? 12
        : 6;
    extraBag = createExtraBagItem(bagSize);
  }

  let abyssalBag: EquipmentItem | undefined;
  if (tier >= 2 && Math.random() < 0.1) {
    abyssalBag = createAbyssalBagItem();
  }

  return { item, zenBonus: zenTable[tier], jewelBonus, extraBag, abyssalBag };
}

export function createRingOfWizardItem(): EquipmentItem {
  return {
    id: `ring_wizard_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: 'Ring of Wizard',
    slot: 'ring',
    level: 0,
    rarity: 'excellent',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    defense: 12,
    minDmg: 8,
    maxDmg: 14,
    wizDmg: 16,
    attackSpeed: 10,
    hpBonus: 60,
    mpBonus: 60,
    accessoryKind: 'wizard',
    excellentOpts: ['Aumenta Daño +10%', 'Daño Mágico +10%', 'Vel. de Ataque +10'],
    hasLuck: true,
    iconColor: '#a855f7',
  };
}

export const MAX_JEWEL_STACK = 100;
export const MAX_ABYSSAL_SLOTS = 4;
export const MAX_ABYSSAL_FRAGMENT_STACK = 99;
export const MAX_VAULT_SLOTS = 40;

export const JEWEL_META: Record<
  JewelType,
  { name: string; short: string; color: string; desc: string }
> = {
  bless: {
    name: 'Jewel of Bless',
    short: 'Bless',
    color: '#6366f1',
    desc: 'Mejora objetos de +0 a +6 (100% éxito). Apilable hasta 100.',
  },
  soul: {
    name: 'Jewel of Soul',
    short: 'Soul',
    color: '#ec4899',
    desc: 'Mejora objetos de +6 a +9 (55% / 80% Suerte). Apilable hasta 100.',
  },
  chaos: {
    name: 'Jewel of Chaos',
    short: 'Chaos',
    color: '#facc15',
    desc: 'Forja Alas, Entradas de Eventos, Bolsa Abisal y +10..+13. Apilable hasta 100.',
  },
  life: {
    name: 'Jewel of Life',
    short: 'Life',
    color: '#d4d4d8',
    desc: 'Añade Suerte y Opciones Excelentes. Apilable hasta 100.',
  },
};

export const FRAGMENT_META: Record<
  FragmentType,
  { name: string; short: string; color: string; eventLabel: string; desc: string }
> = {
  blood_scroll: {
    name: 'Pergamino del Arcángel',
    short: 'Perg.',
    color: '#fb7185',
    eventLabel: 'Blood Castle',
    desc: 'Fragmento de Blood Castle. Solo se acumula (hasta 99) dentro de la Bolsa Abisal.',
  },
  blood_bone: {
    name: 'Hueso Sangriento',
    short: 'Hueso',
    color: '#f87171',
    eventLabel: 'Blood Castle',
    desc: 'Fragmento de Blood Castle. Solo se acumula (hasta 99) dentro de la Bolsa Abisal.',
  },
  devil_eye: {
    name: 'Ojo del Diablo',
    short: 'Ojo',
    color: '#f97316',
    eventLabel: 'Devil Square',
    desc: 'Fragmento de Devil Square. Solo se acumula (hasta 99) dentro de la Bolsa Abisal.',
  },
  devil_key: {
    name: 'Llave del Diablo',
    short: 'Llave',
    color: '#fbbf24',
    eventLabel: 'Devil Square',
    desc: 'Fragmento de Devil Square. Solo se acumula (hasta 99) dentro de la Bolsa Abisal.',
  },
};

export function createJewelStackItem(jewelType: JewelType, count = 1): EquipmentItem {
  const meta = JEWEL_META[jewelType];
  return {
    id: `jwl_${jewelType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: meta.name,
    slot: 'jewel',
    level: 0,
    rarity: 'normal',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    jewelType,
    stackCount: Math.max(1, Math.min(MAX_JEWEL_STACK, count)),
    excellentOpts: [meta.desc],
    iconColor: meta.color,
  };
}

export function createFragmentItem(fragmentType: FragmentType): EquipmentItem {
  const meta = FRAGMENT_META[fragmentType];
  return {
    id: `frag_${fragmentType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: meta.name,
    slot: 'fragment',
    level: 0,
    rarity: 'normal',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    fragmentType,
    stackCount: 1,
    excellentOpts: [meta.desc],
    iconColor: meta.color,
  };
}

export function createAbyssalBagItem(initialSlots: AbyssalSlotEntry[] = []): EquipmentItem {
  const cleanSlots = initialSlots
    .filter((s) => s.count > 0)
    .slice(0, MAX_ABYSSAL_SLOTS)
    .map((s) => ({
      fragmentType: s.fragmentType,
      count: Math.min(MAX_ABYSSAL_FRAGMENT_STACK, Math.max(1, s.count)),
    }));
  return {
    id: `abyssal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: 'Bolsa Abisal',
    slot: 'abyssal',
    level: 0,
    rarity: 'excellent',
    allowedClasses: ['dk', 'dw', 'fe', 'mg', 'dl'],
    abyssalSlots: cleanSlots,
    excellentOpts: ['4 espacios exclusivos (hasta 99 fragmentos c/u)', 'Blood Castle y Devil Square'],
    iconColor: '#9333ea',
  };
}

export function getJewelCounts(inventory: EquipmentItem[]): Record<JewelType, number> {
  const totals: Record<JewelType, number> = { bless: 0, soul: 0, chaos: 0, life: 0 };
  for (const item of inventory) {
    if (item.slot === 'jewel' && item.jewelType) {
      totals[item.jewelType] += Math.max(1, item.stackCount || 1);
    }
  }
  return totals;
}

export function addJewelsToInventory(
  inventory: EquipmentItem[],
  jewelType: JewelType,
  amount: number,
  maxSlots: number
): { inventory: EquipmentItem[]; added: number } {
  let remaining = Math.max(0, amount);
  if (remaining === 0) return { inventory, added: 0 };

  const next = inventory.map((item) => ({ ...item }));
  let added = 0;

  // 1. Fill existing stacks of the same jewel type up to MAX_JEWEL_STACK (100)
  for (let i = 0; i < next.length && remaining > 0; i++) {
    const item = next[i];
    if (item.slot === 'jewel' && item.jewelType === jewelType) {
      const cur = item.stackCount || 1;
      if (cur < MAX_JEWEL_STACK) {
        const take = Math.min(remaining, MAX_JEWEL_STACK - cur);
        next[i] = { ...item, stackCount: cur + take };
        remaining -= take;
        added += take;
      }
    }
  }

  // 2. Create new stack slots while inventory has space
  while (remaining > 0 && next.length < maxSlots) {
    const take = Math.min(remaining, MAX_JEWEL_STACK);
    next.unshift(createJewelStackItem(jewelType, take));
    remaining -= take;
    added += take;
  }

  return { inventory: next, added };
}

export function consumeJewelsFromInventory(
  inventory: EquipmentItem[],
  costs: Partial<Record<JewelType, number>>
): EquipmentItem[] | null {
  const counts = getJewelCounts(inventory);
  for (const [k, needed] of Object.entries(costs)) {
    const jt = k as JewelType;
    if ((needed || 0) > counts[jt]) return null;
  }

  const remCosts: Partial<Record<JewelType, number>> = { ...costs };
  const next: EquipmentItem[] = [];

  // Consume from smallest stacks first so 100-stacks stay intact as long as possible
  const sortedIndices = inventory
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => (a.item.stackCount || 1) - (b.item.stackCount || 1))
    .map((x) => x.idx);

  const resultByIndex: (EquipmentItem | null)[] = inventory.map((i) => ({ ...i }));

  for (const idx of sortedIndices) {
    const item = resultByIndex[idx];
    if (!item || item.slot !== 'jewel' || !item.jewelType) continue;
    const need = remCosts[item.jewelType] || 0;
    if (need <= 0) continue;
    const cur = item.stackCount || 1;
    if (cur <= need) {
      remCosts[item.jewelType] = need - cur;
      resultByIndex[idx] = null;
    } else {
      remCosts[item.jewelType] = 0;
      resultByIndex[idx] = { ...item, stackCount: cur - need };
    }
  }

  for (const item of resultByIndex) {
    if (item) next.push(item);
  }
  return next;
}

export function getFragmentCounts(
  char: Pick<CharacterState, 'equipped' | 'inventory'>
): Record<FragmentType, number> {
  const totals: Record<FragmentType, number> = {
    blood_scroll: 0,
    blood_bone: 0,
    devil_eye: 0,
    devil_key: 0,
  };
  const abyssal = char.equipped.abyssal;
  if (abyssal?.abyssalSlots) {
    for (const slot of abyssal.abyssalSlots) {
      totals[slot.fragmentType] += slot.count;
    }
  }
  for (const item of char.inventory) {
    if (item.slot === 'fragment' && item.fragmentType) {
      totals[item.fragmentType] += Math.max(1, item.stackCount || 1);
    }
  }
  return totals;
}

export function addFragmentToChar(
  char: CharacterState,
  fragmentType: FragmentType
): {
  nextEquipped: CharacterState['equipped'];
  nextInventory: EquipmentItem[];
  storedIn: 'abyssal' | 'inventory' | 'full';
} {
  const abyssal = char.equipped.abyssal;
  if (abyssal) {
    const slots = (abyssal.abyssalSlots || []).map((s) => ({ ...s }));
    const existing = slots.find(
      (s) => s.fragmentType === fragmentType && s.count < MAX_ABYSSAL_FRAGMENT_STACK
    );
    if (existing) {
      existing.count += 1;
      return {
        nextEquipped: {
          ...char.equipped,
          abyssal: { ...abyssal, abyssalSlots: slots },
        },
        nextInventory: char.inventory,
        storedIn: 'abyssal',
      };
    }
    if (slots.length < MAX_ABYSSAL_SLOTS) {
      slots.push({ fragmentType, count: 1 });
      return {
        nextEquipped: {
          ...char.equipped,
          abyssal: { ...abyssal, abyssalSlots: slots },
        },
        nextInventory: char.inventory,
        storedIn: 'abyssal',
      };
    }
  }

  // Without Bolsa Abisal (or if all 4 slots are at 99), fragments occupy individual unstacked inventory slots!
  if (char.inventory.length < getMaxInventorySlots(char)) {
    return {
      nextEquipped: char.equipped,
      nextInventory: [createFragmentItem(fragmentType), ...char.inventory],
      storedIn: 'inventory',
    };
  }

  return {
    nextEquipped: char.equipped,
    nextInventory: char.inventory,
    storedIn: 'full',
  };
}

export function depositInventoryFragmentsToAbyssal(
  equipped: CharacterState['equipped'],
  inventory: EquipmentItem[]
): {
  nextEquipped: CharacterState['equipped'];
  nextInventory: EquipmentItem[];
  movedCount: number;
} {
  const abyssal = equipped.abyssal;
  if (!abyssal) return { nextEquipped: equipped, nextInventory: inventory, movedCount: 0 };

  const slots = (abyssal.abyssalSlots || []).map((s) => ({ ...s }));
  const nextInv: EquipmentItem[] = [];
  let movedCount = 0;

  for (const item of inventory) {
    if (item.slot === 'fragment' && item.fragmentType) {
      const existing = slots.find(
        (s) => s.fragmentType === item.fragmentType && s.count < MAX_ABYSSAL_FRAGMENT_STACK
      );
      if (existing) {
        existing.count += 1;
        movedCount += 1;
        continue;
      }
      if (slots.length < MAX_ABYSSAL_SLOTS) {
        slots.push({ fragmentType: item.fragmentType, count: 1 });
        movedCount += 1;
        continue;
      }
    }
    nextInv.push(item);
  }

  return {
    nextEquipped: {
      ...equipped,
      abyssal: { ...abyssal, abyssalSlots: slots },
    },
    nextInventory: nextInv,
    movedCount,
  };
}

export function consumeFragmentsFromChar(
  char: CharacterState,
  costs: Partial<Record<FragmentType, number>>
): { nextEquipped: CharacterState['equipped']; nextInventory: EquipmentItem[] } | null {
  const counts = getFragmentCounts(char);
  for (const [k, needed] of Object.entries(costs)) {
    const ft = k as FragmentType;
    if ((needed || 0) > counts[ft]) return null;
  }

  const rem: Partial<Record<FragmentType, number>> = { ...costs };
  let nextAbyssal = char.equipped.abyssal
    ? {
        ...char.equipped.abyssal,
        abyssalSlots: (char.equipped.abyssal.abyssalSlots || []).map((s) => ({ ...s })),
      }
    : undefined;

  if (nextAbyssal?.abyssalSlots) {
    for (const slot of nextAbyssal.abyssalSlots) {
      const need = rem[slot.fragmentType] || 0;
      if (need <= 0) continue;
      const take = Math.min(need, slot.count);
      slot.count -= take;
      rem[slot.fragmentType] = need - take;
    }
    nextAbyssal.abyssalSlots = nextAbyssal.abyssalSlots.filter((s) => s.count > 0);
  }

  const nextInv: EquipmentItem[] = [];
  for (const item of char.inventory) {
    if (item.slot === 'fragment' && item.fragmentType) {
      const need = rem[item.fragmentType] || 0;
      if (need > 0) {
        rem[item.fragmentType] = need - 1;
        continue;
      }
    }
    nextInv.push(item);
  }

  return {
    nextEquipped: {
      ...char.equipped,
      ...(nextAbyssal ? { abyssal: nextAbyssal } : {}),
    },
    nextInventory: nextInv,
  };
}

const CATEGORY_SORT_ORDER: Record<ItemSlot, number> = {
  jewel: 1,
  box: 2,
  fragment: 3,
  abyssal: 4,
  bag: 5,
  bag2: 5,
  wings: 6,
  pet: 7,
  horse: 8,
  weapon: 9,
  helm: 10,
  armor: 11,
  gloves: 12,
  boots: 13,
  ring: 14,
  pendant: 15,
};

const JEWEL_SORT_ORDER: Record<JewelType, number> = {
  bless: 1,
  soul: 2,
  chaos: 3,
  life: 4,
};

const FRAGMENT_SORT_ORDER: Record<FragmentType, number> = {
  blood_scroll: 1,
  blood_bone: 2,
  devil_eye: 3,
  devil_key: 4,
};

const RARITY_SORT_ORDER: Record<ItemRarity, number> = {
  ancient: 0,
  excellent: 1,
  normal: 2,
};

export function sortInventoryByCategory(inventory: EquipmentItem[]): EquipmentItem[] {
  return [...inventory].sort((a, b) => {
    const catDiff = (CATEGORY_SORT_ORDER[a.slot] ?? 99) - (CATEGORY_SORT_ORDER[b.slot] ?? 99);
    if (catDiff !== 0) return catDiff;

    if (a.slot === 'jewel' && b.slot === 'jewel') {
      const jtDiff =
        (JEWEL_SORT_ORDER[a.jewelType || 'bless'] ?? 9) -
        (JEWEL_SORT_ORDER[b.jewelType || 'bless'] ?? 9);
      if (jtDiff !== 0) return jtDiff;
      return (b.stackCount || 1) - (a.stackCount || 1);
    }

    if (a.slot === 'box' && b.slot === 'box') {
      return (a.kundunTier || a.level || 1) - (b.kundunTier || b.level || 1);
    }

    if (a.slot === 'fragment' && b.slot === 'fragment') {
      return (
        (FRAGMENT_SORT_ORDER[a.fragmentType || 'blood_scroll'] ?? 9) -
        (FRAGMENT_SORT_ORDER[b.fragmentType || 'blood_scroll'] ?? 9)
      );
    }

    if ((a.slot === 'bag' || a.slot === 'bag2') && (b.slot === 'bag' || b.slot === 'bag2')) {
      return (b.extraSlots || 0) - (a.extraSlots || 0);
    }

    const rarityDiff = (RARITY_SORT_ORDER[a.rarity] ?? 2) - (RARITY_SORT_ORDER[b.rarity] ?? 2);
    if (rarityDiff !== 0) return rarityDiff;

    const lvDiff = (b.level || 0) - (a.level || 0);
    if (lvDiff !== 0) return lvDiff;

    const nameDiff = a.name.localeCompare(b.name, 'es');
    if (nameDiff !== 0) return nameDiff;

    return a.id.localeCompare(b.id);
  });
}

export function syncCharDerivedInventory(char: CharacterState): CharacterState {
  const sortedInventory = sortInventoryByCategory(char.inventory);
  const jewels = getJewelCounts(sortedInventory);
  const frags = getFragmentCounts({ equipped: char.equipped, inventory: sortedInventory });
  return {
    ...char,
    inventory: sortedInventory,
    jewels,
    bloodMaterials: {
      scrollArchangel: frags.blood_scroll,
      bloodBone: frags.blood_bone,
      invisibilityCloak: char.bloodMaterials?.invisibilityCloak ?? 0,
      devilEye: frags.devil_eye,
      devilKey: frags.devil_key,
      devilInvitation: char.bloodMaterials?.devilInvitation ?? 0,
    },
  };
}

function migrateLegacyWingItem(item: EquipmentItem, classId: ClassId): EquipmentItem {
  if (item.slot !== 'wings' || item.wingTier) return item;
  const isTier3 =
    item.id.includes('storm') ||
    item.id.includes('eternal') ||
    item.id.includes('illusion') ||
    item.id.includes('ruin') ||
    item.id.includes('emperor_3') ||
    item.name.includes('S3');
  const isTier2 =
    !isTier3 &&
    (item.id.includes('dragon') ||
      item.id.includes('soul') ||
      item.id.includes('spirit') ||
      item.id.includes('darkness') ||
      item.id.includes('emperor_2') ||
      item.id.includes('lord_2') ||
      item.id.startsWith('w2_') ||
      item.name.includes('Nv.2') ||
      item.name.includes('S2'));
  const wMeta = WINGS_BY_CLASS[item.allowedClasses[0] || classId] || WINGS_BY_CLASS[classId];
  const tpl = isTier3 ? wMeta.tier3 : isTier2 ? wMeta.tier2 : wMeta.tier1;
  return {
    ...tpl,
    id: item.id,
    level: item.level,
    hasLuck: item.hasLuck ?? tpl.hasLuck,
    rarity: item.rarity === 'ancient' || tpl.rarity === 'ancient' ? 'ancient' : item.rarity === 'excellent' || tpl.rarity === 'excellent' ? 'excellent' : 'normal',
    excellentOpts: item.excellentOpts?.length ? item.excellentOpts : tpl.excellentOpts,
  };
}

export function migrateCharacterInventory(raw: CharacterState): CharacterState {
  let nextEquipped = { ...raw.equipped };
  let nextInv = raw.inventory.map((i) => migrateLegacyWingItem(i, raw.classId));
  if (nextEquipped.wings) {
    nextEquipped = {
      ...nextEquipped,
      wings: migrateLegacyWingItem(nextEquipped.wings, raw.classId),
    };
  }

  // Ensure a starter Bolsa Abisal exists for legacy characters who don't have one anywhere
  const hasAbyssalEquipped = Boolean(nextEquipped.abyssal);
  const hasAbyssalInInv = nextInv.some((i) => i.slot === 'abyssal');
  if (!hasAbyssalEquipped && !hasAbyssalInInv) {
    nextEquipped = { ...nextEquipped, abyssal: createAbyssalBagItem() };
  }

  // Migrate legacy char.jewels into inventory stacks (<= 100 per stack) if no jewel stacks exist yet
  const hasJewelStacks = nextInv.some((i) => i.slot === 'jewel');
  if (!hasJewelStacks && raw.jewels) {
    (['bless', 'soul', 'chaos', 'life'] as JewelType[]).forEach((jt) => {
      let rem = Math.max(0, raw.jewels[jt] || 0);
      while (rem > 0) {
        const chunk = Math.min(MAX_JEWEL_STACK, rem);
        nextInv.push(createJewelStackItem(jt, chunk));
        rem -= chunk;
      }
    });
  }

  // Migrate legacy bloodMaterials fragments into Bolsa Abisal / inventory if needed
  const currentFrags = getFragmentCounts({ equipped: nextEquipped, inventory: nextInv });
  const legacyScroll = Math.max(0, (raw.bloodMaterials?.scrollArchangel || 0) - currentFrags.blood_scroll);
  const legacyBone = Math.max(0, (raw.bloodMaterials?.bloodBone || 0) - currentFrags.blood_bone);
  const legacyEye = Math.max(0, (raw.bloodMaterials?.devilEye || 0) - currentFrags.devil_eye);
  const legacyKey = Math.max(0, (raw.bloodMaterials?.devilKey || 0) - currentFrags.devil_key);

  const migratePairs: [FragmentType, number][] = [
    ['blood_scroll', legacyScroll],
    ['blood_bone', legacyBone],
    ['devil_eye', legacyEye],
    ['devil_key', legacyKey],
  ];
  let tempChar: CharacterState = { ...raw, equipped: nextEquipped, inventory: nextInv };
  for (const [ft, count] of migratePairs) {
    for (let i = 0; i < count; i++) {
      const res = addFragmentToChar(tempChar, ft);
      tempChar = { ...tempChar, equipped: res.nextEquipped, inventory: res.nextInventory };
    }
  }

  const safeZone = isCityZone(raw.lastSafeZoneId) ? raw.lastSafeZoneId : 'lorencia';
  return syncCharDerivedInventory({ ...tempChar, lastSafeZoneId: safeZone });
}
