import { CharacterState, ElfMasterNode, TalentNode } from '../types/game';
import { Lock, X } from 'lucide-react';
import { hasClassMasterTree, MASTER_TREE_CONFIG } from '../data/elfMasterTree';
import { ElfMasterTreeView } from './ElfMasterTreeView';

interface TalentTreeModalProps {
  char: CharacterState;
  onUpgradeTalent?: (node: TalentNode) => void;
  onResetTalents?: () => void;
  onUpgradeMasterTalent?: (node: ElfMasterNode) => void;
  onResetMasterTalents?: () => void;
  onOpenQuests?: () => void;
  onClose: () => void;
}

export function TalentTreeModal({
  char,
  onUpgradeMasterTalent,
  onResetMasterTalents,
  onOpenQuests,
  onClose,
}: TalentTreeModalProps) {
  const treeCfg = hasClassMasterTree(char.classId) ? MASTER_TREE_CONFIG[char.classId] : null;
  const hasTree = treeCfg !== null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-5 py-3">
          <div>
            <h2 className="font-pixel text-xl sm:text-2xl font-bold text-amber-300">
              {treeCfg ? treeCfg.modalTitle : 'Árbol de Habilidades Master'}
            </h2>
            <p className="text-xs text-stone-400">
              {treeCfg
                ? 'Se desbloquea al completar la Quest 400 (2 partes). Sube con EXP Master (x10).'
                : 'El Árbol Master está disponible actualmente para ELF, DK (Blade Master) y DW (Grand Master).'}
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

        {hasTree && onUpgradeMasterTalent && onResetMasterTalents ? (
          <ElfMasterTreeView
            char={char}
            onUpgradeMasterTalent={onUpgradeMasterTalent}
            onResetMasterTalents={onResetMasterTalents}
            onOpenQuests={onOpenQuests}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
            <Lock className="h-10 w-10 text-amber-400/70" />
            <div className="font-pixel text-lg font-bold text-amber-200">
              Árbol Master Próximamente
            </div>
            <p className="max-w-md text-xs leading-relaxed text-stone-400">
              El antiguo árbol de talentos fue retirado. El nuevo Árbol Master de Habilidades está activo para{' '}
              <span className="font-semibold text-emerald-300">ELF</span>,{' '}
              <span className="font-semibold text-rose-300">DK (Blade Master)</span> y{' '}
              <span className="font-semibold text-cyan-300">DW (Grand Master)</span>{' '}
              (requiere completar las 2 partes de la Quest 400).
            </p>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Tecla [T] o [ESC] para cerrar</span>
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
