import { useState } from 'react';
import { getZoneExpModifier, ZONES } from '../data/world';
import { ZoneId } from '../types/game';
import { Compass, Flame, MapPin, ShieldAlert, X } from 'lucide-react';

interface DungeonSelectorModalProps {
  currentZone: ZoneId;
  playerLevel: number;
  pkLevel?: 0 | 1 | 2 | 3;
  pkClearKills?: number;
  bloodCastleOpen?: boolean;
  bloodCastleCountdownSec?: number;
  invisibilityCloaks?: number;
  devilInvitations?: number;
  onOpenChaos?: () => void;
  onWarp: (zoneId: ZoneId, floor: number) => void;
  onClose: () => void;
}

const ZONE_ORDER: ZoneId[] = [
  'lorencia',
  'noria',
  'devias',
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
  'blood_castle',
  'devil_square',
];

function formatMmSs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function DungeonSelectorModal({
  currentZone,
  playerLevel,
  pkLevel = 0,
  pkClearKills = 0,
  bloodCastleOpen = false,
  bloodCastleCountdownSec = 0,
  invisibilityCloaks = 0,
  devilInvitations = 0,
  onOpenChaos,
  onWarp,
  onClose,
}: DungeonSelectorModalProps) {
  const [floorChoice, setFloorChoice] = useState<number>(1);
  const isSerialPk = pkLevel >= 3;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-3.5">
          <div>
            <h2 className="font-pixel text-2xl font-bold text-amber-300">
              Mapa del Continente MU & Mazmorras Dinámicas
            </h2>
            <p className="text-xs text-stone-400">
              Teletranspórtate entre ciudades abiertas o genera una incursión procedural en tiempo real.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 whitespace-nowrap shrink-0"
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
            Cerrar
          </button>
        </div>

        {isSerialPk && (
          <div className="flex items-center gap-3 border-b border-red-500/60 bg-red-950/45 px-5 py-3 text-xs text-red-200">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-400" />
            <div>
              <span className="font-pixel text-sm font-bold text-red-300">
                Asesino Serial (Grado 3) — Teleport Bloqueado:{' '}
              </span>
              No puedes moverte a otros mapas mientras seas Asesino Serial. Mata{' '}
              <span className="font-mono-tabular font-bold text-amber-300">{pkClearKills} bichos</span>{' '}
              para bajar de grado.
            </div>
          </div>
        )}

        <div className="border-b border-stone-800 bg-[#0d0d13] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-stone-300">
            Nivel de Piso para Mazmorras Dinámicas (escala dificultad, botín Excelente y Jefes):
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 5, 7].map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setFloorChoice(fl)}
                className={`border px-3 py-1 font-mono-tabular text-xs font-bold ${
                  floorChoice === fl
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-stone-700 bg-[#14141c] text-stone-400 hover:text-white'
                }`}
              >
                Piso {fl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-3.5 overflow-y-auto p-5 md:grid-cols-2">
          {ZONE_ORDER.map((id) => {
            const z = ZONES[id];
            const isHere = currentZone === id;
            const underLeveled = id !== 'lorencia' && playerLevel < z.recommendedLevel;
            const zoneExp = getZoneExpModifier(id, playerLevel, z.isDynamicDungeon ? floorChoice : 1);
            const isBC = id === 'blood_castle';
            const isDS = id === 'devil_square';
            const bcLocked = isBC && (!bloodCastleOpen || invisibilityCloaks < 1);
            const dsLocked = isDS && devilInvitations < 1;

            return (
              <div
                key={id}
                className={`flex flex-col justify-between border p-4 ${
                  isHere
                    ? 'border-amber-400 bg-amber-500/10'
                    : isBC && bloodCastleOpen
                    ? 'border-rose-500/70 bg-rose-950/20'
                    : 'border-stone-800 bg-[#0d0d13]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-pixel text-lg font-bold text-white">
                      {z.type === 'event' ? (
                        <Flame className="h-4 w-4 text-rose-400 shrink-0" />
                      ) : z.isDynamicDungeon ? (
                        <ShieldAlert className="h-4 w-4 text-purple-400 shrink-0" />
                      ) : (
                        <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />
                      )}
                      {z.name}
                    </h3>
                    <span
                      className={`font-mono-tabular text-xs ${
                        underLeveled
                          ? 'text-rose-400 font-bold'
                          : zoneExp.status === 'capped'
                          ? 'text-rose-400 font-bold'
                          : zoneExp.status === 'reduced'
                          ? 'text-amber-300 font-bold'
                          : 'text-emerald-400'
                      }`}
                    >
                      Nv. {z.recommendedLevel}
                      {zoneExp.effectiveMaxLevel < 400 ? `–${zoneExp.effectiveMaxLevel}` : '+'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-amber-300/90">{z.subtitle}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px]">
                    <span className="border border-emerald-500/40 bg-emerald-950/35 px-1.5 py-0.5 text-emerald-300">
                      {z.rewardSummary}
                    </span>
                    {zoneExp.status === 'capped' ? (
                      <span className="border border-rose-500/50 bg-rose-950/45 px-1.5 py-0.5 font-bold text-rose-300">
                        Sin EXP (Nivel superado)
                      </span>
                    ) : zoneExp.status === 'reduced' ? (
                      <span className="border border-amber-500/50 bg-amber-950/45 px-1.5 py-0.5 font-bold text-amber-300">
                        EXP {Math.round(zoneExp.penaltyRatio * 100)}%
                      </span>
                    ) : (
                      <span className="border border-sky-500/40 bg-sky-950/35 px-1.5 py-0.5 text-sky-300">
                        EXP x{zoneExp.expMult.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-stone-300">{z.description}</p>

                  {isBC && (
                    <div className="mt-2.5 space-y-1 border border-rose-500/35 bg-black/40 px-2.5 py-2 text-[11px] font-mono-tabular">
                      <div className={bloodCastleOpen ? 'font-bold text-emerald-300' : 'text-amber-300'}>
                        {bloodCastleOpen
                          ? `ABIERTO AHORA · Cierra en ${formatMmSs(bloodCastleCountdownSec)}`
                          : `Cerrado · Próximo evento en ${formatMmSs(bloodCastleCountdownSec)}`}
                      </div>
                      <div className={invisibilityCloaks >= 1 ? 'text-rose-200' : 'text-rose-400'}>
                        Capas de Invisibilidad: {invisibilityCloaks} (Requiere 1)
                      </div>
                    </div>
                  )}
                  {isDS && (
                    <div className="mt-2.5 space-y-1 border border-orange-500/35 bg-black/40 px-2.5 py-2 text-[11px] font-mono-tabular">
                      <div className="font-bold text-orange-300">
                        Evento de Supervivencia · Ojo + Llave del Diablo + Chaos
                      </div>
                      <div className={devilInvitations >= 1 ? 'text-orange-200' : 'text-rose-400'}>
                        Invitaciones Devil Square: {devilInvitations} (Requiere 1)
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={isSerialPk || underLeveled || bcLocked || dsLocked}
                    onClick={() => onWarp(id, z.isDynamicDungeon ? floorChoice : 1)}
                    className="pixel-btn flex w-full items-center justify-center gap-2 py-2 font-pixel text-sm font-bold text-amber-300 disabled:opacity-40"
                  >
                    <Compass className="h-4 w-4" />
                    {isSerialPk
                      ? 'Bloqueado (Asesino Serial)'
                      : underLeveled
                      ? `Requiere Nivel ${z.recommendedLevel} (Tienes ${playerLevel})`
                      : isBC && !bloodCastleOpen
                      ? 'Evento Cerrado (cada 15 min)'
                      : isBC && invisibilityCloaks < 1
                      ? 'Falta Capa de Invisibilidad'
                      : isBC
                      ? 'Entrar a Blood Castle (1x Capa)'
                      : isDS && devilInvitations < 1
                      ? 'Falta Invitación Devil Square'
                      : isDS
                      ? 'Entrar a Devil Square (1x Invitación)'
                      : z.isDynamicDungeon
                      ? `Generar Incursión (Piso ${floorChoice})`
                      : isHere
                      ? 'Reiniciar Zona'
                      : 'Teletransportar (Warp)'}
                  </button>

                  {((isBC && invisibilityCloaks < 1) || (isDS && devilInvitations < 1)) && onOpenChaos && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenChaos();
                      }}
                      className="border border-rose-500/60 bg-rose-950/35 py-1.5 text-center font-pixel text-xs font-bold text-rose-200 hover:bg-rose-900/40"
                    >
                      {isDS ? 'Crear Invitación en Chaos Goblin' : 'Crear Capa en Chaos Goblin'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Tecla [U] o [ESC] para cerrar</span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-4 py-1.5 font-pixel text-xs font-bold text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar Menú
          </button>
        </div>
      </div>
    </div>
  );
}
