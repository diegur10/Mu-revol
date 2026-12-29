import {
  ActiveBuffEntry,
  BuffGlobeDef,
  CharacterState,
  CharacterStats,
  ClassId,
  DerivedStats,
  EquipmentItem,
  HelperConfig,
  SkillDef,
  TalentNode,
} from '../types/game';
import { createAbyssalBagItem, createJewelStackItem, getEffectiveItemStats, sortInventoryByCategory } from './world';
import { getMasterTreeNodes, hasClassMasterTree, hasUnlockedMasterTree } from './elfMasterTree';

export const RESET_STAT_POINTS = 800;

export const DEFAULT_HELPER_CONFIG: HelperConfig = {
  autoPickup: true,
  pickZen: true,
  pickPotions: true,
  pickJewels: true,
  pickNormalItems: true,
  pickExcellentItems: true,
  pickKundunBoxes: true,
  pickBags: true,
  pickBloodFragments: true,
  autoPotions: true,
};

export interface ClassMeta {
  id: ClassId;
  name: string;
  evolutions: [string, string, string];
  role: string;
  description: string;
  portraitUrl: string;
  accentColor: string;
  subclasses: { id: string; name: string; bonusDesc: string }[];
  baseStats: CharacterStats;
  pointsPerLevel: number;
  baseHp: number;
  baseMp: number;
  hpPerLv: number;
  mpPerLv: number;
  hpPerVit: number;
  mpPerEne: number;
  armorTints: { name: string; hex: string }[];
  hairTints: { name: string; hex: string }[];
  starterWeapon: EquipmentItem;
  starterArmor: EquipmentItem;
  starterHelm: EquipmentItem;
}

export const CLASS_META: Record<ClassId, ClassMeta> = {
  dk: {
    id: 'dk',
    name: 'Dark Knight',
    evolutions: ['Dark Knight', 'Blade Knight', 'Blade Master'],
    role: 'Guerrero Cuerpo a Cuerpo · Tanque / Combo',
    description:
      'Maestro de las espadas y armaduras Dragón. Domina el combate cercano con Twisting Slash, Death Stab y el legendario grito de Vitalidad.',
    portraitUrl: '/assets/aistudio/file_00000000f81c81f5a1b2cdfa3f0b8a78_2768a02a.png',
    accentColor: '#e04f3d',
    subclasses: [
      { id: 'Berserker', name: 'Berserker Carmesí', bonusDesc: '+12% Daño Físico y +5% Prob. Crítico' },
      { id: 'Bastión', name: 'Bastión de Lorencia', bonusDesc: '+18% Defensa y +15% Vida Máxima' },
      { id: 'Espadachín', name: 'Maestro de Combo', bonusDesc: '+15% Vel. Ataque y +25% EXP de Habilidad' },
    ],
    baseStats: { str: 28, agi: 20, vit: 25, ene: 10, cmd: 0 },
    pointsPerLevel: 5,
    baseHp: 110,
    baseMp: 20,
    hpPerLv: 2,
    mpPerLv: 0.5,
    hpPerVit: 3,
    mpPerEne: 1,
    armorTints: [
      { name: 'Dragón Carmesí', hex: '#b82e24' },
      { name: 'Acero Oscuro', hex: '#495466' },
      { name: 'Fénix Dorado', hex: '#c88a22' },
    ],
    hairTints: [
      { name: 'Negro Obsidiana', hex: '#26232b' },
      { name: 'Plata de Batalla', hex: '#bfc7d6' },
      { name: 'Rojo Sangre', hex: '#9e2626' },
    ],
    starterWeapon: {
      id: 'starter_dk_blade',
      name: 'Espada Corta de Lorencia',
      slot: 'weapon',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dk', 'mg'],
      minDmg: 10,
      maxDmg: 16,
      attackSpeed: 10,
      excellentOpts: [],
      iconColor: '#cfd8e3',
    },
    starterArmor: {
      id: 'starter_dk_armor',
      name: 'Peto de Cuero Reforzado',
      slot: 'armor',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dk'],
      defense: 12,
      excellentOpts: [],
      iconColor: '#9b4238',
    },
    starterHelm: {
      id: 'starter_dk_helm',
      name: 'Yelmo de Cuero',
      slot: 'helm',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dk'],
      defense: 6,
      excellentOpts: [],
      iconColor: '#8d3e34',
    },
  },

  dw: {
    id: 'dw',
    name: 'Dark Wizard',
    evolutions: ['Dark Wizard', 'Soul Master', 'Grand Master'],
    role: 'Mago Arcano · Daño en Área / Escudo',
    description:
      'Invocador de espíritus oscuros y tormentas de hielo. Limpia habitaciones enteras de mazmorras con Evil Spirit y se protege con Soul Barrier.',
    portraitUrl: '/assets/aistudio/file_00000000cf5481f5a31a92337dd91076_e43a3ffe.png',
    accentColor: '#4e8df5',
    subclasses: [
      { id: 'Archimago', name: 'Archimago del Vacío', bonusDesc: '+14% Daño Mágico y +8% Daño Excelente' },
      { id: 'Criomante', name: 'Señor de Devias', bonusDesc: '+15% Reducción Enfriamiento y Ralentización' },
      { id: 'Guardián', name: 'Guardián de Mana', bonusDesc: '+25% Maná Máximo y +10% Absorción SD' },
    ],
    baseStats: { str: 18, agi: 18, vit: 15, ene: 30, cmd: 0 },
    pointsPerLevel: 5,
    baseHp: 60,
    baseMp: 60,
    hpPerLv: 1,
    mpPerLv: 2,
    hpPerVit: 2,
    mpPerEne: 2,
    armorTints: [
      { name: 'Zafiro Legendario', hex: '#2852a8' },
      { name: 'Púrpura Alma', hex: '#6334a8' },
      { name: 'Blanco Grand Soul', hex: '#7f9bc4' },
    ],
    hairTints: [
      { name: 'Ceniza Arcana', hex: '#9ca8ba' },
      { name: 'Azul Medianoche', hex: '#293e6b' },
      { name: 'Blanco Puro', hex: '#e5ebf5' },
    ],
    starterWeapon: {
      id: 'starter_dw_staff',
      name: 'Báculo de Aprendiz',
      slot: 'weapon',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dw', 'mg'],
      minDmg: 6,
      maxDmg: 10,
      wizDmg: 14,
      attackSpeed: 8,
      excellentOpts: [],
      iconColor: '#6aa4f8',
    },
    starterArmor: {
      id: 'starter_dw_armor',
      name: 'Túnica de Pad',
      slot: 'armor',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dw'],
      defense: 8,
      excellentOpts: [],
      iconColor: '#3658a6',
    },
    starterHelm: {
      id: 'starter_dw_helm',
      name: 'Capucha de Pad',
      slot: 'helm',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dw'],
      defense: 4,
      excellentOpts: [],
      iconColor: '#2d498c',
    },
  },

  fe: {
    id: 'fe',
    name: 'Fairy Elf',
    evolutions: ['Fairy Elf', 'Muse Elf', 'High Elf'],
    role: 'Arquera Ágil · Buffs y Daño a Distancia',
    description:
      'Guardiana de Noria con agilidad sobrenatural. Dispara abanicos de flechas con Triple Shot, congela enemigos y potencia su poder con auras élficas.',
    portraitUrl: '/assets/aistudio/file_00000000cf2081f5a81f1053c958221a_e27b6b00.png',
    accentColor: '#38c98a',
    subclasses: [
      { id: 'Tiradora', name: 'Tiradora de Noria', bonusDesc: '+15% Vel. Ataque y +8% Prob. Crítico' },
      { id: 'Oráculo', name: 'Elfa de Energía', bonusDesc: '+20% Potencia de Auras y Curación' },
      { id: 'Cazadora', name: 'Cazadora de Sombras', bonusDesc: '+10% Daño Doble y +10% Velocidad Movimiento' },
    ],
    baseStats: { str: 22, agi: 25, vit: 20, ene: 15, cmd: 0 },
    pointsPerLevel: 5,
    baseHp: 80,
    baseMp: 30,
    hpPerLv: 1,
    mpPerLv: 1.5,
    hpPerVit: 2,
    mpPerEne: 1.5,
    armorTints: [
      { name: 'Esmeralda Noria', hex: '#268a5c' },
      { name: 'Plata Divina', hex: '#73b3a8' },
      { name: 'Oro Guardián', hex: '#b3953c' },
    ],
    hairTints: [
      { name: 'Castaño Bosque', hex: '#7a452d' },
      { name: 'Rubio Dorado', hex: '#d9b552' },
      { name: 'Verde Místico', hex: '#48b884' },
    ],
    starterWeapon: {
      id: 'starter_fe_bow',
      name: 'Arco Corto de Noria',
      slot: 'weapon',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['fe'],
      minDmg: 11,
      maxDmg: 17,
      attackSpeed: 14,
      excellentOpts: [],
      iconColor: '#e8c458',
    },
    starterArmor: {
      id: 'starter_fe_armor',
      name: 'Cota de Vid',
      slot: 'armor',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['fe'],
      defense: 10,
      excellentOpts: [],
      iconColor: '#2c8a5e',
    },
    starterHelm: {
      id: 'starter_fe_helm',
      name: 'Tiara de Vid',
      slot: 'helm',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['fe'],
      defense: 5,
      excellentOpts: [],
      iconColor: '#56c294',
    },
  },

  mg: {
    id: 'mg',
    name: 'Magic Gladiator',
    evolutions: ['Magic Gladiator', 'Duel Master', 'Grand Duel Master'],
    role: 'Híbrido Guerrero & Mago · Desbloqueo Nv.120 · +7 Puntos/Nivel',
    description:
      'Clase desbloqueable al Nivel 120. Híbrido entre Dark Knight y Dark Wizard (no usa yelmo): sube Fuerza para dominar espadas y Power Slash, o Energía para hechizos arcanos devastadores.',
    portraitUrl: '/src/assets/images/class_magic_gladiator_pixel_1796622540125.jpg',
    accentColor: '#a855f7',
    subclasses: [
      { id: 'Espada', name: 'Gladiador de Fuerza', bonusDesc: '+15% Daño Físico y +10% Robo de Vida' },
      { id: 'Hechicero', name: 'Gladiador de Energía', bonusDesc: '+15% Daño Mágico y -12% Costo Maná' },
      { id: 'Duelista', name: 'Maestro Dual', bonusDesc: '+8% Daño Doble y +12% Vel. Ataque' },
    ],
    baseStats: { str: 26, agi: 26, vit: 26, ene: 26, cmd: 0 },
    pointsPerLevel: 7,
    baseHp: 110,
    baseMp: 60,
    hpPerLv: 1.5,
    mpPerLv: 1.5,
    hpPerVit: 2.5,
    mpPerEne: 1.5,
    armorTints: [
      { name: 'Tormenta Púrpura', hex: '#6c35a6' },
      { name: 'Huracán Oscuro', hex: '#413269' },
      { name: 'Volcán Rubí', hex: '#942950' },
    ],
    hairTints: [
      { name: 'Castaño Rebelde', hex: '#63402f' },
      { name: 'Violeta Rúnico', hex: '#9561d9' },
      { name: 'Negro Carbón', hex: '#1e1c24' },
    ],
    starterWeapon: {
      id: 'starter_mg_sword',
      name: 'Hoja Rúnica Inicial',
      slot: 'weapon',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['mg', 'dk'],
      minDmg: 13,
      maxDmg: 20,
      wizDmg: 11,
      attackSpeed: 12,
      excellentOpts: [],
      iconColor: '#a974f5',
    },
    starterArmor: {
      id: 'starter_mg_armor',
      name: 'Armadura Storm Crow',
      slot: 'armor',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['mg'],
      defense: 11,
      excellentOpts: [],
      iconColor: '#69399c',
    },
    starterHelm: undefined as unknown as EquipmentItem,
  },

  dl: {
    id: 'dl',
    name: 'Dark Lord',
    evolutions: ['Dark Lord', 'Lord Emperor', 'Dark Emperor'],
    role: 'Comandante · Cuervo & Caballo · Desbloqueo Nv.150 · +7 Puntos/Nivel',
    description:
      'Clase desbloqueable al Nivel 150. Emperador con atributo exclusivo Comando: combate montado en su Caballo Oscuro (velocidad, defensa y Earthshake) junto a su Cuervo Oscuro atacante.',
    portraitUrl: '/src/assets/images/class_dark_lord_pixel_1796622540509.jpg',
    accentColor: '#eab308',
    subclasses: [
      { id: 'Emperador', name: 'Señor del Cetro', bonusDesc: '+14% Daño de Fuego y +8% Daño Crítico' },
      { id: 'Cetrero', name: 'Maestro del Cuervo', bonusDesc: '+45% Daño y Vel. del Cuervo Oscuro' },
      { id: 'Jinete', name: 'Jinete Oscuro', bonusDesc: '+15% Defensa, +15% HP y Área Earthshake' },
    ],
    baseStats: { str: 26, agi: 20, vit: 20, ene: 15, cmd: 25 },
    pointsPerLevel: 7,
    baseHp: 90,
    baseMp: 40,
    hpPerLv: 1.5,
    mpPerLv: 1.5,
    hpPerVit: 2.2,
    mpPerEne: 1.5,
    armorTints: [
      { name: 'Soberano Negro', hex: '#28252b' },
      { name: 'Oro Imperial', hex: '#b58622' },
      { name: 'Púrpura Real', hex: '#542663' },
    ],
    hairTints: [
      { name: 'Oro Real', hex: '#d4af37' },
      { name: 'Negro Real', hex: '#1c1921' },
      { name: 'Plata Antigua', hex: '#adb5c2' },
    ],
    starterWeapon: {
      id: 'starter_dl_scepter',
      name: 'Cetro de Batalla',
      slot: 'weapon',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dl'],
      minDmg: 12,
      maxDmg: 19,
      attackSpeed: 10,
      excellentOpts: [],
      iconColor: '#e6b83c',
    },
    starterArmor: {
      id: 'starter_dl_armor',
      name: 'Cota Dark Master',
      slot: 'armor',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dl'],
      defense: 11,
      excellentOpts: [],
      iconColor: '#36313b',
    },
    starterHelm: {
      id: 'starter_dl_helm',
      name: 'Corona Dark Master',
      slot: 'helm',
      level: 0,
      rarity: 'normal',
      allowedClasses: ['dl'],
      defense: 6,
      excellentOpts: [],
      iconColor: '#c99c28',
    },
  },
};

