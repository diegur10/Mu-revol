import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dices,
  Flame,
  Lock,
  LogIn,
  LogOut,
  Orbit,
  Palette,
  Play,
  Plus,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { CLASS_META, createNewCharacter } from '../data/classes';
import { User } from '../firebase';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CharacterState, ClassId } from '../types/game';
import { FullscreenButton } from './FullscreenButton';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  savedChars: CharacterState[];
  authUser?: User | null;
  authReady?: boolean;
  isCloudSyncing?: boolean;
  onSignInGoogle?: () => Promise<User>;
  onSignOutGoogle?: () => Promise<void>;
  onSelectChar: (char: CharacterState) => void;
  onCreateChar: (char: CharacterState) => void;
  onDeleteChar: (id: string) => void;
}

type SkillIconKey =
  | 'cyclone'
  | 'bolt'
  | 'flame'
  | 'north_east'
  | 'ice'
  | 'leaf'
  | 'sparkles'
  | 'shield'
  | 'zap'
  | 'crown'
  | 'flare';

interface SanctuaryClassDef {
  id: ClassId;
  slotKey: 'dk' | 'elf' | 'dw' | 'mg' | 'dl';
  shortTag: string;
  displayName: string;
  shortName: string;
  origin: string;
  tier: string;
  spec: string;
  desc: string;
  unlockLevel: number;
  auraColor: string;
  auraSecondary: string;
  camera: { x: number; y: number; scale: number };
  largeSlot?: boolean;
  metrics: { hp: string; mp: string; atk: string; def: string };
  skills: { icon: SkillIconKey; name: string; desc: string }[];
  gear: string[];
  hasCmd?: boolean;
}

const SANCTUARY_CLASSES: SanctuaryClassDef[] = [
  {
    id: 'dk',
    slotKey: 'dk',
    shortTag: 'DK',
    displayName: 'DARK KNIGHT (DK)',
    shortName: 'DARK KNIGHT',
    origin: 'REINO: LORENCIA',
    tier: 'GRADO I • INICIAL',
    spec: 'VANGUARDIA • ESPADA PESADA Y FURIA',
    desc: 'Un poderoso guerrero medieval cubierto de armadura metálica pesada, empuñando una gran espada envuelta en energía carmesí y fuego.',
    unlockLevel: 0,
    auraColor: '#FF5449',
    auraSecondary: '#F97316',
    camera: { x: 3.6, y: 1.5, scale: 1.09 },
    largeSlot: true,
    metrics: { hp: '110', mp: '20', atk: '14–18', def: '16' },
    skills: [
      { icon: 'cyclone', name: 'TWISTING SLASH', desc: 'Corte giratorio que golpea a todos los enemigos cercanos.' },
      { icon: 'bolt', name: 'DEATH STAB', desc: 'Estocada perforante cargada con aura carmesí.' },
      { icon: 'flame', name: 'RAGEFUL BLOW', desc: 'Impacto pesado que sacude la tierra.' },
    ],
    gear: ['ESPADA GRAN DRAGÓN', 'ARMADURA DE BRONCE', 'CAPA DE GUERRA CARMESÍ'],
  },
  {
    id: 'fe',
    slotKey: 'elf',
    shortTag: 'ELF',
    displayName: 'FAIRY ELF (ELF)',
    shortName: 'FAIRY ELF',
    origin: 'REINO: NORIA',
    tier: 'GRADO I • INICIAL',
    spec: 'TIRADORA • ARCO MÍSTICO Y NATURALEZA',
    desc: 'Una ágil arquera elfa de Noria con armadura forjada en esmeralda, cabello dorado y un arco luminoso envuelto en energía natural.',
    unlockLevel: 0,
    auraColor: '#4ADE80',
    auraSecondary: '#A7F3D0',
    camera: { x: 1.8, y: 2.0, scale: 1.09 },
    metrics: { hp: '80', mp: '30', atk: '12–16', def: '14' },
    skills: [
      { icon: 'north_east', name: 'TRIPLE SHOT', desc: 'Dispara tres flechas esmeralda al mismo tiempo.' },
      { icon: 'ice', name: 'ICE ARROW', desc: 'Congela a los enemigos con magia glacial.' },
      { icon: 'leaf', name: 'CURACIÓN NATURAL', desc: 'Restaura vitalidad con la luz antigua de Noria.' },
    ],
    gear: ['ARCO ESPÍRITU CELESTIAL', 'ARMADURA DE VID ESMERALDA', 'CARCAJ DE PLATA'],
  },
  {
    id: 'dw',
    slotKey: 'dw',
    shortTag: 'DW',
    displayName: 'DARK WIZARD (DW)',
    shortName: 'DARK WIZARD',
    origin: 'REINO: ACADEMIA DE LORENCIA',
    tier: 'GRADO I • INICIAL',
    spec: 'MAGO ARCANO • BÁCULO ANTIGUO Y RUNAS',
    desc: 'Un misterioso hechicero envuelto en una túnica oscura encantada que blande un báculo de cristal entre runas violetas y energía arcana.',
    unlockLevel: 0,
    auraColor: '#80ACF5',
    auraSecondary: '#C084FC',
    camera: { x: 0, y: 2.5, scale: 1.09 },
    metrics: { hp: '60', mp: '60', atk: '16–22', def: '10' },
    skills: [
      { icon: 'sparkles', name: 'EVIL SPIRIT', desc: 'Invoca espíritus espectrales que azotan la zona.' },
      { icon: 'flare', name: 'METEORITO', desc: 'Hace caer una estrella ardiente sobre un objetivo.' },
      { icon: 'shield', name: 'SOUL BARRIER', desc: 'Envuelve al mago en un escudo que absorbe daño.' },
    ],
    gear: ['BÁCULO DE CRISTAL LEGENDARIO', 'TÚNICA ARCANA DE MEDIANOCHE', 'TOMO DE ZAFIRO'],
  },
  {
    id: 'mg',
    slotKey: 'mg',
    shortTag: 'MG',
    displayName: 'MAGIC GLADIATOR (MG)',
    shortName: 'MAGIC GLADIATOR',
    origin: 'REINO: KANTURU',
    tier: 'GRADO II • DESBLOQUEO NV 120',
    spec: 'HÍBRIDO • ESPADA FLAMEANTE Y MAGIA',
    desc: 'Un feroz guerrero híbrido que fusiona esgrima y hechicería elemental con una espada en llamas. Sellado con cadenas hasta alcanzar el Nivel 120.',
    unlockLevel: 120,
    auraColor: '#F97316',
    auraSecondary: '#FF5449',
    camera: { x: -1.8, y: 2.0, scale: 1.09 },
    metrics: { hp: '110', mp: '60', atk: '20–26', def: '18' },
    skills: [
      { icon: 'zap', name: 'POWER SLASH', desc: 'Onda arcana cortante liberada desde la hoja.' },
      { icon: 'flame', name: 'FLAME STRIKE', desc: 'Incendia a los enemigos con tajos abrasadores.' },
      { icon: 'flare', name: 'FIRE SLASH', desc: 'Destroza la armadura con energía rúnica fundida.' },
    ],
    gear: ['HOJA RÚNICA DE FUEGO', 'MALLA STORM CROW', 'SELLO DE GUERRA ENCADENADO'],
  },
  {
    id: 'dl',
    slotKey: 'dl',
    shortTag: 'DL',
    displayName: 'DARK LORD (DL)',
    shortName: 'DARK LORD',
    origin: 'REINO: VALLE DE LOREN',
    tier: 'GRADO III • DESBLOQUEO NV 150',
    spec: 'COMANDANTE REAL • CETRO OSCURO Y CAPA',
    desc: 'Un soberano oscuro con armadura negra real y capa carmesí que domina el poder abisal. Sellado con runas antiguas hasta alcanzar el Nivel 150.',
    unlockLevel: 150,
    auraColor: '#DC2626',
    auraSecondary: '#C084FC',
    camera: { x: -3.6, y: 1.5, scale: 1.09 },
    largeSlot: true,
    metrics: { hp: '120', mp: '45', atk: '22–28', def: '20' },
    skills: [
      { icon: 'flare', name: 'FIRE BURST', desc: 'Desata pilares carmesíes abisales bajo los enemigos.' },
      { icon: 'zap', name: 'CHAOTIC DISEIER', desc: 'Libera ondas rápidas de energía oscura.' },
      { icon: 'crown', name: 'CABALLO OSCURO', desc: 'Invoca un corcel acorazado que arrolla a los enemigos.' },
    ],
    gear: ['CETRO DEL GRAN SEÑOR', 'PLACA DARK MASTER', 'CAPA REAL DE LOREN'],
    hasCmd: true,
  },
];

