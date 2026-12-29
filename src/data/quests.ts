import { ClassId, EquipmentItem, LootDrop, QuestDef, ZoneId } from '../types/game';
import { ZONES } from './world';

const EQUIP_GEAR_SLOTS = new Set(['weapon', 'armor', 'helm', 'gloves', 'boots']);

export const RACE_QUEST_LABELS: Record<ClassId, string> = {
  dk: 'Dark Knight (DK)',
  dw: 'Dark Wizard (DW)',
  fe: 'Fairy Elf (ELF)',
  mg: 'Magic Gladiator (MG)',
  dl: 'Dark Lord (DL)',
};

export function findMatchingRaceQuestItem(
  inventory: EquipmentItem[],
  quest: QuestDef
): EquipmentItem | undefined {
  if (quest.objectiveType !== 'deliver_race_item' || !quest.requiredRace) return undefined;
  const reqRace = quest.requiredRace;
  return inventory.find((item) => {
    if (!EQUIP_GEAR_SLOTS.has(item.slot)) return false;
    if (quest.requiredItemSlot && item.slot !== quest.requiredItemSlot) return false;
    return item.allowedClasses.includes(reqRace);
  });
}

export function getCollectQuestProgress(
  questItems: Record<string, number> | undefined,
  q: QuestDef
): { current: number; total: number } {
  if (!q.requiredQuestItems || q.requiredQuestItems.length === 0) {
    return { current: 0, total: q.goal };
  }
  let current = 0;
  let total = 0;
  for (const req of q.requiredQuestItems) {
    const owned = questItems?.[req.itemId] || 0;
    current += Math.min(req.count, owned);
    total += req.count;
  }
  return { current, total };
}

export function isCollectQuestComplete(
  questItems: Record<string, number> | undefined,
  q: QuestDef
): boolean {
  if (q.objectiveType !== 'collect_quest_item' || !q.requiredQuestItems?.length) return false;
  return q.requiredQuestItems.every((req) => (questItems?.[req.itemId] || 0) >= req.count);
}

export function doesMonsterMatchQuestDrop(
  mob: { templateId: string },
  zoneId: ZoneId,
  req: NonNullable<QuestDef['requiredQuestItems']>[number]
): boolean {
  if (req.dropFromTemplates && req.dropFromTemplates.length > 0) {
    return req.dropFromTemplates.includes(mob.templateId);
  }
  if (req.dropZones && req.dropZones.length > 0) {
    return req.dropZones.includes(zoneId);
  }
  return true;
}

export function isZoneMatchingQuest(zoneId: ZoneId, q: QuestDef): boolean {
  const label = (q.mapTierLabel || '').toLowerCase();
  if (q.objectiveType === 'clear_dungeon') {
    return zoneId.startsWith('dungeon') || zoneId.startsWith('lost_tower');
  }
  if (q.objectiveType === 'clear_event') {
    return zoneId === 'blood_castle' || zoneId === 'devil_square';
  }
  if (q.objectiveType === 'collect_quest_item' && q.requiredQuestItems) {
    return q.requiredQuestItems.some((r) => !r.dropZones || r.dropZones.includes(zoneId));
  }
  if (q.objectiveType === 'deliver_race_item') {
    if (zoneId === 'lorencia') return label.includes('lorencia');
    if (zoneId === 'noria') return label.includes('noria');
    if (zoneId === 'devias') return label.includes('devias');
    if (zoneId.startsWith('dungeon')) return label.includes('dungeon');
    if (zoneId.startsWith('lost_tower')) return label.includes('lost tower');
    if (zoneId === 'atlans') return label.includes('atlans');
    if (zoneId === 'tarkan') return label.includes('tarkan');
    return false;
  }
  return true;
}

