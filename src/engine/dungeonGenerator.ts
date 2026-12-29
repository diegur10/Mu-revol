import { MONSTERS } from '../data/world';
import { DungeonRunState, HuntingSpot, MonsterEntity, MonsterTemplate, ZoneId } from '../types/game';

export const TILE_SIZE = 36;
export const MAP_COLS = 80;
export const MAP_ROWS = 56;
export const BLOOD_CASTLE_BRIDGE_START_COL = 18;
export const BLOOD_CASTLE_ARCH_COUNT = 100;
export const BLOOD_CASTLE_ARCH_STEP = 2;
export const BLOOD_CASTLE_BRIDGE_ROW_TOP = 20;
export const BLOOD_CASTLE_BRIDGE_ROW_BOT = 26;
export const BLOOD_CASTLE_BRIDGE_CENTER_ROW = 23.5;
export const BLOOD_CASTLE_GATE_COL = 70;
export const BLOOD_CASTLE_BRIDGE_KILL_GOAL = 400;
export const BLOOD_CASTLE_GATE_REVIVE_AT_KILLS = 300;
export const BLOOD_CASTLE_LAST_SPOT_COLS = [57, 62, 66];

export function getZoneDimensions(zoneId: ZoneId): { cols: number; rows: number } {
  if (zoneId === 'dungeon1' || zoneId === 'dungeon2' || zoneId === 'dungeon3') {
    return { cols: 112, rows: 78 };
  }
  if (zoneId === 'atlans' || zoneId === 'tarkan') {
    return { cols: 96, rows: 66 };
  }
  if (zoneId === 'blood_castle') {
    // Matches uploaded HD Blood Castle artwork aspect ratio (1600x893 => 1.7917:1, 86/48 = 1.7917:1)
    return { cols: 86, rows: 48 };
  }
  return { cols: MAP_COLS, rows: MAP_ROWS };
}

export type TileKind = 0 | 1 | 2 | 3 | 4 | 5;
// 0: floor, 1: wall, 2: safe_zone, 3: trap, 4: shrine, 5: chest

export interface NpcEntity {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  color: string;
  action: 'chaos_machine' | 'shop' | 'dungeon' | 'evolution' | 'quest' | 'blood_castle_npc' | 'vault' | 'elf_soldier' | 'troll_npc' | 'auction';
  homeX?: number;
  homeY?: number;
  targetX?: number;
  targetY?: number;
  facing?: 1 | -1;
  walkPhase?: number;
  animState?: 'idle' | 'walk' | 'run' | 'attack' | 'cast';
  stateUntil?: number;
}

export interface GeneratedMap {
  zoneId: ZoneId;
  tiles: TileKind[][];
  spawnX: number;
  spawnY: number;
  monsters: MonsterEntity[];
  npcs: NpcEntity[];
  huntingSpots: HuntingSpot[];
  dungeonRun: DungeonRunState | null;
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMonster(
  template: MonsterTemplate,
  x: number,
  y: number,
  scaleMult: number,
  isElite = false,
  isHardElite = false
): MonsterEntity {
  const eliteMods: MonsterEntity['eliteMod'][] = ['Vampírico', 'Frenético', 'Acorazado', 'Arcano'];
  const effectiveElite = isElite || isHardElite;
  const eliteMod = effectiveElite ? eliteMods[Math.floor(Math.random() * eliteMods.length)] : undefined;
  const hpMult = scaleMult * (isHardElite ? 8.8 : isElite ? 6.1 : 3.44) * (eliteMod === 'Acorazado' ? 1.5 : 1);
  const dmgMult = scaleMult * (isHardElite ? 4.9 : isElite ? 4.1 : 3.24);

  return {
    uid: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: template.id,
    name: isHardElite
      ? `[Élite Difícil · ${eliteMod}] ${template.name}`
      : isElite
      ? `[Élite ${eliteMod}] ${template.name}`
      : template.name,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: Math.floor(template.maxHp * hpMult),
    maxHp: Math.floor(template.maxHp * hpMult),
    damage: Math.floor(template.damage * dmgMult),
    defense: Math.floor(
      template.defense *
        scaleMult *
        (isHardElite ? 2.4 : isElite ? 1.95 : 1.7) *
        (eliteMod === 'Acorazado' ? 1.5 : 1)
    ),
    xpReward: Math.floor(template.xpReward * scaleMult * (isHardElite ? 3.8 : isElite ? 2.6 : 1.2)),
    zenReward: Math.floor(template.zenReward * scaleMult * (isHardElite ? 4.0 : isElite ? 2.9 : 1.2)),
    speed: template.speed * (eliteMod === 'Frenético' ? 1.32 : 1.1),
    attackRange: template.attackRange,
    aggroRange: template.aggroRange,
    color: template.color,
    accentColor: template.accentColor,
    size: template.size + (isHardElite ? 5 : isElite ? 3 : 0),
    isBoss: template.isBoss,
    isElite: effectiveElite,
    isHardElite,
    eliteMod,
    spriteKind: template.spriteKind,
    lastAttackAt: 0,
    hitFlashUntil: 0,
    frozenUntil: 0,
    poisonUntil: 0,
    burnUntil: 0,
    armorBrokenUntil: 0,
    facing: 0,
    homeX: x,
    homeY: y,
    respawnMs: template.isBoss ? 40000 : isHardElite ? 32000 : isElite ? 25000 : 12000,
  };
}

function clearSpotArea(tiles: TileKind[][], centerC: number, centerR: number, radiusTiles = 4) {
  const rows = tiles.length || MAP_ROWS;
  const cols = tiles[0]?.length || MAP_COLS;
  for (let r = Math.max(2, centerR - radiusTiles); r <= Math.min(rows - 3, centerR + radiusTiles); r++) {
    for (let c = Math.max(2, centerC - radiusTiles); c <= Math.min(cols - 3, centerC + radiusTiles); c++) {
      if (tiles[r][c] === 1) {
        tiles[r][c] = 0;
      }
    }
  }
}

function spawnSpotCluster(
  tiles: TileKind[][],
  monsters: MonsterEntity[],
  rand: () => number,
  centerC: number,
  centerR: number,
  radiusTiles: number,
  template: MonsterTemplate,
  count: number,
  scaleMult: number,
  eliteIndex = -1,
  hardEliteIndex = -1
) {
  const rows = tiles.length || MAP_ROWS;
  const cols = tiles[0]?.length || MAP_COLS;
  clearSpotArea(tiles, centerC, centerR, Math.ceil(radiusTiles) + 1);
  for (let i = 0; i < count; i++) {
    let placed = false;
    for (let tries = 0; tries < 24; tries++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + rand() * 0.85;
      const dist = 0.8 + rand() * radiusTiles;
      const c = Math.max(2, Math.min(cols - 3, Math.round(centerC + Math.cos(ang) * dist)));
      const r = Math.max(2, Math.min(rows - 3, Math.round(centerR + Math.sin(ang) * dist)));
      if (tiles[r]?.[c] === 0) {
        const isHard = i === hardEliteIndex;
        const isEl = !isHard && (i === eliteIndex || rand() < 0.08);
        monsters.push(
          makeMonster(template, (c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, scaleMult, isEl, isHard)
        );
        placed = true;
        break;
      }
    }
    if (!placed && tiles[centerR]?.[centerC] === 0) {
      monsters.push(
        makeMonster(
          template,
          (centerC + 0.5) * TILE_SIZE,
          (centerR + 0.5) * TILE_SIZE,
          scaleMult,
          i === eliteIndex,
          i === hardEliteIndex
        )
      );
    }
  }
}

export function generateZoneMap(
  zoneId: ZoneId,
  floor = 1,
  playerLevel = 1,
  resets = 0
): GeneratedMap {
  const { cols, rows } = getZoneDimensions(zoneId);
  const seed = Math.floor(Math.random() * 999999) + floor * 1337;
  const rand = mulberry32(seed);
  const tiles: TileKind[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 1 as TileKind)
  );

  const monsters: MonsterEntity[] = [];
  const npcs: NpcEntity[] = [];
  const huntingSpots: HuntingSpot[] = [];
  let spawnX = Math.floor(cols / 2) * TILE_SIZE;
  let spawnY = Math.floor(rows / 2) * TILE_SIZE;
  let dungeonRun: DungeonRunState | null = null;

  const resetScale = 1; // Map difficulty remains consistent so Lv.350 Rebirth (+600 pts) empowers players over tough maps
  void resets;

  if (zoneId === 'lorencia') {
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      for (let c = 1; c < MAP_COLS - 1; c++) {
        tiles[r][c] = 0;
      }
    }

    // Safe central town plaza (cols 34..45, rows 23..32) inside 80x56 world
    for (let r = 23; r <= 32; r++) {
      for (let c = 34; c <= 45; c++) {
        tiles[r][c] = 2;
      }
    }
    // Town stone walls with 4 wide gates
    for (let c = 34; c <= 45; c++) {
      if (c < 38 || c > 41) {
        tiles[23][c] = 1;
        tiles[32][c] = 1;
      }
    }
    for (let r = 23; r <= 32; r++) {
      if (r < 26 || r > 29) {
        tiles[r][34] = 1;
        tiles[r][45] = 1;
      }
    }
    // Healing fountain in center of Lorencia
    tiles[27][39] = 4;
    tiles[27][40] = 4;

    // Decorative trees/rocks scattered across outer hunting plains (cleared around spots later)
    for (let i = 0; i < 95; i++) {
      const r = 2 + Math.floor(rand() * (MAP_ROWS - 4));
      const c = 2 + Math.floor(rand() * (MAP_COLS - 4));
      if (tiles[r][c] === 0 && (r < 20 || r > 35 || c < 31 || c > 48)) {
        tiles[r][c] = 1;
      }
    }

    spawnX = 39.5 * TILE_SIZE;
    spawnY = 28.5 * TILE_SIZE;

    npcs.push(
      {
        id: 'npc_goblin',
        name: 'Chaos Goblin',
        role: 'Máquina del Caos & Alas',
        x: 37 * TILE_SIZE,
        y: 25.5 * TILE_SIZE,
        color: '#22c55e',
        action: 'chaos_machine',
      },
      {
        id: 'npc_hanzo',
        name: 'Herrero Hanzo',
        role: 'Forja & Equipo',
        x: 42.5 * TILE_SIZE,
        y: 25.5 * TILE_SIZE,
        color: '#f59e0b',
        action: 'shop',
      },
      {
        id: 'npc_amy',
        name: 'Chica de Pociones Amy',
        role: 'Pociones & Pergaminos',
        x: 37 * TILE_SIZE,
        y: 30 * TILE_SIZE,
        homeX: 37 * TILE_SIZE,
        homeY: 30 * TILE_SIZE,
        targetX: 37 * TILE_SIZE,
        targetY: 30 * TILE_SIZE,
        facing: 1,
        walkPhase: 0,
        animState: 'idle',
        stateUntil: 0,
        color: '#ec4899',
        action: 'shop',
      },
      {
        id: 'npc_sevin',
        name: 'Sacerdota Devin',
        role: 'Evolución & Misión',
        x: 42.5 * TILE_SIZE,
        y: 30 * TILE_SIZE,
        color: '#38bdf8',
        action: 'quest',
      },
      {
        id: 'npc_charlym3n',
        name: 'charlym3n',
        role: 'Chistes & Misión Troll (Nv.50+)',
        x: 39.5 * TILE_SIZE,
        y: 31.3 * TILE_SIZE,
        color: '#991b1b',
        action: 'troll_npc',
      },
      {
        id: 'npc_lumen',
        name: 'Tabernero Lumen',
        role: 'Misión Taberna',
        x: 35.5 * TILE_SIZE,
        y: 27.5 * TILE_SIZE,
        color: '#f97316',
        action: 'quest',
      },
      {
        id: 'npc_marlon',
        name: 'Sabio Marlon',
        role: 'Misión Anillo Honor',
        x: 44 * TILE_SIZE,
        y: 27.5 * TILE_SIZE,
        color: '#a855f7',
        action: 'quest',
      },
      {
        id: 'npc_elf_lorencia',
        name: 'Soldado Elfa',
        role: 'Buff +35% DMG/DEF (≤Nv.150)',
        x: 39.5 * TILE_SIZE,
        y: 24.5 * TILE_SIZE,
        color: '#38bdf8',
        action: 'elf_soldier',
      },
      {
        id: 'npc_vault_lorencia',
        name: 'Baúl de Ciudad',
        role: 'Baúl Compartido (40)',
        x: 35.5 * TILE_SIZE,
        y: 25.5 * TILE_SIZE,
        color: '#facc15',
        action: 'vault',
      },
      {
        id: 'npc_auctioneer_lorencia',
        name: 'Subastador Balthor',
        role: 'Subastas & Buzón [B]',
        x: 33.2 * TILE_SIZE,
        y: 28.2 * TILE_SIZE,
        color: '#eab308',
        action: 'auction',
      }
    );

    // 2 hunting spots of 6 monsters each per level zone across Lorencia
    const lorenciaSpots: {
      id: string;
      name: string;
      levelLabel: string;
      minLevel: number;
      maxLevel: number;
      c: number;
      r: number;
      radius: number;
      tpl: MonsterTemplate;
      count: number;
      tierMult: number;
      eliteIdx: number;
      hardEliteIdx: number;
      color: string;
    }[] = [
      {
        id: 'lor_spiders_1',
        name: 'Pradera Sur 1 · Arañas',
        levelLabel: 'Nv. 1-5',
        minLevel: 1,
        maxLevel: 5,
        c: 13,
        r: 44,
        radius: 3.4,
        tpl: MONSTERS.spider,
        count: 6,
        tierMult: 1.0,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#84cc16',
      },
      {
        id: 'lor_spiders_2',
        name: 'Pradera Sur 2 · Arañas',
        levelLabel: 'Nv. 1-5',
        minLevel: 1,
        maxLevel: 5,
        c: 27,
        r: 46,
        radius: 3.4,
        tpl: MONSTERS.spider,
        count: 6,
        tierMult: 1.0,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#84cc16',
      },
      {
        id: 'lor_dragons_1',
        name: 'Bosque Oeste 1 · Budge Dragons',
        levelLabel: 'Nv. 5-9',
        minLevel: 5,
        maxLevel: 9,
        c: 11,
        r: 24,
        radius: 3.4,
        tpl: MONSTERS.budge_dragon,
        count: 6,
        tierMult: 1.1,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#f59e0b',
      },
      {
        id: 'lor_dragons_2',
        name: 'Bosque Noroeste 2 · Budge Dragons',
        levelLabel: 'Nv. 5-9',
        minLevel: 5,
        maxLevel: 9,
        c: 20,
        r: 11,
        radius: 3.4,
        tpl: MONSTERS.budge_dragon,
        count: 6,
        tierMult: 1.1,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#f59e0b',
      },
      {
        id: 'lor_bulls_1',
        name: 'Campamento Este 1 · Bull Fighters',
        levelLabel: 'Nv. 9-14',
        minLevel: 9,
        maxLevel: 14,
        c: 57,
        r: 45,
        radius: 3.4,
        tpl: MONSTERS.bull_fighter,
        count: 6,
        tierMult: 1.2,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#ef4444',
      },
      {
        id: 'lor_bulls_2',
        name: 'Campamento Este 2 · Bull Fighters',
        levelLabel: 'Nv. 9-14',
        minLevel: 9,
        maxLevel: 14,
        c: 68,
        r: 33,
        radius: 3.4,
        tpl: MONSTERS.bull_fighter,
        count: 6,
        tierMult: 1.2,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#ef4444',
      },
      {
        id: 'lor_hounds_1',
        name: 'Ruinas Noreste 1 · Hounds',
        levelLabel: 'Nv. 13-18',
        minLevel: 13,
        maxLevel: 18,
        c: 60,
        r: 19,
        radius: 3.4,
        tpl: MONSTERS.hound,
        count: 6,
        tierMult: 1.3,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#f97316',
      },
      {
        id: 'lor_hounds_2',
        name: 'Ruinas Noreste 2 · Hounds',
        levelLabel: 'Nv. 13-18',
        minLevel: 13,
        maxLevel: 18,
        c: 71,
        r: 10,
        radius: 3.4,
        tpl: MONSTERS.hound,
        count: 6,
        tierMult: 1.3,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#f97316',
      },
      {
        id: 'lor_liches_1',
        name: 'Cripta Norte 1 · Liches Oscuros',
        levelLabel: 'Nv. 18-24',
        minLevel: 18,
        maxLevel: 24,
        c: 34,
        r: 9,
        radius: 3.4,
        tpl: MONSTERS.lich,
        count: 6,
        tierMult: 1.45,
        eliteIdx: 2,
        hardEliteIdx: 0,
        color: '#a855f7',
      },
      {
        id: 'lor_liches_2',
        name: 'Cripta Norte 2 · Liches Oscuros',
        levelLabel: 'Nv. 18-24',
        minLevel: 18,
        maxLevel: 24,
        c: 49,
        r: 9,
        radius: 3.4,
        tpl: MONSTERS.lich,
        count: 6,
        tierMult: 1.45,
        eliteIdx: 1,
        hardEliteIdx: -1,
        color: '#a855f7',
      },
    ];

    for (const sp of lorenciaSpots) {
      spawnSpotCluster(
        tiles,
        monsters,
        rand,
        sp.c,
        sp.r,
        sp.radius,
        sp.tpl,
        sp.count,
        resetScale * sp.tierMult,
        sp.eliteIdx,
        sp.hardEliteIdx
      );
      huntingSpots.push({
        id: sp.id,
        name: sp.name,
        levelLabel: sp.levelLabel,
        minLevel: sp.minLevel,
        maxLevel: sp.maxLevel,
        x: (sp.c + 0.5) * TILE_SIZE,
        y: (sp.r + 0.5) * TILE_SIZE,
        color: sp.color,
      });
    }

    // Lorencia Golden Dragon Boss in far South-East clearing
    clearSpotArea(tiles, 71, 49, 4);
    monsters.push(
      makeMonster(MONSTERS.golden_dragon, 71.5 * TILE_SIZE, 49.5 * TILE_SIZE, resetScale, false, true)
    );
    huntingSpots.push({
      id: 'lor_boss_dragon',
      name: 'Nido del Dragón Dorado (Boss)',
      levelLabel: 'Nv. 24+',
      minLevel: 20,
      maxLevel: 30,
      x: 71.5 * TILE_SIZE,
      y: 49.5 * TILE_SIZE,
      color: '#facc15',
    });
  } else if (zoneId === 'noria') {
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      for (let c = 1; c < MAP_COLS - 1; c++) {
        tiles[r][c] = 0;
      }
    }