export const SKILLS_BY_CLASS: Record<ClassId, SkillDef[]> = {
  dk: [
    {
      id: 'dk_cyclone',
      classId: 'dk',
      name: 'Cyclone',
      description: 'Tajo veloz frontal que corta enemigos cercanos y rompe su guardia.',
      type: 'melee_arc',
      basePower: 1.25,
      manaCost: 6,
      agCost: 4,
      cooldownMs: 420,
      range: 85,
      color: '#ff6b4a',
      secondaryColor: '#ffd280',
      unlockLevel: 1,
      effectType: 'armor_break',
      masteryPerks: [
        { rank: 3, label: 'Alcance +15% y rompe armadura por 3s' },
        { rank: 6, label: 'Costo de AG -35% y +15% Daño' },
        { rank: 10, label: 'Prob. 25% de golpe doble instantáneo' },
      ],
    },
    {
      id: 'dk_twisting',
      classId: 'dk',
      name: 'Twisting Slash',
      description: 'El icónico giro de espada en 360° de Dark Knight que golpea a todos alrededor.',
      type: 'aoe_self',
      basePower: 2.9,
      manaCost: 10,
      agCost: 8,
      cooldownMs: 650,
      range: 95,
      aoeRadius: 105,
      color: '#ff483b',
      secondaryColor: '#ffe07d',
      unlockLevel: 1,
      masteryPerks: [
        { rank: 3, label: 'Radio de giro +20px' },
        { rank: 6, label: 'Enfriamiento -20% y chispas ígneas' },
        { rank: 10, label: 'Cada enemigo golpeado restaura 2% HP' },
      ],
    },
    {
      id: 'dk_rageful',
      classId: 'dk',
      name: 'Rageful Blow',
      description: 'Impacta el suelo con furia sísmica enviando una onda destructiva.',
      type: 'nova',
      basePower: 8.7,
      manaCost: 16,
      agCost: 12,
      cooldownMs: 1400,
      range: 130,
      aoeRadius: 135,
      color: '#f59e0b',
      secondaryColor: '#ef4444',
      unlockLevel: 10,
      effectType: 'burn',
      masteryPerks: [
        { rank: 3, label: 'Quema el suelo infligiendo daño continuo' },
        { rank: 6, label: '+25% Probabilidad Crítica en impacto' },
        { rank: 10, label: 'Doble onda expansiva sísmica' },
      ],
    },
  ],

  dw: [
    {
      id: 'dw_energy_ball',
      classId: 'dw',
      name: 'Energy Ball',
      description: 'Orbe rápido de energía pura sin casi costo de maná.',
      type: 'projectile',
      basePower: 1.15,
      manaCost: 4,
      agCost: 2,
      cooldownMs: 360,
      range: 270,
      projectileCount: 1,
      color: '#60a5fa',
      secondaryColor: '#e0f2fe',
      unlockLevel: 1,
      masteryPerks: [
        { rank: 3, label: 'Velocidad de proyectil +30%' },
        { rank: 6, label: 'Dispara 2 orbes gemelos' },
        { rank: 10, label: 'Recupera 4 MP al impactar' },
      ],
    },
    {
      id: 'dw_evil_spirit',
      classId: 'dw',
      name: 'Evil Spirit',
      description: 'El clásico enjambre de espíritus oscuros de MU que azota toda la zona.',
      type: 'aoe_self',
      basePower: 1.4,
      manaCost: 14,
      agCost: 6,
      cooldownMs: 560,
      range: 190,
      aoeRadius: 190,
      color: '#6366f1',
      secondaryColor: '#c084fc',
      unlockLevel: 1,
      masteryPerks: [
        { rank: 3, label: 'Radio del enjambre +35px' },
        { rank: 6, label: 'Espíritus golpean un pulso extra' },
        { rank: 10, label: 'Costo de maná -30% y +20% Daño' },
      ],
    },
    {
      id: 'dw_ice_storm',
      classId: 'dw',
      name: 'Ice Storm',
      description: 'Tormenta glacial que congela a los monstruos en el área afectada.',
      type: 'nova',
      basePower: 1.7,
      manaCost: 18,
      agCost: 10,
      cooldownMs: 1350,
      range: 220,
      aoeRadius: 145,
      color: '#38bdf8',
      secondaryColor: '#bae6fd',
      unlockLevel: 12,
      effectType: 'freeze',
      masteryPerks: [
        { rank: 3, label: 'Congela enemigos por 2.5s' },
        { rank: 6, label: '+25% Daño a objetivos congelados' },
        { rank: 10, label: 'Radio glacial +40px' },
      ],
    },
  ],

  fe: [
    {
      id: 'fe_triple_shot',
      classId: 'fe',
      name: 'Triple Shot',
      description: 'Dispara múltiples flechas encantadas en abanico a gran velocidad.',
      type: 'projectile',
      basePower: 1.05,
      manaCost: 7,
      agCost: 4,
      cooldownMs: 400,
      range: 290,
      projectileCount: 3,
      color: '#4ade80',
      secondaryColor: '#fef08a',
      unlockLevel: 1,
      masteryPerks: [
        { rank: 3, label: 'Pasa a 4 flechas en abanico' },
        { rank: 6, label: 'Pasa a 5 flechas (Penta Shot!)' },
        { rank: 10, label: 'Flechas perforan +1 objetivo' },
      ],
    },
    {
      id: 'fe_ice_arrow',
      classId: 'fe',
      name: 'Ice Arrow',
      description: 'Flecha criogénica de alto impacto que inmoviliza al objetivo.',
      type: 'projectile',
      basePower: 8.75,
      manaCost: 12,
      agCost: 8,
      cooldownMs: 880,
      range: 310,
      projectileCount: 1,
      color: '#22d3ee',
      secondaryColor: '#e0f2fe',
      unlockLevel: 8,
      effectType: 'freeze',
      masteryPerks: [
        { rank: 3, label: 'Congela por 2.5s al impactar' },
        { rank: 6, label: '+25% Probabilidad Crítica' },
        { rank: 10, label: 'Estalla en esquirlas de hielo' },
      ],
    },
    {
      id: 'fe_penetration',
      classId: 'fe',
      name: 'Penetration',
      description: 'Flecha con auto-apuntado al enemigo más cercano que atraviesa paredes, objetos y a todos los enemigos agrupados en su línea.',
      type: 'projectile',
      basePower: 8.75,
      manaCost: 14,
      agCost: 9,
      cooldownMs: 820,
      range: 340,
      projectileCount: 1,
      color: '#facc15',
      secondaryColor: '#34d399',
      unlockLevel: 20,
      effectType: 'armor_break',
      masteryPerks: [
        { rank: 3, label: 'Atraviesa paredes y a todos los enemigos juntos' },
        { rank: 6, label: 'Ignora 30% de defensa enemiga' },
        { rank: 10, label: 'Dispara una segunda flecha perforante' },
      ],
    },
    {
      id: 'fe_greater_dmg',
      classId: 'fe',
      name: 'Greater Damage & Heal',
      description: 'Bendición de Noria: restaura vida al instante y aumenta Ataque y Defensa.',
      type: 'buff',
      basePower: 1.0,
      manaCost: 20,
      agCost: 10,
      cooldownMs: 7000,
      range: 0,
      color: '#34d399',
      secondaryColor: '#fef08a',
      unlockLevel: 1,
      effectType: 'buff_atk',
      masteryPerks: [
        { rank: 3, label: 'Cura 30% HP al instante' },
        { rank: 6, label: 'Bono de ataque +12% adicional' },
        { rank: 10, label: '+15% Velocidad de ataque durante 15s' },
      ],
    },
  ],

  mg: [
    {
      id: 'mg_power_slash',
      classId: 'mg',
      name: 'Power Slash',
      description: 'Habilidad insignia del MG (Escala con Fuerza/Espada): lanza ondas cortantes múltiples.',
      type: 'projectile',
      basePower: 1.35,
      manaCost: 9,
      agCost: 5,
      cooldownMs: 450,
      range: 240,
      projectileCount: 3,
      color: '#c084fc',
      secondaryColor: '#60a5fa',
      unlockLevel: 1,
      masteryPerks: [
        { rank: 3, label: 'Ondas más anchas (+25% radio)' },
        { rank: 6, label: 'Lanza 4 ondas simultáneas' },
        { rank: 10, label: '+20% Daño Híbrido (STR+ENE)' },
      ],
    },
    {
      id: 'mg_flame_strike',
      classId: 'mg',
      name: 'Flame Strike',
      description: 'Fulgor ígneo híbrido (Escala con STR o ENE según tu build): incinera enemigos cercanos.',
      type: 'aoe_self',
      basePower: 1.6,
      manaCost: 15,
      agCost: 9,
      cooldownMs: 680,
      range: 120,
      aoeRadius: 130,
      color: '#f97316',
      secondaryColor: '#a855f7',
      unlockLevel: 1,
      effectType: 'burn',
      masteryPerks: [
        { rank: 3, label: 'Radio +25px y quemadura' },
        { rank: 6, label: 'Cada golpe reduce cooldown 0.1s' },
        { rank: 10, label: 'Explosión doble rúnica' },
      ],
    },
    {
      id: 'mg_evil_spirit',
      classId: 'mg',
      name: 'Evil Spirit (MG)',
      description: 'Hechizo rúnico (Escala con Energía/Báculo): invoca espíritus oscuros en gran área.',
      type: 'aoe_self',
      basePower: 1.4,
      manaCost: 14,
      agCost: 7,
      cooldownMs: 560,
      range: 190,
      aoeRadius: 190,
      color: '#9333ea',
      secondaryColor: '#f472b6',
      unlockLevel: 10,
      masteryPerks: [
        { rank: 3, label: 'Radio +30px' },
        { rank: 6, label: 'Costo de maná -30%' },
        { rank: 10, label: '+25% Prob. Daño Crítico' },
      ],
    },
    {
      id: 'mg_blood_aura',
      classId: 'mg',
      name: 'Runic Overdrive',
      description: 'Sobrecarga rúnica que eleva velocidad de ataque y probabilidad de daño doble.',
      type: 'buff',
      basePower: 1.0,
      manaCost: 22,
      agCost: 14,
      cooldownMs: 8500,
      range: 0,
      color: '#a855f7',
      secondaryColor: '#f43f5e',
      unlockLevel: 1,
      effectType: 'buff_crit',
      masteryPerks: [
        { rank: 3, label: '+10% Daño Doble durante 12s' },
        { rank: 6, label: '+20 Vel. Ataque adicional' },
        { rank: 10, label: 'Regenera AG y MP en combate' },
      ],
    },
  ],

  dl: [
    {
      id: 'dl_force_wave',
      classId: 'dl',
      name: 'Force Wave',
      description: 'Onda de choque imperial lanzada desde el cetro del Dark Lord.',
      type: 'projectile',
      basePower: 1.3,
      manaCost: 7,
      agCost: 4,
      cooldownMs: 420,
      range: 240,
      projectileCount: 1,
      color: '#eab308',
      secondaryColor: '#fef08a',
      unlockLevel: 1,
      masteryPerks: [
        { rank: 3, label: 'Atraviesa 2 enemigos' },
        { rank: 6, label: 'Dispara 2 ondas cruzadas' },
        { rank: 10, label: 'El Cuervo ataca al objetivo marcado' },
      ],
    },
    {
      id: 'dl_fire_burst',
      classId: 'dl',
      name: 'Fire Burst',
      description: 'Cadenas de fuego oscuro que estallan sobre el objetivo y cercanos.',
      type: 'nova',
      basePower: 1.65,
      manaCost: 14,
      agCost: 8,
      cooldownMs: 650,
      range: 220,
      aoeRadius: 120,
      color: '#f59e0b',
      secondaryColor: '#dc2626',
      unlockLevel: 1,
      effectType: 'burn',
      masteryPerks: [
        { rank: 3, label: 'Radio de explosión +25px' },
        { rank: 6, label: 'Quemadura imperial por 4s' },
        { rank: 10, label: '+25% Daño Excelente' },
      ],
    },
    {
      id: 'dl_earthshake',
      classId: 'dl',
      name: 'Earthshake',
      description: 'Pisada sísmica del Caballo Oscuro que lanza por los aires a la horda.',
      type: 'aoe_self',
      basePower: 1.8,
      manaCost: 18,
      agCost: 12,
      cooldownMs: 1200,
      range: 140,
      aoeRadius: 155,
      color: '#d97706',
      secondaryColor: '#78350f',
      unlockLevel: 10,
      effectType: 'armor_break',
      masteryPerks: [
        { rank: 3, label: 'Ralentiza y rompe armadura' },
        { rank: 6, label: 'Radio sísmico +35px' },
        { rank: 10, label: 'Enfriamiento -25%' },
      ],
    },
    {
      id: 'dl_crit_aura',
      classId: 'dl',
      name: 'Critical Damage Aura',
      description: 'Aura real que dispara la probabilidad crítica y potencia al Cuervo Oscuro.',
      type: 'buff',
      basePower: 1.0,
      manaCost: 24,
      agCost: 14,
      cooldownMs: 8500,
      range: 0,
      color: '#eab308',
      secondaryColor: '#f8fafc',
      unlockLevel: 1,
      effectType: 'buff_crit',
      masteryPerks: [
        { rank: 3, label: '+12% Prob. Crítica adicional' },
        { rank: 6, label: 'Cuervo golpea 2x más rápido' },
        { rank: 10, label: '+20% Daño Crítico total' },
      ],
    },
  ],
};