export function isQuestTargetMonster(
  mob: { templateId: string; hp: number },
  zoneId: ZoneId,
  activeQuests: Record<string, number>,
  completedQuests: string[],
  inventory: EquipmentItem[],
  questItems?: Record<string, number>
): boolean {
  if (mob.hp <= 0) return false;
  for (const q of QUESTS) {
    const prog = activeQuests[q.id];
    if (prog === undefined || completedQuests.includes(q.id)) continue;

    if (q.objectiveType === 'kill_monsters' && prog < q.goal) {
      if (!q.targetTemplateIds || q.targetTemplateIds.includes(mob.templateId)) {
        return true;
      }
    } else if ((q.objectiveType === 'clear_dungeon' || q.objectiveType === 'clear_event') && prog < q.goal) {
      if (ZONES[zoneId].isDynamicDungeon && isZoneMatchingQuest(zoneId, q)) {
        return true;
      }
    } else if (q.objectiveType === 'deliver_race_item' && !findMatchingRaceQuestItem(inventory, q)) {
      if (isZoneMatchingQuest(zoneId, q)) {
        return true;
      }
    } else if (q.objectiveType === 'collect_quest_item' && q.requiredQuestItems) {
      const needsFromMob = q.requiredQuestItems.some(
        (req) => (questItems?.[req.itemId] || 0) < req.count && doesMonsterMatchQuestDrop(mob, zoneId, req)
      );
      if (needsFromMob) return true;
    }
  }
  return false;
}

export function isQuestTargetLoot(
  drop: LootDrop,
  activeQuests: Record<string, number>,
  completedQuests: string[],
  inventory: EquipmentItem[],
  questItems?: Record<string, number>
): boolean {
  if (drop.kind === 'quest_item' && drop.questItemId) {
    for (const q of QUESTS) {
      const prog = activeQuests[q.id];
      if (prog === undefined || completedQuests.includes(q.id)) continue;
      if (q.objectiveType === 'collect_quest_item' && q.requiredQuestItems) {
        if (
          q.requiredQuestItems.some(
            (r) => r.itemId === drop.questItemId && (questItems?.[r.itemId] || 0) < r.count
          )
        ) {
          return true;
        }
      }
    }
    return false;
  }
  if (drop.kind !== 'item' || !drop.item) return false;
  for (const q of QUESTS) {
    const prog = activeQuests[q.id];
    if (prog === undefined || completedQuests.includes(q.id)) continue;
    if (q.objectiveType === 'deliver_race_item' && !findMatchingRaceQuestItem(inventory, q)) {
      if (findMatchingRaceQuestItem([drop.item], q)) {
        return true;
      }
    }
  }
  return false;
}

export function isQuestTurnInNpc(
  npcId: string,
  activeQuests: Record<string, number>,
  completedQuests: string[],
  inventory: EquipmentItem[],
  questItems?: Record<string, number>
): boolean {
  for (const q of QUESTS) {
    if (q.npcId !== npcId) continue;
    const prog = activeQuests[q.id];
    if (prog === undefined || completedQuests.includes(q.id)) continue;
    const isReady =
      q.objectiveType === 'deliver_race_item'
        ? Boolean(findMatchingRaceQuestItem(inventory, q))
        : q.objectiveType === 'collect_quest_item'
        ? isCollectQuestComplete(questItems, q)
        : prog >= q.goal;
    if (isReady) return true;
  }
  return false;
}

