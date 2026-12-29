import { useEffect, useMemo, useState } from 'react';
import {
  calcChaosMixRate,
  getChaosItemRateBonus,
  isChaosWeaponItem,
  isItemPlus4Add4,
} from '../data/world';
import { CharacterState } from '../types/game';
import { PixelItemIcon } from './PixelItemIcon';
import { Coins, ShieldAlert, ShoppingBag, Sparkles, Swords, X } from 'lucide-react';

export type ShopItemKind =
  | 'hp'
  | 'mp'
  | 'antidote'
  | 'eliteHp'
  | 'eliteMp';

export interface ChaosMixPayload {
  primaryItemId: string;
  extraItemIds: string[];
  extraBless: number;
  extraSoul: number;
  extraChaos: number;
}

interface ChaosMachineModalProps {
  char: CharacterState;
  initialTab?: 'wings' | 'shop';
  onCraftChaosWeapon: (payload: ChaosMixPayload) => void;
  onCraftS1Wings: (payload: ChaosMixPayload) => void;
  onCraftBloodCloak: () => void;
  onCraftDevilInvitation: () => void;
  onCraftAbyssalBag: () => void;
  onBuyShopItem: (kind: ShopItemKind) => void;
  onClose: () => void;
}

export function ChaosMachineModal({
  char,
  initialTab = 'wings',
  onCraftChaosWeapon,
  onCraftS1Wings,
  onCraftBloodCloak,
  onCraftDevilInvitation,
  onCraftAbyssalBag,
  onBuyShopItem,
  onClose,
}: ChaosMachineModalProps) {
  const [tab, setTab] = useState<'wings' | 'shop'>(initialTab);
  const [mixMode, setMixMode] = useState<'chaos_weapon' | 'wings_s1'>('chaos_weapon');
  const [primaryId, setPrimaryId] = useState<string>('');
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [extraBless, setExtraBless] = useState<number>(0);
  const [extraSoul, setExtraSoul] = useState<number>(0);
  const [extraChaos, setExtraChaos] = useState<number>(0);

  const isSerialPk = (char.pkLevel || 0) >= 3;

  const eligibleBaseItems = useMemo(
    () => char.inventory.filter((it) => isItemPlus4Add4(it)),
    [char.inventory]
  );
  const eligibleChaosWeapons = useMemo(
    () => char.inventory.filter((it) => isChaosWeaponItem(it) && isItemPlus4Add4(it)),
    [char.inventory]
  );
  const primaryPool = mixMode === 'chaos_weapon' ? eligibleBaseItems : eligibleChaosWeapons;
  const primaryItem = primaryPool.find((i) => i.id === primaryId) || null;
  const extraPool = useMemo(
    () => eligibleBaseItems.filter((it) => it.id !== primaryId),
    [eligibleBaseItems, primaryId]
  );
  const selectedExtras = useMemo(
    () => extraPool.filter((it) => extraIds.includes(it.id)),
    [extraPool, extraIds]
  );

  const mixRate = calcChaosMixRate(
    mixMode,
    primaryItem,
    selectedExtras,
    extraBless,
    extraSoul,
    extraChaos
  );
  const mixZenCost = mixMode === 'chaos_weapon' ? 10000 : 25000;
  const maxExtraChaos = Math.max(0, char.jewels.chaos - 1);
  const canMix =
    Boolean(primaryItem) &&
    char.jewels.chaos >= 1 + extraChaos &&
    char.jewels.bless >= extraBless &&
    char.jewels.soul >= extraSoul &&
    char.zen >= mixZenCost;

  useEffect(() => {
    if (!primaryPool.some((i) => i.id === primaryId)) {
      setPrimaryId(primaryPool[0]?.id || '');
    }
    setExtraIds((prev) => prev.filter((id) => id !== primaryId && extraPool.some((i) => i.id === id)));
  }, [mixMode, primaryPool, primaryId, extraPool]);

  const toggleExtra = (id: string) => {
    setExtraIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirmMix = () => {
    if (!primaryItem || !canMix) return;
    const payload: ChaosMixPayload = {
      primaryItemId: primaryItem.id,
      extraItemIds: selectedExtras.map((x) => x.id),
      extraBless,
      extraSoul,
      extraChaos,
    };
    if (mixMode === 'chaos_weapon') onCraftChaosWeapon(payload);
    else onCraftS1Wings(payload);
    setExtraIds([]);
    setExtraBless(0);
    setExtraSoul(0);
    setExtraChaos(0);
  };
  const scrollCount = char.bloodMaterials?.scrollArchangel ?? 0;
  const boneCount = char.bloodMaterials?.bloodBone ?? 0;
  const cloakCount = char.bloodMaterials?.invisibilityCloak ?? 0;
  const eyeCount = char.bloodMaterials?.devilEye ?? 0;
  const keyCount = char.bloodMaterials?.devilKey ?? 0;
  const invCount = char.bloodMaterials?.devilInvitation ?? 0;

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 px-5 py-3.5">
          <div>
            <h2 className="font-pixel text-2xl font-bold text-amber-300">
              Chaos Goblin & Comercio de Lorencia
            </h2>
            <p className="text-xs text-stone-400">
              Consulta tu Zen, Joyas y pociones mientras realizas compras o combinaciones.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('wings')}
              className={`flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === 'wings' ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-stone-800 text-stone-400'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Alas & Blood Castle
            </button>
            <button
              type="button"
              onClick={() => setTab('shop')}
              className={`flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === 'shop' ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-stone-800 text-stone-400'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Tienda de Amy & Hanzo
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn ml-1 flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 whitespace-nowrap shrink-0"
              aria-label="Cerrar menú"
            >
              <X className="h-4 w-4" />
              Cerrar
            </button>
          </div>
        </div>

        {/* Live Zen & Jewels Wallet Bar */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-stone-800 bg-[#0b0b11] px-5 py-2.5">
          <div className="flex items-center gap-2 border border-amber-500/50 bg-amber-500/10 px-3 py-1.5">
            <Coins className="h-4 w-4 text-amber-300" />
            <span className="text-xs text-stone-300">Zen:</span>
            <span className="font-mono-tabular text-sm font-bold text-amber-300">
              {char.zen.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'bless', label: 'Bless', hex: '#6366f1', color: 'text-indigo-300 border-indigo-500/40 bg-indigo-500/10' },
                { key: 'soul', label: 'Soul', hex: '#ec4899', color: 'text-pink-300 border-pink-500/40 bg-pink-500/10' },
                { key: 'chaos', label: 'Chaos', hex: '#facc15', color: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
                { key: 'life', label: 'Life', hex: '#f472b6', color: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
              ] as const
            ).map((j) => (
              <div
                key={j.key}
                className={`flex items-center gap-1.5 border px-2.5 py-1 ${j.color}`}
              >
                <PixelItemIcon slot="jewel" color={j.hex} jewelType={j.key} size={18} />
                <span className="text-[11px] font-medium">{j.label}:</span>
                <span className="font-mono-tabular text-xs font-bold text-white">
                  {char.jewels[j.key]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'wings' && (
            <div className="space-y-4">
              <div className="border border-stone-800 bg-[#0d0d13] px-4 py-2.5 text-xs text-stone-300">
                Nota: Los objetos ahora se mejoran directamente desde tu <span className="font-bold text-amber-300">Inventario [I]</span> usando Jewel of Bless, Soul y Life. El Chaos Goblin forja <span className="font-bold text-amber-300">Alas</span> y la <span className="font-bold text-rose-300">Capa de Invisibilidad (Blood Castle)</span>.
              </div>

              {/* Classic MU Online 2-Step S1 Wings & Chaos Weapon Forge */}
              <div className="border border-amber-500/50 bg-[#120e14] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2.5">
                  <div>
                    <div className="flex items-center gap-2 font-pixel text-xl font-bold text-amber-300">
                      <Swords className="h-4 w-4 text-amber-400" />
                      Forja Clásica MU Online: Arma del Caos → Alas S1 (Nv. 180)
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Usa ítems <span className="text-amber-200 font-bold">+4+4add mínimo</span> (común o excelente) y añade joyas/ítems extra para subir el % hasta 100%. ¡Si falla se pierden los materiales!
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setMixMode('chaos_weapon'); setPrimaryId(''); setExtraIds([]); }}
                      className={`border px-3 py-1.5 font-pixel text-xs font-bold ${
                        mixMode === 'chaos_weapon'
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-stone-700 bg-[#0d0d13] text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      1. Arma del Caos (Base 40%)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMixMode('wings_s1'); setPrimaryId(''); setExtraIds([]); }}
                      className={`border px-3 py-1.5 font-pixel text-xs font-bold ${
                        mixMode === 'wings_s1'
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-stone-700 bg-[#0d0d13] text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      2. Alas S1 Nv.180 (Base 50%)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  {/* Primary Required Item */}
                  <div className="border border-stone-700/80 bg-[#0b0b11] p-3">
                    <div className="font-pixel text-xs font-bold text-amber-300 mb-1.5">
                      {mixMode === 'chaos_weapon'
                        ? 'Ítem Principal (+4+4add mín.)'
                        : 'Arma del Caos (+4+4add mín.)'}
                    </div>
                    {primaryPool.length === 0 ? (
                      <div className="text-[11px] text-rose-300/90 py-2">
                        {mixMode === 'chaos_weapon'
                          ? 'No tienes ítems +4+4add en tu inventario. Sube un ítem a +4 con Bless/Soul y usa Jewel of Life (+4add).'
                          : 'No tienes una Chaos Dragon Axe, Chaos Nature Bow o Chaos Lightning Staff +4+4add en tu inventario.'}
                      </div>
                    ) : (
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                        {primaryPool.map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => setPrimaryId(it.id)}
                            className={`w-full flex items-center justify-between gap-2 border px-2 py-1 text-left text-[11px] font-mono-tabular ${
                              primaryId === it.id
                                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                : 'border-stone-800 bg-[#12121a] text-stone-300 hover:border-stone-600'
                            }`}
                          >
                            <span className="truncate">
                              {it.name} +{it.level}
                              {it.addOpt ? ` +${it.addOpt}add` : it.excellentOpts.length > 0 ? ' (Exc)' : ''}
                            </span>
                            {it.hasLuck && <span className="text-sky-300 shrink-0">★</span>}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 pt-2 border-t border-stone-800 text-[10px] text-stone-400 font-mono-tabular">
                      Obligatorio: 1x Jewel of Chaos ({char.jewels.chaos}/1) · {mixZenCost.toLocaleString()} Zen
                    </div>
                  </div>

                  {/* Extra Items & Jewels to boost % */}
                  <div className="border border-stone-700/80 bg-[#0b0b11] p-3 space-y-2">
                    <div className="font-pixel text-xs font-bold text-emerald-300">
                      Aumentar Probabilidad (Opcional)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-tabular">
                      <div className="border border-indigo-500/35 bg-indigo-950/20 p-1.5 text-center">
                        <div className="text-indigo-300 font-bold">Bless +5%</div>
                        <div className="mt-1 flex items-center justify-center gap-1">
                          <button type="button" onClick={() => setExtraBless((v) => Math.max(0, v - 1))} className="border border-stone-700 px-1.5 text-stone-200">-</button>
                          <span className="w-4 text-white font-bold">{extraBless}</span>
                          <button type="button" onClick={() => setExtraBless((v) => Math.min(char.jewels.bless, v + 1))} className="border border-stone-700 px-1.5 text-stone-200">+</button>
                        </div>
                      </div>
                      <div className="border border-pink-500/35 bg-pink-950/20 p-1.5 text-center">
                        <div className="text-pink-300 font-bold">Soul +3%</div>
                        <div className="mt-1 flex items-center justify-center gap-1">
                          <button type="button" onClick={() => setExtraSoul((v) => Math.max(0, v - 1))} className="border border-stone-700 px-1.5 text-stone-200">-</button>
                          <span className="w-4 text-white font-bold">{extraSoul}</span>
                          <button type="button" onClick={() => setExtraSoul((v) => Math.min(char.jewels.soul, v + 1))} className="border border-stone-700 px-1.5 text-stone-200">+</button>
                        </div>
                      </div>
                      <div className="border border-amber-500/35 bg-amber-950/20 p-1.5 text-center">
                        <div className="text-amber-300 font-bold">Chaos +2%</div>
                        <div className="mt-1 flex items-center justify-center gap-1">
                          <button type="button" onClick={() => setExtraChaos((v) => Math.max(0, v - 1))} className="border border-stone-700 px-1.5 text-stone-200">-</button>
                          <span className="w-4 text-white font-bold">{extraChaos}</span>
                          <button type="button" onClick={() => setExtraChaos((v) => Math.min(maxExtraChaos, v + 1))} className="border border-stone-700 px-1.5 text-stone-200">+</button>
                        </div>
                      </div>
                    </div>

                    {extraPool.length > 0 && (
                      <div>
                        <div className="text-[10px] text-stone-400 mb-1">Ítems extra +4+4add (+% según nivel/exc):</div>
                        <div className="max-h-20 overflow-y-auto space-y-1 pr-1">
                          {extraPool.map((it) => {
                            const active = extraIds.includes(it.id);
                            return (
                              <button
                                key={it.id}
                                type="button"
                                onClick={() => toggleExtra(it.id)}
                                className={`w-full flex items-center justify-between gap-2 border px-2 py-0.5 text-[10px] font-mono-tabular ${
                                  active
                                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                                    : 'border-stone-800 bg-[#12121a] text-stone-400 hover:border-stone-600'
                                }`}
                              >
                                <span className="truncate">
                                  {it.name} +{it.level}
                                  {it.addOpt ? ` +${it.addOpt}add` : ''}
                                </span>
                                <span className="text-emerald-300 shrink-0">+{getChaosItemRateBonus(it)}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Output & Rate Summary */}
                  <div className="border border-stone-700/80 bg-[#0b0b11] p-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-pixel text-xs font-bold text-stone-200">Probabilidad de Éxito</span>
                        <span
                          className={`font-pixel text-2xl font-bold ${
                            mixRate >= 85
                              ? 'text-emerald-300'
                              : mixRate >= 60
                              ? 'text-amber-300'
                              : 'text-rose-300'
                          }`}
                        >
                          {mixRate}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full bg-stone-900 border border-stone-700 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            mixRate >= 85
                              ? 'bg-emerald-400'
                              : mixRate >= 60
                              ? 'bg-amber-400'
                              : 'bg-rose-400'
                          }`}
                          style={{ width: `${mixRate}%` }}
                        />
                      </div>
                      <div className="mt-2.5 text-[11px] text-stone-300 space-y-1">
                        {mixMode === 'chaos_weapon' ? (
                          <>
                            <div className="font-bold text-amber-300">Resultado aleatorio (1 de 3):</div>
                            <div>• Chaos Dragon Axe (DK/MG)</div>
                            <div>• Chaos Nature Bow (ELF)</div>
                            <div>• Chaos Lightning Staff (DW/MG)</div>
                          </>
                        ) : (
                          <>
                            <div className="font-bold text-sky-300">Resultado aleatorio (Req. Nv. 180):</div>
                            <div>• Alas de Satán (DK/MG)</div>
                            <div>• Alas Celestiales (DW/MG)</div>
                            <div>• Alas de Elfa (ELF)</div>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canMix}
                      onClick={handleConfirmMix}
                      className="pixel-btn mt-3 w-full py-2 font-pixel text-sm font-bold text-amber-300 disabled:opacity-40"
                    >
                      {mixMode === 'chaos_weapon'
                        ? `Forjar Arma del Caos (${mixRate}%)`
                        : `Forjar Alas S1 Nv.180 (${mixRate}%)`}
                    </button>
                  </div>
                </div>
              </div>

              {/* Blood Castle Cloak Recipe */}
              <div className="border border-rose-500/50 bg-[#170f16] p-5 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-pixel text-xl font-bold text-rose-300">
                      Capa de Invisibilidad (Entrada Blood Castle)
                    </span>
                    <span className="border border-rose-400/50 bg-rose-950/60 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-rose-200">
                      Capas listas: {cloakCount}
                    </span>
                  </div>
                  <p className="text-xs text-stone-300">
                    Entrada obligatoria para el evento Blood Castle (cada 15 min). Combina los 2 fragmentos que sueltan los monstruos junto a 1 Jewel of Chaos.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1 font-mono-tabular text-xs">
                    <span className={scrollCount >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Pergamino del Arcángel: {scrollCount}/1
                    </span>
                    <span className={boneCount >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Hueso Sangriento: {boneCount}/1
                    </span>
                    <span className={char.jewels.chaos >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Jewel of Chaos: {char.jewels.chaos}/1
                    </span>
                    <span className={char.zen >= 1500 ? 'text-amber-300' : 'text-rose-400'}>
                      1,500 Zen
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={scrollCount < 1 || boneCount < 1 || char.jewels.chaos < 1 || char.zen < 1500}
                  onClick={onCraftBloodCloak}
                  className="pixel-btn shrink-0 px-5 py-3 font-pixel text-sm font-bold text-rose-200 disabled:opacity-40 whitespace-nowrap"
                >
                  Crear Capa de Invisibilidad
                </button>
              </div>

              {/* Devil Square Invitation Recipe */}
              <div className="border border-orange-500/50 bg-[#17110d] p-5 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-pixel text-xl font-bold text-orange-300">
                      Invitación de Devil Square (Entrada)
                    </span>
                    <span className="border border-orange-400/50 bg-orange-950/60 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-orange-200">
                      Invitaciones listas: {invCount}
                    </span>
                  </div>
                  <p className="text-xs text-stone-300">
                    Combina Ojo del Diablo + Llave del Diablo + 1 Jewel of Chaos para entrar al evento Devil Square.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1 font-mono-tabular text-xs">
                    <span className={eyeCount >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Ojo del Diablo: {eyeCount}/1
                    </span>
                    <span className={keyCount >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Llave del Diablo: {keyCount}/1
                    </span>
                    <span className={char.jewels.chaos >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Jewel of Chaos: {char.jewels.chaos}/1
                    </span>
                    <span className={char.zen >= 1500 ? 'text-amber-300' : 'text-rose-400'}>
                      1,500 Zen
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={eyeCount < 1 || keyCount < 1 || char.jewels.chaos < 1 || char.zen < 1500}
                  onClick={onCraftDevilInvitation}
                  className="pixel-btn shrink-0 px-5 py-3 font-pixel text-sm font-bold text-orange-200 disabled:opacity-40 whitespace-nowrap"
                >
                  Crear Invitación Devil
                </button>
              </div>

              {/* Bolsa Abisal Recipe */}
              <div className="border border-purple-500/50 bg-[#140e1d] p-5 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-pixel text-xl font-bold text-purple-300">
                      Bolsa Abisal (Exclusiva Fragmentos 4x99)
                    </span>
                  </div>
                  <p className="text-xs text-stone-300">
                    Bolsa especial de 4 espacios donde se acumulan hasta 99 fragmentos por cuadro (Pergamino, Hueso, Ojo y Llave).
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1 font-mono-tabular text-xs">
                    <span className={char.jewels.chaos >= 1 ? 'text-emerald-300' : 'text-stone-400'}>
                      Jewel of Chaos: {char.jewels.chaos}/1
                    </span>
                    <span className={char.zen >= 2000 ? 'text-amber-300' : 'text-rose-400'}>
                      2,000 Zen
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={char.jewels.chaos < 1 || char.zen < 2000}
                  onClick={onCraftAbyssalBag}
                  className="pixel-btn shrink-0 px-5 py-3 font-pixel text-sm font-bold text-purple-200 disabled:opacity-40 whitespace-nowrap"
                >
                  Forjar Bolsa Abisal
                </button>
              </div>
            </div>
          )}

          {tab === 'shop' && (
            <div className="space-y-4">
              {isSerialPk && (
                <div className="flex items-center gap-3 border border-red-500/70 bg-red-950/40 px-4 py-3 text-xs text-red-200">
                  <ShieldAlert className="h-5 w-5 shrink-0 text-red-400" />
                  <div>
                    <div className="font-pixel text-sm font-bold text-red-300">
                      Asesino Serial (Grado 3) — Tienda Bloqueada
                    </div>
                    <div>
                      Los comerciantes rechazan venderte objetos. Mata{' '}
                      <span className="font-mono-tabular font-bold text-amber-300">
                        {char.pkClearKills || 0} bichos
                      </span>{' '}
                      más para bajar tu grado de asesino.
                    </div>
                  </div>
                </div>
              )}

              <div className="border border-amber-500/40 bg-[#14111c] px-4 py-2.5 text-xs text-stone-300">
                Nota: Las <span className="font-bold text-pink-300">Joyas (Bless, Soul, Chaos, Life)</span> y las <span className="font-bold text-emerald-300">Bolsas Extras (hasta 2 equipables)</span> ya no se venden en tienda: solo caen de <span className="font-bold text-amber-300">Élites, Élites Difíciles, Eventos (Blood Castle / Devil Square)</span> y <span className="font-bold text-amber-300">Cajas de Kundun</span>.
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { kind: 'hp' as const, name: '5x Poción de Vida Grande', desc: 'Restaura 45% HP al instante (Tecla Q)', cost: 100_000, hex: '#ef4444', color: 'text-red-400' },
                  { kind: 'mp' as const, name: '5x Poción de Maná Grande', desc: 'Restaura 45% MP al instante (Tecla E)', cost: 100_000, hex: '#38bdf8', color: 'text-sky-400' },
                  { kind: 'antidote' as const, name: '3x Antídoto de Noria', desc: 'Limpia veneno y congelamiento (Tecla R)', cost: 100_000, hex: '#34d399', color: 'text-emerald-400' },
                  { kind: 'eliteHp' as const, name: '1x Poción Elite de HP', desc: 'Restaura 100% HP al instante (uso desde inventario)', cost: 500_000, hex: '#e11d48', color: 'text-amber-300' },
                  { kind: 'eliteMp' as const, name: '1x Poción Elite de Maná', desc: 'Restaura 100% MP al instante (uso desde inventario)', cost: 500_000, hex: '#2563eb', color: 'text-amber-300' },
                ].map((item) => {
                  const isElite = item.kind === 'eliteHp' || item.kind === 'eliteMp';
                  return (
                  <div
                    key={item.kind}
                    className={`flex flex-col justify-between border p-4 ${
                      isElite
                        ? 'border-amber-500/70 bg-[#17111a]'
                        : 'border-stone-800 bg-[#0d0d13]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className={`border bg-[#09090d] p-1 ${isElite ? 'border-amber-400/70' : 'border-stone-700'}`}>
                            <PixelItemIcon slot="potion" color={item.hex} potionType={item.kind} size={28} />
                          </div>
                          <div className={`font-pixel text-base font-bold leading-tight ${item.color}`}>
                            {item.name}
                          </div>
                        </div>
                        <span className="border border-stone-700 bg-[#14141d] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-stone-200 shrink-0">
                          Tienes: {char.potions[item.kind] || 0}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-stone-400">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isSerialPk || char.zen < item.cost}
                      onClick={() => onBuyShopItem(item.kind)}
                      className="pixel-btn mt-4 w-full py-2 font-mono-tabular text-xs font-bold text-amber-300 disabled:opacity-40"
                    >
                      {isSerialPk ? 'Bloqueado (PK 3)' : `Comprar (${item.cost.toLocaleString()} Zen)`}
                    </button>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Presiona ESC o haz clic fuera del panel para volver al juego</span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-4 py-1.5 font-pixel text-xs font-bold text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Salir del Menú
          </button>
        </div>
      </div>
    </div>
  );
}
