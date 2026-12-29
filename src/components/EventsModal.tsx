import { Clock, Compass, Flame, ShieldAlert, Sparkles, X } from 'lucide-react';
import { INVASION_CONFIG_BY_ZONE, ZONES } from '../data/world';
import { ZoneId } from '../types/game';

interface EventsModalProps {
  currentZone: ZoneId;
  playerLevel: number;
  pkLevel?: 0 | 1 | 2 | 3;
  pkClearKills?: number;
  bloodCastleOpen: boolean;
  bloodCastleCountdownSec: number;
  invasionLive: boolean;
  invasionLiveSec: number;
  invasionCountdownSec: number;
  activeInvasionCount: number;
  wwLive: boolean;
  wwLiveSec: number;
  wwCountdownSec: number;
  activeWwCount: number;
  rabbitLive: boolean;
  rabbitLiveSec: number;
  rabbitCountdownSec: number;
  activeRabbitCount: number;
  rabbitZoneId: 'lorencia' | 'noria' | 'devias';
  invisibilityCloaks: number;
  devilInvitations: number;
  onWarpEvent: (zoneId: 'blood_castle' | 'devil_square' | 'lorencia' | 'noria' | 'devias') => void;
  onOpenChaos: () => void;
  onClose: () => void;
}

function formatMmSs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function EventsModal({
  currentZone,
  playerLevel,
  pkLevel = 0,
  pkClearKills = 0,
  bloodCastleOpen,
  bloodCastleCountdownSec,
  invasionLive,
  invasionLiveSec,
  invasionCountdownSec,
  activeInvasionCount,
  wwLive,
  wwLiveSec,
  wwCountdownSec,
  activeWwCount,
  rabbitLive,
  rabbitLiveSec,
  rabbitCountdownSec,
  activeRabbitCount,
  rabbitZoneId,
  invisibilityCloaks,
  devilInvitations,
  onWarpEvent,
  onOpenChaos,
  onClose,
}: EventsModalProps) {
  const isSerialPk = pkLevel >= 3;
  const invCfg = INVASION_CONFIG_BY_ZONE[currentZone] || INVASION_CONFIG_BY_ZONE.lorencia;
  const bcDef = ZONES.blood_castle;
  const dsDef = ZONES.devil_square;
  const rabbitZoneDef = ZONES[rabbitZoneId];
  const rabbitZoneName = rabbitZoneDef.name;
  const rabbitUnderLevel = rabbitZoneId !== 'lorencia' && playerLevel < rabbitZoneDef.recommendedLevel;
  const bcUnderLevel = playerLevel < bcDef.recommendedLevel;
  const dsUnderLevel = playerLevel < dsDef.recommendedLevel;
  const hasLiveEvents = invasionLive || wwLive || rabbitLive || bloodCastleOpen;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 font-pixel text-2xl font-bold text-amber-300">
              <Flame className="h-5 w-5 text-amber-400" />
              Eventos del Continente MU
            </h2>
            <p className="text-xs text-stone-400">
              Consulta los eventos activos en vivo y el tiempo restante para los próximos eventos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 whitespace-nowrap shrink-0"
            aria-label="Cerrar eventos"
          >
            <X className="h-4 w-4" />
            Cerrar
          </button>
        </div>

        {isSerialPk && (
          <div className="flex items-center gap-3 border-b border-red-500/60 bg-red-950/45 px-5 py-2.5 text-xs text-red-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
            <span>
              Asesino Serial (Grado 3): No puedes ingresar a eventos hasta eliminar{' '}
              <strong className="text-amber-300">{pkClearKills}</strong> monstruos.
            </span>
          </div>
        )}

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* LIVE EVENTS */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-pixel text-sm font-bold uppercase tracking-wider text-emerald-300">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Eventos En Vivo
              </h3>
              <span className="font-mono-tabular text-[11px] text-stone-400">
                {(invasionLive ? 1 : 0) + (wwLive ? 1 : 0) + (rabbitLive ? 1 : 0) + (bloodCastleOpen ? 1 : 0)} activo(s)
              </span>
            </div>

            {!hasLiveEvents ? (
              <div className="border border-stone-800 bg-[#0d0d13] px-4 py-3 text-xs text-stone-400">
                No hay eventos temporales en vivo en este momento. Revisa los tiempos restantes abajo.
              </div>
            ) : (
              <div className="space-y-3">
                {rabbitLive && (
                  <div className="border border-yellow-400/80 bg-yellow-950/25 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="border border-yellow-400 bg-yellow-500/20 px-2 py-0.5 font-pixel text-[10px] font-bold text-yellow-200">
                          EN VIVO
                        </span>
                        <h4 className="font-pixel text-base font-bold text-yellow-200">
                          Invasión de Conejos Dorados
                        </h4>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-yellow-300">
                        Termina en: {rabbitLiveSec > 0 ? formatMmSs(rabbitLiveSec) : 'Activa'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-stone-300">
                      Aparecieron <strong className="text-yellow-300">10 Conejos Dorados</strong> repartidos por{' '}
                      <strong className="text-white">{rabbitZoneName}</strong>. Cada conejo suelta{' '}
                      <strong className="text-amber-300">3 joyas aleatorias</strong>.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="text-emerald-300">
                        {currentZone === rabbitZoneId ? (
                          <>
                            Vivos en {rabbitZoneName}: <strong>{activeRabbitCount}</strong>
                          </>
                        ) : (
                          <>Mapa activo: <strong>{rabbitZoneName}</strong></>
                        )}
                      </span>
                      {currentZone !== rabbitZoneId && (
                        <button
                          type="button"
                          disabled={isSerialPk || rabbitUnderLevel}
                          onClick={() => onWarpEvent(rabbitZoneId)}
                          className="pixel-btn flex items-center gap-1.5 px-3 py-1 font-pixel text-[11px] font-bold text-yellow-200 disabled:opacity-40"
                        >
                          <Compass className="h-3.5 w-3.5" />
                          {rabbitUnderLevel
                            ? `Req. Nv. ${rabbitZoneDef.recommendedLevel}`
                            : `Ir a ${rabbitZoneName}`}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {wwLive && (
                  <div className="border border-purple-400/75 bg-purple-950/25 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="border border-purple-400 bg-purple-500/20 px-2 py-0.5 font-pixel text-[10px] font-bold text-purple-200">
                          EN VIVO
                        </span>
                        <h4 className="font-pixel text-base font-bold text-purple-200">
                          El mago blanco y sus orcos han invadido
                        </h4>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-purple-300">
                        Termina en: {wwLiveSec > 0 ? formatMmSs(wwLiveSec) : 'Activa'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-stone-300">
                      El <strong className="text-white">Mago Blanco (Boss)</strong> ha aparecido rodeado de{' '}
                      <strong className="text-sky-200">6 Orcos con Espada</strong> y{' '}
                      <strong className="text-sky-200">6 Orcos Arqueros</strong>.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="text-emerald-300">
                        Vivos en este mapa: <strong>{activeWwCount}</strong>
                      </span>
                      <span className="text-amber-300">
                        Orcos: 3% Ring of Wizard · Boss: Pack de Joyas
                      </span>
                    </div>
                  </div>
                )}

                {invasionLive && (
                  <div className="border border-amber-400/75 bg-amber-950/25 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="border border-amber-400 bg-amber-500/20 px-2 py-0.5 font-pixel text-[10px] font-bold text-amber-300">
                          EN VIVO
                        </span>
                        <h4 className="font-pixel text-base font-bold text-amber-200">
                          Invasión Dorada (Kundun)
                        </h4>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-amber-300">
                        Termina en: {invasionLiveSec > 0 ? formatMmSs(invasionLiveSec) : 'Activa'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-stone-300">
                      Jefes Dorados activos en todos los mapas abiertos y mazmorras. En{' '}
                      <strong className="text-white">{ZONES[currentZone].name}</strong> aparecen{' '}
                      <strong className="text-amber-300">{invCfg.mobName}</strong> (Cajas de Kundun{' '}
                      +{invCfg.tiers.join('/+')}).
                    </p>
                    <div className="mt-2 font-mono-tabular text-[11px] text-emerald-300">
                      Vivos en este mapa: <strong>{activeInvasionCount}</strong>
                    </div>
                  </div>
                )}

                {bloodCastleOpen && (
                  <div className="border border-rose-400/80 bg-rose-950/25 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="border border-rose-400 bg-rose-500/20 px-2 py-0.5 font-pixel text-[10px] font-bold text-rose-200">
                          EN VIVO
                        </span>
                        <h4 className="font-pixel text-base font-bold text-white">
                          {bcDef.name}
                        </h4>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-rose-300">
                        Cierra en: {formatMmSs(bloodCastleCountdownSec)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-stone-300">
                      {bcDef.description}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
                      <span className={invisibilityCloaks >= 1 ? 'text-emerald-300' : 'text-rose-300'}>
                        Capas de Invisibilidad: {invisibilityCloaks} (Req. 1) · Nv. Rec {bcDef.recommendedLevel}+
                      </span>
                      <span className="text-amber-300">{bcDef.rewardSummary}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSerialPk || bcUnderLevel || invisibilityCloaks < 1}
                        onClick={() => onWarpEvent('blood_castle')}
                        className="pixel-btn flex flex-1 items-center justify-center gap-2 py-2 font-pixel text-xs font-bold text-amber-300 disabled:opacity-40"
                      >
                        <Compass className="h-4 w-4" />
                        {isSerialPk
                          ? 'Bloqueado (Asesino Serial)'
                          : bcUnderLevel
                          ? `Requiere Nivel ${bcDef.recommendedLevel}`
                          : invisibilityCloaks < 1
                          ? 'Falta Capa de Invisibilidad'
                          : 'Entrar a Blood Castle (1x Capa)'}
                      </button>
                      {invisibilityCloaks < 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenChaos();
                          }}
                          className="border border-rose-500/60 bg-rose-950/40 px-3 py-2 font-pixel text-xs font-bold text-rose-200 hover:bg-rose-900/50"
                        >
                          Crear Capa en Chaos Goblin
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* UPCOMING / COUNTDOWN & ARENA EVENTS */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 font-pixel text-sm font-bold uppercase tracking-wider text-amber-300">
              <Clock className="h-4 w-4 text-amber-400" />
              Próximos Eventos y Entradas
            </h3>

            <div className="space-y-3">
              {!rabbitLive && (
                <div className="border border-stone-800 bg-[#0d0d13] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-stone-600 bg-stone-800/80 px-2 py-0.5 font-pixel text-[10px] font-bold text-stone-300">
                        TIEMPO RESTANTE
                      </span>
                      <h4 className="font-pixel text-base font-bold text-yellow-200">
                        Invasión de Conejos Dorados
                      </h4>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300">
                      Falta: {formatMmSs(rabbitCountdownSec)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Cada 10 minutos aparecen <strong className="text-white">10 Conejos Dorados</strong> únicamente en{' '}
                    <strong className="text-yellow-300">Lorencia, Noria o Devias</strong>. Cada conejo tira{' '}
                    <strong className="text-amber-300">3 joyas aleatorias</strong>.
                  </p>
                </div>
              )}

              {!wwLive && (
                <div className="border border-stone-800 bg-[#0d0d13] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-stone-600 bg-stone-800/80 px-2 py-0.5 font-pixel text-[10px] font-bold text-stone-300">
                        TIEMPO RESTANTE
                      </span>
                      <h4 className="font-pixel text-base font-bold text-purple-200">
                        El mago blanco y sus orcos han invadido
                      </h4>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300">
                      Falta: {formatMmSs(wwCountdownSec)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Cada 15 minutos invade el <strong className="text-white">Mago Blanco (Boss)</strong> con 6 Orcos con Espada y 6 Orcos Arqueros (3% Ring of Wizard y Pack de Joyas).
                  </p>
                </div>
              )}

              {!invasionLive && (
                <div className="border border-stone-800 bg-[#0d0d13] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-stone-600 bg-stone-800/80 px-2 py-0.5 font-pixel text-[10px] font-bold text-stone-300">
                        TIEMPO RESTANTE
                      </span>
                      <h4 className="font-pixel text-base font-bold text-amber-200">
                        Invasión Dorada (Kundun)
                      </h4>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300">
                      Falta: {formatMmSs(invasionCountdownSec)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Cada 15 minutos invaden Jefes Dorados en todo el continente. En{' '}
                    <strong className="text-white">{ZONES[currentZone].name}</strong> aparecerá{' '}
                    <strong className="text-amber-300">{invCfg.mobName}</strong> (Kundun +
                    {invCfg.tiers.join('/+')}).
                  </p>
                </div>
              )}

              {!bloodCastleOpen && (
                <div className="border border-stone-800 bg-[#0d0d13] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-stone-600 bg-stone-800/80 px-2 py-0.5 font-pixel text-[10px] font-bold text-stone-300">
                        TIEMPO RESTANTE
                      </span>
                      <h4 className="font-pixel text-base font-bold text-rose-200">
                        {bcDef.name}
                      </h4>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300">
                      Abre en: {formatMmSs(bloodCastleCountdownSec)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Abre cada 15 minutos por una ventana de 5 minutos. {bcDef.rewardSummary}.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
                    <span className={invisibilityCloaks >= 1 ? 'text-emerald-300' : 'text-rose-300'}>
                      Capas de Invisibilidad: {invisibilityCloaks} (Req. 1)
                    </span>
                    {invisibilityCloaks < 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenChaos();
                        }}
                        className="border border-rose-500/60 bg-rose-950/35 px-2.5 py-1 font-pixel text-[11px] font-bold text-rose-200 hover:bg-rose-900/45"
                      >
                        Crear Capa en Chaos Goblin
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Devil Square */}
              <div className="border border-orange-500/40 bg-[#0d0d13] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="border border-orange-400/70 bg-orange-950/40 px-2 py-0.5 font-pixel text-[10px] font-bold text-orange-300">
                      EVENTO ARENA
                    </span>
                    <h4 className="flex items-center gap-1.5 font-pixel text-base font-bold text-white">
                      <Sparkles className="h-4 w-4 text-orange-300" />
                      {dsDef.name}
                    </h4>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-emerald-300">
                    Nv. Rec {dsDef.recommendedLevel}+ (Tú: Nv.{playerLevel})
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-stone-300">
                  {dsDef.description}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <span className={devilInvitations >= 1 ? 'text-emerald-300' : 'text-rose-300'}>
                    Invitaciones Devil Square: {devilInvitations} (Req. 1)
                  </span>
                  <span className="text-amber-300">{dsDef.rewardSummary}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSerialPk || dsUnderLevel || devilInvitations < 1}
                    onClick={() => onWarpEvent('devil_square')}
                    className="pixel-btn flex flex-1 items-center justify-center gap-2 py-2 font-pixel text-xs font-bold text-amber-300 disabled:opacity-40"
                  >
                    <Compass className="h-4 w-4" />
                    {isSerialPk
                      ? 'Bloqueado (Asesino Serial)'
                      : dsUnderLevel
                      ? `Requiere Nivel ${dsDef.recommendedLevel}`
                      : devilInvitations < 1
                      ? 'Falta Invitación Devil Square'
                      : 'Entrar a Devil Square (1x Invitación)'}
                  </button>
                  {devilInvitations < 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenChaos();
                      }}
                      className="border border-orange-500/60 bg-orange-950/35 px-3 py-2 font-pixel text-xs font-bold text-orange-200 hover:bg-orange-900/45"
                    >
                      Crear Invitación en Chaos Goblin
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">
            Los eventos se actualizan en tiempo real cada segundo.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-4 py-1.5 font-pixel text-xs font-bold text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
