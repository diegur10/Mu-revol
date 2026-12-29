import { useState } from 'react';
import {
  Crosshair,
  Flame,
  Footprints,
  Ghost,
  Heart,
  Infinity as InfinityIcon,
  Lock,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Sword,
  Swords,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import {
  getMasterTreeNodes,
  hasClassMasterTree,
  hasUnlockedMasterTree,
  isMasterNodeUnlocked,
  MASTER_REQUIRED_LEVEL,
  MASTER_TREE_CONFIG,
  MasterTreeClassId,
  masterXpRequiredForLevel,
} from '../data/elfMasterTree';
import { CharacterState, ElfMasterBranch, ElfMasterNode } from '../types/game';

interface ElfMasterTreeViewProps {
  char: CharacterState;
  onUpgradeMasterTalent: (node: ElfMasterNode) => void;
  onResetMasterTalents: () => void;
  onOpenQuests?: () => void;
}

function renderNodeIcon(icon: ElfMasterNode['icon'], className: string) {
  switch (icon) {
    case 'triple':
      return <Swords className={className} />;
    case 'multi':
      return <Zap className={className} />;
    case 'pierce':
      return <Crosshair className={className} />;
    case 'ice':
    case 'master_ice':
      return <Snowflake className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'infinite':
      return <InfinityIcon className={className} />;
    case 'heal':
      return <Heart className={className} />;
    case 'def':
    case 'master_def':
      return <Shield className={className} />;
    case 'dmg':
      return <Sword className={className} />;
    case 'party_heal':
      return <Users className={className} />;
    case 'blessing':
      return <Sun className={className} />;
    case 'purify':
      return <Sparkles className={className} />;
    case 'goblin':
      return <Ghost className={className} />;
    case 'golem':
      return <Shield className={className} />;
    case 'assassin':
      return <Skull className={className} />;
    case 'yeti':
      return <Snowflake className={className} />;
    case 'dk':
      return <Swords className={className} />;
    case 'bali':
      return <Flame className={className} />;
    case 'soldier':
      return <Users className={className} />;
    case 'master_atk':
      return <Swords className={className} />;
    case 'master_bow':
      return <Crosshair className={className} />;
    case 'master_xbow':
      return <Target className={className} />;
    case 'master_eva':
      return <Footprints className={className} />;
  }
}

const MASTER_GOLD_STYLE = {
  border: 'border-amber-400',
  glow: 'shadow-[0_0_12px_rgba(250,204,21,0.45)]',
  bg: 'bg-amber-950/60',
  text: 'text-amber-300',
  line: '#facc15',
};

function renderBranchIcon(
  classId: MasterTreeClassId,
  branch: 'archer' | 'support' | 'summon',
  className: string
) {
  if (classId === 'dk') {
    if (branch === 'archer') return <Swords className={className} />;
    if (branch === 'support') return <Shield className={className} />;
    return <Sword className={className} />;
  }
  if (classId === 'dw') {
    if (branch === 'archer') return <Flame className={className} />;
    if (branch === 'support') return <Shield className={className} />;
    return <Sparkles className={className} />;
  }
  if (branch === 'archer') return <Crosshair className={className} />;
  if (branch === 'support') return <Heart className={className} />;
  return <Ghost className={className} />;
}

export function ElfMasterTreeView({
  char,
  onUpgradeMasterTalent,
  onResetMasterTalents,
  onOpenQuests,
}: ElfMasterTreeViewProps) {
  const treeClassId: MasterTreeClassId = hasClassMasterTree(char.classId) ? char.classId : 'fe';
  const config = MASTER_TREE_CONFIG[treeClassId];
  const treeNodes = getMasterTreeNodes(treeClassId);

  const [selectedId, setSelectedId] = useState<string>(config.defaultSelectedId);

  const unlockedMaster = hasUnlockedMasterTree(char);
  const masterTalents = char.masterTalents || {};
  const masterPoints = char.masterPoints || 0;
  const masterLevel = char.masterLevel || 0;
  const masterXp = char.masterXp || 0;
  const masterXpNeed = char.masterXpToNext || masterXpRequiredForLevel(Math.max(1, masterLevel));
  const masterXpPct = masterXpNeed > 0 ? Math.min(100, (masterXp / masterXpNeed) * 100) : 0;
  const totalMasterSpent = Object.values(masterTalents).reduce((a, b) => a + b, 0);

  const selectedNode =
    treeNodes.find((n) => n.id === selectedId) ||
    treeNodes.find((n) => n.id === config.defaultSelectedId) ||
    treeNodes[0];
  const selectedRank = masterTalents[selectedNode.id] || 0;
  const selectedReqMet = isMasterNodeUnlocked(selectedNode, masterTalents, char.stats.ene);
  const selectedCanBuy =
    unlockedMaster && masterPoints > 0 && selectedRank < selectedNode.maxRanks && selectedReqMet;

  const getBranchStyle = (branch: ElfMasterBranch) => {
    if (branch === 'master') return MASTER_GOLD_STYLE;
    const b = config.branches[branch];
    return {
      border: b.nodeBorder,
      glow: b.nodeGlow,
      bg: b.nodeBg,
      text: b.nodeText,
      line: b.stroke,
    };
  };

  const findSlot = (branch: 'archer' | 'support' | 'summon', row: number, col: number) =>
    treeNodes.find((n) => n.branch === branch && n.row === row && n.col === col);

  const renderNodeTile = (node: ElfMasterNode | undefined, compact = false) => {
    if (!node) return null;
    const rank = masterTalents[node.id] || 0;
    const reqMet = unlockedMaster && isMasterNodeUnlocked(node, masterTalents, char.stats.ene);
    const canBuy = reqMet && masterPoints > 0 && rank < node.maxRanks;
    const isSelected = selectedNode.id === node.id;
    const st = getBranchStyle(node.branch);

    return (
      <div key={node.id} className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            setSelectedId(node.id);
            if (isSelected && canBuy) {
              onUpgradeMasterTalent(node);
            }
          }}
          onDoubleClick={() => {
            if (canBuy) onUpgradeMasterTalent(node);
          }}
          title={`${node.name} (${rank}/${node.maxRanks}) — ${node.description}`}
          className={`relative flex ${compact ? 'h-12 w-12' : 'h-12 w-12 sm:h-[52px] sm:w-[52px]'} items-center justify-center border-2 transition-all ${
            rank > 0
              ? `${st.border} ${st.bg} ${st.glow}`
              : reqMet
              ? 'border-stone-500 bg-[#10182b] hover:border-amber-300/80'
              : 'border-stone-700/80 bg-[#090d16] opacity-55'
          } ${isSelected ? 'ring-2 ring-amber-200 ring-offset-1 ring-offset-[#080d1a]' : ''}`}
        >
          {renderNodeIcon(
            node.icon,
            `h-6 w-6 ${rank > 0 ? st.text : reqMet ? 'text-stone-200' : 'text-stone-500'}`
          )}
          {!reqMet && (
            <Lock className="absolute -left-1 -top-1 h-3.5 w-3.5 bg-[#080d1a] p-0.5 text-stone-400" />
          )}
          {canBuy && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center border border-emerald-200 bg-emerald-600 text-white">
              <Plus className="h-2.5 w-2.5" />
            </span>
          )}
          <span
            className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 border px-1 font-mono-tabular text-[9px] font-bold leading-tight ${
              rank >= node.maxRanks
                ? 'border-amber-300 bg-amber-950 text-amber-200'
                : rank > 0
                ? `${st.border} bg-[#080d1a] ${st.text}`
                : 'border-stone-700 bg-[#080d1a] text-stone-400'
            }`}
          >
            {rank}/{node.maxRanks}
          </span>
        </button>
        <span
          className={`mt-2 max-w-[84px] text-center font-pixel text-[10px] leading-tight ${
            rank > 0 ? 'text-white' : 'text-stone-300'
          }`}
        >
          {node.name}
        </span>
      </div>
    );
  };

  const archerNodes = {
    t0: findSlot('archer', 0, 0),
    t1l: findSlot('archer', 1, 0),
    t1r: findSlot('archer', 1, 1),
    t2l: findSlot('archer', 2, 0),
    t2r: findSlot('archer', 2, 1),
    t3: findSlot('archer', 3, 0),
  };

  const supportNodes = {
    t0: findSlot('support', 0, 0),
    t1l: findSlot('support', 1, 0),
    t1r: findSlot('support', 1, 1),
    t2l: findSlot('support', 2, 0),
    t2r: findSlot('support', 2, 1),
    t3: findSlot('support', 3, 0),
  };

  const summonNodes = {
    t0: findSlot('summon', 0, 0),
    t1l: findSlot('summon', 1, 0),
    t1r: findSlot('summon', 1, 1),
    t2l: findSlot('summon', 2, 0),
    t2c: findSlot('summon', 2, 1),
    t2r: findSlot('summon', 2, 2),
    t3: findSlot('summon', 3, 0),
  };

  const masterChain = treeNodes
    .filter((n) => n.branch === 'master')
    .sort((a, b) => a.col - b.col);

  const bArcher = config.branches.archer;
  const bSupport = config.branches.support;
  const bSummon = config.branches.summon;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-[radial-gradient(ellipse_at_top,#10203d_0%,#080d1a_55%,#05070e_100%)] p-3 sm:p-4 text-[#ece6d8]">
      {/* Ornamental Sub-Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-amber-500/45 bg-[#091122]/90 px-3 py-2">
        <div>
          <div className="font-pixel text-base sm:text-lg font-bold tracking-wide text-amber-300">
            {config.subHeaderTitle}
          </div>
          <div className="text-[11px] text-sky-200/85">
            {unlockedMaster
              ? 'Evolución Master Activa · EXP Normal x100 / EXP Master x10'
              : `Bloqueado: requiere Nivel ${MASTER_REQUIRED_LEVEL} y completar la Quest Master`}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {unlockedMaster && (
            <div className="text-right font-mono-tabular">
              <div className="text-[10px] text-purple-300">Nv. Master {masterLevel}</div>
              <div className="text-xs font-bold text-amber-300">{masterPoints} Pts Master</div>
            </div>
          )}
          <button
            type="button"
            onClick={onResetMasterTalents}
            disabled={!unlockedMaster || totalMasterSpent === 0}
            className="pixel-btn flex items-center gap-1 px-2.5 py-1 text-[11px] text-stone-200 disabled:opacity-40 whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            Reiniciar ({totalMasterSpent})
          </button>
        </div>
      </div>

      {/* Lock Banner if Master Quest not done */}
      {!unlockedMaster ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-2 border-amber-500/60 bg-[#1a130b]/90 px-4 py-2.5">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Completa las <strong>2 partes de la Quest 400</strong> (Certificado de Fuerza y Barracas de Balgass) con{' '}
              <strong>Sacerdota Devin</strong> en Misiones [J] para desbloquear este árbol y activar
              la <strong>EXP Master (x10)</strong>.
              {char.level < MASTER_REQUIRED_LEVEL && ` (Tu nivel actual: ${char.level}/400)`}
            </span>
          </div>
          {onOpenQuests && (
            <button
              type="button"
              onClick={onOpenQuests}
              className="pixel-btn flex items-center gap-1.5 border-amber-400 px-3 py-1.5 font-pixel text-xs font-bold text-amber-300 whitespace-nowrap shrink-0"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Ir a Misiones [J]
            </button>
          )}
        </div>
      ) : (
        /* Master XP Bar (x10 vs x100 Normal) */
        <div className="mb-3 border border-purple-500/45 bg-[#0e0b1f]/90 px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-[11px] font-mono-tabular">
            <span className="font-pixel font-bold text-purple-300">
              EXP Master (x10) — Nivel Master {masterLevel}
            </span>
            <span className="text-stone-300">
              {masterXp.toLocaleString()} / {masterXpNeed.toLocaleString()} ({masterXpPct.toFixed(1)}%)
            </span>
          </div>
          <div className="h-2 w-full border border-purple-700/70 bg-[#05040b]">
            <div
              className="h-full bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-300 transition-all duration-200"
              style={{ width: `${masterXpPct}%` }}
            />
          </div>
        </div>
      )}

      {/* 3 Branches Grid matching MU REVOL reference artwork */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* BRANCH 1 (ELF: Arquera | DK: Ira & Combate | DW: Destrucción) */}
        <div className={`flex flex-col items-center border p-3 ${bArcher.panelBorder} ${bArcher.panelBg}`}>
          <div className={`mb-3 flex w-full items-center justify-center gap-1.5 border-2 py-1 font-pixel text-sm font-bold ${bArcher.headerBorder} ${bArcher.headerBg} ${bArcher.headerText}`}>
            {renderBranchIcon(treeClassId, 'archer', 'h-4 w-4')}
            <span>{bArcher.title}</span>
          </div>

          {renderNodeTile(archerNodes.t0)}
          <svg className="h-6 w-44" viewBox="0 0 180 24" aria-hidden="true">
            <path d="M90 0 V10 H42 V24 M90 10 H138 V24" fill="none" stroke={bArcher.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          <div className="grid w-full grid-cols-2 justify-items-center gap-2">
            {renderNodeTile(archerNodes.t1l)}
            {renderNodeTile(archerNodes.t1r)}
          </div>
          <svg className="h-5 w-44" viewBox="0 0 180 20" aria-hidden="true">
            <path d="M42 0 V20 M138 0 V20" fill="none" stroke={bArcher.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          <div className="grid w-full grid-cols-2 justify-items-center gap-2">
            {renderNodeTile(archerNodes.t2l)}
            {renderNodeTile(archerNodes.t2r)}
          </div>
          <svg className="h-6 w-44" viewBox="0 0 180 24" aria-hidden="true">
            <path d="M42 0 V12 H138 V0 M90 12 V24" fill="none" stroke={bArcher.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          {renderNodeTile(archerNodes.t3)}
        </div>

        {/* BRANCH 2 (ELF: Soporte | DK: Defensa & Vida | DW: Barrera & Maná) */}
        <div className={`flex flex-col items-center border p-3 ${bSupport.panelBorder} ${bSupport.panelBg}`}>
          <div className={`mb-3 flex w-full items-center justify-center gap-1.5 border-2 py-1 font-pixel text-sm font-bold ${bSupport.headerBorder} ${bSupport.headerBg} ${bSupport.headerText}`}>
            {renderBranchIcon(treeClassId, 'support', 'h-4 w-4')}
            <span>{bSupport.title}</span>
          </div>

          {renderNodeTile(supportNodes.t0)}
          <svg className="h-6 w-44" viewBox="0 0 180 24" aria-hidden="true">
            <path d="M90 0 V10 H42 V24 M90 10 H138 V24" fill="none" stroke={bSupport.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          <div className="grid w-full grid-cols-2 justify-items-center gap-2">
            {renderNodeTile(supportNodes.t1l)}
            {renderNodeTile(supportNodes.t1r)}
          </div>
          <svg className="h-5 w-44" viewBox="0 0 180 20" aria-hidden="true">
            <path d="M42 0 V20 M138 0 V20" fill="none" stroke={bSupport.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          <div className="grid w-full grid-cols-2 justify-items-center gap-2">
            {renderNodeTile(supportNodes.t2l)}
            {renderNodeTile(supportNodes.t2r)}
          </div>
          <svg className="h-6 w-44" viewBox="0 0 180 24" aria-hidden="true">
            <path d="M42 0 V12 H138 V0 M90 12 V24" fill="none" stroke={bSupport.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          {renderNodeTile(supportNodes.t3)}
        </div>

        {/* BRANCH 3 (ELF: Invocadora | DK: Maestría Bélica | DW: Maestría Arcana) */}
        <div className={`flex flex-col items-center border p-3 ${bSummon.panelBorder} ${bSummon.panelBg}`}>
          <div className={`mb-3 flex w-full items-center justify-center gap-1.5 border-2 py-1 font-pixel text-sm font-bold ${bSummon.headerBorder} ${bSummon.headerBg} ${bSummon.headerText}`}>
            {renderBranchIcon(treeClassId, 'summon', 'h-4 w-4')}
            <span>{bSummon.title}</span>
          </div>

          {renderNodeTile(summonNodes.t0)}
          <svg className="h-6 w-44" viewBox="0 0 180 24" aria-hidden="true">
            <path d="M90 0 V10 H42 V24 M90 10 H138 V24" fill="none" stroke={bSummon.stroke} strokeWidth="2.5" opacity="0.85" />
          </svg>
          <div className="grid w-full grid-cols-2 justify-items-center gap-2">
            {renderNodeTile(summonNodes.t1l)}
            {renderNodeTile(summonNodes.t1r)}
          </div>
          <svg className="h-6 w-56" viewBox="0 0 220 24" aria-hidden="true">
            <path d="M62 0 V10 H36 V24 M158 0 V10 H184 V24 M62 10 H110 V24 M158 10 H110" fill="none" stroke={bSummon.stroke} strokeWidth="2.2" opacity="0.85" />
          </svg>
          <div className="grid w-full grid-cols-3 justify-items-center gap-1">
            {renderNodeTile(summonNodes.t2l, true)}
            {renderNodeTile(summonNodes.t2c, true)}
            {renderNodeTile(summonNodes.t2r, true)}
          </div>
          <svg className="h-6 w-56" viewBox="0 0 220 24" aria-hidden="true">
            <path d="M36 0 V12 H184 V0 M110 0 V24" fill="none" stroke={bSummon.stroke} strokeWidth="2.2" opacity="0.85" />
          </svg>
          {renderNodeTile(summonNodes.t3)}
        </div>
      </div>

      {/* Bottom Gold Horizontal Chain — MEJORAS MASTER */}
      <div className="mt-4 border-2 border-amber-500/60 bg-[#0d0d16]/90 px-3 py-3">
        <div className="mb-3 flex justify-center">
          <span className="border border-amber-400/80 bg-[#1a1408] px-4 py-0.5 font-pixel text-sm font-bold tracking-wider text-amber-300">
            MEJORAS MASTER
          </span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="mx-auto flex min-w-[540px] items-start justify-between gap-1 px-2">
            {masterChain.map((node, idx) => (
              <div key={node.id} className="flex flex-1 items-start">
                <div className="flex flex-col items-center shrink-0">
                  {renderNodeTile(node, true)}
                </div>
                {idx < masterChain.length - 1 && (
                  <div className="mt-6 h-1 flex-1 bg-gradient-to-r from-amber-500/80 via-yellow-300/90 to-amber-500/80" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Node Detail & Upgrade Action */}
      <div className="mt-3 flex flex-col gap-2 border border-stone-700 bg-[#090d16]/95 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`font-pixel text-sm font-bold ${getBranchStyle(selectedNode.branch).text}`}>
              {selectedNode.name}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-amber-300">
              Rango {selectedRank}/{selectedNode.maxRanks}
            </span>
            {selectedNode.minEnergy && (
              <span
                className={`text-[11px] font-mono-tabular ${
                  char.stats.ene >= selectedNode.minEnergy ? 'text-sky-300' : 'text-rose-300'
                }`}
              >
                Req. Energía: {selectedNode.minEnergy}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-stone-300">{selectedNode.description}</p>
        </div>
        <button
          type="button"
          disabled={!selectedCanBuy}
          onClick={() => onUpgradeMasterTalent(selectedNode)}
          className="pixel-btn flex shrink-0 items-center justify-center gap-1.5 border-amber-400 px-3.5 py-2 font-pixel text-xs font-bold text-amber-300 disabled:opacity-40 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          {!unlockedMaster
            ? 'Requiere Quest Master'
            : selectedRank >= selectedNode.maxRanks
            ? 'Nivel Máximo'
            : masterPoints < 1
            ? 'Sin Puntos Master'
            : !selectedReqMet
            ? 'Requisito no cumplido'
            : 'Subir Habilidad (+1)'}
        </button>
      </div>

      {/* Bottom Requirements Bar matching reference image */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border border-amber-500/45 bg-[#080c17] px-4 py-2 font-mono-tabular text-xs">
        <span className="font-pixel font-bold text-amber-300">Requisitos:</span>
        <span className="flex items-center gap-1.5 text-stone-200">
          <span>Nivel</span>
          <strong className={`border px-2 py-0.5 ${char.level >= MASTER_REQUIRED_LEVEL ? 'border-emerald-400 text-emerald-300' : 'border-stone-700 text-amber-200'}`}>
            {char.level} / {MASTER_REQUIRED_LEVEL}
          </strong>
        </span>
        <span className="flex items-center gap-1.5 text-stone-200">
          <span>{treeClassId === 'dk' ? 'Fuerza' : 'Energía'}</span>
          <strong className="border border-sky-500/60 px-2 py-0.5 text-sky-300">
            {treeClassId === 'dk' ? char.stats.str : char.stats.ene}
          </strong>
        </span>
        <span className="flex items-center gap-1.5 text-stone-200">
          <span>Puntos Master</span>
          <strong className="border border-purple-500/60 px-2 py-0.5 text-purple-300">
            {masterPoints}
          </strong>
        </span>
      </div>
    </div>
  );
}