    // Safe central Elven Forest City plaza (cols 33..46, rows 22..33)
    for (let r = 22; r <= 33; r++) {
      for (let c = 33; c <= 46; c++) {
        tiles[r][c] = 2;
      }
    }
    // Living elven hedge / ancient root walls with 4 wide arched openings
    for (let c = 33; c <= 46; c++) {
      if (c < 38 || c > 41) {
        tiles[22][c] = 1;
        tiles[33][c] = 1;
      }
    }
    for (let r = 22; r <= 33; r++) {
      if (r < 26 || r > 29) {
        tiles[r][33] = 1;
        tiles[r][46] = 1;
      }
    }

    // Sacred Elven Healing Pool in center of Noria
    tiles[27][39] = 4;
    tiles[27][40] = 4;
    tiles[28][39] = 4;
    tiles[28][40] = 4;

    // Lush ancient forest groves scattered outside the safe city
    for (let i = 0; i < 120; i++) {
      const r = 2 + Math.floor(rand() * (MAP_ROWS - 4));
      const c = 2 + Math.floor(rand() * (MAP_COLS - 4));
      if (tiles[r][c] === 0 && (r < 19 || r > 36 || c < 30 || c > 49)) {
        tiles[r][c] = 1;
      }
    }

    // Keep the 4 main forest avenues open
    for (let r = 14; r <= 41; r++) {
      if (tiles[r][39] === 1 && (r < 22 || r > 33)) tiles[r][39] = 0;
      if (tiles[r][40] === 1 && (r < 22 || r > 33)) tiles[r][40] = 0;
    }
    for (let c = 24; c <= 55; c++) {
      if (tiles[27][c] === 1 && (c < 33 || c > 46)) tiles[27][c] = 0;
      if (tiles[28][c] === 1 && (c < 33 || c > 46)) tiles[28][c] = 0;
    }

    spawnX = 39.5 * TILE_SIZE;
    spawnY = 30.2 * TILE_SIZE;