export const SPECIAL_ABILITY_SKILL: SkillDef = {
  id: 'special_aura',
  classId: 'dk',
  name: 'Aura Dorada',
  description:
    'Habilidad Especial (16 Bits): Activa el Aura Flameante (+25% Daño, +20 Vel. Ataque, +12% Crítico por 30s), libera un Golpe Fuerte y dispara Proyectiles Dorados.',
  type: 'buff',
  basePower: 2.15,
  manaCost: 24,
  agCost: 16,
  cooldownMs: 12000,
  range: 240,
  aoeRadius: 145,
  projectileCount: 3,
  color: '#facc15',
  secondaryColor: '#f97316',
  unlockLevel: 1,
  effectType: 'buff_atk',
  masteryPerks: [
    { rank: 3, label: 'Golpe Fuerte +25% radio' },
    { rank: 6, label: 'Dispara 3 Proyectiles Ígneos' },
    { rank: 10, label: 'Aura Dorada otorga +25% Daño' },
  ],
};

// 3 Buff / Utility Globes beside ATACAR per class
export const BUFF_GLOBES_BY_CLASS: Record<ClassId, BuffGlobeDef[]> = {
  dw: [
    {
      id: 'dw_soul_barrier',
      classId: 'dw',
      name: 'Mana Shield',
      shortLabel: 'Mana Shield',
      description: 'Escudo mágico que dura 30s: absorbe 35% del daño recibido, +25% Defensa y +12% Magia.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8000,
      manaCost: 25,
      color: '#38bdf8',
      secondaryColor: '#818cf8',
      unlockLevel: 1,
    },
    {
      id: 'dw_teleport',
      classId: 'dw',
      name: 'Teleport',
      shortLabel: 'Teleport',
      description: 'Teletransporte arcano instantáneo hacia adelante atravesando el campo de batalla.',
      kind: 'teleport',
      durationMs: 0,
      cooldownMs: 2500,
      manaCost: 14,
      color: '#60a5fa',
      secondaryColor: '#e0f2fe',
      unlockLevel: 1,
    },
    {
      id: 'dw_evasion_aura',
      classId: 'dw',
      name: 'Aura de Evasión',
      shortLabel: 'Evasión 70%',
      description: 'Aura arcana de 30s que aumenta en +70% la probabilidad de esquivar ataques enemigos.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8000,
      manaCost: 24,
      color: '#34d399',
      secondaryColor: '#a7f3d0',
      unlockLevel: 1,
    },
  ],
  dk: [
    {
      id: 'dk_fortitude',
      classId: 'dk',
      name: 'Aura Inner',
      shortLabel: 'Inner Aura',
      description: 'Buff de 30s (Swell Life): aumenta el HP Máximo en +15% y escala con tu Energía (+1% cada 12 ENE).',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8000,
      manaCost: 22,
      color: '#ef4444',
      secondaryColor: '#fde047',
      unlockLevel: 1,
    },
    {
      id: 'dk_swift_rush',
      classId: 'dk',
      name: 'Prisa de Guerra',
      shortLabel: 'Vel. +45%',
      description: 'Buff de 30s que aumenta en +45% la Velocidad de Movimiento y +12 Vel. de Ataque.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8000,
      manaCost: 18,
      color: '#38bdf8',
      secondaryColor: '#bae6fd',
      unlockLevel: 1,
    },
    {
      id: 'dk_hook_pull',
      classId: 'dk',
      name: 'Gancho Férreo',
      shortLabel: 'Gancho',
      description: 'Lanza una cadena con gancho que atrapa a los mobs en rango (270px) y los atrae hacia tu posición.',
      kind: 'hook_pull',
      durationMs: 0,
      cooldownMs: 4000,
      manaCost: 16,
      color: '#f59e0b',
      secondaryColor: '#e2e8f0',
      unlockLevel: 1,
    },
  ],
  fe: [
    {
      id: 'fe_greater_dmg',
      classId: 'fe',
      name: 'Bendición Élfica',
      shortLabel: 'Bendición',
      description: 'Cura HP al instante y otorga +22% Ataque y +18% Defensa durante 30s.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8000,
      manaCost: 20,
      color: '#34d399',
      secondaryColor: '#fef08a',
      unlockLevel: 1,
    },
    {
      id: 'fe_evasion_step',
      classId: 'fe',
      name: 'Velo Élfico',
      shortLabel: 'Velo Evasión',
      description: 'Aura de agilidad de 30s: +50% Probabilidad de Esquivar y +15% Vel. Movimiento.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8000,
      manaCost: 20,
      color: '#2dd4bf',
      secondaryColor: '#ccfbf1',
      unlockLevel: 1,
    },
    {
      id: 'special_aura',
      classId: 'fe',
      name: 'Aura Dorada',
      shortLabel: 'Aura Dorada',
      description: 'Aura flameante por 30s (+25% Daño, +20 Vel. Ataque, +12% Crítico) + Golpe Fuerte.',
      kind: 'special_aura',
      durationMs: 30000,
      cooldownMs: 12000,
      manaCost: 24,
      color: '#facc15',
      secondaryColor: '#f97316',
      unlockLevel: 1,
    },
  ],
  mg: [
    {
      id: 'mg_blood_aura',
      classId: 'mg',
      name: 'Runic Overdrive',
      shortLabel: 'Overdrive',
      description: 'Sobrecarga rúnica de 30s: +10% Daño Doble y +18 Vel. Ataque.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8500,
      manaCost: 22,
      color: '#a855f7',
      secondaryColor: '#f43f5e',
      unlockLevel: 1,
    },
    {
      id: 'mg_runic_ward',
      classId: 'mg',
      name: 'Escudo Rúnico',
      shortLabel: 'Esc. Rúnico',
      description: 'Barrera mágica-marcial de 30s: +25% Defensa y +40% Evasión.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8500,
      manaCost: 22,
      color: '#38bdf8',
      secondaryColor: '#c084fc',
      unlockLevel: 1,
    },
    {
      id: 'special_aura',
      classId: 'mg',
      name: 'Aura Dorada',
      shortLabel: 'Aura Dorada',
      description: 'Aura flameante por 30s (+25% Daño, +20 Vel. Ataque, +12% Crítico) + Golpe Fuerte.',
      kind: 'special_aura',
      durationMs: 30000,
      cooldownMs: 12000,
      manaCost: 24,
      color: '#facc15',
      secondaryColor: '#f97316',
      unlockLevel: 1,
    },
  ],
  dl: [
    {
      id: 'dl_crit_aura',
      classId: 'dl',
      name: 'Aura Crítica',
      shortLabel: 'Aura Crítica',
      description: 'Aura imperial de 30s: +18% Crítico y +25% Daño del Cuervo Oscuro.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8500,
      manaCost: 24,
      color: '#eab308',
      secondaryColor: '#f8fafc',
      unlockLevel: 1,
    },
    {
      id: 'dl_imperial_guard',
      classId: 'dl',
      name: 'Égida Real',
      shortLabel: 'Égida Real',
      description: 'Protección imperial de 30s: +28% Defensa y +40% Evasión.',
      kind: 'buff',
      durationMs: 30000,
      cooldownMs: 8500,
      manaCost: 22,
      color: '#38bdf8',
      secondaryColor: '#fde047',
      unlockLevel: 1,
    },
    {
      id: 'special_aura',
      classId: 'dl',
      name: 'Aura Dorada',
      shortLabel: 'Aura Dorada',
      description: 'Aura flameante por 30s (+25% Daño, +20 Vel. Ataque, +12% Crítico) + Golpe Fuerte.',
      kind: 'special_aura',
      durationMs: 30000,
      cooldownMs: 12000,
      manaCost: 24,
      color: '#facc15',
      secondaryColor: '#f97316',
      unlockLevel: 1,
    },
  ],
};