const RANDOM_NAMES = ['KRONOS', 'VALERIUS', 'SYLVANA', 'KUNDUN', 'DRAKE', 'AELORIA', 'MORDEN', 'IGNIS'];
const SANCTUARY_BG_URL = '/assets/aistudio/image_1_faceae01.png';
const MU_REVOL_LOGO_SRC = '/assets/aistudio/file_0000000042e481f5849461416bac1030_ab4aa4a2.png';
const SPRITE_W = 56;
const SPRITE_H = 72;

const AMBIENT_MOTES = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 53) % 640,
  y: (i * 37) % 360,
  speed: 0.35 + (i % 4) * 0.2,
  color: i % 3 === 0 ? '#F2BF50' : i % 3 === 1 ? '#80ACF5' : '#C084FC',
}));

function SkillIcon({ name }: { name: SkillIconKey }) {
  const cls = 'h-4 w-4 shrink-0 text-mrk-primary mt-0.5';
  switch (name) {
    case 'cyclone':
      return <Orbit className={cls} aria-hidden="true" />;
    case 'bolt':
    case 'zap':
      return <Zap className={cls} aria-hidden="true" />;
    case 'flame':
      return <Flame className={cls} aria-hidden="true" />;
    case 'north_east':
      return <ArrowUpRight className={cls} aria-hidden="true" />;
    case 'ice':
      return <Snowflake className={cls} aria-hidden="true" />;
    case 'leaf':
      return <Wind className={cls} aria-hidden="true" />;
    case 'shield':
      return <Shield className={cls} aria-hidden="true" />;
    case 'crown':
      return <Crown className={cls} aria-hidden="true" />;
    case 'flare':
    case 'sparkles':
    default:
      return <Sparkles className={cls} aria-hidden="true" />;
  }
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawSanctuaryCharacter(
  canvas: HTMLCanvasElement,
  bufCanvas: HTMLCanvasElement,
  glowCanvas: HTMLCanvasElement,
  cls: SanctuaryClassDef,
  isSelected: boolean,
  isLocked: boolean,
  frame: number,
  tick: number,
  particleCount = 6,
  showSeal = true
) {
  const ctx = canvas.getContext('2d');
  const b = bufCanvas.getContext('2d');
  const gctx = glowCanvas.getContext('2d');
  if (!ctx || !b || !gctx) return;

  ctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
  b.clearRect(0, 0, SPRITE_W, SPRITE_H);

  const bob = frame % 4 < 2 ? 0 : -1;
  const pulse = frame % 4;
  const dim = isLocked && !isSelected && showSeal;

  // Aro brillante de pedestal bajo los pies
  const ringColor = isSelected ? cls.auraColor : isLocked ? '#5C2222' : '#8B7447';
  const rx = isSelected ? 10 : 12;
  const rw = isSelected ? 36 : 32;
  px(ctx, rx, 65, rw, 3, ringColor);
  px(ctx, rx + 4, 64, rw - 8, 1, isSelected ? '#FFDEA2' : ringColor);
  px(ctx, rx + 4, 68, rw - 8, 1, ringColor);

  if (cls.slotKey === 'dk') {
    px(b, 18, 26 + bob, 20, 28, '#5E1818');
    px(b, 16, 36 + bob, 24, 20, '#7D2020');
    px(b, 20, 52, 6, 13, '#4B5563');
    px(b, 30, 52, 6, 13, '#4B5563');
    px(b, 19, 61, 7, 4, '#2A2F38');
    px(b, 30, 61, 7, 4, '#2A2F38');
    px(b, 19, 28 + bob, 18, 24, '#64748B');
    px(b, 21, 30 + bob, 14, 16, '#94A3B8');
    px(b, 25, 34 + bob, 6, 8, '#DC2626');
    px(b, 20, 46 + bob, 16, 4, '#D97706');
    px(b, 13, 25 + bob, 8, 9, '#475569');
    px(b, 35, 25 + bob, 8, 9, '#475569');
    px(b, 12, 23 + bob, 4, 4, '#CBD5E1');
    px(b, 40, 23 + bob, 4, 4, '#CBD5E1');
    px(b, 22, 14 + bob, 12, 13, '#64748B');
    px(b, 24, 16 + bob, 8, 8, '#334155');
    px(b, 25, 19 + bob, 2, 2, '#FF5449');
    px(b, 29, 19 + bob, 2, 2, '#FF5449');
    px(b, 18, 11 + bob, 4, 6, '#E2E8F0');
    px(b, 34, 11 + bob, 4, 6, '#E2E8F0');
    px(b, 27, 10 + bob, 2, 5, '#DC2626');
    px(b, 14, 34 + bob, 5, 14, '#475569');
    px(b, 37, 34 + bob, 5, 14, '#475569');
    px(b, 40, 10 + bob, 5, 34, '#CBD5E1');
    px(b, 41, 10 + bob, 2, 32, '#F8FAFC');
    px(b, 37, 44 + bob, 11, 3, '#D97706');
    px(b, 41, 47 + bob, 3, 6, '#78350F');
    px(b, 41, 53 + bob, 3, 2, '#F2BF50');
  } else if (cls.slotKey === 'elf') {
    px(b, 20, 13 + bob, 16, 22, '#D97706');
    px(b, 19, 15 + bob, 18, 14, '#FBBF24');
    px(b, 23, 16 + bob, 10, 9, '#FDE68A');
    px(b, 19, 18 + bob, 4, 2, '#FDE68A');
    px(b, 33, 18 + bob, 4, 2, '#FDE68A');
    px(b, 25, 19 + bob, 2, 2, '#15803D');
    px(b, 29, 19 + bob, 2, 2, '#15803D');
    px(b, 21, 26 + bob, 14, 22, '#15803D');
    px(b, 23, 28 + bob, 10, 14, '#22C55E');
    px(b, 21, 44 + bob, 14, 6, '#166534');
    px(b, 22, 40 + bob, 12, 3, '#F2BF50');
    px(b, 22, 50, 5, 15, '#14532D');
    px(b, 29, 50, 5, 15, '#14532D');
    px(b, 21, 61, 6, 4, '#78350F');
    px(b, 29, 61, 6, 4, '#78350F');
    px(b, 16, 28 + bob, 5, 14, '#22C55E');
    px(b, 35, 28 + bob, 5, 14, '#22C55E');
    px(b, 10, 18 + bob, 3, 32, '#4ADE80');
    px(b, 13, 15 + bob, 3, 5, '#86EFAC');
    px(b, 13, 48 + bob, 3, 5, '#86EFAC');
    px(b, 15, 18 + bob, 1, 32, '#DCFCE7');
    px(b, 8, 33 + bob, 10, 2, '#F2BF50');
  } else if (cls.slotKey === 'dw') {
    px(b, 18, 26 + bob, 20, 38, '#1E1B4B');
    px(b, 20, 28 + bob, 16, 34, '#312E81');
    px(b, 24, 28 + bob, 8, 34, '#4338CA');
    px(b, 22, 42 + bob, 12, 3, '#F2BF50');
    px(b, 20, 12 + bob, 16, 15, '#312E81');
    px(b, 22, 14 + bob, 12, 11, '#1E1B4B');
    px(b, 24, 17 + bob, 8, 7, '#0F172A');
    px(b, 25, 19 + bob, 2, 2, '#80ACF5');
    px(b, 29, 19 + bob, 2, 2, '#80ACF5');
    px(b, 14, 28 + bob, 6, 16, '#312E81');
    px(b, 36, 28 + bob, 6, 16, '#312E81');
    px(b, 41, 18 + bob, 3, 46, '#78350F');
    px(b, 40, 14 + bob, 5, 6, '#F2BF50');
    px(b, 41, 10 + bob + (pulse % 2), 3, 5, '#80ACF5');
    px(b, 42, 11 + bob + (pulse % 2), 1, 3, '#E0F2FE');
  } else if (cls.slotKey === 'mg') {
    px(b, 22, 11 + bob, 12, 7, '#EA580C');
    px(b, 20, 13 + bob, 3, 4, '#F97316');
    px(b, 33, 13 + bob, 3, 4, '#F97316');
    px(b, 23, 16 + bob, 10, 9, '#FDBA74');
    px(b, 25, 19 + bob, 2, 2, '#7C2D12');
    px(b, 29, 19 + bob, 2, 2, '#7C2D12');
    px(b, 19, 26 + bob, 18, 24, '#7C2D12');
    px(b, 21, 28 + bob, 14, 16, '#9A3412');
    px(b, 25, 32 + bob, 6, 8, '#F97316');
    px(b, 15, 25 + bob, 6, 8, '#B45309');
    px(b, 35, 25 + bob, 6, 8, '#B45309');
    px(b, 21, 50, 6, 14, '#431407');
    px(b, 29, 50, 6, 14, '#431407');
    px(b, 40, 14 + bob, 4, 30, '#FDBA74');
    px(b, 39, 12 + bob, 6, 10, pulse % 2 === 0 ? '#F97316' : '#FF5449');
    px(b, 37, 44 + bob, 10, 3, '#F2BF50');
  } else {
    px(b, 14, 24 + bob, 28, 38, '#450A0A');
    px(b, 16, 26 + bob, 24, 34, '#7F1D1D');
    px(b, 20, 27 + bob, 16, 24, '#18181B');
    px(b, 22, 29 + bob, 12, 16, '#27272A');
    px(b, 25, 33 + bob, 6, 8, '#DC2626');
    px(b, 14, 24 + bob, 7, 9, '#27272A');
    px(b, 35, 24 + bob, 7, 9, '#27272A');
    px(b, 15, 23 + bob, 4, 2, '#F2BF50');
    px(b, 37, 23 + bob, 4, 2, '#F2BF50');
    px(b, 22, 13 + bob, 12, 13, '#18181B');
    px(b, 23, 10 + bob, 2, 4, '#F2BF50');
    px(b, 27, 9 + bob, 2, 5, '#F2BF50');
    px(b, 31, 10 + bob, 2, 4, '#F2BF50');
    px(b, 25, 19 + bob, 2, 2, '#EF4444');
    px(b, 29, 19 + bob, 2, 2, '#EF4444');
    px(b, 21, 51, 6, 13, '#09090B');
    px(b, 29, 51, 6, 13, '#09090B');
    px(b, 41, 20 + bob, 3, 44, '#3F3F46');
    px(b, 39, 14 + bob, 7, 7, '#DC2626');
    px(b, 41, 16 + bob, 3, 3, '#FCA5A5');
  }

  // Contorno pixelado brillante al estar seleccionado
  if (isSelected) {
    gctx.globalCompositeOperation = 'source-over';
    gctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
    gctx.drawImage(bufCanvas, 0, 0);
    gctx.globalCompositeOperation = 'source-in';
    gctx.fillStyle = cls.auraColor;
    gctx.fillRect(0, 0, SPRITE_W, SPRITE_H);
    gctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(glowCanvas, -1, 0);
    ctx.drawImage(glowCanvas, 1, 0);
    ctx.drawImage(glowCanvas, 0, -1);
    ctx.drawImage(glowCanvas, 0, 1);
    ctx.restore();
  }

  if (dim) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.drawImage(bufCanvas, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(bufCanvas, 0, 0);
  }

  // Sellos sobre clases bloqueadas (cadenas para MG, runas para DL)
  if (showSeal && isLocked && cls.slotKey === 'mg') {
    const chainColor = isSelected ? '#FDBA74' : '#94A3B8';
    for (let i = 0; i < 6; i++) {
      px(ctx, 14 + i * 5, 56 + (i % 2), 3, 2, chainColor);
      px(ctx, 14 + i * 5, 62 - (i % 2), 3, 2, chainColor);
    }
    px(ctx, 25, 57, 6, 6, '#F97316');
  } else if (showSeal && isLocked && cls.slotKey === 'dl') {
    const runeColor = isSelected ? '#FCA5A5' : '#DC2626';
    px(ctx, 10, 58, 4, 4, runeColor);
    px(ctx, 42, 58, 4, 4, runeColor);
    px(ctx, 16, 61, 24, 1, runeColor);
    px(ctx, 26, 56, 4, 6, '#C084FC');
  }

  // Partículas animadas del color de la clase
  if (isSelected) {
    for (let p = 0; p < particleCount; p++) {
      const py = 58 - ((tick * 2 + p * 10) % 48);
      const pxPos = 12 + ((p * 8 + Math.sin(tick * 0.4 + p) * 4) % 32);
      px(ctx, pxPos, py, 2, 2, p % 2 === 0 ? cls.auraColor : cls.auraSecondary);
    }
  }
}

export function TitleScreen({
  savedChars,
  authUser,
  authReady,
  isCloudSyncing,
  onSignInGoogle,
  onSignOutGoogle,
  onSelectChar,
  onCreateChar,
  onDeleteChar,
}: TitleScreenProps) {
  const { isInstalled } = usePWAInstall();
  const [authBusy, setAuthBusy] = useState(false);
  const [view, setView] = useState<'sanctuary' | 'detail'>('sanctuary');
  const [selectedId, setSelectedId] = useState<ClassId>('dk');
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(savedChars[0]?.id || '');
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [toastText, setToastText] = useState<string | null>(null);

  const selectedDef = useMemo(
    () => SANCTUARY_CLASSES.find((c) => c.id === selectedId) || SANCTUARY_CLASSES[0],
    [selectedId]
  );
  const meta = CLASS_META[selectedId];
  const [charName, setCharName] = useState('KRONOS');
  const [subclass, setSubclass] = useState(meta.subclasses[0].id);
  const [armorTint, setArmorTint] = useState(meta.armorTints[0].hex);
  const [hairTint, setHairTint] = useState(meta.hairTints[0].hex);

  const maxAccountLevel = useMemo(
    () => savedChars.reduce((max, ch) => Math.max(max, ch.resets > 0 ? 400 : ch.level), 0),
    [savedChars]
  );

  const isSelectedLocked = selectedDef.unlockLevel > 0 && maxAccountLevel < selectedDef.unlockLevel;
  const activeSaved = savedChars.find((c) => c.id === selectedSlotId) || savedChars[0];

  const ambientRef = useRef<HTMLCanvasElement | null>(null);
  const spriteRefs = useRef<Partial<Record<ClassId, HTMLCanvasElement | null>>>({});
  const detailSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ view, selectedId, maxAccountLevel });
  const tickRef = useRef(0);
  const scratchRef = useRef<{ buf: HTMLCanvasElement; glow: HTMLCanvasElement } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = { view, selectedId, maxAccountLevel };
    const scratch = scratchRef.current;
    if (!scratch) return;
    const frame = Math.floor(tickRef.current / 6);
    if (view === 'sanctuary') {
      SANCTUARY_CLASSES.forEach((cls) => {
        const canvas = spriteRefs.current[cls.id];
        if (!canvas) return;
        const locked = cls.unlockLevel > 0 && maxAccountLevel < cls.unlockLevel;
        drawSanctuaryCharacter(
          canvas,
          scratch.buf,
          scratch.glow,
          cls,
          cls.id === selectedId,
          locked,
          frame,
          tickRef.current,
          6,
          true
        );
      });
    } else if (detailSpriteRef.current) {
      const cls = SANCTUARY_CLASSES.find((c) => c.id === selectedId) || SANCTUARY_CLASSES[0];
      const locked = cls.unlockLevel > 0 && maxAccountLevel < cls.unlockLevel;
      drawSanctuaryCharacter(
        detailSpriteRef.current,
        scratch.buf,
        scratch.glow,
        cls,
        true,
        locked,
        frame,
        tickRef.current,
        7,
        false
      );
    }
  }, [view, selectedId, maxAccountLevel]);

  useEffect(() => {
    const nextMeta = CLASS_META[selectedId];
    setSubclass(nextMeta.subclasses[0].id);
    setArmorTint(nextMeta.armorTints[0].hex);
    setHairTint(nextMeta.hairTints[0].hex);
  }, [selectedId]);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const buf = document.createElement('canvas');
    buf.width = SPRITE_W;
    buf.height = SPRITE_H;
    const glow = document.createElement('canvas');
    glow.width = SPRITE_W;
    glow.height = SPRITE_H;
    scratchRef.current = { buf, glow };

    const motes = AMBIENT_MOTES.map((m) => ({ ...m }));
    let rafId = 0;

    const redrawCurrent = (frame: number, tick: number) => {
      const { view: curView, selectedId: curId, maxAccountLevel: curLv } = stateRef.current;
      if (curView === 'sanctuary') {
        SANCTUARY_CLASSES.forEach((cls) => {
          const canvas = spriteRefs.current[cls.id];
          if (!canvas) return;
          const locked = cls.unlockLevel > 0 && curLv < cls.unlockLevel;
          drawSanctuaryCharacter(canvas, buf, glow, cls, cls.id === curId, locked, frame, tick, 6, true);
        });
      } else if (detailSpriteRef.current) {
        const cls = SANCTUARY_CLASSES.find((c) => c.id === curId) || SANCTUARY_CLASSES[0];
        const locked = cls.unlockLevel > 0 && curLv < cls.unlockLevel;
        drawSanctuaryCharacter(
          detailSpriteRef.current,
          buf,
          glow,
          cls,
          true,
          locked,
          frame,
          tick,
          7,
          false
        );
      }
    };

    redrawCurrent(0, 0);

    const loop = () => {
      tickRef.current += 1;
      const tick = tickRef.current;

      if (stateRef.current.view === 'sanctuary') {
        const ambient = ambientRef.current;
        if (ambient) {
          const actx = ambient.getContext('2d');
          if (actx) {
            actx.clearRect(0, 0, 640, 360);
            for (let i = 0; i < motes.length; i++) {
              const m = motes[i];
              m.y -= m.speed;
              if (m.y < 10) m.y = 350;
              const xDrift = m.x + Math.sin(tick * 0.05 + i) * 3;
              actx.fillStyle = m.color;
              actx.globalAlpha = 0.55 + Math.sin(tick * 0.08 + i) * 0.3;
              actx.fillRect(Math.round(xDrift), Math.round(m.y), 2, 2);
            }
            actx.globalAlpha = 1;
          }
        }
      }

      if (tick % 6 === 0) {
        redrawCurrent(Math.floor(tick / 6), tick);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCustomize) setShowCustomize(false);
        else if (showSavedModal) setShowSavedModal(false);
        else if (view === 'detail') setView('sanctuary');
        return;
      }
      if (showSavedModal || showCustomize) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowLeft') {
        setSelectedId((prev) => {
          const idx = SANCTUARY_CLASSES.findIndex((c) => c.id === prev);
          return SANCTUARY_CLASSES[(idx - 1 + SANCTUARY_CLASSES.length) % SANCTUARY_CLASSES.length].id;
        });
      } else if (e.key === 'ArrowRight') {
        setSelectedId((prev) => {
          const idx = SANCTUARY_CLASSES.findIndex((c) => c.id === prev);
          return SANCTUARY_CLASSES[(idx + 1) % SANCTUARY_CLASSES.length].id;
        });
      } else if (e.key === 'Enter' && view === 'sanctuary') {
        setView('detail');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, showSavedModal, showCustomize]);

  const handlePrev = () => {
    const idx = SANCTUARY_CLASSES.findIndex((c) => c.id === selectedId);
    setSelectedId(
      SANCTUARY_CLASSES[(idx - 1 + SANCTUARY_CLASSES.length) % SANCTUARY_CLASSES.length].id
    );
  };

  const handleNext = () => {
    const idx = SANCTUARY_CLASSES.findIndex((c) => c.id === selectedId);
    setSelectedId(SANCTUARY_CLASSES[(idx + 1) % SANCTUARY_CLASSES.length].id);
  };

  const handlePedestalClick = (id: ClassId) => {
    if (selectedId === id) {
      setView('detail');
    } else {
      setSelectedId(id);
    }
  };

  const handleRandomName = () => {
    const next = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
    setCharName(next);
  };

  const showToast = (msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 3200);
  };

  const handleCreateSubmit = () => {
    if (isSelectedLocked) return;
    const finalName = (charName.trim() || meta.name).toUpperCase();
    showToast(`¡${finalName} (${selectedDef.shortName}) LISTO PARA LORENCIA!`);
    const created = createNewCharacter(finalName, selectedId, subclass, armorTint, hairTint);
    onCreateChar(created);
  };

  const baseStats = meta.baseStats;
  const statRows = useMemo(() => {
    const rows = [
      { key: 'STR', label: 'FUERZA', val: baseStats.str, max: 40 },
      { key: 'AGI', label: 'AGILIDAD', val: baseStats.agi, max: 40 },
      { key: 'VIT', label: 'VITALIDAD', val: baseStats.vit, max: 40 },
      { key: 'ENE', label: 'ENERGÍA', val: baseStats.ene, max: 40 },
    ];
    if (selectedDef.hasCmd) {
      rows.push({ key: 'CMD', label: 'COMANDO', val: baseStats.cmd, max: 40 });
    }
    return rows;
  }, [baseStats, selectedDef.hasCmd]);

  const cameraTransform = isDesktop
    ? `scale(${selectedDef.camera.scale}) translate(${selectedDef.camera.x}%, ${selectedDef.camera.y}%)`
    : 'scale(1) translate(0%, 0%)';

  return (
    <div className="mu-title-shell bg-mrk-surface text-mrk-on-surface flex min-h-dvh w-full flex-col items-center justify-center p-0 md:p-4 select-none overflow-x-hidden">
      <main className="relative flex w-full min-h-dvh flex-col justify-between overflow-hidden bg-mrk-surface md:block md:max-w-7xl md:min-h-0 md:aspect-[1376/768] md:border-2 md:border-mrk-outline-variant md:rounded-sm mrk-bevel">
        {view === 'sanctuary' ? (
          /* ===================== VISTA 1: ESCENARIO DEL SANTUARIO ===================== */
          <div className="relative flex flex-1 w-full flex-col justify-between md:block md:h-full">
            {/* CONTROLES SUPERIORES */}
            <div className="absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-2 pointer-events-auto">
                {savedChars.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowSavedModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-low/95 px-2.5 py-1.5 font-mrk-body text-[11px] md:text-[12px] uppercase text-mrk-on-surface mrk-bevel transition-colors hover:border-mrk-primary hover:text-mrk-primary cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5 text-mrk-primary" aria-hidden="true" />
                      <span>HÉROES ({savedChars.length})</span>
                    </button>
                    {activeSaved && (
                      <button
                        type="button"
                        onClick={() => onSelectChar(activeSaved)}
                        className="hidden sm:inline-flex items-center gap-1.5 rounded-sm border-2 border-mrk-primary bg-mrk-secondary-container/95 px-2.5 py-1.5 font-mrk-body text-[11px] md:text-[12px] uppercase text-mrk-on-secondary-container mrk-bevel transition-colors hover:brightness-110 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="max-w-[120px] truncate">{activeSaved.name}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 pointer-events-auto">
                {authReady && onSignInGoogle && !authUser && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={async () => {
                      setAuthBusy(true);
                      try {
                        await onSignInGoogle();
                      } catch {
                        // popup cancelled or blocked
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    title="Conecta tu cuenta Google para guardar tus héroes en la nube y usar la Casa de Subastas"
                    className="inline-flex items-center gap-1.5 rounded-sm border-2 border-sky-400/80 bg-[#0d1829]/95 px-2.5 py-1.5 font-mrk-body text-[11px] uppercase text-sky-200 mrk-bevel transition-colors hover:border-amber-300 hover:text-amber-200 cursor-pointer disabled:opacity-60"
                  >
                    <LogIn className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                    <span className="hidden sm:inline">{authBusy ? 'Conectando...' : 'Google'}</span>
                  </button>
                )}
                {authUser && (
                  <div className="inline-flex items-center gap-1.5 rounded-sm border-2 border-emerald-500/70 bg-[#091812]/95 px-2 py-1 font-mrk-body text-[11px] text-emerald-200 mrk-bevel">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="max-w-[90px] truncate hidden sm:inline">
                      {isCloudSyncing ? 'Sincronizando...' : (authUser.displayName || 'Cuenta').split(' ')[0]}
                    </span>
                    {onSignOutGoogle && (
                      <button
                        type="button"
                        onClick={() => void onSignOutGoogle()}
                        title="Cerrar sesión de Google"
                        className="ml-0.5 text-stone-300 hover:text-rose-300 cursor-pointer"
                        aria-label="Cerrar sesión"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
                {!isInstalled && (
                  <div className="hidden sm:block">
                    <PWAInstallButton label="Instalar" className="px-2.5 py-1.5 text-[11px]" />
                  </div>
                )}
                <FullscreenButton compact />
              </div>
            </div>

            {/* LOGO CENTRAL DE MU REVOL + TEXTO ANIMADO */}
            <header className="pointer-events-none relative z-20 flex flex-col items-center justify-center gap-1.5 px-4 pt-10 pb-2 md:absolute md:inset-x-0 md:top-1.5 md:pt-0 md:pb-0">
              <div className="relative flex h-28 w-28 items-center justify-center sm:h-[132px] sm:w-[132px] md:h-[138px] md:w-[138px] lg:h-[156px] lg:w-[156px] xl:h-[168px] xl:w-[168px]">
                <div className="mu-border-aura" aria-hidden="true" />
                <svg className="mu-loading-svg" viewBox="0 0 404 404" aria-hidden="true">
                  <defs>
                    <linearGradient id="titleArcGoldCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                      <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.95" />
                      <stop offset="85%" stopColor="#fde047" stopOpacity="1" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
                    </linearGradient>
                    <linearGradient id="titleArcAmber" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
                      <stop offset="60%" stopColor="#fbbf24" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#fef08a" stopOpacity="1" />
                    </linearGradient>
                  </defs>
                  <circle className="mu-track-ticks" cx="202" cy="202" r="191" />
                  <circle
                    className="mu-loading-arc-primary"
                    style={{ stroke: 'url(#titleArcGoldCyan)' }}
                    cx="202"
                    cy="202"
                    r="191"
                  />
                  <circle
                    className="mu-loading-arc-secondary"
                    style={{ stroke: 'url(#titleArcAmber)' }}
                    cx="202"
                    cy="202"
                    r="185"
                  />
                </svg>
                <div className="mu-emblem-wrap">
                  <img
                    className="mu-emblem-img"
                    src={MU_REVOL_LOGO_SRC}
                    alt="Mu Revol Logo"
                    draggable={false}
                  />
                </div>
              </div>

              <div className="mrk-select-prompt inline-flex items-center gap-2 sm:gap-2.5">
                <span
                  aria-hidden="true"
                  className="mrk-select-prompt-diamond h-1.5 w-1.5 bg-mrk-primary"
                />
                <span className="mrk-select-prompt-text font-mrk-display text-[9px] sm:text-[10px] md:text-[11px] lg:text-[12px] tracking-[0.12em] uppercase text-mrk-primary whitespace-nowrap">
                  Selecciona tu personaje
                </span>
                <span
                  aria-hidden="true"
                  className="mrk-select-prompt-diamond h-1.5 w-1.5 bg-mrk-primary"
                />
              </div>
            </header>

            {/* ESCENA 1376x768 SIN RECORTES: los 5 héroes siempre quedan sobre su estatua base */}
            <div className="relative my-auto w-full aspect-[1376/768] overflow-hidden md:my-0 md:aspect-auto md:absolute md:inset-0 md:w-full md:h-full">
              <div
                className="mrk-camera-stage absolute inset-0 w-full h-full"
                style={{ transform: cameraTransform }}
              >
                <img
                  src={SANCTUARY_BG_URL}
                  alt="Santuario mágico antiguo en el continente de MU con castillo medieval, portales, cristales flotantes y cinco pedestales de piedra"
                  className="w-full h-full object-fill pixelated"
                />

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#17130C]/75 via-transparent to-[#17130C]/90" />

                <canvas
                  ref={ambientRef}
                  width={640}
                  height={360}
                  className="pointer-events-none absolute inset-0 w-full h-full pixelated"
                />

                {/* Cinco pedestales semicirculares */}
                <div className="absolute inset-0 w-full h-full">
                  {SANCTUARY_CLASSES.map((cls) => {
                    const locked = cls.unlockLevel > 0 && maxAccountLevel < cls.unlockLevel;
                    const isSelected = cls.id === selectedId;
                    // Tamaño proporcional a la imagen 1376x768 para clavar los pies en la losa en cualquier pantalla
                    const widthClass = cls.largeSlot
                      ? 'w-[10.8%] max-w-[144px]'
                      : 'w-[9.8%] max-w-[128px]';

                    return (
                      <button
                        key={cls.id}
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={
                          locked
                            ? `Inspeccionar ${cls.displayName} (Bloqueado, requiere Nivel ${cls.unlockLevel})`
                            : `Seleccionar ${cls.displayName}`
                        }
                        onClick={() => handlePedestalClick(cls.id)}
                        className={`mrk-slot-${cls.slotKey} ${widthClass} group absolute -translate-x-1/2 -translate-y-[91%] cursor-pointer focus-visible:outline-2 focus-visible:outline-mrk-accent`}
                      >
                        {locked && (
                          <span className="mrk-rune-float pointer-events-none absolute -top-5 sm:-top-6 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-0.5 sm:gap-1 whitespace-nowrap rounded-sm border border-mrk-error bg-mrk-error-container px-1 sm:px-2 py-0.5 font-mrk-body text-[8px] sm:text-[10px] md:text-[11px] leading-tight uppercase text-mrk-on-error-container">
                            <Lock className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" aria-hidden="true" />
                            <span>NV {cls.unlockLevel}</span>
                          </span>
                        )}
                        <canvas
                          ref={(el) => {
                            spriteRefs.current[cls.id] = el;
                          }}
                          width={SPRITE_W}
                          height={SPRITE_H}
                          className="block w-full aspect-[56/72] pixelated transition-transform duration-100 ease-out group-hover:-translate-y-1"
                        />
                        <span
                          className={`pointer-events-none absolute -bottom-4 sm:-bottom-5 left-1/2 -translate-x-1/2 rounded-sm border px-1 sm:px-2 py-0.5 font-mrk-body text-[9px] sm:text-[11px] md:text-[12px] leading-[12px] md:leading-[14px] uppercase tracking-wider transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'border-mrk-primary bg-mrk-surface-high/95 text-mrk-primary'
                              : locked
                              ? 'border-mrk-outline-variant bg-mrk-surface-low/95 text-mrk-on-surface-variant'
                              : 'border-mrk-outline-variant bg-mrk-surface-low/95 text-mrk-on-surface'
                          }`}
                        >
                          {cls.shortTag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* HUD INFERIOR */}
            <section
              aria-label="Información y creación de personaje"
              className="relative z-20 flex flex-col items-center gap-2 p-2 md:absolute md:inset-x-0 md:bottom-0 md:gap-2.5 md:p-5"
            >
              <article className="w-full max-w-4xl rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-low/95 p-2.5 md:p-4 text-mrk-on-surface mrk-bevel">
                <div className="grid grid-cols-1 items-center gap-2 md:gap-4 lg:grid-cols-12">
                  <div className="flex flex-col gap-1 lg:col-span-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mrk-title text-[14px] md:text-[17px] font-bold leading-[22px] tracking-[0.5px] text-mrk-primary uppercase">
                        {selectedDef.displayName}
                      </h2>

                      {!isSelectedLocked ? (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 rounded-sm border border-mrk-primary bg-mrk-secondary-container px-2 py-0.5 font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-secondary-container"
                        >
                          DISPONIBLE
                        </span>
                      ) : (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 rounded-sm border border-mrk-error bg-mrk-error-container px-2 py-0.5 font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-error-container"
                        >
                          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>REQUIERE NIVEL {selectedDef.unlockLevel}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-mrk-on-surface-variant">
                      <Swords className="h-3.5 w-3.5 shrink-0 text-mrk-primary" aria-hidden="true" />
                      <span className="font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase tracking-[0.5px]">
                        {selectedDef.spec}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-mrk-outline-variant pt-2 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                    <p className="font-mrk-body text-[11px] md:text-[12px] leading-[18px] text-mrk-on-surface text-pretty">
                      {selectedDef.desc}
                    </p>
                  </div>
                </div>
              </article>

              {/* Fila de acciones: Anterior / Crear Personaje / Siguiente */}
              <div className="flex w-full items-center justify-center gap-2 md:gap-4">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Clase anterior"
                  className="inline-flex items-center justify-center rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid p-2 text-mrk-on-surface mrk-bevel transition-colors duration-100 ease-out hover:border-mrk-primary hover:text-mrk-primary focus-visible:outline-2 focus-visible:outline-mrk-accent cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setView('detail')}
                  className={
                    isSelectedLocked
                      ? 'inline-flex items-center justify-center gap-2 rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-high px-4 md:px-8 py-2 md:py-3 font-mrk-label text-[10px] sm:text-[12px] leading-[16px] uppercase tracking-wider text-mrk-on-surface-variant hover:border-mrk-primary hover:text-mrk-primary transition-colors cursor-pointer mrk-bevel'
                      : 'inline-flex items-center justify-center gap-2 rounded-sm border-2 border-mrk-accent bg-mrk-primary px-4 md:px-8 py-2 md:py-3 font-mrk-label text-[10px] sm:text-[12px] leading-[16px] uppercase tracking-wider text-mrk-on-primary transition-transform duration-100 ease-out hover:brightness-110 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-mrk-accent cursor-pointer mrk-bevel'
                  }
                >
                  {isSelectedLocked ? (
                    <>
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>BLOQUEADO — NIVEL {selectedDef.unlockLevel}</span>
                    </>
                  ) : (
                    <>
                      <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>CREAR PERSONAJE</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Clase siguiente"
                  className="inline-flex items-center justify-center rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid p-2 text-mrk-on-surface mrk-bevel transition-colors duration-100 ease-out hover:border-mrk-primary hover:text-mrk-primary focus-visible:outline-2 focus-visible:outline-mrk-accent cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* ===================== VISTA 2: FICHA Y ESTADÍSTICAS DEL PERSONAJE ===================== */
          <div className="relative flex flex-1 w-full h-full flex-col justify-between">
            {/* Fondo del santuario + velo */}
            <div className="pointer-events-none absolute inset-0">
              <img
                src={SANCTUARY_BG_URL}
                alt="Fondo del santuario antiguo de MU"
                className="w-full h-full object-cover object-center pixelated opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#17130C]/90 via-[#17130C]/75 to-[#17130C]/95" />
            </div>

            {/* BARRA SUPERIOR: Volver al santuario + pestañas de clase */}
            <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-mrk-outline-variant bg-mrk-surface-low/90 px-4 py-2 md:px-6 md:py-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomize(false);
                    setView('sanctuary');
                  }}
                  aria-label="Volver al santuario"
                  className="inline-flex items-center gap-1 rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid px-2.5 py-1 font-mrk-body text-[11px] md:text-[12px] uppercase text-mrk-on-surface mrk-bevel transition-colors duration-100 ease-out hover:border-mrk-primary hover:text-mrk-primary focus-visible:outline-2 focus-visible:outline-mrk-accent cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>SANTUARIO</span>
                </button>

                <h1 className="hidden sm:block font-mrk-title text-[14px] font-bold uppercase tracking-wider text-mrk-primary">
                  FICHA DE PERSONAJE
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <nav aria-label="Clases jugables" className="flex items-center gap-1">
                  {SANCTUARY_CLASSES.map((cls) => {
                    const isCurrent = cls.id === selectedId;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(cls.id);
                          setShowCustomize(false);
                        }}
                        className={
                          isCurrent
                            ? 'rounded-sm border-2 border-mrk-accent bg-mrk-primary px-2 py-1 font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-on-primary cursor-pointer'
                            : 'rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid px-2 py-1 font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-on-surface-variant transition-colors hover:border-mrk-primary cursor-pointer'
                        }
                      >
                        {cls.shortTag}
                      </button>
                    );
                  })}
                </nav>
                <div className="hidden sm:block">
                  <FullscreenButton compact />
                </div>
              </div>
            </header>

            {/* CONTENIDO CENTRAL: Héroe (Izquierda) + Atributos, Habilidades y Equipo (Derecha) */}
            <section className="relative z-20 flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-4 p-4 lg:p-6 overflow-y-auto">
              {/* COLUMNA IZQUIERDA */}
              <div className="flex flex-col items-center gap-2 text-center lg:col-span-5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {!isSelectedLocked ? (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1 rounded-sm border border-mrk-primary bg-mrk-secondary-container px-2 py-1 font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-on-secondary-container"
                    >
                      DISPONIBLE
                    </span>
                  ) : (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1 rounded-sm border border-mrk-error bg-mrk-error-container px-2 py-1 font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-on-error-container"
                    >
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>REQUIERE NIVEL {selectedDef.unlockLevel}</span>
                    </span>
                  )}

                  <span className="rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid px-2 py-1 font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-on-surface-variant">
                    {selectedDef.origin}
                  </span>
                </div>

                {/* Sprite pixel art grande */}
                <div className="relative flex items-center justify-center py-1">
                  <canvas
                    ref={detailSpriteRef}
                    width={SPRITE_W}
                    height={SPRITE_H}
                    className="w-40 h-52 md:w-48 md:h-60 pixelated"
                  />
                </div>

                <div className="flex flex-col items-center gap-1">
                  <h2 className="font-mrk-display text-[18px] md:text-[20px] leading-[28px] tracking-[1px] text-mrk-primary mrk-text-shadow uppercase">
                    {selectedDef.shortName}
                  </h2>
                  <p className="font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-secondary">
                    {selectedDef.spec}
                  </p>
                  <p className="mt-1 max-w-md font-mrk-body text-[11px] md:text-[12px] leading-[18px] text-mrk-on-surface-variant text-pretty">
                    {selectedDef.desc}
                  </p>
                </div>
              </div>

              {/* COLUMNA DERECHA */}
              <div className="grid grid-cols-1 gap-2.5 lg:col-span-7">
                {/* Tarjeta 1: Atributos Base + Métricas de Combate */}
                <article className="rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-low/95 p-3 md:p-4 text-mrk-on-surface mrk-bevel">
                  <header className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="font-mrk-title text-[14px] font-bold uppercase tracking-[0.5px] text-mrk-primary">
                      ATRIBUTOS BASE
                    </h3>
                    <span className="font-mrk-mono text-[18px] md:text-[20px] leading-[22px] uppercase text-mrk-secondary tabular-nums">
                      {selectedDef.tier}
                    </span>
                  </header>

                  <div className="mb-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                    {statRows.map((s) => {
                      const pct = Math.min(100, Math.round((s.val / s.max) * 100));
                      return (
                        <div key={s.key} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mrk-body text-[11px] md:text-[12px] leading-[14px] uppercase text-mrk-on-surface">
                              {s.label}
                            </span>
                            <span className="font-mrk-mono text-[20px] leading-[20px] text-mrk-primary tabular-nums">
                              {s.val}
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-none border border-mrk-outline-variant bg-mrk-surface-mid">
                            <div
                              className="h-full bg-mrk-primary transition-all duration-200"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-mrk-outline-variant pt-2.5 sm:grid-cols-4">
                    <div className="flex flex-col rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid p-1.5">
                      <span className="font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-surface-variant">
                        VIDA MÁX
                      </span>
                      <span className="font-mrk-mono text-[20px] leading-[22px] text-mrk-on-surface tabular-nums">
                        {selectedDef.metrics.hp}
                      </span>
                    </div>
                    <div className="flex flex-col rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid p-1.5">
                      <span className="font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-surface-variant">
                        MANÁ MÁX
                      </span>
                      <span className="font-mrk-mono text-[20px] leading-[22px] text-mrk-on-surface tabular-nums">
                        {selectedDef.metrics.mp}
                      </span>
                    </div>
                    <div className="flex flex-col rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid p-1.5">
                      <span className="font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-surface-variant">
                        ATAQUE
                      </span>
                      <span className="font-mrk-mono text-[20px] leading-[22px] text-mrk-primary tabular-nums">
                        {selectedDef.metrics.atk}
                      </span>
                    </div>
                    <div className="flex flex-col rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid p-1.5">
                      <span className="font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-surface-variant">
                        DEFENSA
                      </span>
                      <span className="font-mrk-mono text-[20px] leading-[22px] text-mrk-on-surface tabular-nums">
                        {selectedDef.metrics.def}
                      </span>
                    </div>
                  </div>
                </article>

                {/* Tarjeta 2: Habilidades Insignia y Equipo Inicial */}
                <article className="rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-low/95 p-3 md:p-4 text-mrk-on-surface mrk-bevel">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:gap-4">
                    <div className="md:col-span-7">
                      <h3 className="mb-2 font-mrk-title text-[14px] font-bold uppercase tracking-[0.5px] text-mrk-primary">
                        HABILIDADES INSIGNIA
                      </h3>
                      <ul className="flex flex-col gap-1.5">
                        {selectedDef.skills.map((sk) => (
                          <li
                            key={sk.name}
                            className="flex items-start gap-2 rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid p-1.5"
                          >
                            <SkillIcon name={sk.icon} />
                            <div className="flex flex-col min-w-0">
                              <span className="font-mrk-body text-[11px] leading-[14px] uppercase text-mrk-on-surface">
                                {sk.name}
                              </span>
                              <span className="font-mrk-body text-[10px] md:text-[11px] leading-[15px] text-mrk-on-surface-variant">
                                {sk.desc}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col justify-between gap-2 border-t border-mrk-outline-variant pt-2.5 md:col-span-5 md:border-t-0 md:border-l md:pt-0 md:pl-4">
                      <div>
                        <h3 className="mb-2 font-mrk-title text-[14px] font-bold uppercase tracking-[0.5px] text-mrk-primary">
                          EQUIPO INICIAL
                        </h3>
                        <ul className="flex flex-col gap-1.5">
                          {selectedDef.gear.map((item) => (
                            <li
                              key={item}
                              className="flex items-center gap-1.5 rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid px-2 py-1.5"
                            >
                              <Shield
                                className="h-3.5 w-3.5 shrink-0 text-mrk-secondary"
                                aria-hidden="true"
                              />
                              <span className="font-mrk-body text-[10px] md:text-[11px] leading-[14px] uppercase text-mrk-on-surface">
                                {item}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            </section>

            {/* BARRA INFERIOR: Nombre + Personalizar + Crear Personaje */}
            <footer className="relative z-20 flex flex-col items-center justify-between gap-2 border-t-2 border-mrk-outline-variant bg-mrk-surface-low/95 px-4 py-2.5 sm:flex-row md:px-6 md:py-3">
              <div className="flex w-full items-center gap-1.5 sm:w-auto">
                <label
                  htmlFor="mrk-detail-name"
                  className="whitespace-nowrap font-mrk-body text-[11px] md:text-[12px] uppercase text-mrk-on-surface-variant"
                >
                  NOMBRE:
                </label>
                <input
                  id="mrk-detail-name"
                  type="text"
                  maxLength={14}
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  placeholder="INGRESA NOMBRE"
                  className="w-full sm:w-44 rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid px-2.5 py-1.5 font-mrk-body text-[12px] uppercase text-mrk-on-surface focus:border-mrk-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRandomName}
                  aria-label="Generar nombre aleatorio"
                  title="Nombre aleatorio"
                  className="inline-flex items-center justify-center rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid p-1.5 text-mrk-on-surface hover:border-mrk-primary hover:text-mrk-primary cursor-pointer"
                >
                  <Dices className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowCustomize((v) => !v)}
                  aria-label="Personalizar subclase y colores"
                  title="Personalizar"
                  className={`inline-flex items-center justify-center rounded-sm border-2 p-1.5 cursor-pointer transition-colors ${
                    showCustomize
                      ? 'border-mrk-primary bg-mrk-secondary-container text-mrk-primary'
                      : 'border-mrk-outline-variant bg-mrk-surface-mid text-mrk-on-surface hover:border-mrk-primary hover:text-mrk-primary'
                  }`}
                >
                  <Palette className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={isSelectedLocked}
                onClick={handleCreateSubmit}
                className={
                  isSelectedLocked
                    ? 'inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-high px-6 md:px-8 py-2 md:py-2.5 font-mrk-label text-[10px] sm:text-[12px] leading-[16px] uppercase tracking-wider text-mrk-on-surface-variant opacity-80 cursor-not-allowed mrk-bevel'
                    : 'inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-sm border-2 border-mrk-accent bg-mrk-primary px-6 md:px-8 py-2 md:py-2.5 font-mrk-label text-[10px] sm:text-[12px] leading-[16px] uppercase tracking-wider text-mrk-on-primary transition-transform duration-100 ease-out hover:brightness-110 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-mrk-accent cursor-pointer mrk-bevel'
                }
              >
                {isSelectedLocked ? (
                  <>
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>BLOQUEADO — NIVEL {selectedDef.unlockLevel}</span>
                  </>
                ) : (
                  <>
                    <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>CREAR PERSONAJE</span>
                  </>
                )}
              </button>

              {/* Panel desplegable de personalización */}
              {showCustomize && (
                <div className="absolute bottom-full left-3 right-3 sm:right-auto sm:w-[440px] mb-2 z-40 rounded-sm border-2 border-mrk-primary bg-mrk-surface-low p-3 text-mrk-on-surface mrk-bevel">
                  <div className="flex items-center justify-between border-b border-mrk-outline-variant pb-2 mb-2.5">
                    <span className="font-mrk-title text-[12px] font-bold uppercase text-mrk-primary">
                      Personalización
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCustomize(false)}
                      aria-label="Cerrar personalización"
                      className="text-mrk-on-surface-variant hover:text-mrk-primary cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <span className="mb-1 block font-mrk-body text-[10px] uppercase text-mrk-on-surface-variant">
                        Especialización Inicial
                      </span>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                        {meta.subclasses.map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => setSubclass(sc.id)}
                            className={`rounded-sm border p-1.5 text-left cursor-pointer ${
                              subclass === sc.id
                                ? 'border-mrk-primary bg-mrk-secondary-container/70'
                                : 'border-mrk-outline-variant bg-mrk-surface hover:border-mrk-outline'
                            }`}
                          >
                            <div className="font-mrk-body text-[10px] uppercase text-mrk-on-surface">
                              {sc.name}
                            </div>
                            <div className="mt-0.5 font-mrk-mono text-[14px] leading-[15px] text-mrk-on-surface-variant">
                              {sc.bonusDesc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="mb-1 block font-mrk-body text-[10px] uppercase text-mrk-on-surface-variant">
                          Armadura
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {meta.armorTints.map((t) => (
                            <button
                              key={t.hex}
                              type="button"
                              onClick={() => setArmorTint(t.hex)}
                              title={t.name}
                              className={`h-6 w-6 rounded-sm border-2 cursor-pointer ${
                                armorTint === t.hex ? 'border-mrk-primary' : 'border-mrk-outline-variant'
                              }`}
                              style={{ backgroundColor: t.hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="mb-1 block font-mrk-body text-[10px] uppercase text-mrk-on-surface-variant">
                          Cabello
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {meta.hairTints.map((t) => (
                            <button
                              key={t.hex}
                              type="button"
                              onClick={() => setHairTint(t.hex)}
                              title={t.name}
                              className={`h-6 w-6 rounded-sm border-2 cursor-pointer ${
                                hairTint === t.hex ? 'border-mrk-primary' : 'border-mrk-outline-variant'
                              }`}
                              style={{ backgroundColor: t.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </footer>
          </div>
        )}

        {/* BANNER DE AVISO */}
        {toastText && (
          <div
            role="status"
            className="absolute top-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-sm border-2 border-mrk-primary bg-mrk-surface-high px-4 py-2 mrk-bevel whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-mrk-primary shrink-0" aria-hidden="true" />
            <span className="font-mrk-body text-[11px] md:text-[12px] uppercase text-mrk-on-surface">
              {toastText}
            </span>
          </div>
        )}

        {/* VENTANA DE PERSONAJES GUARDADOS */}
        {showSavedModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0a06]/80 p-3"
            onClick={() => setShowSavedModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-sm border-2 border-mrk-primary bg-mrk-surface-low p-4 md:p-5 text-mrk-on-surface mrk-bevel"
            >
              <div className="flex items-center justify-between border-b border-mrk-outline-variant pb-3">
                <h2 className="font-mrk-title text-[16px] md:text-[18px] font-bold uppercase text-mrk-primary">
                  Personajes Guardados ({savedChars.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowSavedModal(false)}
                  aria-label="Cerrar"
                  className="rounded-sm border border-mrk-outline-variant bg-mrk-surface-mid p-1.5 text-mrk-on-surface-variant hover:border-mrk-primary hover:text-mrk-primary cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {savedChars.map((ch) => {
                  const cm = CLASS_META[ch.classId];
                  const isActive = activeSaved?.id === ch.id;
                  return (
                    <div
                      key={ch.id}
                      onClick={() => setSelectedSlotId(ch.id)}
                      className={`flex cursor-pointer items-center gap-3 rounded-sm border-2 p-2.5 transition-colors mrk-bevel ${
                        isActive
                          ? 'border-mrk-primary bg-mrk-surface-high'
                          : 'border-mrk-outline-variant bg-mrk-surface hover:border-mrk-outline'
                      }`}
                    >
                      <img
                        src={cm.portraitUrl}
                        alt={cm.name}
                        referrerPolicy="no-referrer"
                        className="pixelated h-14 w-14 shrink-0 rounded-sm border border-mrk-outline-variant bg-black object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-mrk-title text-[13px] font-bold uppercase text-mrk-on-surface truncate">
                          {ch.name}
                        </p>
                        <p className="font-mrk-body text-[10px] uppercase text-mrk-primary truncate">
                          {cm.evolutions[ch.evolutionTier]} · NV.{ch.level}
                        </p>
                        <p className="font-mrk-mono text-[16px] leading-[18px] text-mrk-on-surface-variant">
                          R:{ch.resets} · Zen:{ch.zen.toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Eliminar ${ch.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteChar(ch.id);
                        }}
                        className="p-1.5 text-mrk-outline hover:text-mrk-error cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {activeSaved && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-mrk-outline-variant pt-3">
                  <div className="flex flex-wrap gap-3 font-mrk-mono text-[18px]">
                    <span className="text-[#FF5449]">STR {activeSaved.stats.str}</span>
                    <span className="text-[#4ADE80]">AGI {activeSaved.stats.agi}</span>
                    <span className="text-[#F2BF50]">VIT {activeSaved.stats.vit}</span>
                    <span className="text-[#80ACF5]">ENE {activeSaved.stats.ene}</span>
                    <span className="text-[#C084FC]">CMD {activeSaved.stats.cmd}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSavedModal(false)}
                      className="inline-flex items-center gap-1.5 rounded-sm border-2 border-mrk-outline-variant bg-mrk-surface-mid px-3 py-2 font-mrk-body text-[11px] uppercase text-mrk-on-surface mrk-bevel hover:border-mrk-primary cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Nuevo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectChar(activeSaved)}
                      className="inline-flex items-center gap-1.5 rounded-sm border-2 border-mrk-accent bg-mrk-primary px-4 py-2 font-mrk-label text-[10px] uppercase tracking-wider text-mrk-on-primary mrk-bevel hover:brightness-110 cursor-pointer"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>Entrar</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 flex items-center justify-center gap-3 border-t border-mrk-outline-variant/60 pt-3">
                <img
                  src="/assets/aistudio/file_000000007b4481f5b35a42bcddb20481_126504a8.png"
                  alt="Charly"
                  referrerPolicy="no-referrer"
                  className="pixelated h-10 w-10 shrink-0 border border-mrk-outline-variant bg-black object-contain"
                />
                <p className="font-mrk-mono text-[16px] leading-[18px] text-mrk-on-surface-variant">
                  Agradecimientos a <strong className="text-mrk-primary">Charly</strong> — &ldquo;nada podría ser mejor sin su ayuda(?)&rdquo;
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