    npcs.push(
      {
        id: 'npc_goblin_noria',
        name: 'Chaos Goblin',
        role: 'Máquina del Caos & Alas',
        x: 36.2 * TILE_SIZE,
        y: 25.0 * TILE_SIZE,
        color: '#22c55e',
        action: 'chaos_machine',
      },
      {
        id: 'npc_lala_noria',
        name: 'Elfa Lala',
        role: 'Pociones & Pergaminos',
        x: 43.2 * TILE_SIZE,
        y: 25.0 * TILE_SIZE,
        color: '#34d399',
        action: 'shop',
      },
      {
        id: 'npc_elf_smith_noria',
        name: 'Herrero Élfico',
        role: 'Forja & Equipo',
        x: 36.2 * TILE_SIZE,
        y: 30.6 * TILE_SIZE,
        color: '#f59e0b',
        action: 'shop',
      },
      {
        id: 'npc_eo_noria',
        name: 'Guardiana Eo',
        role: 'Misiones de Noria',
        x: 43.2 * TILE_SIZE,
        y: 30.6 * TILE_SIZE,
        color: '#6ee7b7',
        action: 'quest',
      },
      {
        id: 'npc_elf_noria',
        name: 'Soldado Elfa',
        role: 'Buff +35% DMG/DEF (≤Nv.150)',
        x: 39.5 * TILE_SIZE,
        y: 24.0 * TILE_SIZE,
        color: '#38bdf8',
        action: 'elf_soldier',
      },
      {
        id: 'npc_vault_noria',
        name: 'Baúl de Noria',
        role: 'Baúl Compartido (40)',
        x: 34.8 * TILE_SIZE,
        y: 27.5 * TILE_SIZE,
        color: '#facc15',
        action: 'vault',
      }
    );

    // Authentic MU Online Noria hunting spots (stronger than Lorencia: Nv. 10-34)
    const noriaSpots: {
      id: string;
      name: string;
      levelLabel: string;
      minLevel: number;
      maxLevel: number;
      c: number;
      r: number;
      radius: number;
      tpl: MonsterTemplate;
      count: number;
      tierMult: number;
      eliteIdx: number;
      hardEliteIdx: number;
      color: string;
    }[] = [
      {
        id: 'nor_goblin_1',
        name: 'Sendero Sur 1 · Goblins',
        levelLabel: 'Nv. 10-13',
        minLevel: 10,
        maxLevel: 13,
        c: 29,
        r: 44,
        radius: 3.4,
        tpl: MONSTERS.noria_goblin,
        count: 6,
        tierMult: 1.0,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#4ade80',
      },
      {
        id: 'nor_goblin_2',
        name: 'Sendero Sur 2 · Goblins',
        levelLabel: 'Nv. 10-13',
        minLevel: 10,
        maxLevel: 13,
        c: 48,
        r: 44,
        radius: 3.4,
        tpl: MONSTERS.noria_goblin,
        count: 6,
        tierMult: 1.0,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#4ade80',
      },
      {
        id: 'nor_scorp_1',
        name: 'Claro Oeste 1 · Chain Scorpions',
        levelLabel: 'Nv. 13-16',
        minLevel: 13,
        maxLevel: 16,
        c: 16,
        r: 36,
        radius: 3.4,
        tpl: MONSTERS.chain_scorpion,
        count: 6,
        tierMult: 1.06,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#fbbf24',
      },
      {
        id: 'nor_scorp_2',
        name: 'Claro Oeste 2 · Chain Scorpions',
        levelLabel: 'Nv. 13-16',
        minLevel: 13,
        maxLevel: 16,
        c: 14,
        r: 21,
        radius: 3.4,
        tpl: MONSTERS.chain_scorpion,
        count: 6,
        tierMult: 1.08,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#fbbf24',
      },
      {
        id: 'nor_elite_gob_1',
        name: 'Arboleda Suroeste · Elite Goblins',
        levelLabel: 'Nv. 16-19',
        minLevel: 16,
        maxLevel: 19,
        c: 12,
        r: 47,
        radius: 3.5,
        tpl: MONSTERS.elite_goblin,
        count: 6,
        tierMult: 1.12,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#a3e635',
      },
      {
        id: 'nor_beetle_1',
        name: 'Bosque Norte 1 · Beetle Monsters',
        levelLabel: 'Nv. 19-22',
        minLevel: 19,
        maxLevel: 22,
        c: 26,
        r: 11,
        radius: 3.5,
        tpl: MONSTERS.beetle_monster,
        count: 6,
        tierMult: 1.16,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#2dd4bf',
      },
      {
        id: 'nor_beetle_2',
        name: 'Bosque Norte 2 · Beetle Monsters',
        levelLabel: 'Nv. 19-22',
        minLevel: 19,
        maxLevel: 22,
        c: 42,
        r: 10,
        radius: 3.5,
        tpl: MONSTERS.beetle_monster,
        count: 6,
        tierMult: 1.18,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#2dd4bf',
      },
      {
        id: 'nor_hunter_1',
        name: 'Coto Este 1 · Hunters',
        levelLabel: 'Nv. 22-25',
        minLevel: 22,
        maxLevel: 25,
        c: 62,
        r: 23,
        radius: 3.5,
        tpl: MONSTERS.noria_hunter,
        count: 6,
        tierMult: 1.22,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#86efac',
      },
      {
        id: 'nor_forest_1',
        name: 'Espesura Este · Forest Monsters',
        levelLabel: 'Nv. 25-27',
        minLevel: 25,
        maxLevel: 27,
        c: 64,
        r: 36,
        radius: 3.6,
        tpl: MONSTERS.forest_monster,
        count: 6,
        tierMult: 1.28,
        eliteIdx: 0,
        hardEliteIdx: 1,
        color: '#bef264',
      },
      {
        id: 'nor_agon_1',
        name: 'Senda Profunda · Agons',
        levelLabel: 'Nv. 27-30',
        minLevel: 27,
        maxLevel: 30,
        c: 58,
        r: 47,
        radius: 3.6,
        tpl: MONSTERS.agon,
        count: 6,
        tierMult: 1.32,
        eliteIdx: 0,
        hardEliteIdx: 1,
        color: '#34d399',
      },
      {
        id: 'nor_golem_1',
        name: 'Ruinas Noreste · Stone Golems',
        levelLabel: 'Nv. 30-33',
        minLevel: 30,
        maxLevel: 33,
        c: 58,
        r: 12,
        radius: 3.8,
        tpl: MONSTERS.stone_golem,
        count: 6,
        tierMult: 1.36,
        eliteIdx: 0,
        hardEliteIdx: 1,
        color: '#6ee7b7',
      },
    ];

    for (const sp of noriaSpots) {
      spawnSpotCluster(
        tiles,
        monsters,
        rand,
        sp.c,
        sp.r,
        sp.radius,
        sp.tpl,
        sp.count,
        resetScale * sp.tierMult,
        sp.eliteIdx,
        sp.hardEliteIdx
      );
      huntingSpots.push({
        id: sp.id,
        name: sp.name,
        levelLabel: sp.levelLabel,
        minLevel: sp.minLevel,
        maxLevel: sp.maxLevel,
        x: (sp.c + 0.5) * TILE_SIZE,
        y: (sp.r + 0.5) * TILE_SIZE,
        color: sp.color,
      });
    }