// Deep 3-branch Talent Trees (15 nodes per class: 3 branches x 5 tiers)
export const TALENT_TREES: Record<ClassId, TalentNode[]> = {
  dk: [
    // Branch 0: Furia Carmesí (DMG/Crit)
    {
      id: 'dk_f1',
      classId: 'dk',
      branch: 0,
      tier: 0,
      name: 'Filo Brutal',
      description: '+6% Daño Físico por rango.',
      maxRanks: 5,
      statEffects: { dmgPct: 6 },
    },
    {
      id: 'dk_f2',
      classId: 'dk',
      branch: 0,
      tier: 1,
      name: 'Frenesí de Batalla',
      description: '+4% Probabilidad Crítica por rango.',
      maxRanks: 3,
      requires: 'dk_f1',
      statEffects: { critChance: 4 },
    },
    {
      id: 'dk_f3',
      classId: 'dk',
      branch: 0,
      tier: 2,
      name: 'Sed de Sangre',
      description: '+3% Robo de Vida por rango en cada golpe.',
      maxRanks: 3,
      requires: 'dk_f2',
      statEffects: { lifeStealPct: 3 },
    },
    {
      id: 'dk_f4',
      classId: 'dk',
      branch: 0,
      tier: 3,
      name: 'Impacto Excelente',
      description: '+5% Probabilidad de Daño Excelente por rango.',
      maxRanks: 3,
      requires: 'dk_f3',
      statEffects: { excChance: 5 },
    },
    {
      id: 'dk_f5',
      classId: 'dk',
      branch: 0,
      tier: 4,
      name: 'Alma del Dragón Negro',
      description: 'Keystone: +12% Daño Doble y +20% Daño Físico.',
      maxRanks: 1,
      requires: 'dk_f4',
      isKeystone: true,
      statEffects: { doubleDmgChance: 12, dmgPct: 20 },
    },
    // Branch 1: Bastión (HP/DEF/Reflect)
    {
      id: 'dk_b1',
      classId: 'dk',
      branch: 1,
      tier: 0,
      name: 'Coraza de Acero',
      description: '+7% Defensa total por rango.',
      maxRanks: 5,
      statEffects: { defPct: 7 },
    },
    {
      id: 'dk_b2',
      classId: 'dk',
      branch: 1,
      tier: 1,
      name: 'Vitalidad Titánica',
      description: '+8% Vida Máxima por rango.',
      maxRanks: 3,
      requires: 'dk_b1',
      statEffects: { hpPct: 8 },
    },
    {
      id: 'dk_b3',
      classId: 'dk',
      branch: 1,
      tier: 2,
      name: 'Escudo de Espinas',
      description: 'Refleja +6% del daño recibido por rango.',
      maxRanks: 3,
      requires: 'dk_b2',
      statEffects: { reflectPct: 6 },
    },
    {
      id: 'dk_b4',
      classId: 'dk',
      branch: 1,
      tier: 3,
      name: 'Paso Inquebrantable',
      description: '+6% Velocidad de movimiento y +8% Defensa.',
      maxRanks: 3,
      requires: 'dk_b3',
      statEffects: { moveSpeedPct: 6, defPct: 8 },
    },
    {
      id: 'dk_b5',
      classId: 'dk',
      branch: 1,
      tier: 4,
      name: 'Inmortal de Lorencia',
      description: 'Keystone: +30% Vida Máxima, +20% Defensa y +10% Reflejo.',
      maxRanks: 1,
      requires: 'dk_b4',
      isKeystone: true,
      statEffects: { hpPct: 30, defPct: 20, reflectPct: 10 },
    },
    // Branch 2: Maestría de Combo (Speed/Cooldown/Skill XP)
    {
      id: 'dk_m1',
      classId: 'dk',
      branch: 2,
      tier: 0,
      name: 'Empuñadura Ligera',
      description: '+6 Velocidad de Ataque por rango.',
      maxRanks: 5,
      statEffects: { atkSpeed: 6 },
    },
    {
      id: 'dk_m2',
      classId: 'dk',
      branch: 2,
      tier: 1,
      name: 'Flujo de Combo',
      description: '-6% Enfriamiento de habilidades por rango.',
      maxRanks: 3,
      requires: 'dk_m1',
      statEffects: { cooldownPct: 6 },
    },
    {
      id: 'dk_m3',
      classId: 'dk',
      branch: 2,
      tier: 2,
      name: 'Entrenamiento Constante',
      description: '+20% Ganancia de EXP de Maestría de Habilidades.',
      maxRanks: 3,
      requires: 'dk_m2',
      statEffects: { skillMasteryGainPct: 20 },
    },
    {
      id: 'dk_m4',
      classId: 'dk',
      branch: 2,
      tier: 3,
      name: 'Eficiencia Marcial',
      description: '-8% Costo de Maná y +5% Prob. Daño Doble.',
      maxRanks: 3,
      requires: 'dk_m3',
      statEffects: { manaCostPct: 8, doubleDmgChance: 5 },
    },
    {
      id: 'dk_m5',
      classId: 'dk',
      branch: 2,
      tier: 4,
      name: 'Gran Maestro de la Espada',
      description: 'Keystone: +25 Vel. Ataque, -18% Enfriamiento y +40% Maestría.',
      maxRanks: 1,
      requires: 'dk_m4',
      isKeystone: true,
      statEffects: { atkSpeed: 25, cooldownPct: 18, skillMasteryGainPct: 40 },
    },
  ],

  dw: [
    {
      id: 'dw_a1',
      classId: 'dw',
      branch: 0,
      tier: 0,
      name: 'Poderío Arcano',
      description: '+7% Daño Mágico (Wizardry) por rango.',
      maxRanks: 5,
      statEffects: { wizPct: 7 },
    },
    {
      id: 'dw_a2',
      classId: 'dw',
      branch: 0,
      tier: 1,
      name: 'Rayo Excelente',
      description: '+4% Prob. Daño Excelente por rango.',
      maxRanks: 3,
      requires: 'dw_a1',
      statEffects: { excChance: 4 },
    },
    {
      id: 'dw_a3',
      classId: 'dw',
      branch: 0,
      tier: 2,
      name: 'Conjuro Doble',
      description: '+4% Probabilidad de Daño Doble por rango.',
      maxRanks: 3,
      requires: 'dw_a2',
      statEffects: { doubleDmgChance: 4 },
    },
    {
      id: 'dw_a4',
      classId: 'dw',
      branch: 0,
      tier: 3,
      name: 'Concentración Crítica',
      description: '+5% Prob. Crítica y +6% Daño Mágico.',
      maxRanks: 3,
      requires: 'dw_a3',
      statEffects: { critChance: 5, wizPct: 6 },
    },
    {
      id: 'dw_a5',
      classId: 'dw',
      branch: 0,
      tier: 4,
      name: 'Avatar de Kundun',
      description: 'Keystone: +25% Daño Mágico y +12% Daño Excelente.',
      maxRanks: 1,
      requires: 'dw_a4',
      isKeystone: true,
      statEffects: { wizPct: 25, excChance: 12 },
    },
    // Branch 1: Escarcha y Tiempo
    {
      id: 'dw_c1',
      classId: 'dw',
      branch: 1,
      tier: 0,
      name: 'Mente Acelerada',
      description: '-5% Enfriamiento de hechizos por rango.',
      maxRanks: 5,
      statEffects: { cooldownPct: 5 },
    },
    {
      id: 'dw_c2',
      classId: 'dw',
      branch: 1,
      tier: 1,
      name: 'Celeridad de Casteo',
      description: '+7 Velocidad de Ataque por rango.',
      maxRanks: 3,
      requires: 'dw_c1',
      statEffects: { atkSpeed: 7 },
    },
    {
      id: 'dw_c3',
      classId: 'dw',
      branch: 1,
      tier: 2,
      name: 'Erudito de Atlans',
      description: '+20% Ganancia de EXP de Maestría por rango.',
      maxRanks: 3,
      requires: 'dw_c2',
      statEffects: { skillMasteryGainPct: 20 },
    },
    {
      id: 'dw_c4',
      classId: 'dw',
      branch: 1,
      tier: 3,
      name: 'Pasos Etéreos',
      description: '+7% Velocidad de Movimiento y -6% Enfriamiento.',
      maxRanks: 3,
      requires: 'dw_c3',
      statEffects: { moveSpeedPct: 7, cooldownPct: 6 },
    },
    {
      id: 'dw_c5',
      classId: 'dw',
      branch: 1,
      tier: 4,
      name: 'Tormenta Eterna',
      description: 'Keystone: -20% Enfriamiento, +20 Vel. Ataque y +35% Maestría.',
      maxRanks: 1,
      requires: 'dw_c4',
      isKeystone: true,
      statEffects: { cooldownPct: 20, atkSpeed: 20, skillMasteryGainPct: 35 },
    },
    // Branch 2: Barrera de Alma
    {
      id: 'dw_s1',
      classId: 'dw',
      branch: 2,
      tier: 0,
      name: 'Fuente de Maná',
      description: '+8% Maná Máximo por rango.',
      maxRanks: 5,
      statEffects: { mpPct: 8 },
    },
    {
      id: 'dw_s2',
      classId: 'dw',
      branch: 2,
      tier: 1,
      name: 'Ahorro Rúnico',
      description: '-8% Costo de Maná por rango.',
      maxRanks: 3,
      requires: 'dw_s1',
      statEffects: { manaCostPct: 8 },
    },
    {
      id: 'dw_s3',
      classId: 'dw',
      branch: 2,
      tier: 2,
      name: 'Armadura Grand Soul',
      description: '+8% Defensa y +6% Vida Máxima por rango.',
      maxRanks: 3,
      requires: 'dw_s2',
      statEffects: { defPct: 8, hpPct: 6 },
    },
    {
      id: 'dw_s4',
      classId: 'dw',
      branch: 2,
      tier: 3,
      name: 'Drenaje Espiritual',
      description: '+3% Robo de Vida mágico por rango.',
      maxRanks: 3,
      requires: 'dw_s3',
      statEffects: { lifeStealPct: 3 },
    },
    {
      id: 'dw_s5',
      classId: 'dw',
      branch: 2,
      tier: 4,
      name: 'Maestro de Almas Inmortal',
      description: 'Keystone: +35% Maná, +25% Defensa y -20% Costo Maná.',
      maxRanks: 1,
      requires: 'dw_s4',
      isKeystone: true,
      statEffects: { mpPct: 35, defPct: 25, manaCostPct: 20 },
    },
  ],

  fe: [
    {
      id: 'fe_t1',
      classId: 'fe',
      branch: 0,
      tier: 0,
      name: 'Ojo de Halcón',
      description: '+6% Daño de Arco y +3% Crítico por rango.',
      maxRanks: 5,
      statEffects: { dmgPct: 6, critChance: 3 },
    },
    {
      id: 'fe_t2',
      classId: 'fe',
      branch: 0,
      tier: 1,
      name: 'Cuerda Rápida',
      description: '+8 Velocidad de Ataque por rango.',
      maxRanks: 3,
      requires: 'fe_t1',
      statEffects: { atkSpeed: 8 },
    },
    {
      id: 'fe_t3',
      classId: 'fe',
      branch: 0,
      tier: 2,
      name: 'Flecha Doble',
      description: '+5% Daño Doble por rango.',
      maxRanks: 3,
      requires: 'fe_t2',
      statEffects: { doubleDmgChance: 5 },
    },
    {
      id: 'fe_t4',
      classId: 'fe',
      branch: 0,
      tier: 3,
      name: 'Punta Divina',
      description: '+5% Prob. Excelente y +6% Daño por rango.',
      maxRanks: 3,
      requires: 'fe_t3',
      statEffects: { excChance: 5, dmgPct: 6 },
    },
    {
      id: 'fe_t5',
      classId: 'fe',
      branch: 0,
      tier: 4,
      name: 'Reina de la Precisión',
      description: 'Keystone: +25% Daño, +15% Crítico y +25 Vel. Ataque.',
      maxRanks: 1,
      requires: 'fe_t4',
      isKeystone: true,
      statEffects: { dmgPct: 25, critChance: 15, atkSpeed: 25 },
    },
    // Branch 1: Gracia de Noria (Agilidad/Evasión/Movilidad)
    {
      id: 'fe_g1',
      classId: 'fe',
      branch: 1,
      tier: 0,
      name: 'Brisa de Noria',
      description: '+5% Velocidad de Movimiento y +5% Defensa por rango.',
      maxRanks: 5,
      statEffects: { moveSpeedPct: 5, defPct: 5 },
    },
    {
      id: 'fe_g2',
      classId: 'fe',
      branch: 1,
      tier: 1,
      name: 'Danza Élfica',
      description: '-6% Enfriamiento de habilidades por rango.',
      maxRanks: 3,
      requires: 'fe_g1',
      statEffects: { cooldownPct: 6 },
    },
    {
      id: 'fe_g3',
      classId: 'fe',
      branch: 1,
      tier: 2,
      name: 'Savia Vital',
      description: '+3% Robo de Vida por rango.',
      maxRanks: 3,
      requires: 'fe_g2',
      statEffects: { lifeStealPct: 3 },
    },
    {
      id: 'fe_g4',
      classId: 'fe',
      branch: 1,
      tier: 3,
      name: 'Armadura Guardiana',
      description: '+10% Vida Máxima y +8% Defensa por rango.',
      maxRanks: 3,
      requires: 'fe_g3',
      statEffects: { hpPct: 10, defPct: 8 },
    },
    {
      id: 'fe_g5',
      classId: 'fe',
      branch: 1,
      tier: 4,
      name: 'Espíritu del Bosque',
      description: 'Keystone: +25% Movimiento, +25% Defensa y -15% Enfriamiento.',
      maxRanks: 1,
      requires: 'fe_g4',
      isKeystone: true,
      statEffects: { moveSpeedPct: 25, defPct: 25, cooldownPct: 15 },
    },
    // Branch 2: Oráculo (Energía/Maestría)
    {
      id: 'fe_o1',
      classId: 'fe',
      branch: 2,
      tier: 0,
      name: 'Sabiduría Antigua',
      description: '+8% Maná Máximo y -5% Costo Maná por rango.',
      maxRanks: 5,
      statEffects: { mpPct: 8, manaCostPct: 5 },
    },
    {
      id: 'fe_o2',
      classId: 'fe',
      branch: 2,
      tier: 1,
      name: 'Práctica Constante',
      description: '+22% EXP de Maestría de Habilidades por rango.',
      maxRanks: 3,
      requires: 'fe_o1',
      statEffects: { skillMasteryGainPct: 22 },
    },
    {
      id: 'fe_o3',
      classId: 'fe',
      branch: 2,
      tier: 2,
      name: 'Flecha Encantada',
      description: '+8% Daño Mágico/Elemental por rango.',
      maxRanks: 3,
      requires: 'fe_o2',
      statEffects: { wizPct: 8 },
    },
    {
      id: 'fe_o4',
      classId: 'fe',
      branch: 2,
      tier: 3,
      name: 'Bendición Sagrada',
      description: '+8% Vida Máxima y +5% Daño Excelente.',
      maxRanks: 3,
      requires: 'fe_o3',
      statEffects: { hpPct: 8, excChance: 5 },
    },
    {
      id: 'fe_o5',
      classId: 'fe',
      branch: 2,
      tier: 4,
      name: 'Alta Sacerdotisa',
      description: 'Keystone: +45% Maestría, -20% Costo Maná y +15% Daño.',
      maxRanks: 1,
      requires: 'fe_o4',
      isKeystone: true,
      statEffects: { skillMasteryGainPct: 45, manaCostPct: 20, dmgPct: 15 },
    },
  ],

  mg: [
    {
      id: 'mg_s1',
      classId: 'mg',
      branch: 0,
      tier: 0,
      name: 'Poder de Fuerza',
      description: '+6% Daño Físico por rango.',
      maxRanks: 5,
      statEffects: { dmgPct: 6 },
    },
    {
      id: 'mg_s2',
      classId: 'mg',
      branch: 0,
      tier: 1,
      name: 'Corte Veloz',
      description: '+7 Velocidad de Ataque por rango.',
      maxRanks: 3,
      requires: 'mg_s1',
      statEffects: { atkSpeed: 7 },
    },
    {
      id: 'mg_s3',
      classId: 'mg',
      branch: 0,
      tier: 2,
      name: 'Furia Vampírica',
      description: '+3% Robo de Vida por rango.',
      maxRanks: 3,
      requires: 'mg_s2',
      statEffects: { lifeStealPct: 3 },
    },
    {
      id: 'mg_s4',
      classId: 'mg',
      branch: 0,
      tier: 3,
      name: 'Ejecución Crítica',
      description: '+5% Prob. Crítica y +6% Daño Físico.',
      maxRanks: 3,
      requires: 'mg_s3',
      statEffects: { critChance: 5, dmgPct: 6 },
    },
    {
      id: 'mg_s5',
      classId: 'mg',
      branch: 0,
      tier: 4,
      name: 'Señor de la Espada Rúnica',
      description: 'Keystone: +25% Daño Físico y +12% Daño Doble.',
      maxRanks: 1,
      requires: 'mg_s4',
      isKeystone: true,
      statEffects: { dmgPct: 25, doubleDmgChance: 12 },
    },
    // Branch 1: Hechicería Storm
    {
      id: 'mg_e1',
      classId: 'mg',
      branch: 1,
      tier: 0,
      name: 'Energía Storm',
      description: '+7% Daño Mágico por rango.',
      maxRanks: 5,
      statEffects: { wizPct: 7 },
    },
    {
      id: 'mg_e2',
      classId: 'mg',
      branch: 1,
      tier: 1,
      name: 'Tormenta Sostenida',
      description: '-6% Costo Maná y -5% Enfriamiento por rango.',
      maxRanks: 3,
      requires: 'mg_e1',
      statEffects: { manaCostPct: 6, cooldownPct: 5 },
    },
    {
      id: 'mg_e3',
      classId: 'mg',
      branch: 1,
      tier: 2,
      name: 'Descarga Excelente',
      description: '+5% Prob. Daño Excelente por rango.',
      maxRanks: 3,
      requires: 'mg_e2',
      statEffects: { excChance: 5 },
    },
    {
      id: 'mg_e4',
      classId: 'mg',
      branch: 1,
      tier: 3,
      name: 'Maestría Híbrida',
      description: '+20% EXP de Maestría y +8% Maná Máximo.',
      maxRanks: 3,
      requires: 'mg_e3',
      statEffects: { skillMasteryGainPct: 20, mpPct: 8 },
    },
    {
      id: 'mg_e5',
      classId: 'mg',
      branch: 1,
      tier: 4,
      name: 'Huracán Arcano',
      description: 'Keystone: +25% Daño Mágico, -15% Enfriamiento y +10% Excelente.',
      maxRanks: 1,
      requires: 'mg_e4',
      isKeystone: true,
      statEffects: { wizPct: 25, cooldownPct: 15, excChance: 10 },
    },
    // Branch 2: Supervivencia sin Yelmo
    {
      id: 'mg_v1',
      classId: 'mg',
      branch: 2,
      tier: 0,
      name: 'Piel de Huracán',
      description: '+7% Defensa por rango (compensa no llevar yelmo).',
      maxRanks: 5,
      statEffects: { defPct: 7 },
    },
    {
      id: 'mg_v2',
      classId: 'mg',
      branch: 2,
      tier: 1,
      name: 'Cuerpo Templado',
      description: '+8% Vida Máxima por rango.',
      maxRanks: 3,
      requires: 'mg_v1',
      statEffects: { hpPct: 8 },
    },
    {
      id: 'mg_v3',
      classId: 'mg',
      branch: 2,
      tier: 2,
      name: 'Reflejo Oscuro',
      description: '+6% Reflejo de Daño por rango.',
      maxRanks: 3,
      requires: 'mg_v2',
      statEffects: { reflectPct: 6 },
    },
    {
      id: 'mg_v4',
      classId: 'mg',
      branch: 2,
      tier: 3,
      name: 'Sprint de Duelo',
      description: '+6% Velocidad Movimiento y +5% Daño Doble.',
      maxRanks: 3,
      requires: 'mg_v3',
      statEffects: { moveSpeedPct: 6, doubleDmgChance: 5 },
    },
    {
      id: 'mg_v5',
      classId: 'mg',
      branch: 2,
      tier: 4,
      name: 'Maestro de Duelos',
      description: 'Keystone: +25% Vida, +25% Defensa y +15% Daño Total.',
      maxRanks: 1,
      requires: 'mg_v4',
      isKeystone: true,
      statEffects: { hpPct: 25, defPct: 25, dmgPct: 15 },
    },
  ],

  dl: [
    {
      id: 'dl_c1',
      classId: 'dl',
      branch: 0,
      tier: 0,
      name: 'Autoridad Imperial',
      description: '+6% Daño de Cetro por rango.',
      maxRanks: 5,
      statEffects: { dmgPct: 6 },
    },
    {
      id: 'dl_c2',
      classId: 'dl',
      branch: 0,
      tier: 1,
      name: 'Golpe Real',
      description: '+4% Prob. Crítica por rango.',
      maxRanks: 3,
      requires: 'dl_c1',
      statEffects: { critChance: 4 },
    },
    {
      id: 'dl_c3',
      classId: 'dl',
      branch: 0,
      tier: 2,
      name: 'Fuego Excelente',
      description: '+5% Daño Excelente por rango.',
      maxRanks: 3,
      requires: 'dl_c2',
      statEffects: { excChance: 5 },
    },
    {
      id: 'dl_c4',
      classId: 'dl',
      branch: 0,
      tier: 3,
      name: 'Sentencia Doble',
      description: '+5% Daño Doble y +6% Daño.',
      maxRanks: 3,
      requires: 'dl_c3',
      statEffects: { doubleDmgChance: 5, dmgPct: 6 },
    },
    {
      id: 'dl_c5',
      classId: 'dl',
      branch: 0,
      tier: 4,
      name: 'Emperador del Fuego',
      description: 'Keystone: +25% Daño, +15% Crítico y +10% Daño Doble.',
      maxRanks: 1,
      requires: 'dl_c4',
      isKeystone: true,
      statEffects: { dmgPct: 25, critChance: 15, doubleDmgChance: 10 },
    },
    // Branch 1: Cuervo Oscuro (Pet/Comando)
    {
      id: 'dl_r1',
      classId: 'dl',
      branch: 1,
      tier: 0,
      name: 'Garras del Cuervo',
      description: '+15% Daño del Cuervo Oscuro por rango.',
      maxRanks: 5,
      statEffects: { ravenDmgPct: 15 },
    },
    {
      id: 'dl_r2',
      classId: 'dl',
      branch: 1,
      tier: 1,
      name: 'Vuelo Rasante',
      description: '+7 Velocidad de Ataque por rango.',
      maxRanks: 3,
      requires: 'dl_r1',
      statEffects: { atkSpeed: 7 },
    },
    {
      id: 'dl_r3',
      classId: 'dl',
      branch: 1,
      tier: 2,
      name: 'Disciplina de Comando',
      description: '+22% Ganancia de EXP de Maestría por rango.',
      maxRanks: 3,
      requires: 'dl_r2',
      statEffects: { skillMasteryGainPct: 22 },
    },
    {
      id: 'dl_r4',
      classId: 'dl',
      branch: 1,
      tier: 3,
      name: 'Cuervo Vampírico',
      description: '+3% Robo de Vida y +25% Daño del Cuervo.',
      maxRanks: 3,
      requires: 'dl_r3',
      statEffects: { lifeStealPct: 3, ravenDmgPct: 25 },
    },
    {
      id: 'dl_r5',
      classId: 'dl',
      branch: 1,
      tier: 4,
      name: 'Bandada de Sombras',
      description: 'Keystone: +100% Daño del Cuervo Oscuro y -18% Enfriamiento.',
      maxRanks: 1,
      requires: 'dl_r4',
      isKeystone: true,
      statEffects: { ravenDmgPct: 100, cooldownPct: 18 },
    },
    // Branch 2: Caballo Oscuro (Defensa/Capa)
    {
      id: 'dl_h1',
      classId: 'dl',
      branch: 2,
      tier: 0,
      name: 'Montura Blindada',
      description: '+8% Defensa por rango.',
      maxRanks: 5,
      statEffects: { defPct: 8 },
    },
    {
      id: 'dl_h2',
      classId: 'dl',
      branch: 2,
      tier: 1,
      name: 'Galope Imparable',
      description: '+6% Velocidad Movimiento y +6% Vida Máxima.',
      maxRanks: 3,
      requires: 'dl_h1',
      statEffects: { moveSpeedPct: 6, hpPct: 6 },
    },
    {
      id: 'dl_h3',
      classId: 'dl',
      branch: 2,
      tier: 2,
      name: 'Capa Real',
      description: '-8% Costo de Maná y +6% Reflejo de Daño.',
      maxRanks: 3,
      requires: 'dl_h2',
      statEffects: { manaCostPct: 8, reflectPct: 6 },
    },
    {
      id: 'dl_h4',
      classId: 'dl',
      branch: 2,
      tier: 3,
      name: 'Estampida',
      description: '+10% Vida Máxima y -5% Enfriamiento.',
      maxRanks: 3,
      requires: 'dl_h3',
      statEffects: { hpPct: 10, cooldownPct: 5 },
    },
    {
      id: 'dl_h5',
      classId: 'dl',
      branch: 2,
      tier: 4,
      name: 'Caballero del Apocalipsis',
      description: 'Keystone: +30% Vida, +30% Defensa y +20% Movimiento.',
      maxRanks: 1,
      requires: 'dl_h4',
      isKeystone: true,
      statEffects: { hpPct: 30, defPct: 30, moveSpeedPct: 20 },
    },
  ],
};

