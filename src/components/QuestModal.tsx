import {
  findMatchingRaceQuestItem,
  getCollectQuestProgress,
  isCollectQuestComplete,
  QUESTS,
  RACE_QUEST_LABELS,
} from '../data/quests';
import { ZONES } from '../data/world';
import { CharacterState, QuestDef, ZoneId } from '../types/game';
import { CheckCircle2, Compass, Package, ScrollText, Sparkles, X } from 'lucide-react';

interface QuestModalProps {
  char: CharacterState;
  currentZoneId?: ZoneId;
  focusNpcId?: string | null;
  onAcceptQuest: (quest: QuestDef) => void;
  onClaimQuest: (quest: QuestDef) => void;
  onGoToQuest?: (quest: QuestDef) => void;
  onClose: () => void;
}

const SLOT_REQ_LABEL: Record<string, string> = {
  armor: 'Armadura',
  weapon: 'Arma',
  helm: 'Yelmo',
  gloves: 'Guantes',
  boots: 'Botas',
};

export function QuestModal({
  char,
  currentZoneId,
  focusNpcId,
  onAcceptQuest,
  onClaimQuest,
  onGoToQuest,
  onClose,
}: QuestModalProps) {
  const activeQuests = char.activeQuests || {};
  const completedQuests = char.completedQuests || [];

  const sortedQuests = [...QUESTS].sort((a, b) => {
    if (focusNpcId) {
      if (a.npcId === focusNpcId && b.npcId !== focusNpcId) return -1;
      if (b.npcId === focusNpcId && a.npcId !== focusNpcId) return 1;
    }
    return a.minLevel - b.minLevel;
  });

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
            <h2 className="flex items-center gap-2 font-pixel text-2xl font-bold text-amber-300">
              <ScrollText className="h-5 w-5" />
              Misiones de NPCs & Cajas de Kundun
            </h2>
            <p className="text-xs text-stone-400">
              Completa encargos o entrega equipo de distintas razas para ganar Cajas de Kundun (+1 a +5) según el mapa.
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

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {sortedQuests.map((q) => {
            const isCompleted = completedQuests.includes(q.id);
            const isActive = q.id in activeQuests;
            const matchedRaceItem = findMatchingRaceQuestItem(char.inventory, q);
            const collectProg =
              q.objectiveType === 'collect_quest_item'
                ? getCollectQuestProgress(char.questItems, q)
                : null;
            const progress =
              q.objectiveType === 'deliver_race_item'
                ? matchedRaceItem
                  ? 1
                  : 0
                : q.objectiveType === 'collect_quest_item'
                ? collectProg?.current || 0
                : activeQuests[q.id] || 0;
            const goalTotal =
              q.objectiveType === 'collect_quest_item' ? collectProg?.total || q.goal : q.goal;
            const readyToClaim =
              isActive &&
              (q.objectiveType === 'deliver_race_item'
                ? Boolean(matchedRaceItem)
                : q.objectiveType === 'collect_quest_item'
                ? isCollectQuestComplete(char.questItems, q)
                : progress >= goalTotal);
            const isFocusedNpc = focusNpcId === q.npcId;
            const prereqMet = !q.requiresQuestId || completedQuests.includes(q.requiresQuestId);
            const unlocked = char.level >= q.minLevel && prereqMet;

            return (
              <div
                key={q.id}
                className={`border p-4 ${
                  isFocusedNpc
                    ? 'border-amber-400 bg-amber-500/10'
                    : isCompleted
                    ? 'border-stone-800 bg-[#0c0c11] opacity-65'
                    : 'border-stone-700 bg-[#14141e]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-pixel text-lg font-bold text-white">{q.title}</span>
                      <span className="text-xs text-amber-300">· {q.npcName}</span>
                      <span className="font-mono-tabular text-xs text-stone-400">
                        · Nv. {q.minLevel}+
                      </span>
                      {q.mapTierLabel && (
                        <span className="border border-stone-700 bg-stone-900 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          Mapa: {q.mapTierLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs italic leading-relaxed text-stone-300">“{q.dialogue}”</p>

                    {q.objectiveType === 'deliver_race_item' && q.requiredRace && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                        <span className="border border-amber-500/40 bg-amber-950/40 px-2 py-0.5 font-bold text-amber-200">
                          Entregar:{' '}
                          {q.requiredItemSlot
                            ? SLOT_REQ_LABEL[q.requiredItemSlot] || q.requiredItemSlot
                            : 'Equipo'}{' '}
                          de {RACE_QUEST_LABELS[q.requiredRace]}
                        </span>
                        {isActive && !isCompleted && (
                          <span
                            className={`text-[11px] font-bold ${
                              matchedRaceItem ? 'text-emerald-400' : 'text-stone-400'
                            }`}
                          >
                            {matchedRaceItem
                              ? `En bolsa: ${matchedRaceItem.name}`
                              : 'Falta obtener en botín (cualquier mapa)'}
                          </span>
                        )}
                      </div>
                    )}

                    {q.objectiveType === 'collect_quest_item' && q.requiredQuestItems && (
                      <div className="space-y-1 pt-0.5 text-xs">
                        {q.requiredQuestItems.map((req) => {
                          const owned = Math.min(req.count, char.questItems?.[req.itemId] || 0);
                          const hasReq = owned >= req.count;
                          return (
                            <div
                              key={req.itemId}
                              className={`flex flex-wrap items-center justify-between gap-2 border px-2 py-1 ${
                                hasReq
                                  ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                                  : 'border-amber-500/35 bg-amber-950/25 text-amber-200'
                              }`}
                            >
                              <span className="font-bold">
                                {hasReq ? '✓ ' : '• '}
                                {req.label} ({owned}/{req.count})
                              </span>
                              {req.hint && (
                                <span className="text-[10px] text-stone-300">{req.hint}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Rewards preview */}
                    <div className="flex flex-wrap items-center gap-3 pt-1 font-mono-tabular text-xs text-emerald-300">
                      <span>Recompensa:</span>
                      <span className="text-amber-300">+{q.rewards.zen.toLocaleString()} Zen</span>
                      <span className="text-sky-300">+{q.rewards.xp.toLocaleString()} EXP</span>
                      {q.rewards.statPoints && (
                        <span className="border border-sky-400/50 bg-sky-950/40 px-1.5 py-0.5 font-bold text-sky-200">
                          +{q.rewards.statPoints} Pts Atributo
                        </span>
                      )}
                      {q.rewards.kundunBoxTier && (
                        <span className="flex items-center gap-1 border border-yellow-500/50 bg-yellow-950/50 px-1.5 py-0.5 font-bold text-yellow-300">
                          <Package className="h-3 w-3" />
                          Caja de Kundun +{q.rewards.kundunBoxTier}
                        </span>
                      )}
                      {q.rewards.talentPoints && (
                        <span className="text-purple-300">+{q.rewards.talentPoints} Talento</span>
                      )}
                      {q.rewards.masterPoints && (
                        <span className="border border-purple-400/60 bg-purple-950/60 px-1.5 py-0.5 font-bold text-purple-200">
                          +{q.rewards.masterPoints} Pts Master
                        </span>
                      )}
                      {q.rewards.unlocksMaster && (
                        <span className="border border-amber-400/70 bg-amber-950/60 px-1.5 py-0.5 font-bold text-amber-200">
                          Desbloquea Árbol Master + EXP x10
                        </span>
                      )}
                      {q.rewards.jewels?.bless && <span>+{q.rewards.jewels.bless} Bless</span>}
                      {q.rewards.jewels?.soul && <span>+{q.rewards.jewels.soul} Soul</span>}
                      {q.rewards.jewels?.chaos && <span>+{q.rewards.jewels.chaos} Chaos</span>}
                      {q.rewards.jewels?.life && <span>+{q.rewards.jewels.life} Life</span>}
                      {q.rewards.excellentItem && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <Sparkles className="h-3 w-3" /> Equipo Excelente
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-2 sm:min-w-[185px]">
                    {isCompleted ? (
                      <div className="flex items-center gap-1.5 font-pixel text-xs font-bold text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Completada
                      </div>
                    ) : readyToClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaimQuest(q)}
                        className="pixel-btn w-full border-emerald-400 px-3 py-2 font-pixel text-xs font-bold text-emerald-300"
                      >
                        {q.objectiveType === 'deliver_race_item'
                          ? 'Entregar Ítem y Cobrar'
                          : q.objectiveType === 'collect_quest_item'
                          ? `Entregar Reliquias (${progress}/${goalTotal})`
                          : `Reclamar (${progress}/${goalTotal})`}
                      </button>
                    ) : isActive ? (
                      <div className="w-full space-y-2 text-right">
                        <div className="space-y-1">
                          <div className="font-mono-tabular text-xs font-bold text-amber-300">
                            Progreso: {progress}/{goalTotal}
                          </div>
                          <div className="h-2 w-full border border-stone-700 bg-[#09090d]">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${Math.min(100, (progress / goalTotal) * 100)}%` }}
                            />
                          </div>
                        </div>
                        {onGoToQuest && (q.targetZone || q.objectiveType === 'clear_event') && (
                          <button
                            type="button"
                            onClick={() => onGoToQuest(q)}
                            className="pixel-btn flex w-full items-center justify-center gap-1.5 border-sky-400/80 px-3 py-1.5 font-pixel text-xs font-bold text-sky-300 hover:bg-sky-950/40"
                          >
                            <Compass className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {q.objectiveType === 'clear_event'
                                ? 'Ir al evento'
                                : q.targetZone && currentZoneId === q.targetZone
                                ? 'Guiar al objetivo'
                                : 'Ir a la búsqueda'}
                            </span>
                          </button>
                        )}
                        {q.targetZone && (
                          <div className="text-[10px] font-bold text-sky-300/80">
                            Destino: {ZONES[q.targetZone].name}
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onAcceptQuest(q)}
                        className="pixel-btn w-full px-3 py-2 font-pixel text-xs font-bold text-amber-300 disabled:opacity-40"
                      >
                        {!prereqMet
                          ? 'Completa Parte 1'
                          : unlocked
                          ? 'Aceptar Misión'
                          : `Requiere Nv.${q.minLevel}`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Tecla [J] o [ESC] para cerrar</span>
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