    // Noria Ancient Stone Golem Boss in far North-East sacred grove
    clearSpotArea(tiles, 71, 9, 4);
    monsters.push(
      makeMonster(MONSTERS.noria_golem_boss, 71.5 * TILE_SIZE, 9.5 * TILE_SIZE, resetScale, false, true)
    );
    huntingSpots.push({
      id: 'nor_boss_golem',
      name: 'Santuario del Golem Ancestral (Boss)',
      levelLabel: 'Nv. 34+',
      minLevel: 30,
      maxLevel: 38,
      x: 71.5 * TILE_SIZE,
      y: 9.5 * TILE_SIZE,
      color: '#34d399',
    });
  } else if (zoneId === 'devias') {
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      for (let c = 1; c < MAP_COLS - 1; c++) {
        tiles[r][c] = 0;
      }
    }
    // Safe outpost bottom-left (cols 3..11, rows 45..52)
    for (let r = 45; r <= 52; r++) {
      for (let c = 3; c <= 11; c++) {
        tiles[r][c] = 2;
      }
    }
    tiles[48][7] = 4;

    for (let i = 0; i < 110; i++) {
      const r = 2 + Math.floor(rand() * (MAP_ROWS - 4));
      const c = 2 + Math.floor(rand() * (MAP_COLS - 4));
      if (tiles[r][c] === 0 && (r < 43 || c > 13)) tiles[r][c] = 1;
    }

    spawnX = 7 * TILE_SIZE;
    spawnY = 49.5 * TILE_SIZE;

    npcs.push(
      {
        id: 'npc_devias_guard',
        name: 'Guardián de Devias',
        role: 'Misión de Hielo',
        x: 9.2 * TILE_SIZE,
        y: 47.5 * TILE_SIZE,
        color: '#67e8f9',
        action: 'quest',
      },
      {
        id: 'npc_vault_devias',
        name: 'Baúl de Ciudad',
        role: 'Baúl Compartido (40)',
        x: 4.8 * TILE_SIZE,
        y: 47.5 * TILE_SIZE,
        color: '#facc15',
        action: 'vault',
      },
      {
        id: 'npc_elf_devias',
        name: 'Soldado Elfa',
        role: 'Buff +35% DMG/DEF (≤Nv.150)',
        x: 11.2 * TILE_SIZE,
        y: 49.5 * TILE_SIZE,
        color: '#38bdf8',
        action: 'elf_soldier',
      }
    );

    // 2 spots of 6 monsters each per glacial level zone across Devias
    const deviasSpots: {
      id: string;
      name: string;
      levelLabel: string;
      minLevel: number;
      maxLevel: number;
      c: number;
      r: number;
      radius: number;
      tpl: MonsterTemplate;
      count: number;
      tierMult: number;
      eliteIdx: number;
      hardEliteIdx: number;
      color: string;
    }[] = [
      {
        id: 'dev_worms_1',
        name: 'Llanura Sur 1 · Gusanos de Hielo',
        levelLabel: 'Nv. 18-23',
        minLevel: 18,
        maxLevel: 23,
        c: 22,
        r: 47,
        radius: 3.4,
        tpl: MONSTERS.ice_worm,
        count: 6,
        tierMult: 1.0,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#60a5fa',
      },
      {
        id: 'dev_worms_2',
        name: 'Llanura Sur 2 · Gusanos de Hielo',
        levelLabel: 'Nv. 18-23',
        minLevel: 18,
        maxLevel: 23,
        c: 38,
        r: 46,
        radius: 3.4,
        tpl: MONSTERS.ice_worm,
        count: 6,
        tierMult: 1.0,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#60a5fa',
      },
      {
        id: 'dev_hommerds_1',
        name: 'Paso Oeste 1 · Hommerds Glaciales',
        levelLabel: 'Nv. 23-28',
        minLevel: 23,
        maxLevel: 28,
        c: 11,
        r: 28,
        radius: 3.4,
        tpl: MONSTERS.hommerd,
        count: 6,
        tierMult: 1.1,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#38bdf8',
      },
      {
        id: 'dev_hommerds_2',
        name: 'Paso Oeste 2 · Hommerds Glaciales',
        levelLabel: 'Nv. 23-28',
        minLevel: 23,
        maxLevel: 28,
        c: 17,
        r: 13,
        radius: 3.4,
        tpl: MONSTERS.hommerd,
        count: 6,
        tierMult: 1.1,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#38bdf8',
      },
      {
        id: 'dev_assassins_1',
        name: 'Ruinas Centrales 1 · Asesinos de Hielo',
        levelLabel: 'Nv. 27-32',
        minLevel: 27,
        maxLevel: 32,
        c: 34,
        r: 31,
        radius: 3.4,
        tpl: MONSTERS.assassin_ice,
        count: 6,
        tierMult: 1.2,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#818cf8',
      },
      {
        id: 'dev_assassins_2',
        name: 'Ruinas Centrales 2 · Asesinos de Hielo',
        levelLabel: 'Nv. 27-32',
        minLevel: 27,
        maxLevel: 32,
        c: 49,
        r: 25,
        radius: 3.4,
        tpl: MONSTERS.assassin_ice,
        count: 6,
        tierMult: 1.2,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#818cf8',
      },
      {
        id: 'dev_yetis_1',
        name: 'Meseta Este 1 · Yetis de Devias',
        levelLabel: 'Nv. 31-37',
        minLevel: 31,
        maxLevel: 37,
        c: 57,
        r: 43,
        radius: 3.4,
        tpl: MONSTERS.ice_yeti,
        count: 6,
        tierMult: 1.32,
        eliteIdx: 0,
        hardEliteIdx: -1,
        color: '#22d3ee',
      },
      {
        id: 'dev_yetis_2',
        name: 'Meseta Este 2 · Yetis de Devias',
        levelLabel: 'Nv. 31-37',
        minLevel: 31,
        maxLevel: 37,
        c: 69,
        r: 31,
        radius: 3.4,
        tpl: MONSTERS.ice_yeti,
        count: 6,
        tierMult: 1.32,
        eliteIdx: -1,
        hardEliteIdx: -1,
        color: '#22d3ee',
      },
      {
        id: 'dev_elite_yetis_1',
        name: 'Bastión Norte 1 · Yetis Guardianes',
        levelLabel: 'Nv. 36-42',
        minLevel: 36,
        maxLevel: 42,
        c: 33,
        r: 11,
        radius: 3.4,
        tpl: MONSTERS.elite_yeti,
        count: 6,
        tierMult: 1.48,
        eliteIdx: 2,
        hardEliteIdx: 0,
        color: '#c084fc',
      },
      {
        id: 'dev_elite_yetis_2',
        name: 'Bastión Norte 2 · Yetis Guardianes',
        levelLabel: 'Nv. 36-42',
        minLevel: 36,
        maxLevel: 42,
        c: 49,
        r: 11,
        radius: 3.4,
        tpl: MONSTERS.elite_yeti,
        count: 6,
        tierMult: 1.48,
        eliteIdx: 1,
        hardEliteIdx: -1,
        color: '#c084fc',
      },
    ];

    for (const sp of deviasSpots) {
      spawnSpotCluster(
        tiles,
        monsters,
        rand,
        sp.c,
        sp.r,
        sp.radius,
        sp.tpl,
        sp.count,
        resetScale * sp.tierMult,
        sp.eliteIdx,
        sp.hardEliteIdx
      );
      huntingSpots.push({
        id: sp.id,
        name: sp.name,
        levelLabel: sp.levelLabel,
        minLevel: sp.minLevel,
        maxLevel: sp.maxLevel,
        x: (sp.c + 0.5) * TILE_SIZE,
        y: (sp.r + 0.5) * TILE_SIZE,
        color: sp.color,
      });
    }

    // Ice Queen Invasion Boss at the very top center of Devias (respawns every 10s)
    const iqCol = Math.floor(MAP_COLS / 2);
    const iqRow = 5;
    clearSpotArea(tiles, iqCol, iqRow, 5);
    const iceQueenMob = makeMonster(
      MONSTERS.ice_queen,
      (iqCol + 0.5) * TILE_SIZE,
      (iqRow + 0.5) * TILE_SIZE,
      resetScale,
      false,
      true
    );
    iceQueenMob.name = 'Reina de Hielo (Invasión)';
    iceQueenMob.isBoss = true;
    iceQueenMob.isInvasion = false;
    iceQueenMob.respawnMs = 10000;
    monsters.push(iceQueenMob);
    huntingSpots.push({
      id: 'dev_boss_queen',
      name: 'Trono Norte · Reina de Hielo (10s)',
      levelLabel: 'Boss · 7 Joyas +1 Nv',
      minLevel: 38,
      maxLevel: 50,
      x: (iqCol + 0.5) * TILE_SIZE,
      y: (iqRow + 0.5) * TILE_SIZE,
      color: '#38bdf8',
    });
  } else if (zoneId === 'dungeon1' || zoneId === 'dungeon2' || zoneId === 'dungeon3') {
    // Spacious 112x78 permanent Catacombs (wider halls & 3-tile corridors, normal monster respawns)
    interface CatacombSpotSpec {
      tpl: MonsterTemplate;
      mult: number;
      minLevel: number;
      maxLevel: number;
      color: string;
      elite?: boolean;
      hardElite?: boolean;
    }

    const spotsByDungeon: Record<'dungeon1' | 'dungeon2' | 'dungeon3', CatacombSpotSpec[]> = {
      dungeon1: [
        { tpl: MONSTERS.skeleton, mult: 1.0, minLevel: 20, maxLevel: 30, color: '#38bdf8' },
        { tpl: MONSTERS.skeleton, mult: 1.03, minLevel: 20, maxLevel: 30, color: '#38bdf8' },
        { tpl: MONSTERS.larva, mult: 1.02, minLevel: 24, maxLevel: 34, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.larva, mult: 1.05, minLevel: 24, maxLevel: 34, color: '#22d3ee' },
        { tpl: MONSTERS.cyclops, mult: 1.06, minLevel: 28, maxLevel: 42, color: '#a855f7', elite: true },
        { tpl: MONSTERS.cyclops, mult: 1.1, minLevel: 28, maxLevel: 42, color: '#a855f7', hardElite: true },
      ],
      dungeon2: [
        { tpl: MONSTERS.cyclops, mult: 1.24, minLevel: 30, maxLevel: 42, color: '#38bdf8' },
        { tpl: MONSTERS.cyclops, mult: 1.28, minLevel: 30, maxLevel: 42, color: '#38bdf8' },
        { tpl: MONSTERS.ghost, mult: 1.08, minLevel: 32, maxLevel: 45, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.ghost, mult: 1.12, minLevel: 32, maxLevel: 45, color: '#22d3ee' },
        { tpl: MONSTERS.skeleton_archer, mult: 1.12, minLevel: 34, maxLevel: 48, color: '#a855f7', elite: true },
        { tpl: MONSTERS.skeleton_archer, mult: 1.16, minLevel: 34, maxLevel: 48, color: '#a855f7' },
        { tpl: MONSTERS.hell_hound, mult: 1.16, minLevel: 37, maxLevel: 52, color: '#f97316', elite: true },
        { tpl: MONSTERS.hell_hound, mult: 1.2, minLevel: 37, maxLevel: 52, color: '#f97316', hardElite: true },
      ],
      dungeon3: [
        { tpl: MONSTERS.hell_spider, mult: 1.1, minLevel: 39, maxLevel: 52, color: '#38bdf8' },
        { tpl: MONSTERS.hell_spider, mult: 1.14, minLevel: 39, maxLevel: 52, color: '#38bdf8' },
        { tpl: MONSTERS.chief_skeleton, mult: 1.15, minLevel: 41, maxLevel: 56, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.chief_skeleton, mult: 1.18, minLevel: 41, maxLevel: 56, color: '#22d3ee' },
        { tpl: MONSTERS.thunder_lich, mult: 1.2, minLevel: 43, maxLevel: 60, color: '#a855f7', elite: true },
        { tpl: MONSTERS.thunder_lich, mult: 1.24, minLevel: 43, maxLevel: 60, color: '#a855f7' },
        { tpl: MONSTERS.poison_bull, mult: 1.24, minLevel: 46, maxLevel: 64, color: '#f97316', elite: true },
        { tpl: MONSTERS.poison_bull, mult: 1.28, minLevel: 46, maxLevel: 64, color: '#f97316' },
        { tpl: MONSTERS.dark_knight_mob, mult: 1.28, minLevel: 48, maxLevel: 68, color: '#ef4444', elite: true },
        { tpl: MONSTERS.dark_knight_mob, mult: 1.32, minLevel: 48, maxLevel: 68, color: '#ef4444', hardElite: true },
      ],
    };

    const spotSpecs = spotsByDungeon[zoneId];
    const hasBossRoom = zoneId === 'dungeon3';
    const totalRooms = 1 + spotSpecs.length + (hasBossRoom ? 1 : 0);

    // Deterministic spacious grid-jittered halls across 112x78 so rooms never feel cramped
    const rooms: { x: number; y: number; w: number; h: number }[] = [];
    const gridCols = 4;
    const gridRows = Math.ceil(totalRooms / gridCols);
    const cellW = Math.floor((cols - 8) / gridCols);
    const cellH = Math.floor((rows - 8) / gridRows);

    for (let idx = 0; idx < totalRooms; idx++) {
      const gc = idx % gridCols;
      const gr = Math.floor(idx / gridCols);
      const rw = Math.min(cellW - 4, 13 + Math.floor(rand() * 5));
      const rh = Math.min(cellH - 4, 10 + Math.floor(rand() * 4));
      const baseX = 4 + gc * cellW + Math.floor(rand() * Math.max(1, cellW - rw - 2));
      const baseY = 4 + gr * cellH + Math.floor(rand() * Math.max(1, cellH - rh - 2));
      const x = Math.max(3, Math.min(cols - rw - 3, baseX));
      const y = Math.max(3, Math.min(rows - rh - 3, baseY));
      rooms.push({ x, y, w: rw, h: rh });
      for (let rr = y; rr < y + rh; rr++) {
        for (let cc = x; cc < x + rw; cc++) {
          tiles[rr][cc] = 0;
        }
      }
    }

    // Connect catacomb halls with wide 3-tile corridors
    for (let i = 1; i < rooms.length; i++) {
      const prev = rooms[i - 1];
      const curr = rooms[i];
      const cx1 = Math.floor(prev.x + prev.w / 2);
      const cy1 = Math.floor(prev.y + prev.h / 2);
      const cx2 = Math.floor(curr.x + curr.w / 2);
      const cy2 = Math.floor(curr.y + curr.h / 2);

      for (let c = Math.min(cx1, cx2); c <= Math.max(cx1, cx2); c++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (cy1 + dr >= 2 && cy1 + dr < rows - 2) tiles[cy1 + dr][c] = 0;
        }
      }
      for (let r = Math.min(cy1, cy2); r <= Math.max(cy1, cy2); r++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (cx2 + dc >= 2 && cx2 + dc < cols - 2) tiles[r][cx2 + dc] = 0;
        }
      }
    }

    const startRoom = rooms[0];
    spawnX = (startRoom.x + startRoom.w / 2) * TILE_SIZE;
    spawnY = (startRoom.y + startRoom.h / 2) * TILE_SIZE;
    tiles[Math.floor(startRoom.y + 2)][Math.floor(startRoom.x + 2)] = 4; // Shrine

    for (let i = 0; i < spotSpecs.length; i++) {
      const rm = rooms[i + 1];
      const sp = spotSpecs[i];
      if (rand() < 0.4) {
        tiles[rm.y + 1][rm.x + 1] = 5;
      }
      if (rand() < 0.35) {
        tiles[Math.floor(rm.y + rm.h / 2)][Math.floor(rm.x + rm.w / 2)] = 3;
      }
      const centerC = Math.floor(rm.x + rm.w / 2);
      const centerR = Math.floor(rm.y + rm.h / 2);
      spawnSpotCluster(
        tiles,
        monsters,
        rand,
        centerC,
        centerR,
        4.0,
        sp.tpl,
        7,
        resetScale * sp.mult,
        sp.elite ? 1 : -1,
        sp.hardElite ? 0 : -1
      );
      huntingSpots.push({
        id: `${zoneId}_spot_${i}`,
        name: `Sala ${i + 1} · ${sp.tpl.name}`,
        levelLabel: `Nv. ${sp.tpl.level}`,
        minLevel: sp.minLevel,
        maxLevel: sp.maxLevel,
        x: (centerC + 0.5) * TILE_SIZE,
        y: (centerR + 0.5) * TILE_SIZE,
        color: sp.color,
      });
    }

    if (hasBossRoom) {
      const bossRoom = rooms[rooms.length - 1];
      const bx = (bossRoom.x + bossRoom.w / 2) * TILE_SIZE;
      const by = (bossRoom.y + bossRoom.h / 2) * TILE_SIZE;
      monsters.push(makeMonster(MONSTERS.gorgon, bx, by, resetScale * 1.25, false, true));
      huntingSpots.push({
        id: 'dungeon3_boss_gorgon',
        name: 'Cámara Final · Gorgon (Boss)',
        levelLabel: `Nv. ${MONSTERS.gorgon.level}+`,
        minLevel: 48,
        maxLevel: 72,
        x: bx,
        y: by,
        color: '#facc15',
      });
    }
  } else if (
    zoneId === 'lost_tower1' ||
    zoneId === 'lost_tower2' ||
    zoneId === 'lost_tower3' ||
    zoneId === 'lost_tower4' ||
    zoneId === 'lost_tower5' ||
    zoneId === 'lost_tower6' ||
    zoneId === 'lost_tower7'
  ) {
    // Permanent Lost Tower 1..7 zones (no dynamic dungeonRun, normal respawns, progressively stronger MU monsters)
    interface TowerSpotSpec {
      tpl: MonsterTemplate;
      mult: number;
      minLevel: number;
      maxLevel: number;
      color: string;
      elite?: boolean;
      hardElite?: boolean;
    }

    const towerSpotsByZone: Record<
      | 'lost_tower1'
      | 'lost_tower2'
      | 'lost_tower3'
      | 'lost_tower4'
      | 'lost_tower5'
      | 'lost_tower6'
      | 'lost_tower7',
      TowerSpotSpec[]
    > = {
      lost_tower1: [
        { tpl: MONSTERS.shadow_tower, mult: 1.0, minLevel: 48, maxLevel: 70, color: '#38bdf8' },
        { tpl: MONSTERS.shadow_tower, mult: 1.04, minLevel: 48, maxLevel: 70, color: '#38bdf8', elite: true },
        { tpl: MONSTERS.shadow_tower, mult: 1.08, minLevel: 48, maxLevel: 72, color: '#22d3ee' },
        { tpl: MONSTERS.poison_shadow_tower, mult: 1.04, minLevel: 52, maxLevel: 74, color: '#a855f7', elite: true },
        { tpl: MONSTERS.poison_shadow_tower, mult: 1.08, minLevel: 52, maxLevel: 74, color: '#a855f7', hardElite: true },
      ],
      lost_tower2: [
        { tpl: MONSTERS.shadow_tower, mult: 1.18, minLevel: 54, maxLevel: 76, color: '#38bdf8' },
        { tpl: MONSTERS.poison_shadow_tower, mult: 1.16, minLevel: 56, maxLevel: 80, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.poison_shadow_tower, mult: 1.2, minLevel: 56, maxLevel: 80, color: '#22d3ee' },
        { tpl: MONSTERS.cursed_wizard, mult: 1.12, minLevel: 58, maxLevel: 84, color: '#a855f7', elite: true },
        { tpl: MONSTERS.cursed_wizard, mult: 1.16, minLevel: 58, maxLevel: 84, color: '#f97316', hardElite: true },
      ],
      lost_tower3: [
        { tpl: MONSTERS.cursed_wizard, mult: 1.24, minLevel: 60, maxLevel: 90, color: '#38bdf8' },
        { tpl: MONSTERS.cursed_wizard, mult: 1.28, minLevel: 60, maxLevel: 90, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.death_cow, mult: 1.14, minLevel: 64, maxLevel: 96, color: '#a855f7', elite: true },
        { tpl: MONSTERS.death_cow, mult: 1.18, minLevel: 64, maxLevel: 96, color: '#f97316' },
        { tpl: MONSTERS.death_cow, mult: 1.22, minLevel: 66, maxLevel: 98, color: '#ef4444', hardElite: true },
      ],
      lost_tower4: [
        { tpl: MONSTERS.death_cow, mult: 1.28, minLevel: 68, maxLevel: 110, color: '#38bdf8' },
        { tpl: MONSTERS.death_cow, mult: 1.32, minLevel: 68, maxLevel: 110, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.devil, mult: 1.16, minLevel: 72, maxLevel: 118, color: '#a855f7', elite: true },
        { tpl: MONSTERS.devil, mult: 1.2, minLevel: 72, maxLevel: 118, color: '#f97316' },
        { tpl: MONSTERS.devil, mult: 1.24, minLevel: 74, maxLevel: 120, color: '#ef4444', hardElite: true },
      ],
      lost_tower5: [
        { tpl: MONSTERS.devil, mult: 1.32, minLevel: 80, maxLevel: 140, color: '#38bdf8' },
        { tpl: MONSTERS.devil, mult: 1.36, minLevel: 80, maxLevel: 140, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.death_knight, mult: 1.2, minLevel: 86, maxLevel: 155, color: '#a855f7', elite: true },
        { tpl: MONSTERS.death_knight, mult: 1.24, minLevel: 86, maxLevel: 155, color: '#f97316' },
        { tpl: MONSTERS.death_knight, mult: 1.28, minLevel: 90, maxLevel: 160, color: '#ef4444', hardElite: true },
      ],
      lost_tower6: [
        { tpl: MONSTERS.devil, mult: 1.46, minLevel: 96, maxLevel: 185, color: '#38bdf8' },
        { tpl: MONSTERS.death_knight, mult: 1.36, minLevel: 102, maxLevel: 210, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.death_knight, mult: 1.4, minLevel: 102, maxLevel: 210, color: '#a855f7' },
        { tpl: MONSTERS.death_gorgon, mult: 1.24, minLevel: 108, maxLevel: 230, color: '#f97316', elite: true },
        { tpl: MONSTERS.death_gorgon, mult: 1.28, minLevel: 108, maxLevel: 230, color: '#ef4444', hardElite: true },
      ],
      lost_tower7: [
        { tpl: MONSTERS.devil, mult: 1.62, minLevel: 120, maxLevel: 400, color: '#38bdf8' },
        { tpl: MONSTERS.death_knight, mult: 1.52, minLevel: 125, maxLevel: 400, color: '#22d3ee', elite: true },
        { tpl: MONSTERS.death_knight, mult: 1.56, minLevel: 125, maxLevel: 400, color: '#a855f7' },
        { tpl: MONSTERS.death_gorgon, mult: 1.42, minLevel: 132, maxLevel: 400, color: '#f97316', elite: true },
        { tpl: MONSTERS.death_gorgon, mult: 1.48, minLevel: 132, maxLevel: 400, color: '#ef4444', hardElite: true },
      ],
    };

    const specs = towerSpotsByZone[zoneId];
    const hasBalrog = zoneId === 'lost_tower7';
    const roomCount = 1 + specs.length + (hasBalrog ? 1 : 0);

    const rooms: { x: number; y: number; w: number; h: number }[] = [];
    const gridCols = 4;
    const gridRows = Math.ceil(roomCount / gridCols);
    const cellW = Math.floor((cols - 6) / gridCols);
    const cellH = Math.floor((rows - 6) / gridRows);

    for (let idx = 0; idx < roomCount; idx++) {
      const gc = idx % gridCols;
      const gr = Math.floor(idx / gridCols);
      const rw = Math.min(cellW - 3, 11 + Math.floor(rand() * 4));
      const rh = Math.min(cellH - 3, 10 + Math.floor(rand() * 4));
      const baseX = 3 + gc * cellW + Math.floor(rand() * Math.max(1, cellW - rw - 2));
      const baseY = 3 + gr * cellH + Math.floor(rand() * Math.max(1, cellH - rh - 2));
      const x = Math.max(2, Math.min(cols - rw - 2, baseX));
      const y = Math.max(2, Math.min(rows - rh - 2, baseY));
      rooms.push({ x, y, w: rw, h: rh });
      for (let rr = y; rr < y + rh; rr++) {
        for (let cc = x; cc < x + rw; cc++) {
          tiles[rr][cc] = 0;
        }
      }
    }

    for (let i = 1; i < rooms.length; i++) {
      const prev = rooms[i - 1];
      const curr = rooms[i];
      const cx1 = Math.floor(prev.x + prev.w / 2);
      const cy1 = Math.floor(prev.y + prev.h / 2);
      const cx2 = Math.floor(curr.x + curr.w / 2);
      const cy2 = Math.floor(curr.y + curr.h / 2);

      for (let c = Math.min(cx1, cx2); c <= Math.max(cx1, cx2); c++) {
        tiles[cy1][c] = 0;
        if (cy1 + 1 < rows - 1) tiles[cy1 + 1][c] = 0;
      }
      for (let r = Math.min(cy1, cy2); r <= Math.max(cy1, cy2); r++) {
        tiles[r][cx2] = 0;
        if (cx2 + 1 < cols - 1) tiles[r][cx2 + 1] = 0;
      }
    }

    const startRoom = rooms[0];
    spawnX = (startRoom.x + startRoom.w / 2) * TILE_SIZE;
    spawnY = (startRoom.y + startRoom.h / 2) * TILE_SIZE;
    tiles[Math.floor(startRoom.y + 1)][Math.floor(startRoom.x + 1)] = 4;

    for (let i = 0; i < specs.length; i++) {
      const rm = rooms[i + 1];
      const sp = specs[i];
      if (rand() < 0.4) tiles[rm.y + 1][rm.x + 1] = 5;
      const centerC = Math.floor(rm.x + rm.w / 2);
      const centerR = Math.floor(rm.y + rm.h / 2);
      spawnSpotCluster(
        tiles,
        monsters,
        rand,
        centerC,
        centerR,
        3.4,
        sp.tpl,
        6,
        resetScale * sp.mult,
        sp.elite ? 1 : -1,
        sp.hardElite ? 0 : -1
      );
      huntingSpots.push({
        id: `${zoneId}_spot_${i}`,
        name: `Salón ${i + 1} · ${sp.tpl.name}`,
        levelLabel: `Nv. ${sp.tpl.level}`,
        minLevel: sp.minLevel,
        maxLevel: sp.maxLevel,
        x: (centerC + 0.5) * TILE_SIZE,
        y: (centerR + 0.5) * TILE_SIZE,
        color: sp.color,
      });
    }

    if (hasBalrog) {
      const bossRoom = rooms[rooms.length - 1];
      const bx = (bossRoom.x + bossRoom.w / 2) * TILE_SIZE;
      const by = (bossRoom.y + bossRoom.h / 2) * TILE_SIZE;
      monsters.push(makeMonster(MONSTERS.balrog, bx, by, resetScale * 1.35, false, true));
      huntingSpots.push({
        id: 'lost_tower7_boss_balrog',
        name: 'Trono Final · Balrog (Boss)',
        levelLabel: `Nv. ${MONSTERS.balrog.level}+`,
        minLevel: 110,
        maxLevel: 400,
        x: bx,
        y: by,
        color: '#facc15',
      });
    }
  } else if (zoneId === 'atlans' || zoneId === 'tarkan') {
    const isAtlans = zoneId === 'atlans';
    const spotDefs: {
      name: string;
      tpl: MonsterTemplate;
      mult: number;
      minLevel: number;
      maxLevel: number;
      color: string;
      count: number;
      elite?: boolean;
      hardElite?: boolean;
    }[] = isAtlans
      ? [
          { name: 'Bahía de Bahamuts', tpl: MONSTERS.bahamut, mult: 1.0, minLevel: 145, maxLevel: 175, color: '#38bdf8', count: 7, elite: true },
          { name: 'Arrecife de Vepars', tpl: MONSTERS.vepar, mult: 1.04, minLevel: 155, maxLevel: 190, color: '#22d3ee', count: 7, elite: true },
          { name: 'Ruinas de Valkyries', tpl: MONSTERS.valkyrie, mult: 1.08, minLevel: 165, maxLevel: 205, color: '#67e8f9', count: 7, elite: true },
          { name: 'Fosa de Great Bahamuts', tpl: MONSTERS.great_bahamut, mult: 1.1, minLevel: 178, maxLevel: 225, color: '#2dd4bf', count: 7, elite: true, hardElite: true },
          { name: 'Santuario de Silver Valkyries', tpl: MONSTERS.silver_valkyrie, mult: 1.14, minLevel: 192, maxLevel: 245, color: '#818cf8', count: 7, elite: true, hardElite: true },
          { name: 'Corte del Lizard King', tpl: MONSTERS.lizard_king, mult: 1.18, minLevel: 205, maxLevel: 265, color: '#fbbf24', count: 7, elite: true, hardElite: true },
        ]
      : [
          { name: 'Dunas de Mutants', tpl: MONSTERS.mutant, mult: 1.0, minLevel: 195, maxLevel: 235, color: '#f59e0b', count: 7, elite: true },
          { name: 'Paso de Bloody Wolfs', tpl: MONSTERS.bloody_wolf, mult: 1.05, minLevel: 210, maxLevel: 255, color: '#f87171', count: 7, elite: true },
          { name: 'Cañón de Iron Wheels', tpl: MONSTERS.iron_wheel, mult: 1.1, minLevel: 225, maxLevel: 280, color: '#fb923c', count: 7, elite: true, hardElite: true },
          { name: 'Valle de Tantalos', tpl: MONSTERS.tantalos, mult: 1.16, minLevel: 245, maxLevel: 315, color: '#ea580c', count: 7, elite: true, hardElite: true },
          { name: 'Fortaleza de Beam Knights', tpl: MONSTERS.beam_knight, mult: 1.22, minLevel: 270, maxLevel: 350, color: '#38bdf8', count: 7, elite: true, hardElite: true },
          { name: 'Ciudadela de Death Beam Knights', tpl: MONSTERS.death_beam_knight, mult: 1.28, minLevel: 295, maxLevel: 400, color: '#ef4444', count: 7, elite: true, hardElite: true },
        ];

    // Carve open continental floor inside stone border so Atlans/Tarkan feel spacious like classic MU maps
    for (let r = 3; r < rows - 3; r++) {
      for (let c = 3; c < cols - 3; c++) {
        tiles[r][c] = 0;
      }
    }

    // Add natural coral pillars (Atlans) or sandstone mesas (Tarkan)
    const pillars: { c: number; r: number; w: number; h: number }[] = [
      { c: 24, r: 16, w: 4, h: 3 },
      { c: 45, r: 12, w: 5, h: 4 },
      { c: 68, r: 17, w: 4, h: 3 },
      { c: 30, r: 32, w: 5, h: 4 },
      { c: 55, r: 30, w: 6, h: 4 },
      { c: 20, r: 46, w: 5, h: 3 },
      { c: 44, r: 48, w: 6, h: 4 },
      { c: 71, r: 42, w: 5, h: 4 },
    ];
    for (const p of pillars) {
      for (let rr = p.r; rr < p.r + p.h; rr++) {
        for (let cc = p.c; cc < p.c + p.w; cc++) {
          if (rr > 3 && rr < rows - 3 && cc > 3 && cc < cols - 3) {
            tiles[rr][cc] = 1;
          }
        }
      }
    }

    // Safe entrance outpost (left-center sanctuary)
    const safeC0 = 6;
    const safeC1 = 16;
    const safeR0 = 26;
    const safeR1 = 36;
    for (let rr = safeR0; rr <= safeR1; rr++) {
      for (let cc = safeC0; cc <= safeC1; cc++) {
        tiles[rr][cc] = 2;
      }
    }
    tiles[31][11] = 4; // Sacred pearl / desert oasis healing shrine
    spawnX = 12.5 * TILE_SIZE;
    spawnY = 31.5 * TILE_SIZE;

    npcs.push(
      {
        id: isAtlans ? 'npc_vault_atlans' : 'npc_vault_tarkan',
        name: isAtlans ? 'Baúl de Atlans' : 'Baúl de Tarkan',
        role: 'Guardar / Retirar Ítems',
        x: 8.5 * TILE_SIZE,
        y: 28.5 * TILE_SIZE,
        color: isAtlans ? '#38bdf8' : '#f59e0b',
        action: 'vault',
      },
      {
        id: isAtlans ? 'npc_shop_atlans' : 'npc_shop_tarkan',
        name: isAtlans ? 'Mercader Marino' : 'Mercader del Desierto',
        role: 'Pociones y Entradas',
        x: 8.5 * TILE_SIZE,
        y: 34.5 * TILE_SIZE,
        color: isAtlans ? '#67e8f9' : '#fde047',
        action: 'shop',
      }
    );

    // 6 wide hunting spots distributed progressively from west (near safe zone) to east (strongest)
    const spotCoords: { c: number; r: number }[] = [
      { c: 28, r: 24 },
      { c: 34, r: 46 },
      { c: 50, r: 22 },
      { c: 56, r: 44 },
      { c: 72, r: 26 },
      { c: 74, r: 52 },
    ];

    spotDefs.forEach((sp, idx) => {
      const pt = spotCoords[idx];
      // Clear cluster radius so walls never trap players or mobs
      for (let rr = pt.r - 5; rr <= pt.r + 5; rr++) {
        for (let cc = pt.c - 5; cc <= pt.c + 5; cc++) {
          if (rr > 3 && rr < rows - 3 && cc > 3 && cc < cols - 3 && tiles[rr][cc] === 1) {
            tiles[rr][cc] = 0;
          }
        }
      }
      if (rand() < 0.65) {
        tiles[pt.r - 3][pt.c - 3] = 5; // Treasure chest
      }
      spawnSpotCluster(
        tiles,
        monsters,
        rand,
        pt.c,
        pt.r,
        4.2,
        sp.tpl,
        sp.count,
        resetScale * sp.mult,
        sp.elite ? 1 : -1,
        sp.hardElite ? 0 : -1
      );
      huntingSpots.push({
        id: `${zoneId}_spot_${idx}`,
        name: `${sp.name} (${sp.tpl.name})`,
        levelLabel: `Nv. ${sp.tpl.level}`,
        minLevel: sp.minLevel,
        maxLevel: sp.maxLevel,
        x: (pt.c + 0.5) * TILE_SIZE,
        y: (pt.r + 0.5) * TILE_SIZE,
        color: sp.color,
      });
    });

    // Boss Chamber (far northeast corner)
    const bossC = 86;
    const bossR = 14;
    for (let rr = bossR - 6; rr <= bossR + 6; rr++) {
      for (let cc = bossC - 6; cc <= bossC + 6; cc++) {
        if (rr > 3 && rr < rows - 3 && cc > 3 && cc < cols - 3 && tiles[rr][cc] === 1) {
          tiles[rr][cc] = 0;
        }
      }
    }
    const bossTpl = isAtlans ? MONSTERS.hydra : MONSTERS.zaikan;
    const bx = (bossC + 0.5) * TILE_SIZE;
    const by = (bossR + 0.5) * TILE_SIZE;
    monsters.push(makeMonster(bossTpl, bx, by, resetScale * 1.25, false, true));
    // Two elite bodyguards flanking the boss
    const guardTpl = isAtlans ? MONSTERS.lizard_king : MONSTERS.death_beam_knight;
    monsters.push(makeMonster(guardTpl, bx - 72, by + 32, resetScale * 1.15, true, false));
    monsters.push(makeMonster(guardTpl, bx + 72, by + 32, resetScale * 1.15, true, false));
    tiles[bossR - 4][bossC] = 5;

    huntingSpots.push({
      id: `${zoneId}_boss_${bossTpl.id}`,
      name: isAtlans ? 'Abismo de Hydra (Boss)' : 'Cráter de Zaikan (Boss)',
      levelLabel: `Nv. ${bossTpl.level}+`,
      minLevel: isAtlans ? 190 : 280,
      maxLevel: isAtlans ? 265 : 400,
      x: bx,
      y: by,
      color: '#facc15',
    });
  } else if (zoneId === 'blood_castle') {
    // Exact 86x48 Blood Castle layout calibrated to the HD top-down artwork:
    // Rock Altar Island (cols 5..17, rows 18..28) -> Bridge (cols 18..69, rows 20..26) -> Gate (col 70) -> Courtyard (cols 73..84, rows 15..32) -> Statue (col 83.2)
    for (let r = 18; r <= 28; r++) {
      for (let c = 5; c <= BLOOD_CASTLE_BRIDGE_START_COL - 1; c++) {
        tiles[r][c] = 2; // Safe entrance rock platform
      }
    }
    for (let r = BLOOD_CASTLE_BRIDGE_ROW_TOP; r <= BLOOD_CASTLE_BRIDGE_ROW_BOT; r++) {
      for (let c = BLOOD_CASTLE_BRIDGE_START_COL; c < BLOOD_CASTLE_GATE_COL; c++) {
        tiles[r][c] = 0; // Main stone bridge flanked by flaming torches
      }
    }
    // Iron castle gate archway passage (cols 70..72)
    for (let r = BLOOD_CASTLE_BRIDGE_ROW_TOP; r <= BLOOD_CASTLE_BRIDGE_ROW_BOT; r++) {
      for (let c = BLOOD_CASTLE_GATE_COL; c <= 72; c++) {
        tiles[r][c] = 0;
      }
    }
    // Inner sanctuary courtyard behind the Castle Gate (clear of north battlement & south tower)
    for (let r = 15; r <= 32; r++) {
      for (let c = 73; c <= 84; c++) {
        tiles[r][c] = 0;
      }
    }
    tiles[23][10] = 4; // Functional healing shrine at safe altar entrance (hidden under HD art)

    spawnX = 12.5 * TILE_SIZE;
    spawnY = BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE;

    npcs.push({
      id: 'npc_archangel',
      name: 'Mensajero del Arcángel',
      role: 'Entregar Arma Divina',
      x: 8.5 * TILE_SIZE,
      y: BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE,
      color: '#fef08a',
      action: 'blood_castle_npc',
    });

    const scale = Math.max(1, playerLevel / 38 + (floor - 1) * 0.35) * resetScale;
    const bridgeGoal = BLOOD_CASTLE_BRIDGE_KILL_GOAL;
    const courtyardGoal = 12;

    // Phase 1: Initial Swarm of White Wizard Orc helpers (orc_sword & orc_archer skins) along the HD bridge
    const spotCols = [22, 27, 32, 37, 42, 47, 52, 57, 62, 66];
    for (let idx = 0; idx < spotCols.length; idx++) {
      const sc = spotCols[idx];
      const arcStart = idx * 10 + 1;
      const arcEnd = (idx + 1) * 10;
      for (let i = 0; i < 10; i++) {
        const mc = Math.max(
          BLOOD_CASTLE_BRIDGE_START_COL + 1,
          Math.min(BLOOD_CASTLE_GATE_COL - 2, sc + (rand() - 0.5) * 6)
        );
        const mr =
          BLOOD_CASTLE_BRIDGE_ROW_TOP +
          0.75 +
          rand() * (BLOOD_CASTLE_BRIDGE_ROW_BOT - BLOOD_CASTLE_BRIDGE_ROW_TOP - 1.5);
        const isArcher = i % 2 === 1;
        const mob = createBloodCastleOrc(
          mc * TILE_SIZE,
          mr * TILE_SIZE,
          scale,
          isArcher,
          i === 0 && idx % 3 === 0,
          i === 9 && idx === spotCols.length - 1
        );
        monsters.push(mob);
      }
      huntingSpots.push({
        id: `bc_bridge_${idx + 1}`,
        name: `Puente ${arcStart}-${arcEnd} · Enjambre Orco`,
        levelLabel: 'Swarm Orcos',
        minLevel: 35,
        maxLevel: 400,
        x: sc * TILE_SIZE,
        y: BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE,
        color: idx >= 7 ? '#f97316' : '#fb7185',
      });
    }

    // Phase 2: Castle Gate (sits between the iron portcullis bastions; unlocks after 400 Orcs are slain)
    const gate = makeMonster(
      MONSTERS.castle_gate,
      (BLOOD_CASTLE_GATE_COL + 0.5) * TILE_SIZE,
      BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE,
      scale * 1.15,
      false,
      false
    );
    gate.bcPhase = 'gate';
    monsters.push(gate);

    // Phase 3: Inner Sanctuary Courtyard (Magic Skeletons & Blood Knights)
    const bcCourtSpots = [
      { id: 'bc_court_1a', name: 'Patio Real · Esqueletos Mágicos (N)', label: 'Nv. 52+', min: 48, max: 120, c: 76, r: 19, tpl: MONSTERS.lich, title: 'Esqueleto Mágico Real', mult: 1.18, col: '#c084fc', elite: 0, hard: -1 },
      { id: 'bc_court_1b', name: 'Patio Real · Esqueletos Mágicos (S)', label: 'Nv. 52+', min: 48, max: 120, c: 76, r: 28, tpl: MONSTERS.lich, title: 'Esqueleto Mágico Real', mult: 1.18, col: '#c084fc', elite: -1, hard: -1 },
      { id: 'bc_court_2a', name: 'Santuario · Caballeros Sangrientos (N)', label: 'Nv. 60+', min: 55, max: 400, c: 80, r: 19, tpl: MONSTERS.blood_knight, title: 'Caballero Sangriento del Santuario', mult: 1.3, col: '#ef4444', elite: 0, hard: -1 },
      { id: 'bc_court_2b', name: 'Santuario · Caballeros Sangrientos (S)', label: 'Nv. 60+', min: 55, max: 400, c: 80, r: 28, tpl: MONSTERS.blood_knight, title: 'Caballero Sangriento del Santuario', mult: 1.3, col: '#ef4444', elite: -1, hard: 0 },
    ];
    for (const sp of bcCourtSpots) {
      for (let i = 0; i < 6; i++) {
        const mc = Math.max(73, Math.min(82, sp.c + Math.round((rand() - 0.5) * 3)));
        const mr = Math.max(16, Math.min(31, sp.r + Math.round((rand() - 0.5) * 3)));
        const mob = makeMonster(
          sp.tpl,
          mc * TILE_SIZE,
          mr * TILE_SIZE,
          scale * sp.mult,
          i === sp.elite,
          i === sp.hard
        );
        mob.name = sp.title;
        mob.bcPhase = 'courtyard';
        mob.respawnMs = 0;
        monsters.push(mob);
      }
      huntingSpots.push({
        id: sp.id,
        name: sp.name,
        levelLabel: sp.label,
        minLevel: sp.min,
        maxLevel: sp.max,
        x: sp.c * TILE_SIZE,
        y: sp.r * TILE_SIZE,
        color: sp.col,
      });
    }

    // Phase 4: Crystal Statue of the Saint (aligned on the raised sanctuary altar steps)
    const statue = makeMonster(
      MONSTERS.crystal_statue,
      83.2 * TILE_SIZE,
      BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE,
      scale * 1.1,
      false,
      true
    );
    statue.name = 'Estatua del Santo';
    statue.bcPhase = 'statue';
    monsters.push(statue);

    huntingSpots.push({
      id: 'bc_statue',
      name: 'Altar · Estatua del Santo',
      levelLabel: 'Objetivo Final',
      minLevel: 45,
      maxLevel: 400,
      x: 83.2 * TILE_SIZE,
      y: BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE,
      color: '#facc15',
    });

    dungeonRun = {
      zoneId,
      floor,
      seed,
      modifier: 'Puente Maldito · Enjambre Orco',
      objectiveLabel: 'Blood Castle comenzará en 30 segundos',
      progress: 0,
      goal: 5,
      timeRemainingSec: 900, // 15:00 authentic MU Online Blood Castle duration
      completed: false,
      failed: false,
      bcStage: 1,
      bcPreStartSec: 30,
      bcGateSpotsRevived: false,
      bcBridgeKills: 0,
      bcBridgeGoal: bridgeGoal,
      bcCourtyardKills: 0,
      bcCourtyardGoal: courtyardGoal,
      bcHasWeapon: false,
    };
  } else if (zoneId === 'devil_square') {
    // Huge 80x56 Devil Square Swarm Arena (5 escalating waves, 16-22 mobs per wave)
    for (let r = 6; r < MAP_ROWS - 6; r++) {
      for (let c = 8; c < MAP_COLS - 8; c++) {
        tiles[r][c] = 0;
      }
    }
    // Four pillars + 4 healing shrines
    tiles[18][22] = 1;
    tiles[18][57] = 1;
    tiles[37][22] = 1;
    tiles[37][57] = 1;
    tiles[28][14] = 4;
    tiles[28][65] = 4;
    tiles[11][40] = 4;
    tiles[44][40] = 4;

    spawnX = 40 * TILE_SIZE;
    spawnY = 28 * TILE_SIZE;

    const wave1 = spawnDevilSquareWave(tiles, spawnX, spawnY, 1, playerLevel, resets);
    monsters.push(...wave1);

    huntingSpots.push(
      {
        id: 'ds_center',
        name: 'Arena Central · Oleada Swarm',
        levelLabel: 'Oleadas 1–5',
        minLevel: 25,
        maxLevel: 400,
        x: spawnX,
        y: spawnY,
        color: '#f97316',
      },
      {
        id: 'ds_kundun',
        name: 'Altar Norte · Jefe Final (Oleada 5)',
        levelLabel: 'Élites + Dorados',
        minLevel: 50,
        maxLevel: 400,
        x: 40 * TILE_SIZE,
        y: 11 * TILE_SIZE,
        color: '#facc15',
      }
    );

    dungeonRun = {
      zoneId,
      floor,
      seed,
      modifier: 'Swarm · 5 Oleadas',
      objectiveLabel: 'Oleada 1/5: Derrota a la horda invasora',
      progress: 0,
      goal: wave1.length,
      timeRemainingSec: 420,
      completed: false,
      failed: false,
      dsWave: 1,
      dsMaxWaves: 5,
      dsWaveCountdownSec: 0,
      dsWaveRemaining: wave1.length,
      dsWaveTotal: wave1.length,
    };
  }

  return {
    zoneId,
    tiles,
    spawnX,
    spawnY,
    monsters,
    npcs,
    huntingSpots,
    dungeonRun,
  };
}