export const TALENT_BRANCH_NAMES: Record<ClassId, [string, string, string]> = {
  dk: ['Furia Carmesí', 'Bastión de Acero', 'Maestría Combo'],
  dw: ['Poder Arcano', 'Tormenta Glacial', 'Barrera de Alma'],
  fe: ['Tiradora Letal', 'Gracia de Noria', 'Oráculo Élfico'],
  mg: ['Espada Rúnica', 'Hechicería Storm', 'Duelo Imparable'],
  dl: ['Cetro Imperial', 'Cuervo Oscuro', 'Caballo Oscuro'],
};

export function xpRequiredForLevel(level: number): number {
  return Math.floor((100 + level * level * 14 + level * 45) * 2);
}

export function createNewCharacter(
  name: string,
  classId: ClassId,
  subclassSpec: string,
  armorTint: string,
  hairTint: string
): CharacterState {
  const meta = CLASS_META[classId];
  const skills = SKILLS_BY_CLASS[classId];
  const skillProgress: CharacterState['skillProgress'] = {};
  for (const sk of skills) {
    skillProgress[sk.id] = { rank: 1, uses: 0, xp: 0, xpToNext: 25 };
  }

  const equipped: CharacterState['equipped'] = {
    weapon: { ...meta.starterWeapon },
    armor: { ...meta.starterArmor },
    abyssal: createAbyssalBagItem(),
  };
  if (meta.starterHelm) {
    equipped.helm = { ...meta.starterHelm };
  }
  if (classId === 'dl') {
    equipped.pet = {
      id: `starter_dl_raven_${Date.now()}`,
      name: 'Cuervo Oscuro (Nv.1)',
      slot: 'pet',
      level: 1,
      rarity: 'normal',
      allowedClasses: ['dl'],
      ravenDmgBonus: 18,
      attackSpeed: 4,
      excellentOpts: ['Escala con Comando (CMD)'],
      iconColor: '#3f3f46',
    };
    equipped.horse = {
      id: `starter_dl_horse_${Date.now()}`,
      name: 'Caballo Oscuro (Nv.1)',
      slot: 'horse',
      level: 1,
      rarity: 'normal',
      allowedClasses: ['dl'],
      defense: 14,
      hpBonus: 55,
      damageAbsorbPct: 12,
      attackSpeed: 5,
      excellentOpts: ['+22% Velocidad · +Earthshake'],
      iconColor: '#52525b',
    };
  }

  const starterColor = meta.starterArmor.iconColor;
  const starterInventory: CharacterState['inventory'] = [
    {
      id: `starter_${classId}_gloves`,
      name: `Guantes de ${meta.name.split(' ')[0]}`,
      slot: 'gloves',
      level: 0,
      rarity: 'normal',
      allowedClasses: [classId],
      defense: 6,
      attackSpeed: 3,
      excellentOpts: [],
      iconColor: starterColor,
    },
    {
      id: `starter_${classId}_boots`,
      name: `Grebas de ${meta.name.split(' ')[0]}`,
      slot: 'boots',
      level: 0,
      rarity: 'normal',
      allowedClasses: [classId],
      defense: 7,
      hpBonus: 15,
      excellentOpts: [],
      iconColor: starterColor,
    },
    createJewelStackItem('bless', 2),
    createJewelStackItem('soul', 2),
    createJewelStackItem('chaos', 1),
    createJewelStackItem('life', 1),
  ];

  const char: CharacterState = {
    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || meta.name,
    classId,
    evolutionTier: 0,
    subclassSpec,
    level: 1,
    resets: 0,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    statPoints: 10,
    talentPoints: 2,
    stats: { ...meta.baseStats },
    hp: 999,
    mp: 999,
    ag: 100,
    sd: 200,
    zen: 5000,
    potions: { hp: 15, mp: 15, antidote: 5 },
    jewels: { bless: 2, soul: 2, chaos: 1, life: 1 },
    equipped,
    inventory: sortInventoryByCategory(starterInventory),
    skillProgress,
    talents: {},
    appearance: {
      armorTint,
      hairTint,
      auraStyle: classId === 'dk' ? 'crimson' : classId === 'dw' ? 'arcane' : classId === 'fe' ? 'emerald' : classId === 'dl' ? 'shadow' : 'classic',
    },
    kills: 0,
    dungeonsCleared: 0,
    activeQuests: {},
    completedQuests: [],
    pkLevel: 0,
    pkClearKills: 0,
    bloodMaterials: {
      scrollArchangel: 0,
      bloodBone: 0,
      invisibilityCloak: 0,
      devilEye: 0,
      devilKey: 0,
      devilInvitation: 0,
    },
    helperConfig: { ...DEFAULT_HELPER_CONFIG },
    lastSafeZoneId: 'lorencia',
    createdAt: Date.now(),
  };

  const derived = computeDerivedStats(char);
  char.hp = derived.maxHp;
  char.mp = derived.maxMp;
  char.ag = derived.maxAg;
  char.sd = derived.maxSd;
  return char;
}

