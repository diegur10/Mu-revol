import { SKILLS_BY_CLASS, SPECIAL_ABILITY_SKILL } from '../data/classes';
import { CharacterState } from '../types/game';
import { Flame, X } from 'lucide-react';

interface SkillsMasteryModalProps {
  char: CharacterState;
  onClose: () => void;
}

export function SkillsMasteryModal({
  char,
  onClose,
}: SkillsMasteryModalProps) {
  const skills =
    char.classId === 'dw' || char.classId === 'dk'
      ? [...SKILLS_BY_CLASS[char.classId]]
      : [...SKILLS_BY_CLASS[char.classId], SPECIAL_ABILITY_SKILL];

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
              Progresión de Habilidades por Uso Constante
            </h2>
            <p className="text-xs text-stone-400">
              Cada lanzamiento y golpe conectado aumenta el Rango de Maestría, reduciendo costo de maná, enfriamiento y desbloqueando efectos especiales.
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
          {skills.map((sk, idx) => {
            const prog = char.skillProgress[sk.id] || { rank: 1, uses: 0, xp: 0, xpToNext: 25 };
            const unlocked = char.level >= sk.unlockLevel;
            const dmgBonusPct = (prog.rank - 1) * 7;
            const cdReductionPct = Math.min(35, (prog.rank - 1) * 2.5);
            const pct = Math.min(100, Math.round((prog.xp / prog.xpToNext) * 100));

            return (
              <div
                key={sk.id}
                className={`border p-4 ${
                  unlocked ? 'border-stone-700 bg-[#14141e]' : 'border-stone-800 bg-[#0d0d13] opacity-60'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center border-2 font-pixel text-lg font-bold text-white"
                      style={{ borderColor: sk.color, backgroundColor: '#09090d' }}
                    >
                      {idx + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-pixel text-lg font-bold text-white">{sk.name}</h3>
                        {!unlocked && (
                          <span className="text-xs text-red-400">Desbloquea en Nivel {sk.unlockLevel}</span>
                        )}
                      </div>
                      <p className="text-xs text-stone-300">{sk.description}</p>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-stone-400 font-mono-tabular">
                        <span>Rango {prog.rank}</span>
                        <span>·</span>
                        <span>Usos: {prog.uses}</span>
                        <span>·</span>
                        <span className="text-emerald-400">+{dmgBonusPct}% Poder</span>
                        <span>·</span>
                        <span className="text-sky-400">-{cdReductionPct.toFixed(1)}% Enfriamiento</span>
                      </div>
                    </div>
                  </div>

                  <div className="w-full sm:w-52 shrink-0 space-y-2">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-stone-300 font-mono-tabular">
                        <span>EXP Maestría</span>
                        <span>
                          {prog.xp}/{prog.xpToNext}
                        </span>
                      </div>
                      <div className="h-2.5 w-full border border-stone-700 bg-[#09090d]">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mastery Rank Perks */}
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-stone-800 pt-3 sm:grid-cols-3">
                  {sk.masteryPerks.map((perk) => {
                    const active = prog.rank >= perk.rank;
                    return (
                      <div
                        key={perk.rank}
                        className={`flex items-start gap-2 border px-2.5 py-2 text-xs ${
                          active
                            ? 'border-amber-500/60 bg-amber-500/10 text-amber-200'
                            : 'border-stone-800 bg-[#0a0a0f] text-stone-500'
                        }`}
                      >
                        <Flame className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${active ? 'text-amber-400' : 'text-stone-600'}`} />
                        <div>
                          <div className="font-pixel font-bold">Rango {perk.rank}</div>
                          <div>{perk.label}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Tecla [K] o [ESC] para cerrar</span>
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