export function createBloodCastleOrc(
  x: number,
  y: number,
  scale: number,
  isArcher: boolean,
  isElite = false,
  isHardElite = false
): MonsterEntity {
  const tpl = isArcher ? MONSTERS.orc_archer : MONSTERS.orc_sword;
  const swarmScale = scale * (isArcher ? 0.62 : 0.7);
  const mob = makeMonster(tpl, x, y, swarmScale, isElite, isHardElite);
  mob.name = isHardElite
    ? isArcher
      ? 'Orco Arquero Jefe (BC)'
      : 'Orco Espada Jefe (BC)'
    : isElite
    ? isArcher
      ? 'Orco Arquero Élite (BC)'
      : 'Orco Espada Élite (BC)'
    : isArcher
    ? 'Orco Arquero (BC)'
    : 'Orco con Espada (BC)';
  mob.spriteKind = isArcher ? 'orc_archer' : 'orc_sword';
  mob.bcPhase = 'bridge';
  mob.respawnMs = 0;
  mob.aggroRange = 460;
  mob.speed = isArcher ? 86 : 102;
  mob.isInvasion = false;
  mob.invasionKind = undefined;
  return mob;
}

export function spawnDevilSquareWave(
  tiles: TileKind[][],
  centerX: number,
  centerY: number,
  wave: number,
  playerLevel: number,
  resets: number
): MonsterEntity[] {
  const rows = tiles.length || MAP_ROWS;
  const cols = tiles[0]?.length || MAP_COLS;
  const resetScale = 1 + resets * 0.14;
  const baseScale = Math.max(0.95, playerLevel / 30) * resetScale;
  const out: MonsterEntity[] = [];

  const pickSpawn = (angle: number, distTiles: number) => {
    const cx = Math.floor(centerX / TILE_SIZE);
    const cy = Math.floor(centerY / TILE_SIZE);
    for (let attempt = 0; attempt < 16; attempt++) {
      const a = angle + (attempt > 0 ? (Math.random() - 0.5) * 0.65 : 0);
      const d = Math.max(4, distTiles + (attempt > 0 ? (Math.random() - 0.5) * 4 : 0));
      const c = Math.max(9, Math.min(cols - 10, Math.round(cx + Math.cos(a) * d)));
      const r = Math.max(7, Math.min(rows - 8, Math.round(cy + Math.sin(a) * d)));
      if (tiles[r]?.[c] === 0) {
        return { x: c * TILE_SIZE + TILE_SIZE / 2, y: r * TILE_SIZE + TILE_SIZE / 2 };
      }
    }
    return { x: 40 * TILE_SIZE, y: 20 * TILE_SIZE };
  };

  if (wave === 1) {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const pos = pickSpawn((i / count) * Math.PI * 2, 9 + (i % 3) * 2.5);
      const tpl = i % 2 === 0 ? MONSTERS.skeleton : MONSTERS.poison_shadow;
      const m = makeMonster(tpl, pos.x, pos.y, baseScale * 0.92, i === 0, false);
      m.aggroRange = 950;
      m.respawnMs = 0;
      out.push(m);
    }
  } else if (wave === 2) {
    const count = 18;
    for (let i = 0; i < count; i++) {
      const pos = pickSpawn((i / count) * Math.PI * 2, 9 + (i % 3) * 2.8);
      const tpl = i % 3 === 0 ? MONSTERS.devil : MONSTERS.poison_shadow;
      const m = makeMonster(tpl, pos.x, pos.y, baseScale * 1.15, i % 6 === 0, false);
      m.aggroRange = 950;
      m.respawnMs = 0;
      out.push(m);
    }
  } else if (wave === 3) {
    const count = 20;
    for (let i = 0; i < count; i++) {
      const pos = pickSpawn((i / count) * Math.PI * 2, 9.5 + (i % 3) * 2.8);
      const tpl = i % 2 === 0 ? MONSTERS.devil : MONSTERS.death_cow;
      const m = makeMonster(tpl, pos.x, pos.y, baseScale * 1.38, i % 5 === 0, false);
      m.aggroRange = 950;
      m.respawnMs = 0;
      out.push(m);
    }
  } else if (wave === 4) {
    const count = 22;
    for (let i = 0; i < count; i++) {
      const pos = pickSpawn((i / count) * Math.PI * 2, 10 + (i % 3) * 3);
      const tpl = i % 2 === 0 ? MONSTERS.death_knight : MONSTERS.death_cow;
      const m = makeMonster(tpl, pos.x, pos.y, baseScale * 1.62, i % 4 === 0, i === 0 || i === 11);
      m.aggroRange = 950;
      m.respawnMs = 0;
      out.push(m);
    }
  } else {
    // Wave 5 (Final Swarm): Scaled Elites + Golden Monsters + Ilusión de Kundun Boss
    const eliteCount = 14;
    for (let i = 0; i < eliteCount; i++) {
      const pos = pickSpawn((i / eliteCount) * Math.PI * 2, 10 + (i % 2) * 3.5);
      const tpl =
        i % 3 === 0 ? MONSTERS.death_knight : i % 3 === 1 ? MONSTERS.devil : MONSTERS.death_cow;
      const isHard = i % 4 === 0;
      const m = makeMonster(tpl, pos.x, pos.y, baseScale * 1.88, true, isHard);
      m.aggroRange = 1100;
      m.respawnMs = 0;
      out.push(m);
    }
    // 4 Scaled Golden Dragons (drop Kundun Boxes +3/+4/+5 and Excellent gear!)
    const goldCount = 4;
    for (let i = 0; i < goldCount; i++) {
      const pos = pickSpawn((i / goldCount) * Math.PI * 2 + Math.PI / 4, 12);
      const g = makeMonster(MONSTERS.golden_dragon, pos.x, pos.y, baseScale * 1.35, true, true);
      const tier: 3 | 4 | 5 = i === 0 ? 5 : i === 1 ? 4 : 3;
      g.name = `Dragón Dorado [Oleada Final +${tier}]`;
      g.isInvasion = true;
      g.invasionKind = 'golden';
      g.invasionBoxTier = tier;
      g.aggroRange = 1100;
      g.respawnMs = 0;
      out.push(g);
    }
    // Central Boss: Ilusión de Kundun
    const boss = makeMonster(MONSTERS.kundun, 40 * TILE_SIZE, 12 * TILE_SIZE, baseScale * 1.15, true, true);
    boss.name = 'Ilusión de Kundun [Jefe Final]';
    boss.aggroRange = 1100;
    boss.respawnMs = 0;
    out.push(boss);
  }

  return out;
}