export const PK_LABELS: Record<0 | 1 | 2 | 3, string> = {
  0: 'Normal',
  1: 'Murder',
  2: 'Asesino',
  3: 'Asesino Serial',
};

export function getPkKillsNeeded(_pkLevel: 1 | 2 | 3, _playerLevel = 1): number {
  return 50;
}

export function computeDerivedStats(
  char: CharacterState,
  activeBuffInput?: Record<string, ActiveBuffEntry> | { id: string; until: number } | null
): DerivedStats {
  const meta = CLASS_META[char.classId];
  const { str, agi, vit, ene, cmd } = char.stats;

  // Talent sums
  let dmgPct = 0;
  let wizPct = 0;
  let defPct = 0;
  let hpPct = 0;
  let mpPct = 0;
  let critChance = 5;
  let excChance = 2;
  let doubleDmgChance = 0;
  let atkSpeedBonus = 0;
  let cooldownPct = 0;
  let manaCostPct = 0;
  let skillMasteryGainPct = 0;
  let lifeStealPct = 0;
  let reflectPct = 0;
  let dmgDecreasePct = 0;
  let defSuccessRatePct = 0;
  let zenHuntBonusPct = 0;
  let lifeOnKillCount = 0;
  let manaOnKillCount = 0;
  let moveSpeedPct = 0;
  let ravenDmgPct = 0;
  let ignoreDefChance = 0;
  let dodgeChancePct = 0;
  let manaShieldAbsorbPct = 0;

  const nodes = TALENT_TREES[char.classId];
  for (const node of nodes) {
    const rank = char.talents[node.id] || 0;
    if (rank <= 0) continue;
    const fx = node.statEffects;
    if (fx.dmgPct) dmgPct += fx.dmgPct * rank;
    if (fx.wizPct) wizPct += fx.wizPct * rank;
    if (fx.defPct) defPct += fx.defPct * rank;
    if (fx.hpPct) hpPct += fx.hpPct * rank;
    if (fx.mpPct) mpPct += fx.mpPct * rank;
    if (fx.critChance) critChance += fx.critChance * rank;
    if (fx.excChance) excChance += fx.excChance * rank;
    if (fx.doubleDmgChance) doubleDmgChance += fx.doubleDmgChance * rank;
    if (fx.atkSpeed) atkSpeedBonus += fx.atkSpeed * rank;
    if (fx.cooldownPct) cooldownPct += fx.cooldownPct * rank;
    if (fx.manaCostPct) manaCostPct += fx.manaCostPct * rank;
    if (fx.skillMasteryGainPct) skillMasteryGainPct += fx.skillMasteryGainPct * rank;
    if (fx.lifeStealPct) lifeStealPct += fx.lifeStealPct * rank;
    if (fx.reflectPct) reflectPct += fx.reflectPct * rank;
    if (fx.moveSpeedPct) moveSpeedPct += fx.moveSpeedPct * rank;
    if (fx.ravenDmgPct) ravenDmgPct += fx.ravenDmgPct * rank;
  }

  // Master Skill Tree bonuses (ELF, DK, DW — unlocked after Quest 400)
  if (hasClassMasterTree(char.classId) && hasUnlockedMasterTree(char) && char.masterTalents) {
    for (const mNode of getMasterTreeNodes(char.classId)) {
      const mRank = char.masterTalents[mNode.id] || 0;
      if (mRank <= 0) continue;
      const fx = mNode.statEffects;
      if (fx.dmgPct) dmgPct += fx.dmgPct * mRank;
      if (fx.wizPct) wizPct += fx.wizPct * mRank;
      if (fx.defPct) defPct += fx.defPct * mRank;
      if (fx.hpPct) hpPct += fx.hpPct * mRank;
      if (fx.mpPct) mpPct += fx.mpPct * mRank;
      if (fx.critChance) critChance += fx.critChance * mRank;
      if (fx.excChance) excChance += fx.excChance * mRank;
      if (fx.doubleDmgChance) doubleDmgChance += fx.doubleDmgChance * mRank;
      if (fx.atkSpeed) atkSpeedBonus += fx.atkSpeed * mRank;
      if (fx.cooldownPct) cooldownPct += fx.cooldownPct * mRank;
      if (fx.manaCostPct) manaCostPct += fx.manaCostPct * mRank;
      if (fx.skillMasteryGainPct) skillMasteryGainPct += fx.skillMasteryGainPct * mRank;
      if (fx.lifeStealPct) lifeStealPct += fx.lifeStealPct * mRank;
      if (fx.reflectPct) reflectPct += fx.reflectPct * mRank;
      if (fx.moveSpeedPct) moveSpeedPct += fx.moveSpeedPct * mRank;
      if (fx.dodgeChancePct) dodgeChancePct += fx.dodgeChancePct * mRank;
      if (fx.ignoreDefChance) ignoreDefChance += fx.ignoreDefChance * mRank;
      if (fx.dmgDecreasePct) dmgDecreasePct += fx.dmgDecreasePct * mRank;
    }
  }

  // Subclass passive bonuses
  if (char.subclassSpec === 'Berserker') { dmgPct += 12; critChance += 5; }
  if (char.subclassSpec === 'Bastión') { defPct += 18; hpPct += 15; }
  if (char.subclassSpec === 'Espadachín') { atkSpeedBonus += 15; skillMasteryGainPct += 25; }
  if (char.subclassSpec === 'Archimago') { wizPct += 14; excChance += 8; }
  if (char.subclassSpec === 'Criomante') { cooldownPct += 15; }
  if (char.subclassSpec === 'Guardián') { mpPct += 25; }
  if (char.subclassSpec === 'Tiradora') { atkSpeedBonus += 15; critChance += 8; }
  if (char.subclassSpec === 'Oráculo') { wizPct += 12; skillMasteryGainPct += 15; }
  if (char.subclassSpec === 'Cazadora') { doubleDmgChance += 10; moveSpeedPct += 10; }
  if (char.subclassSpec === 'Espada') { dmgPct += 15; lifeStealPct += 10; }
  if (char.subclassSpec === 'Hechicero') { wizPct += 15; manaCostPct += 12; }
  if (char.subclassSpec === 'Duelista') { doubleDmgChance += 8; atkSpeedBonus += 12; }
  if (char.subclassSpec === 'Emperador') { dmgPct += 14; critChance += 8; }
  if (char.subclassSpec === 'Cetrero') { atkSpeedBonus += 10; ravenDmgPct += 45; }
  if (char.subclassSpec === 'Jinete') { defPct += 15; hpPct += 15; }

  // Magic Gladiator Dynamic Hybrid Build Orientation (STR vs ENE)
  let mgBuildMode: 'str' | 'ene' | 'hybrid' | undefined;
  if (char.classId === 'mg') {
    if (str > ene * 1.15) {
      mgBuildMode = 'str';
      dmgPct += 12;
      critChance += 5;
      atkSpeedBonus += 8;
    } else if (ene > str * 1.15) {
      mgBuildMode = 'ene';
      wizPct += 14;
      excChance += 6;
      manaCostPct += 10;
    } else {
      mgBuildMode = 'hybrid';
      dmgPct += 8;
      wizPct += 8;
      doubleDmgChance += 5;
    }
  }

  // Evolution tier bonus
  const evoMult = 1 + char.evolutionTier * 0.14;

  // Equipment totals
  let eqMinDmg = 0;
  let eqMaxDmg = 0;
  let eqWiz = 0;
  let eqDef = 0;
  let eqSpeed = 0;
  let eqHp = 0;
  let eqMp = 0;
  let wingDmgBonus = 0;
  let wingAbsorbPct = 0;
  let horseAbsorbPct = 0;

  Object.values(char.equipped).forEach((item) => {
    if (!item) return;
    const eff = getEffectiveItemStats(item);
    if (eff.minDmg !== undefined) eqMinDmg += eff.minDmg;
    if (eff.maxDmg !== undefined) eqMaxDmg += eff.maxDmg + 2;
    if (eff.wizDmg) eqWiz += eff.wizDmg;
    if (eff.defense) eqDef += eff.defense;
    if (item.attackSpeed) eqSpeed += item.attackSpeed;
    if (eff.hpBonus) eqHp += eff.hpBonus;
    if (eff.mpBonus) eqMp += eff.mpBonus;
    if (item.slot === 'wings') {
      const wTier: 1 | 2 | 3 =
        item.wingTier ||
        (item.id.includes('storm') ||
        item.id.includes('eternal') ||
        item.id.includes('illusion') ||
        item.id.includes('ruin') ||
        item.id.includes('emperor_3') ||
        item.name.includes('S3')
          ? 3
          : item.id.includes('dragon') ||
            item.id.includes('soul') ||
            item.id.includes('spirit') ||
            item.id.includes('darkness') ||
            item.id.includes('lord_2') ||
            item.id.includes('emperor_2') ||
            item.name.includes('S2') ||
            item.name.includes('Nv.2')
          ? 2
          : 1);
      const baseWingDmg = item.wingDmgPct ?? (wTier === 3 ? 40 : wTier === 2 ? 25 : 10);
      const baseWingAbsorb = item.damageAbsorbPct ?? (wTier === 3 ? 35 : wTier === 2 ? 20 : 10);
      wingDmgBonus += baseWingDmg + item.level * 2;
      wingAbsorbPct += Math.min(55, baseWingAbsorb + item.level);
      moveSpeedPct += (wTier === 3 ? 28 : wTier === 2 ? 20 : 12) + item.level;
    } else if (item.slot === 'horse' && char.classId === 'dl') {
      moveSpeedPct += 22 + Math.min(18, item.level * 1.5);
      eqDef += Math.floor(cmd / 8) + item.level * 2;
      horseAbsorbPct += (item.damageAbsorbPct || 12) + Math.floor(item.level * 1.5) + Math.floor(cmd / 30);
    } else if (item.damageAbsorbPct) {
      horseAbsorbPct += item.damageAbsorbPct;
    }
    if (item.hasLuck) critChance += 5;
    for (const opt of item.excellentOpts) {
      // Weapon & Wing offensive options
      if (opt.includes('Daño Excelente +10%') || opt.includes('Excelente +10%')) excChance += 10;
      if (opt.includes('Aumenta Daño +10%')) {
        dmgPct += 10;
      }
      if (opt.includes('Daño Mágico +10%')) {
        wizPct += 10;
      }
      if (opt.includes('Aumenta Daño +2%') || opt.includes('+DMG 2%')) {
        dmgPct += 2;
        wizPct += 2;
      }
      if (opt.includes('Ignora Defensa +5%')) ignoreDefChance += 5;
      if (opt.includes('Daño Doble +5%')) doubleDmgChance += 5;
      if (opt.includes('+Nivel/20')) {
        const lv20Bonus = Math.max(1, Math.floor(char.level / 20));
        eqMinDmg += lv20Bonus;
        eqMaxDmg += lv20Bonus;
        eqWiz += lv20Bonus;
      }
      if (opt.includes('Vel. de Ataque +10')) atkSpeedBonus += 10;
      else if (opt.includes('Vel. de Ataque +7') || opt.includes('Vel. Ataque +7')) atkSpeedBonus += 7;
      if (opt.includes('+Vida/8')) lifeOnKillCount += 1;
      if (opt.includes('+Maná/8')) manaOnKillCount += 1;

      // Armor defensive options
      if (opt.includes('Reducción de Daño +4%')) dmgDecreasePct += 4;
      if (opt.includes('Reflejo de Daño +5%') || opt.includes('Reflejo +5%')) reflectPct += 5;
      if (opt.includes('Tasa de Defensa +10%')) {
        defSuccessRatePct += 10;
        defPct += 6;
      }
      if (opt.includes('HP Máximo +4%') || opt.includes('HP +4%')) hpPct += 4;
      if (opt.includes('Maná Máximo +4%') || opt.includes('Mana +4%')) mpPct += 4;
      if (opt.includes('Zen al Cazar +40%')) zenHuntBonusPct += 40;
    }
  });

  // Collect all active simultaneous buffs
  const nowWall = Date.now();
  const activeList: { id: string; until: number }[] = [];
  if (activeBuffInput) {
    if (
      typeof (activeBuffInput as { id?: unknown }).id === 'string' &&
      typeof (activeBuffInput as { until?: unknown }).until === 'number'
    ) {
      const single = activeBuffInput as { id: string; until: number };
      if (single.until > nowWall) activeList.push(single);
    } else {
      for (const b of Object.values(activeBuffInput as Record<string, ActiveBuffEntry>)) {
        if (b && b.until > nowWall) activeList.push(b);
      }
    }
  }

  let postDmgMult = 1;
  let elfDmgMult = 1;
  let elfDefMult = 1;
  for (const buff of activeList) {
    if (buff.id === 'dk_fortitude') {
      hpPct += 15 + Math.floor(ene / 12);
      defPct += 10;
    } else if (buff.id === 'dk_swift_rush') {
      moveSpeedPct += 45;
      atkSpeedBonus += 12;
    } else if (buff.id === 'dk_iron_skin') {
      dodgeChancePct += 35;
      dmgDecreasePct += 15;
    } else if (buff.id === 'dw_soul_barrier') {
      defPct += 25;
      wizPct += 12;
      manaShieldAbsorbPct = Math.max(manaShieldAbsorbPct, 35);
    } else if (buff.id === 'dw_evasion_aura') {
      dodgeChancePct += 70;
    } else if (buff.id === 'fe_greater_dmg') {
      dmgPct += 22;
      postDmgMult *= 1.22;
      defPct += 18;
    } else if (buff.id === 'fe_evasion_step') {
      dodgeChancePct += 50;
      moveSpeedPct += 15;
    } else if (buff.id === 'mg_blood_aura') {
      doubleDmgChance += 10;
      atkSpeedBonus += 18;
    } else if (buff.id === 'mg_runic_ward') {
      defPct += 25;
      dodgeChancePct += 40;
    } else if (buff.id === 'dl_crit_aura') {
      critChance += 18;
      ravenDmgPct += 25;
    } else if (buff.id === 'dl_imperial_guard') {
      defPct += 28;
      dodgeChancePct += 40;
    } else if (buff.id === 'special_aura') {
      dmgPct += 25;
      wizPct += 25;
      postDmgMult *= 1.25;
      atkSpeedBonus += 20;
      critChance += 12;
    } else if (buff.id === 'elf_soldier') {
      elfDmgMult *= 1.35;
      elfDefMult *= 1.35;
    }
  }

  // Base MU class damage formulas
  let baseMin = 0;
  let baseMax = 0;
  if (char.classId === 'dk') {
    baseMin = Math.floor(str / 6);
    baseMax = Math.floor(str / 4);
  } else if (char.classId === 'dw') {
    baseMin = Math.floor(str / 8);
    baseMax = Math.floor(str / 5);
  } else if (char.classId === 'fe') {
    baseMin = Math.floor(agi / 7 + str / 14);
    baseMax = Math.floor(agi / 4 + str / 8);
  } else if (char.classId === 'mg') {
    baseMin = Math.floor(str / 5 + ene / 12);
    baseMax = Math.floor(str / 3.6 + ene / 8);
  } else {
    baseMin = Math.floor(str / 7 + ene / 14 + cmd / 8);
    baseMax = Math.floor(str / 5 + ene / 10 + cmd / 6);
  }

  const wizMinBase = char.classId === 'mg' ? ene / 7 + eqWiz : ene / 9 + eqWiz;
  const wizMaxBase = char.classId === 'mg' ? ene / 3.4 + eqWiz * 1.35 : ene / 4 + eqWiz * 1.3;
  const wizMin = Math.floor(wizMinBase * (1 + (wizPct + wingDmgBonus) / 100) * evoMult * elfDmgMult);
  const wizMax = Math.floor(wizMaxBase * (1 + (wizPct + wingDmgBonus) / 100) * evoMult * elfDmgMult);

  const minDmg = Math.floor((baseMin + eqMinDmg + 6) * (1 + (dmgPct + wingDmgBonus) / 100) * evoMult * postDmgMult * elfDmgMult);
  const maxDmg = Math.floor((baseMax + eqMaxDmg + 12) * (1 + (dmgPct + wingDmgBonus) / 100) * evoMult * postDmgMult * elfDmgMult);

  const baseHp = meta.baseHp + char.level * meta.hpPerLv + vit * meta.hpPerVit + eqHp + char.resets * 80;
  const baseMp = meta.baseMp + char.level * meta.mpPerLv + ene * meta.mpPerEne + eqMp;
  const maxHp = Math.floor(baseHp * (1 + hpPct / 100) * evoMult);
  const maxMp = Math.floor(baseMp * (1 + mpPct / 100) * evoMult);
  const maxAg = Math.floor(80 + char.level * 0.5 + (str + agi + vit + ene) * 0.15);
  const maxSd = Math.floor((maxHp * 0.6 + eqDef * 3) * 1.1);

  const baseDef = Math.floor(agi / 4 + eqDef + char.level * 0.8 + char.resets * 25);
  const defense = Math.floor(baseDef * (1 + defPct / 100) * evoMult * elfDefMult);
  const attackSpeed = Math.floor(15 + agi / 14 + eqSpeed + atkSpeedBonus);
  const moveSpeed = Math.round(165 * (1 + Math.min(95, moveSpeedPct) / 100));

  let ravenDmg: number | undefined;
  if (char.classId === 'dl') {
    const petRaven = char.equipped.pet;
    const itemBonus = petRaven?.ravenDmgBonus ? petRaven.ravenDmgBonus + petRaven.level * 5 : 0;
    const baseRaven = 18 + cmd * 1.65 + ene * 0.25 + char.level * 1.25 + itemBonus;
    ravenDmg = Math.floor(baseRaven * (1 + ravenDmgPct / 100) * evoMult);
  }

  return {
    maxHp,
    maxMp,
    maxAg,
    maxSd,
    minDmg,
    maxDmg,
    wizMin,
    wizMax,
    defense,
    attackSpeed,
    moveSpeed,
    critChance: Math.min(75, critChance),
    excChance: Math.min(60, excChance),
    doubleDmgChance: Math.min(45, doubleDmgChance),
    lifeStealPct,
    reflectPct,
    dmgDecreasePct: Math.min(65, dmgDecreasePct),
    defSuccessRatePct: Math.min(80, defSuccessRatePct),
    zenHuntBonusPct,
    lifeOnKillCount,
    manaOnKillCount,
    cooldownFactor: Math.max(0.45, 1 - cooldownPct / 100),
    manaCostFactor: Math.max(0.35, 1 - manaCostPct / 100),
    skillMasteryGainFactor: 1 + skillMasteryGainPct / 100,
    mgBuildMode,
    ravenDmg,
    horseAbsorbPct: horseAbsorbPct > 0 ? Math.min(42, horseAbsorbPct) : undefined,
    wingDmgBonusPct: wingDmgBonus > 0 ? wingDmgBonus : undefined,
    wingAbsorbPct: wingAbsorbPct > 0 ? Math.min(55, wingAbsorbPct) : undefined,
    ignoreDefChance: ignoreDefChance > 0 ? Math.min(25, ignoreDefChance) : undefined,
    dodgeChancePct: dodgeChancePct > 0 ? Math.min(85, dodgeChancePct) : undefined,
    manaShieldAbsorbPct: manaShieldAbsorbPct > 0 ? manaShieldAbsorbPct : undefined,
  };
}