export const QUESTS: QuestDef[] = [
  {
    id: 'q_lorencia_spiders',
    npcId: 'npc_lumen',
    npcName: 'Tabernero Lumen',
    title: 'Plaga en las Murallas',
    dialogue:
      'Las Arañas Gigantes y los Budge Dragons se acercan demasiado a las puertas de Lorencia. Despeja los campos exteriores y te recompensaré con una Caja de Kundun +1.',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['spider', 'budge_dragon'],
    goal: 8,
    minLevel: 1,
    mapTierLabel: 'Lorencia',
    targetZone: 'lorencia',
    rewards: {
      zen: 1500,
      xp: 220,
      jewels: { bless: 1 },
      potionsHp: 5,
      kundunBoxTier: 1,
    },
  },
  {
    id: 'q_lorencia_elf_armor',
    npcId: 'npc_lumen',
    npcName: 'Tabernero Lumen',
    title: 'Ofrenda de la Elfa (Lorencia)',
    dialogue:
      'Una exploradora Fairy Elf perdió una pieza de su armadura en las afueras. Consígueme una armadura o prenda exclusiva de Fairy Elf (ELF) y te entregaré una Caja de Kundun +1.',
    objectiveType: 'deliver_race_item',
    requiredRace: 'fe',
    requiredItemSlot: 'armor',
    goal: 1,
    minLevel: 5,
    mapTierLabel: 'Lorencia',
    targetZone: 'lorencia',
    rewards: {
      zen: 2600,
      xp: 550,
      jewels: { bless: 1 },
      kundunBoxTier: 1,
    },
  },
  {
    id: 'q_lumen_bulls',
    npcId: 'npc_lumen',
    npcName: 'Tabernero Lumen',
    title: 'Caza de Bull Fighters',
    dialogue:
      '¡Bienvenido a la taberna de Lorencia! Los Bull Fighters y Hounds están asustando a las caravanas. Elimina 10 de ellos y la primera ronda corre por mi cuenta.',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['bull_fighter', 'hound', 'lich'],
    goal: 10,
    minLevel: 5,
    mapTierLabel: 'Lorencia',
    targetZone: 'lorencia',
    rewards: {
      zen: 3500,
      xp: 650,
      jewels: { soul: 1 },
      potionsHp: 10,
    },
  },
  {
    id: 'q_marlon_honor',
    npcId: 'npc_marlon',
    npcName: 'Sabio Marlon',
    title: 'El Anillo de Honor (Dungeon)',
    dialogue:
      'Busco guerreros dignos del continente MU. Derrota monstruos en Dungeon (1–3), Lost Tower, Atlans o Tarkan hasta encontrar el Anillo de Honor y tráemelo para recibir tu recompensa y la Caja de Kundun +3.',
    objectiveType: 'collect_quest_item',
    requiredQuestItems: [
      {
        itemId: 'ring_of_honor',
        label: 'Anillo de Honor',
        count: 1,
        dropZones: [
          'dungeon1',
          'dungeon2',
          'dungeon3',
          'lost_tower1',
          'lost_tower2',
          'lost_tower3',
          'lost_tower4',
          'lost_tower5',
          'lost_tower6',
          'lost_tower7',
          'atlans',
          'tarkan',
        ],
        dropRate: 0.16,
        eliteDropRate: 0.4,
        hint: 'Cae en Dungeon 1–3, Lost Tower, Atlans o Tarkan',
      },
    ],
    goal: 1,
    minLevel: 26,
    mapTierLabel: 'Dungeon / Lost Tower',
    targetZone: 'dungeon1',
    rewards: {
      zen: 8000,
      xp: 1800,
      statPoints: 20,
      talentPoints: 2,
      jewels: { bless: 1, chaos: 1 },
      excellentItem: true,
      kundunBoxTier: 3,
    },
  },
  {
    id: 'q_devias_yetis',
    npcId: 'npc_devias_guard',
    npcName: 'Guardián de Devias',
    title: 'Corazón de Hielo',
    dialogue:
      'El frío eterno de Devias ha enfurecido a los Yetis y a la Reina de Hielo. Derrota 10 criaturas heladas para proteger el puesto avanzado y ganar una Caja de Kundun +2.',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['ice_yeti', 'ice_queen', 'hound'],
    goal: 10,
    minLevel: 15,
    mapTierLabel: 'Devias',
    targetZone: 'devias',
    rewards: {
      zen: 7500,
      xp: 2500,
      talentPoints: 1,
      jewels: { bless: 2, life: 1 },
      kundunBoxTier: 2,
    },
  },
  {
    id: 'q_devias_dw_gear',
    npcId: 'npc_devias_guard',
    npcName: 'Guardián de Devias',
    title: 'Tributo Arcano (Devias)',
    dialogue:
      'Los magos de la fortaleza necesitan reforzar sus defensas contra el hielo. Entrégame cualquier pieza de equipo de Dark Wizard (DW o compartida DW/MG) a cambio de una Caja de Kundun +2.',
    objectiveType: 'deliver_race_item',
    requiredRace: 'dw',
    goal: 1,
    minLevel: 18,
    mapTierLabel: 'Devias',
    targetZone: 'devias',
    rewards: {
      zen: 9200,
      xp: 3100,
      jewels: { soul: 1, life: 1 },
      kundunBoxTier: 2,
    },
  },
  {
    id: 'q_devin_archangel',
    npcId: 'npc_sevin',
    npcName: 'Sacerdota Devin',
    title: 'Prueba del Arcángel',
    dialogue:
      'Las fuerzas de Kundun asedian Blood Castle y Devil Square. Completa cualquiera de estos eventos dinámicos y recibirás bendiciones ancestrales junto a una Caja de Kundun +3.',
    objectiveType: 'clear_event',
    goal: 1,
    minLevel: 20,
    mapTierLabel: 'Dungeon / Evento',
    rewards: {
      zen: 12000,
      xp: 4000,
      talentPoints: 2,
      jewels: { chaos: 2, soul: 2 },
      excellentItem: true,
      kundunBoxTier: 3,
    },
  },
  {
    id: 'q_marlon_dk_armor',
    npcId: 'npc_marlon',
    npcName: 'Sabio Marlon',
    title: 'Acero del Caballero (Dungeon)',
    dialogue:
      'En las profundidades de Dungeon abundan reliquias de antiguos guerreros. Consigue una armadura exclusiva de Dark Knight (DK) y te otorgaré una Caja de Kundun +3.',
    objectiveType: 'deliver_race_item',
    requiredRace: 'dk',
    requiredItemSlot: 'armor',
    goal: 1,
    minLevel: 28,
    mapTierLabel: 'Dungeon',
    targetZone: 'dungeon1',
    rewards: {
      zen: 15000,
      xp: 6200,
      talentPoints: 1,
      jewels: { bless: 2, chaos: 1 },
      kundunBoxTier: 3,
    },
  },
  {
    id: 'q_devin_mg_gear',
    npcId: 'npc_sevin',
    npcName: 'Sacerdota Devin',
    title: 'Reliquia del Gladiador (Lost Tower)',
    dialogue:
      'Los demonios de Lost Tower custodian el legado de los Magic Gladiators. Tráeme cualquier equipo de Magic Gladiator (MG) y recibirás una Caja de Kundun +4.',
    objectiveType: 'deliver_race_item',
    requiredRace: 'mg',
    goal: 1,
    minLevel: 50,
    mapTierLabel: 'Lost Tower',
    targetZone: 'lost_tower1',
    rewards: {
      zen: 24000,
      xp: 12500,
      talentPoints: 2,
      jewels: { soul: 2, life: 2 },
      kundunBoxTier: 4,
    },
  },
  {
    id: 'q_marlon_dl_imperial',
    npcId: 'npc_marlon',
    npcName: 'Sabio Marlon',
    title: 'Sello del Señor Oscuro (Élite)',
    dialogue:
      'Solo los héroes más poderosos logran arrebatar reliquias imperiales en las cimas de Lost Tower. Entrégame cualquier pieza exclusiva de Dark Lord (DL) y obtendrás la máxima Caja de Kundun +5.',
    objectiveType: 'deliver_race_item',
    requiredRace: 'dl',
    goal: 1,
    minLevel: 75,
    mapTierLabel: 'Lost Tower Élite',
    targetZone: 'lost_tower5',
    rewards: {
      zen: 45000,
      xp: 26000,
      talentPoints: 3,
      jewels: { bless: 2, soul: 2, chaos: 2, life: 1 },
      kundunBoxTier: 5,
    },
  },
  {
    id: 'q_charlym3n_troll',
    npcId: 'npc_charlym3n',
    npcName: 'charlym3n',
    title: 'Desafío Troll: Smurfear Arañas (Nv.50+)',
    dialogue:
      '¿Nivel 50+ y te crees pro en MU Online? Yo soy invicto en TFT y en Dota, y jamás me corto el pelo. Demuestra tu humildad: ve a la pradera inicial de Lorencia y derrota 25 Arañas Gigantes Nv.2. ¡Sin llorar por el MMR!',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['spider'],
    goal: 25,
    minLevel: 50,
    mapTierLabel: 'Lorencia (Troll)',
    targetZone: 'lorencia',
    rewards: {
      zen: 7777,
      xp: 5555,
      talentPoints: 1,
      jewels: { bless: 1, chaos: 1 },
      kundunBoxTier: 3,
    },
  },
  {
    id: 'q_charlym3n_budge',
    npcId: 'npc_charlym3n',
    npcName: 'charlym3n',
    title: 'Domando Lagartijas (Troll)',
    dialogue:
      '¿Te crees dragón slayer? Jojojo. Sal a Lorencia y bájale los humos a 15 Budge Dragons mini. Prometo que no es nerf, es humildad.',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['budge_dragon'],
    goal: 15,
    minLevel: 10,
    mapTierLabel: 'Lorencia (Troll)',
    targetZone: 'lorencia',
    rewards: {
      zen: 2222,
      xp: 1200,
      potionsHp: 10,
      kundunBoxTier: 1,
    },
  },
  {
    id: 'q_charlym3n_worms',
    npcId: 'npc_charlym3n',
    npcName: 'charlym3n',
    title: 'Venganza de los Gusanos (Troll)',
    dialogue:
      'Hola viteh... dormir no da EXP. Ve a Devias y aplasta 20 Gusanos de Hielo antes de que te congelen las neuronas. Jojojo.',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['ice_worm'],
    goal: 20,
    minLevel: 25,
    mapTierLabel: 'Devias (Troll)',
    targetZone: 'devias',
    rewards: {
      zen: 4444,
      xp: 3333,
      jewels: { soul: 1 },
      potionsHp: 15,
      kundunBoxTier: 2,
    },
  },
  {
    id: 'q_charlym3n_larva',
    npcId: 'npc_charlym3n',
    npcName: 'charlym3n',
    title: 'Dieta de Larvas (Troll)',
    dialogue:
      'Hola viteh, me dio hambre esperando cola de Dota. Baja a Dungeon 1 y limpia 18 Larvas. ¡Si te mueres digo que fue lag del server!',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['larva'],
    goal: 18,
    minLevel: 35,
    mapTierLabel: 'Dungeon (Troll)',
    targetZone: 'dungeon1',
    rewards: {
      zen: 6666,
      xp: 4800,
      jewels: { chaos: 1 },
      kundunBoxTier: 2,
    },
  },
  {
    id: 'q_charlym3n_skeletons',
    npcId: 'npc_charlym3n',
    npcName: 'charlym3n',
    title: 'Club del Pelo Largo (Troll)',
    dialogue:
      'Esos Esqueletos de Dungeon se burlaron porque no me corto el pelo... ¡pero ellos ni tienen! Derrota 22 Skeletons y demuestra quién manda. Jojojo.',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['skeleton'],
    goal: 22,
    minLevel: 42,
    mapTierLabel: 'Dungeon (Troll)',
    targetZone: 'dungeon1',
    rewards: {
      zen: 8888,
      xp: 6400,
      jewels: { bless: 1 },
      kundunBoxTier: 3,
    },
  },
  {
    id: 'q_charlym3n_cows',
    npcId: 'npc_charlym3n',
    npcName: 'charlym3n',
    title: 'Asado en Lost Tower (Troll)',
    dialogue:
      'Dormir no da EXP y las Death Cows de Lost Tower 4 tampoco dan leche. Caza 20 Death Cows para el asado post-ranked. ¡Hola viteh!',
    objectiveType: 'kill_monsters',
    targetTemplateIds: ['death_cow'],
    goal: 20,
    minLevel: 75,
    mapTierLabel: 'Lost Tower (Troll)',
    targetZone: 'lost_tower4',
    rewards: {
      zen: 18888,
      xp: 14500,
      talentPoints: 1,
      jewels: { soul: 1, life: 1 },
      kundunBoxTier: 4,
    },
  },
  {
    id: 'q_master_part1',
    npcId: 'npc_sevin',
    npcName: 'Sacerdota Devin',
    title: 'Quest 400 (Parte 1/2): Certificado de Fuerza',
    dialogue:
      'Primera prueba del Apóstol Devin (3.ª Clase): reúne las 3 reliquias ancestrales de poder para demostrar tu fuerza y desbloquear la Parte 2.',
    objectiveType: 'collect_quest_item',
    requiredQuestItems: [
      {
        itemId: 'flame_dbk',
        label: 'Llama de Death Beam Knight',
        count: 1,
        dropZones: ['tarkan'],
        dropFromTemplates: ['death_beam_knight', 'beam_knight', 'zaikan'],
        dropRate: 0.3,
        eliteDropRate: 0.65,
        hint: 'Tarkan — Death Beam Knight / Beam Knight / Zaikan',
      },
      {
        itemId: 'horn_hell_maine',
        label: 'Cuerno de Hell Maine',
        count: 1,
        dropZones: ['lost_tower6', 'lost_tower7', 'tarkan'],
        dropFromTemplates: ['balrog', 'death_gorgon', 'tantalos'],
        dropRate: 0.3,
        eliteDropRate: 0.65,
        hint: 'Lost Tower 6–7 / Tarkan — Balrog / Death Gorgon / Tantalos',
      },
      {
        itemId: 'feather_phoenix',
        label: 'Pluma de Dark Phoenix',
        count: 1,
        dropZones: ['atlans'],
        dropFromTemplates: ['hydra', 'lizard_king', 'silver_valkyrie'],
        dropRate: 0.3,
        eliteDropRate: 0.65,
        hint: 'Atlans — Hydra / Lizard King / Silver Valkyrie',
      },
    ],
    goal: 3,
    minLevel: 380,
    mapTierLabel: 'Tarkan / Atlans / LT7',
    targetZone: 'tarkan',
    rewards: {
      zen: 25000,
      xp: 0,
      statPoints: 20,
      talentPoints: 2,
      jewels: { bless: 2, soul: 2 },
    },
  },
  {
    id: 'q_master_class',
    npcId: 'npc_sevin',
    npcName: 'Sacerdota Devin',
    title: 'Quest 400 (Parte 2/2): Barracas de Balgass y Oscuridad',
    dialogue:
      'Prueba final de la 3.ª Clase (Barracks of Balgass & Refugio de la Dark Elf): derrota 12 guardianes supremos (Death Beam Knight, Tantalos, Zaikan, Hydra o Balrog). Al entregar esta parte activarás tu Evolución Master, el Árbol Master y la EXP Master (x10).',
    objectiveType: 'kill_monsters',
    requiresQuestId: 'q_master_part1',
    targetTemplateIds: ['death_beam_knight', 'tantalos', 'zaikan', 'hydra', 'balrog'],
    goal: 12,
    minLevel: 400,
    mapTierLabel: 'Tarkan / Atlans / LT7',
    targetZone: 'tarkan',
    rewards: {
      zen: 50000,
      xp: 0,
      statPoints: 40,
      talentPoints: 5,
      masterPoints: 3,
      unlocksMaster: true,
      jewels: { bless: 3, soul: 3, chaos: 2, life: 2 },
    },
  },
];