// Fast pointer-indexed tile-grid BFS pathfinder over 80x56 maps
export function findTilePath(
  tiles: TileKind[][],
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): { x: number; y: number }[] {
  const rows = tiles.length || MAP_ROWS;
  const cols = tiles[0]?.length || MAP_COLS;
  const sr = Math.max(0, Math.min(rows - 1, Math.floor(fromY / TILE_SIZE)));
  const sc = Math.max(0, Math.min(cols - 1, Math.floor(fromX / TILE_SIZE)));
  let gr = Math.max(0, Math.min(rows - 1, Math.floor(toY / TILE_SIZE)));
  let gc = Math.max(0, Math.min(cols - 1, Math.floor(toX / TILE_SIZE)));

  // Snap target to nearest walkable tile if user clicked a wall
  if (tiles[gr]?.[gc] === 1) {
    let bestD = Infinity;
    for (let r = Math.max(0, gr - 5); r <= Math.min(rows - 1, gr + 5); r++) {
      for (let c = Math.max(0, gc - 5); c <= Math.min(cols - 1, gc + 5); c++) {
        if (tiles[r][c] !== 1) {
          const d = Math.hypot(r - gr, c - gc);
          if (d < bestD) {
            bestD = d;
            gr = r;
            gc = c;
          }
        }
      }
    }
  }

  if (sr === gr && sc === gc) {
    return [{ x: toX, y: toY }];
  }

  const visited = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const parent: ({ r: number; c: number } | null)[][] = Array.from({ length: rows }, () =>
    Array<{ r: number; c: number } | null>(cols).fill(null)
  );
  const queue: { r: number; c: number }[] = [{ r: sr, c: sc }];
  let head = 0;
  visited[sr][sc] = true;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.r === gr && cur.c === gc) {
      found = true;
      break;
    }
    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (
        nr >= 0 &&
        nr < rows &&
        nc >= 0 &&
        nc < cols &&
        !visited[nr][nc] &&
        tiles[nr][nc] !== 1
      ) {
        visited[nr][nc] = true;
        parent[nr][nc] = cur;
        queue.push({ r: nr, c: nc });
      }
    }
  }

  if (!found) {
    return [{ x: toX, y: toY }];
  }

  const path: { x: number; y: number }[] = [];
  let cur: { r: number; c: number } | null = { r: gr, c: gc };
  while (cur && !(cur.r === sr && cur.c === sc)) {
    path.push({ x: (cur.c + 0.5) * TILE_SIZE, y: (cur.r + 0.5) * TILE_SIZE });
    cur = parent[cur.r][cur.c];
  }
  path.reverse();
  return path;
}