export function getRecommendedStatWeights(
  classId: ClassId,
  currentStats: CharacterStats
): { weights: Record<keyof CharacterStats, number>; label: string } {
  if (classId === 'dk') {
    return {
      weights: { str: 45, agi: 25, vit: 20, ene: 10, cmd: 0 },
      label: 'Guerrero DK: 45% STR · 25% AGI · 20% VIT · 10% ENE',
    };
  }
  if (classId === 'dw') {
    return {
      weights: { str: 5, agi: 25, vit: 15, ene: 55, cmd: 0 },
      label: 'Mago DW: 55% ENE · 25% AGI · 15% VIT · 5% STR',
    };
  }
  if (classId === 'fe') {
    return {
      weights: { str: 10, agi: 55, vit: 15, ene: 20, cmd: 0 },
      label: 'Elfa ELF: 55% AGI · 20% ENE · 15% VIT · 10% STR',
    };
  }
  if (classId === 'mg') {
    const diff = currentStats.str - currentStats.ene;
    if (diff >= 15) {
      return {
        weights: { str: 50, agi: 25, vit: 15, ene: 10, cmd: 0 },
        label: 'MG Fuerza: 50% STR · 25% AGI · 15% VIT · 10% ENE',
      };
    }
    if (diff <= -15) {
      return {
        weights: { str: 10, agi: 25, vit: 15, ene: 50, cmd: 0 },
        label: 'MG Energía: 50% ENE · 25% AGI · 15% VIT · 10% STR',
      };
    }
    return {
      weights: { str: 35, agi: 20, vit: 10, ene: 35, cmd: 0 },
      label: 'MG Híbrido: 35% STR · 35% ENE · 20% AGI · 10% VIT',
    };
  }
  // Dark Lord (dl)
  return {
    weights: { str: 30, agi: 20, vit: 15, ene: 10, cmd: 25 },
    label: 'Dark Lord: 30% STR · 25% CMD · 20% AGI · 15% VIT · 10% ENE',
  };
}

