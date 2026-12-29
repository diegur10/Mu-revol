import { DEFAULT_HELPER_CONFIG } from '../data/classes';
import { HelperConfig } from '../types/game';
import { Bot, Check, Coins, Gem, PackageOpen, Sparkles, X } from 'lucide-react';

interface HelperModalProps {
  config: HelperConfig | undefined;
  autoHunt: boolean;
  onToggleAutoHunt: () => void;
  onUpdateConfig: (next: HelperConfig) => void;
  onClose: () => void;
}

const LOOT_FILTER_OPTIONS: {
  key: keyof Omit<HelperConfig, 'autoPickup' | 'autoPotions'>;
  label: string;
  desc: string;
  color: string;
}[] = [
  {
    key: 'pickJewels',
    label: 'Joyas (Bless, Soul, Chaos, Life)',
    desc: 'Recoge automáticamente todas las joyas valiosas del suelo',
    color: 'text-pink-300',
  },
  {
    key: 'pickExcellentItems',
    label: 'Ítems Excelentes',
    desc: 'Armas, armaduras y alas verdes Excelentes con opciones extra',
    color: 'text-emerald-300',
  },
  {
    key: 'pickKundunBoxes',
    label: 'Cajas de Kundun (+1 a +5)',
    desc: 'Cajas doradas de invasión que sueltan equipo Excelente',
    color: 'text-amber-300',
  },
  {
    key: 'pickBags',
    label: 'Bolsas Extras (+6 a +20)',
    desc: 'Expansiones de inventario',
    color: 'text-sky-300',
  },
  {
    key: 'pickBloodFragments',
    label: 'Fragmentos Blood & Devil',
    desc: 'Pergamino, Hueso Sangriento, Ojo del Diablo y Llave del Diablo (para Bolsa Abisal)',
    color: 'text-rose-200',
  },
  {
    key: 'pickNormalItems',
    label: 'Ítems Normales',
    desc: 'Equipamiento estándar (útil para vender por Zen)',
    color: 'text-stone-200',
  },
  {
    key: 'pickZen',
    label: 'Zen (Oro)',
    desc: 'Monedas de oro caídas de monstruos',
    color: 'text-yellow-300',
  },
  {
    key: 'pickPotions',
    label: 'Pociones de HP y MP',
    desc: 'Pociones rojas y azules del suelo',
    color: 'text-rose-300',
  },
];

export function HelperModal({
  config,
  autoHunt,
  onToggleAutoHunt,
  onUpdateConfig,
  onClose,
}: HelperModalProps) {
  const cfg: HelperConfig = { ...DEFAULT_HELPER_CONFIG, ...(config || {}) };

  const toggleField = (field: keyof HelperConfig) => {
    onUpdateConfig({ ...cfg, [field]: !cfg[field] });
  };

  const applyPreset = (mode: 'all' | 'valuable') => {
    if (mode === 'all') {
      onUpdateConfig({
        ...cfg,
        autoPickup: true,
        pickZen: true,
        pickPotions: true,
        pickJewels: true,
        pickNormalItems: true,
        pickExcellentItems: true,
        pickKundunBoxes: true,
        pickBags: true,
        pickBloodFragments: true,
      });
    } else {
      onUpdateConfig({
        ...cfg,
        autoPickup: true,
        pickZen: true,
        pickPotions: false,
        pickJewels: true,
        pickNormalItems: false,
        pickExcellentItems: true,
        pickKundunBoxes: true,
        pickBags: true,
        pickBloodFragments: true,
      });
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Bot className="h-6 w-6 text-emerald-400" />
            <div>
              <h2 className="font-pixel text-xl font-bold text-amber-300">
                MU Helper · Auto-Recolección
              </h2>
              <p className="text-xs text-stone-400">
                Configura qué botín recoge automáticamente tu personaje al cazar o pasar cerca.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            Cerrar
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Master Switches */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={onToggleAutoHunt}
              className={`flex items-center justify-between border-2 px-3 py-2.5 text-left transition-colors ${
                autoHunt
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-stone-700 bg-[#12111a] text-stone-300 hover:border-stone-500'
              }`}
            >
              <div>
                <div className="font-pixel text-xs font-bold">Auto-Caza [Z]</div>
                <div className="text-[10px] text-stone-400">Ataca monstruos</div>
              </div>
              <span className="font-mono-tabular text-xs font-bold">
                {autoHunt ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleField('autoPickup')}
              className={`flex items-center justify-between border-2 px-3 py-2.5 text-left transition-colors ${
                cfg.autoPickup
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-stone-700 bg-[#12111a] text-stone-300 hover:border-stone-500'
              }`}
            >
              <div>
                <div className="font-pixel text-xs font-bold">Recoger Auto</div>
                <div className="text-[10px] text-stone-400">Botín del suelo</div>
              </div>
              <span className="font-mono-tabular text-xs font-bold">
                {cfg.autoPickup ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleField('autoPotions')}
              className={`flex items-center justify-between border-2 px-3 py-2.5 text-left transition-colors ${
                cfg.autoPotions
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-stone-700 bg-[#12111a] text-stone-300 hover:border-stone-500'
              }`}
            >
              <div>
                <div className="font-pixel text-xs font-bold">Auto-Pociones</div>
                <div className="text-[10px] text-stone-400">HP &lt; 45% / MP &lt; 25%</div>
              </div>
              <span className="font-mono-tabular text-xs font-bold">
                {cfg.autoPotions ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Filter Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-stone-800 py-2.5">
            <span className="flex items-center gap-1.5 font-pixel text-sm font-bold text-amber-300">
              <Sparkles className="h-4 w-4" />
              Filtro de Objetos a Recoger
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset('all')}
                className="border border-stone-700 bg-[#14131d] px-2.5 py-1 text-[11px] font-semibold text-stone-200 hover:border-amber-400"
              >
                Agarrar Todo
              </button>
              <button
                type="button"
                onClick={() => applyPreset('valuable')}
                className="border border-emerald-500/60 bg-emerald-950/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:border-emerald-300"
              >
                Solo Valiosos (Joyas + Exc + Cajas)
              </button>
            </div>
          </div>

          {/* Individual Checkboxes */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LOOT_FILTER_OPTIONS.map((opt) => {
              const checked = cfg[opt.key];
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleField(opt.key)}
                  className={`flex items-start gap-2.5 border p-2.5 text-left transition-colors ${
                    checked
                      ? 'border-amber-400/70 bg-amber-500/10'
                      : 'border-stone-800 bg-[#100f17] opacity-70 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
                      checked
                        ? 'border-amber-300 bg-amber-400 text-black'
                        : 'border-stone-600 bg-[#09090d]'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <div className="min-w-0">
                    <div className={`font-pixel text-xs font-bold ${opt.color}`}>
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-stone-400 leading-snug">
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 border border-stone-800 bg-[#0d0d13] px-3 py-2 text-[11px] text-stone-400">
            <span className="flex items-center gap-1 text-pink-300">
              <Gem className="h-3.5 w-3.5" /> Las Joyas siempre caen con rayo de luz
            </span>
            <span className="flex items-center gap-1 text-amber-300">
              <PackageOpen className="h-3.5 w-3.5" /> Cajas Kundun se abren en Mochila
            </span>
            <span className="flex items-center gap-1 text-yellow-300">
              <Coins className="h-3.5 w-3.5" /> [Espacio] recoge todo manualmente
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Tus filtros se guardan automáticamente</span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-4 py-1.5 font-pixel text-xs font-bold text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar Helper
          </button>
        </div>
      </div>
    </div>
  );
}