// Fine-stepped raycast line-of-sight check between two world positions.
// Blocks if any intermediate tile strictly between (x1,y1) and (x2,y2) is a wall (tile === 1)
// or if diagonal movement squeezes between two touching wall corners.
export function hasLineOfSight(
  tiles: TileKind[][],
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  const rows = tiles.length;
  const cols = tiles[0]?.length || 0;
  if (rows === 0 || cols === 0) return false;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return true;

  const targetR = Math.floor(y2 / TILE_SIZE);
  const targetC = Math.floor(x2 / TILE_SIZE);
  const stepSize = TILE_SIZE * 0.22; // ~8px step for crisp wall blocking
  const steps = Math.ceil(dist / stepSize);

  let prevR = Math.floor(y1 / TILE_SIZE);
  let prevC = Math.floor(x1 / TILE_SIZE);

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + dx * t;
    const y = y1 + dy * t;
    const r = Math.floor(y / TILE_SIZE);
    const c = Math.floor(x / TILE_SIZE);

    if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
    if (r === targetR && c === targetC) return true;

    if (tiles[r][c] === 1) return false;

    // Prevent diagonally piercing between two walls that share a corner
    if (r !== prevR && c !== prevC) {
      if (tiles[prevR]?.[c] === 1 && tiles[r]?.[prevC] === 1) {
        return false;
      }
    }

    prevR = r;
    prevC = c;
  }

  return true;
}