export function allocateRecommendedStats(
  classId: ClassId,
  currentStats: CharacterStats,
  availablePoints: number
): CharacterStats {
  const pts = Math.max(0, Math.floor(availablePoints));
  const delta: CharacterStats = { str: 0, agi: 0, vit: 0, ene: 0, cmd: 0 };
  if (pts === 0) return delta;

  const { weights } = getRecommendedStatWeights(classId, currentStats);
  const keys: (keyof CharacterStats)[] = ['str', 'agi', 'vit', 'ene', 'cmd'];
  const totalWeight = keys.reduce((s, k) => s + weights[k], 0);
  if (totalWeight <= 0) return delta;

  let assigned = 0;
  const remainders: { key: keyof CharacterStats; rem: number; weight: number }[] = [];

  for (const key of keys) {
    const exact = (pts * weights[key]) / totalWeight;
    const base = Math.floor(exact);
    delta[key] = base;
    assigned += base;
    remainders.push({ key, rem: exact - base, weight: weights[key] });
  }

  let left = pts - assigned;
  remainders.sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : b.weight - a.weight));
  let idx = 0;
  while (left > 0 && remainders.length > 0) {
    const entry = remainders[idx % remainders.length];
    if (entry.weight > 0) {
      delta[entry.key] += 1;
      left -= 1;
    }
    idx += 1;
  }

  return delta;
}

