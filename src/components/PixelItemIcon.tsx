import { EquipmentItem, FragmentType, ItemRarity, ItemSlot, JewelType } from '../types/game';

type AccessoryKind = NonNullable<EquipmentItem['accessoryKind']>;

interface PixelItemIconProps {
  slot: ItemSlot | 'potion';
  color: string;
  rarity?: ItemRarity;
  size?: number;
  jewelType?: JewelType;
  fragmentType?: FragmentType;
  potionType?: 'hp' | 'mp' | 'antidote' | 'eliteHp' | 'eliteMp';
  wingTier?: 1 | 2 | 3;
  accessoryKind?: AccessoryKind;
  itemName?: string;
}

function resolveRingKind(accessoryKind: AccessoryKind | undefined, itemName: string | undefined, color: string): AccessoryKind {
  if (accessoryKind) return accessoryKind;
  const n = (itemName || '').toLowerCase();
  if (n.includes('fuego') || n.includes('fire')) return 'fire';
  if (n.includes('veneno') || n.includes('poison')) return 'poison';
  if (n.includes('tierra') || n.includes('earth')) return 'earth';
  if (n.includes('wizard') || n.includes('mago blanco')) return 'wizard';
  if (n.includes('viento') || n.includes('wind') || n.includes('mago')) return 'wind';
  if (n.includes('hielo') || n.includes('ice') || n.includes('magia') || n.includes('magic')) return 'magic';
  const c = color.toLowerCase();
  if (c.includes('ef44') || c.includes('dc26') || c.includes('b91c')) return 'poison';
  if (c.includes('f973') || c.includes('ea58') || c.includes('c241')) return 'fire';
  if (c.includes('facc') || c.includes('eab3') || c.includes('ca8a')) return 'earth';
  if (c.includes('c084') || c.includes('a855') || c.includes('f8fa')) return 'wind';
  return 'magic';
}

function resolvePendantKind(accessoryKind: AccessoryKind | undefined, itemName: string | undefined, color: string): AccessoryKind {
  if (accessoryKind) return accessoryKind;
  const n = (itemName || '').toLowerCase();
  if (n.includes('rayo') || n.includes('lightning')) return 'lightning';
  if (n.includes('hielo') || n.includes('ice')) return 'ice';
  if (n.includes('habilidad') || n.includes('ability')) return 'ability';
  if (n.includes('viento') || n.includes('wind')) return 'wind';
  if (n.includes('agua') || n.includes('water')) return 'water';
  if (n.includes('fuego') || n.includes('fire')) return 'fire';
  const c = color.toLowerCase();
  if (c.includes('22d3') || c.includes('67e8')) return 'ice';
  if (c.includes('a855') || c.includes('9333')) return 'ability';
  if (c.includes('4ade') || c.includes('22c5')) return 'wind';
  if (c.includes('86ef') || c.includes('6ee7')) return 'water';
  if (c.includes('f472') || c.includes('ec48')) return 'fire';
  return 'lightning';
}

function resolveJewelKind(
  jewelType: JewelType | undefined,
  itemName: string | undefined,
  color: string
): 'bless' | 'soul' | 'chaos' | 'life' | 'creation' | 'guardian' {
  const n = (itemName || '').toLowerCase();
  if (n.includes('creation')) return 'creation';
  if (n.includes('guardian')) return 'guardian';
  if (n.includes('bless') || jewelType === 'bless') return 'bless';
  if (n.includes('soul') || jewelType === 'soul') return 'soul';
  if (n.includes('chaos') || jewelType === 'chaos') return 'chaos';
  if (n.includes('life') || jewelType === 'life') return 'life';
  const c = color.toLowerCase();
  if (c.includes('a855') || c.includes('6366')) return 'bless';
  if (c.includes('ec48') || c.includes('f43f')) return 'soul';
  if (c.includes('facc') || c.includes('f59e')) return 'chaos';
  return 'life';
}

export function PixelItemIcon({
  slot,
  color,
  rarity = 'normal',
  size = 32,
  jewelType,
  fragmentType,
  potionType,
  wingTier,
  accessoryKind,
  itemName,
}: PixelItemIconProps) {
  const accent =
    rarity === 'ancient' ? '#38bdf8' : rarity === 'excellent' ? '#34d399' : '#facc15';
  const effectiveWingTier =
    wingTier ?? (rarity === 'ancient' ? 3 : rarity === 'excellent' ? 2 : 1);

  const ringKind = slot === 'ring' ? resolveRingKind(accessoryKind, itemName, color) : undefined;
  const pendantKind = slot === 'pendant' ? resolvePendantKind(accessoryKind, itemName, color) : undefined;
  const jewelKind = slot === 'jewel' ? resolveJewelKind(jewelType, itemName, color) : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="pixelated shrink-0"
      aria-hidden="true"
    >
      {slot === 'helm' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={color} />
          <rect x="3" y="4" width="10" height="6" fill={color} />
          <rect x="2" y="1" width="2" height="3" fill="#e2e8f0" />
          <rect x="12" y="1" width="2" height="3" fill="#e2e8f0" />
          <rect x="5" y="7" width="6" height="3" fill="#09090d" />
          <rect x="6" y="8" width="1" height="1" fill={accent} />
          <rect x="9" y="8" width="1" height="1" fill={accent} />
          <rect x="4" y="10" width="8" height="3" fill={color} />
        </>
      )}

      {slot === 'armor' && (
        <>
          <rect x="2" y="3" width="3" height="4" fill={color} />
          <rect x="11" y="3" width="3" height="4" fill={color} />
          <rect x="4" y="2" width="8" height="11" fill={color} />
          <rect x="6" y="2" width="4" height="2" fill="#09090d" />
          <rect x="6" y="5" width="4" height="5" fill="#18181f" />
          <rect x="7" y="6" width="2" height="3" fill={accent} />
          <rect x="4" y="11" width="8" height="2" fill={accent} />
        </>
      )}

      {slot === 'weapon' && (
        <>
          <rect x="11" y="1" width="3" height="3" fill="#f8fafc" />
          <rect x="9" y="3" width="3" height="3" fill={color} />
          <rect x="7" y="5" width="3" height="3" fill={color} />
          <rect x="5" y="7" width="3" height="3" fill={color} />
          <rect x="3" y="8" width="4" height="2" fill={accent} />
          <rect x="5" y="10" width="2" height="3" fill={accent} />
          <rect x="2" y="12" width="3" height="2" fill="#78350f" />
        </>
      )}

      {slot === 'gloves' && (
        <>
          <rect x="3" y="3" width="4" height="7" fill={color} />
          <rect x="9" y="3" width="4" height="7" fill={color} />
          <rect x="2" y="9" width="5" height="4" fill={accent} />
          <rect x="9" y="9" width="5" height="4" fill={accent} />
          <rect x="4" y="5" width="2" height="3" fill="#18181f" />
          <rect x="10" y="5" width="2" height="3" fill="#18181f" />
        </>
      )}

      {slot === 'boots' && (
        <>
          <rect x="3" y="3" width="4" height="8" fill={color} />
          <rect x="9" y="3" width="4" height="8" fill={color} />
          <rect x="2" y="10" width="5" height="3" fill={accent} />
          <rect x="9" y="10" width="5" height="3" fill={accent} />
          <rect x="2" y="12" width="5" height="1" fill="#09090d" />
          <rect x="9" y="12" width="5" height="1" fill="#09090d" />
        </>
      )}

      {slot === 'wings' && effectiveWingTier === 3 && (
        <>
          <rect x="0" y="1" width="5" height="3" fill="#ffffff" />
          <rect x="11" y="1" width="5" height="3" fill="#ffffff" />
          <rect x="1" y="2" width="6" height="4" fill={color} />
          <rect x="9" y="2" width="6" height="4" fill={color} />
          <rect x="2" y="6" width="5" height="5" fill={color} />
          <rect x="9" y="6" width="5" height="5" fill={color} />
          <rect x="4" y="10" width="3" height="4" fill="#facc15" />
          <rect x="9" y="10" width="3" height="4" fill="#facc15" />
          <rect x="7" y="4" width="2" height="8" fill={accent} />
        </>
      )}

      {slot === 'wings' && effectiveWingTier === 2 && (
        <>
          <rect x="1" y="2" width="5" height="3" fill={accent} />
          <rect x="10" y="2" width="5" height="3" fill={accent} />
          <rect x="1" y="4" width="6" height="4" fill={color} />
          <rect x="9" y="4" width="6" height="4" fill={color} />
          <rect x="3" y="8" width="4" height="4" fill={color} />
          <rect x="9" y="8" width="4" height="4" fill={color} />
          <rect x="7" y="5" width="2" height="7" fill="#facc15" />
        </>
      )}

      {slot === 'wings' && effectiveWingTier === 1 && (
        <>
          <rect x="1" y="3" width="5" height="3" fill={color} />
          <rect x="10" y="3" width="5" height="3" fill={color} />
          <rect x="2" y="6" width="5" height="4" fill={color} />
          <rect x="9" y="6" width="5" height="4" fill={color} />
          <rect x="4" y="9" width="3" height="3" fill={accent} />
          <rect x="9" y="9" width="3" height="3" fill={accent} />
          <rect x="7" y="5" width="2" height="6" fill={accent} />
        </>
      )}

      {slot === 'pet' && (
        <>
          <rect x="4" y="3" width="8" height="7" fill={color} />
          <rect x="2" y="5" width="2" height="4" fill={accent} />
          <rect x="12" y="5" width="2" height="4" fill={accent} />
          <rect x="5" y="5" width="2" height="2" fill="#ffffff" />
          <rect x="9" y="5" width="2" height="2" fill="#ffffff" />
          <rect x="6" y="10" width="4" height="3" fill={color} />
        </>
      )}

      {slot === 'horse' && (
        <>
          <rect x="4" y="2" width="4" height="2" fill={accent} />
          <rect x="5" y="4" width="6" height="4" fill={color} />
          <rect x="9" y="5" width="4" height="3" fill={color} />
          <rect x="10" y="5" width="2" height="1" fill="#ef4444" />
          <rect x="3" y="7" width="8" height="4" fill={color} />
          <rect x="5" y="8" width="4" height="2" fill={accent} />
          <rect x="3" y="11" width="2" height="3" fill="#27272a" />
          <rect x="9" y="11" width="2" height="3" fill="#27272a" />
        </>
      )}

      {/* Classic MU Online Rings (5 authentic 16-bit pixel sprites) */}
      {slot === 'ring' && ringKind === 'magic' && (
        <>
          {/* Deep cobalt/indigo jewel on top */}
          <rect x="7" y="2" width="2" height="2" fill="#312e81" />
          <rect x="5" y="3" width="3" height="2" fill="#1e1b4b" />
          <rect x="7" y="3" width="1" height="1" fill="#6366f1" />
          {/* Faceted silver ring band */}
          <rect x="8" y="4" width="2" height="1" fill="#f8fafc" />
          <rect x="6" y="5" width="5" height="2" fill="#cbd5e1" />
          <rect x="5" y="6" width="2" height="4" fill="#e2e8f0" />
          <rect x="10" y="6" width="2" height="4" fill="#94a3b8" />
          <rect x="5" y="10" width="6" height="2" fill="#94a3b8" />
          <rect x="6" y="11" width="4" height="1" fill="#64748b" />
          <rect x="7" y="7" width="3" height="3" fill="#09090d" />
        </>
      )}

      {slot === 'ring' && ringKind === 'fire' && (
        <>
          {/* Warm fiery amber/bronze jewel on top */}
          <rect x="5" y="3" width="4" height="2" fill="#7c2d12" />
          <rect x="6" y="3" width="2" height="1" fill="#fb923c" />
          <rect x="8" y="4" width="2" height="1" fill="#f8fafc" />
          {/* Silver pixelated ring band */}
          <rect x="6" y="5" width="5" height="2" fill="#e2e8f0" />
          <rect x="5" y="6" width="2" height="4" fill="#f1f5f9" />
          <rect x="10" y="6" width="2" height="4" fill="#94a3b8" />
          <rect x="6" y="10" width="5" height="2" fill="#94a3b8" />
          <rect x="7" y="11" width="3" height="1" fill="#64748b" />
          <rect x="7" y="7" width="3" height="3" fill="#09090d" />
        </>
      )}

      {slot === 'ring' && ringKind === 'poison' && (
        <>
          {/* Crimson-ruby faceted crown on top */}
          <rect x="6" y="2" width="3" height="1" fill="#7f1d1d" />
          <rect x="5" y="3" width="5" height="2" fill="#991b1b" />
          <rect x="7" y="3" width="1" height="1" fill="#fecaca" />
          {/* Silver pixelated ring band */}
          <rect x="6" y="5" width="5" height="2" fill="#f8fafc" />
          <rect x="5" y="6" width="2" height="4" fill="#e2e8f0" />
          <rect x="10" y="6" width="2" height="4" fill="#94a3b8" />
          <rect x="6" y="10" width="5" height="2" fill="#94a3b8" />
          <rect x="7" y="11" width="3" height="1" fill="#64748b" />
          <rect x="7" y="7" width="3" height="3" fill="#09090d" />
        </>
      )}

      {slot === 'ring' && ringKind === 'earth' && (
        <>
          {/* Thick bright golden-yellow & bronze band */}
          <rect x="5" y="3" width="4" height="3" fill="#fef08a" />
          <rect x="6" y="3" width="2" height="2" fill="#facc15" />
          <rect x="8" y="4" width="3" height="2" fill="#fde047" />
          <rect x="5" y="6" width="2" height="5" fill="#e2e8f0" />
          <rect x="10" y="6" width="2" height="5" fill="#b45309" />
          <rect x="6" y="10" width="5" height="2" fill="#a16207" />
          <rect x="7" y="11" width="3" height="1" fill="#78350f" />
          <rect x="7" y="6" width="3" height="4" fill="#09090d" />
        </>
      )}

      {slot === 'ring' && ringKind === 'wind' && (
        <>
          {/* Violet-pink gem top-left on pearlescent white/gold band */}
          <rect x="5" y="3" width="3" height="3" fill="#a855f7" />
          <rect x="6" y="3" width="1" height="1" fill="#f3e8ff" />
          <rect x="8" y="4" width="3" height="2" fill="#f8fafc" />
          <rect x="5" y="6" width="2" height="4" fill="#f8fafc" />
          <rect x="10" y="6" width="2" height="3" fill="#e2e8f0" />
          <rect x="10" y="8" width="2" height="2" fill="#facc15" />
          <rect x="6" y="10" width="4" height="2" fill="#cbd5e1" />
          <rect x="7" y="6" width="3" height="4" fill="#09090d" />
        </>
      )}

      {slot === 'ring' && ringKind === 'wizard' && (
        <>
          {/* Ring of Wizard: glowing purple-cyan arcane gem on ornate gold & platinum band */}
          <rect x="6" y="1" width="4" height="2" fill="#38bdf8" />
          <rect x="5" y="2" width="6" height="3" fill="#9333ea" />
          <rect x="7" y="2" width="2" height="2" fill="#e0f2fe" />
          <rect x="4" y="4" width="2" height="2" fill="#facc15" />
          <rect x="10" y="4" width="2" height="2" fill="#facc15" />
          <rect x="4" y="6" width="2" height="4" fill="#e2e8f0" />
          <rect x="10" y="6" width="2" height="4" fill="#cbd5e1" />
          <rect x="5" y="10" width="6" height="2" fill="#eab308" />
          <rect x="6" y="11" width="4" height="1" fill="#a16207" />
          <rect x="6" y="6" width="4" height="4" fill="#09090d" />
        </>
      )}

      {/* Classic MU Online Pendants (6 authentic 16-bit pixel sprites) */}
      {slot === 'pendant' && pendantKind === 'lightning' && (
        <>
          {/* Gunmetal chain loop top-right */}
          <rect x="7" y="3" width="6" height="1" fill="#94a3b8" />
          <rect x="7" y="4" width="1" height="3" fill="#64748b" />
          <rect x="12" y="4" width="1" height="3" fill="#475569" />
          <rect x="8" y="6" width="4" height="2" fill="#64748b" />
          <rect x="6" y="7" width="2" height="2" fill="#cbd5e1" />
          {/* Glowing electric blue lightning orb bottom-left */}
          <rect x="4" y="8" width="4" height="5" fill="#1d4ed8" />
          <rect x="3" y="9" width="5" height="3" fill="#38bdf8" />
          <rect x="5" y="9" width="1" height="3" fill="#e0f2fe" />
          <rect x="4" y="12" width="3" height="2" fill="#1e3a8a" />
        </>
      )}

      {slot === 'pendant' && pendantKind === 'ice' && (
        <>
          {/* Silver chain loop top-right */}
          <rect x="7" y="3" width="5" height="1" fill="#e2e8f0" />
          <rect x="6" y="4" width="1" height="3" fill="#cbd5e1" />
          <rect x="11" y="4" width="1" height="4" fill="#94a3b8" />
          <rect x="8" y="6" width="3" height="2" fill="#cbd5e1" />
          {/* Icy cyan crystal cluster bottom-left */}
          <rect x="5" y="8" width="2" height="2" fill="#e0f2fe" />
          <rect x="3" y="9" width="4" height="4" fill="#22d3ee" />
          <rect x="4" y="10" width="2" height="2" fill="#cffafe" />
          <rect x="3" y="12" width="3" height="2" fill="#0284c7" />
          <rect x="8" y="8" width="2" height="2" fill="#a5f3fc" />
        </>
      )}

      {slot === 'pendant' && pendantKind === 'ability' && (
        <>
          {/* Silver clasp top-right */}
          <rect x="7" y="3" width="5" height="1" fill="#94a3b8" />
          <rect x="7" y="4" width="1" height="2" fill="#cbd5e1" />
          <rect x="11" y="4" width="1" height="2" fill="#64748b" />
          <rect x="8" y="5" width="3" height="1" fill="#475569" />
          {/* Purple & gold winged amulet bottom-left */}
          <rect x="4" y="5" width="2" height="3" fill="#9333ea" />
          <rect x="9" y="6" width="3" height="3" fill="#7e22ce" />
          <rect x="6" y="6" width="3" height="2" fill="#fde047" />
          <rect x="4" y="9" width="4" height="3" fill="#a855f7" />
          <rect x="5" y="10" width="2" height="1" fill="#f3e8ff" />
          <rect x="3" y="11" width="2" height="2" fill="#ca8a04" />
        </>
      )}

      {slot === 'pendant' && pendantKind === 'wind' && (
        <>
          {/* Dark silver triangle loop top-right */}
          <rect x="8" y="3" width="4" height="1" fill="#cbd5e1" />
          <rect x="7" y="4" width="1" height="2" fill="#94a3b8" />
          <rect x="11" y="4" width="1" height="3" fill="#64748b" />
          <rect x="8" y="6" width="3" height="1" fill="#94a3b8" />
          {/* Emerald-green crystal wing bottom-left */}
          <rect x="6" y="5" width="2" height="3" fill="#4ade80" />
          <rect x="4" y="7" width="4" height="4" fill="#22c55e" />
          <rect x="5" y="8" width="2" height="2" fill="#bbf7d0" />
          <rect x="3" y="10" width="3" height="3" fill="#15803d" />
        </>
      )}

      {slot === 'pendant' && pendantKind === 'water' && (
        <>
          {/* Silver chain loop top-right */}
          <rect x="7" y="3" width="5" height="1" fill="#cbd5e1" />
          <rect x="7" y="4" width="1" height="3" fill="#94a3b8" />
          <rect x="11" y="4" width="1" height="3" fill="#64748b" />
          <rect x="8" y="6" width="3" height="2" fill="#cbd5e1" />
          {/* Mint-green water drop crystals bottom-left */}
          <rect x="5" y="7" width="3" height="2" fill="#fef08a" />
          <rect x="3" y="9" width="4" height="4" fill="#4ade80" />
          <rect x="4" y="10" width="2" height="2" fill="#dcfce7" />
          <rect x="9" y="8" width="2" height="2" fill="#86efac" />
          <rect x="3" y="12" width="3" height="1" fill="#16a34a" />
        </>
      )}

      {slot === 'pendant' && pendantKind === 'fire' && (
        <>
          {/* White-silver clasp top-right */}
          <rect x="7" y="3" width="5" height="1" fill="#e2e8f0" />
          <rect x="6" y="4" width="1" height="3" fill="#cbd5e1" />
          <rect x="11" y="4" width="1" height="4" fill="#94a3b8" />
          <rect x="8" y="6" width="3" height="2" fill="#cbd5e1" />
          {/* Rose-pink & cream-gold flame drop bottom-left */}
          <rect x="5" y="6" width="3" height="3" fill="#fef08a" />
          <rect x="4" y="8" width="3" height="4" fill="#f472b6" />
          <rect x="5" y="9" width="1" height="2" fill="#fdf2f8" />
          <rect x="4" y="11" width="3" height="2" fill="#a21caf" />
        </>
      )}

      {(slot === 'bag' || slot === 'bag2') && (
        <>
          <rect x="5" y="2" width="6" height="2" fill={accent} />
          <rect x="4" y="4" width="8" height="2" fill="#27272a" />
          <rect x="3" y="6" width="10" height="7" fill={color} />
          <rect x="4" y="7" width="8" height="3" fill={color} />
          <rect x="7" y="8" width="2" height="2" fill={accent} />
          <rect x="3" y="12" width="10" height="2" fill="#18181b" />
        </>
      )}

      {slot === 'box' && (
        <>
          <rect x="2" y="4" width="12" height="2" fill="#fde047" />
          <rect x="2" y="6" width="12" height="7" fill={color} />
          <rect x="2" y="6" width="2" height="7" fill="#facc15" />
          <rect x="12" y="6" width="2" height="7" fill="#facc15" />
          <rect x="6" y="7" width="4" height="3" fill="#fef08a" />
          <rect x="7" y="8" width="2" height="2" fill="#dc2626" />
          <rect x="2" y="12" width="12" height="2" fill="#78350f" />
        </>
      )}

      {slot === 'abyssal' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill="#c084fc" />
          <rect x="4" y="3" width="8" height="2" fill="#1e1b4b" />
          <rect x="2" y="5" width="12" height="8" fill="#581c87" />
          <rect x="3" y="6" width="10" height="6" fill={color} />
          <rect x="6" y="7" width="4" height="4" fill="#fde047" />
          <rect x="7" y="8" width="2" height="2" fill="#f43f5e" />
          <rect x="3" y="13" width="10" height="2" fill="#3b0764" />
        </>
      )}

      {/* Classic MU Online Jewels matched by name/type */}
      {slot === 'jewel' && jewelKind === 'bless' && (
        <>
          {/* Jewel of Bless: tall inverted-kite blue-violet diamond */}
          <rect x="7" y="1" width="2" height="1" fill="#c7d2fe" />
          <rect x="5" y="2" width="6" height="2" fill="#4f46e5" />
          <rect x="8" y="2" width="2" height="2" fill="#a5b4fc" />
          <rect x="3" y="4" width="10" height="2" fill="#6366f1" />
          <rect x="8" y="4" width="2" height="2" fill="#e0e7ff" />
          {/* Bright lavender-blue widest ridge */}
          <rect x="2" y="5" width="12" height="2" fill="#a5b4fc" />
          <rect x="4" y="5" width="6" height="1" fill="#e0e7ff" />
          {/* Tall tapering lower cone */}
          <rect x="3" y="7" width="10" height="2" fill="#6366f1" />
          <rect x="7" y="7" width="2" height="2" fill="#818cf8" />
          <rect x="4" y="9" width="8" height="2" fill="#4f46e5" />
          <rect x="7" y="9" width="2" height="2" fill="#818cf8" />
          <rect x="5" y="11" width="6" height="2" fill="#6366f1" />
          <rect x="6" y="13" width="4" height="1" fill="#818cf8" />
          <rect x="7" y="14" width="2" height="1" fill="#c7d2fe" />
        </>
      )}

      {slot === 'jewel' && jewelKind === 'soul' && (
        <>
          {/* Jewel of Soul: flat-top faceted pink/ruby diamond */}
          <rect x="4" y="2" width="8" height="1" fill="#f9a8d4" />
          <rect x="3" y="3" width="10" height="2" fill="#f43f5e" />
          <rect x="5" y="3" width="3" height="1" fill="#fda4af" />
          <rect x="10" y="3" width="2" height="2" fill="#fbcfe8" />
          {/* Bright pale pink girdle band */}
          <rect x="2" y="5" width="12" height="2" fill="#fbcfe8" />
          <rect x="4" y="5" width="8" height="1" fill="#fdf2f8" />
          {/* Faceted crimson-pink lower cone */}
          <rect x="3" y="7" width="10" height="2" fill="#fb7185" />
          <rect x="5" y="7" width="3" height="2" fill="#e11d48" />
          <rect x="9" y="7" width="2" height="2" fill="#f472b6" />
          <rect x="4" y="9" width="8" height="2" fill="#e11d48" />
          <rect x="7" y="9" width="2" height="2" fill="#f472b6" />
          <rect x="5" y="11" width="6" height="2" fill="#be123c" />
          <rect x="7" y="11" width="2" height="2" fill="#ec4899" />
          <rect x="6" y="13" width="4" height="1" fill="#f472b6" />
          <rect x="7" y="14" width="2" height="1" fill="#fbcfe8" />
        </>
      )}

      {slot === 'jewel' && jewelKind === 'chaos' && (
        <>
          {/* Jewel of Chaos: vertical golden-amber prism crystal */}
          <rect x="6" y="1" width="4" height="1" fill="#92400e" />
          <rect x="5" y="2" width="6" height="2" fill="#fef08a" />
          <rect x="4" y="4" width="8" height="4" fill="#facc15" />
          <rect x="6" y="4" width="3" height="3" fill="#fef9c3" />
          <rect x="11" y="4" width="1" height="7" fill="#fef3c7" />
          <rect x="4" y="8" width="7" height="4" fill="#f97316" />
          <rect x="5" y="7" width="4" height="3" fill="#fb923c" />
          <rect x="5" y="12" width="6" height="2" fill="#b45309" />
          <rect x="6" y="14" width="4" height="1" fill="#78350f" />
          {/* Subtle dark bronze edge */}
          <rect x="4" y="4" width="1" height="7" fill="#92400e" />
        </>
      )}

      {slot === 'jewel' && jewelKind === 'life' && (
        <>
          {/* Jewel of Life: octagonal dark charcoal/silver-grey faceted crystal */}
          {/* Top light-grey/silver flat crown */}
          <rect x="5" y="1" width="6" height="1" fill="#b8b5aa" />
          <rect x="4" y="2" width="8" height="2" fill="#70706c" />
          <rect x="5" y="2" width="5" height="2" fill="#a8a59b" />
          <rect x="6" y="2" width="2" height="1" fill="#c4c2b8" />
          {/* Main vertical charcoal octagonal body */}
          <rect x="3" y="4" width="10" height="8" fill="#232322" />
          {/* Outer vertical dark facets */}
          <rect x="3" y="4" width="1" height="8" fill="#323230" />
          <rect x="12" y="4" width="1" height="8" fill="#323230" />
          {/* Diagonal inner sheen */}
          <rect x="5" y="4" width="2" height="2" fill="#3f3f3c" />
          <rect x="6" y="6" width="2" height="3" fill="#333331" />
          <rect x="7" y="9" width="2" height="2" fill="#2c2c2a" />
          <rect x="9" y="4" width="1" height="3" fill="#171716" />
          <rect x="8" y="6" width="2" height="3" fill="#141413" />
          <rect x="9" y="9" width="1" height="2" fill="#121211" />
          {/* Mid-grey side bands (middle & lower bevels) */}
          <rect x="3" y="7" width="2" height="2" fill="#52524f" />
          <rect x="11" y="7" width="2" height="2" fill="#52524f" />
          <rect x="3" y="9" width="2" height="2" fill="#6f6e6a" />
          <rect x="11" y="9" width="2" height="2" fill="#6e6d68" />
          {/* Lower dark bevel base */}
          <rect x="4" y="12" width="8" height="2" fill="#2c2c2a" />
          <rect x="5" y="12" width="3" height="1" fill="#464643" />
          <rect x="10" y="12" width="2" height="1" fill="#141413" />
          <rect x="5" y="14" width="6" height="1" fill="#6b6a66" />
        </>
      )}

      {slot === 'jewel' && jewelKind === 'creation' && (
        <>
          {/* Jewel of Creation: bipyramid with blue top/bottom tips & glowing pink-red core */}
          <rect x="7" y="1" width="2" height="1" fill="#a5b4fc" />
          <rect x="5" y="2" width="6" height="2" fill="#4f46e5" />
          <rect x="4" y="3" width="8" height="2" fill="#6366f1" />
          <rect x="6" y="3" width="2" height="2" fill="#c7d2fe" />
          {/* Upper pale pink shimmer */}
          <rect x="3" y="5" width="10" height="1" fill="#fbcfe8" />
          {/* Faceted crimson-pink core */}
          <rect x="2" y="6" width="12" height="4" fill="#f472b6" />
          <rect x="3" y="6" width="4" height="4" fill="#ef4444" />
          <rect x="9" y="6" width="4" height="4" fill="#ef4444" />
          <rect x="7" y="6" width="2" height="4" fill="#f9a8d4" />
          {/* Lower pale pink shimmer */}
          <rect x="3" y="10" width="10" height="1" fill="#fbcfe8" />
          {/* Blue bottom pyramid */}
          <rect x="4" y="11" width="8" height="2" fill="#6366f1" />
          <rect x="5" y="13" width="6" height="1" fill="#4f46e5" />
          <rect x="7" y="14" width="2" height="1" fill="#a5b4fc" />
        </>
      )}

      {slot === 'jewel' && jewelKind === 'guardian' && (
        <>
          {/* Jewel of Guardian: dark charcoal octagonal stone */}
          <rect x="5" y="1" width="6" height="2" fill="#a8a29e" />
          <rect x="3" y="3" width="10" height="10" fill="#292524" />
          <rect x="5" y="3" width="6" height="10" fill="#1c1917" />
          <rect x="3" y="7" width="2" height="4" fill="#57534e" />
          <rect x="11" y="7" width="2" height="4" fill="#57534e" />
          <rect x="5" y="13" width="6" height="2" fill="#78716c" />
        </>
      )}

      {slot === 'fragment' && fragmentType === 'blood_scroll' && (
        <>
          <rect x="2" y="3" width="2" height="10" fill="#dc2626" />
          <rect x="12" y="3" width="2" height="10" fill="#dc2626" />
          <rect x="4" y="4" width="8" height="8" fill="#fef3c7" />
          <rect x="5" y="6" width="6" height="1" fill="#b45309" />
          <rect x="5" y="8" width="6" height="1" fill="#b45309" />
          <rect x="6" y="10" width="4" height="1" fill="#dc2626" />
        </>
      )}

      {slot === 'fragment' && fragmentType === 'blood_bone' && (
        <>
          <rect x="2" y="4" width="3" height="3" fill="#fecaca" />
          <rect x="2" y="9" width="3" height="3" fill="#fecaca" />
          <rect x="4" y="6" width="8" height="4" fill="#f8fafc" />
          <rect x="11" y="4" width="3" height="3" fill="#fecaca" />
          <rect x="11" y="9" width="3" height="3" fill="#fecaca" />
          <rect x="6" y="7" width="4" height="2" fill="#ef4444" />
        </>
      )}

      {slot === 'fragment' && fragmentType === 'devil_eye' && (
        <>
          <rect x="4" y="3" width="8" height="2" fill="#ea580c" />
          <rect x="2" y="5" width="12" height="6" fill="#fed7aa" />
          <rect x="4" y="11" width="8" height="2" fill="#ea580c" />
          <rect x="5" y="5" width="6" height="6" fill="#dc2626" />
          <rect x="7" y="6" width="2" height="4" fill="#09090d" />
          <rect x="6" y="6" width="1" height="1" fill="#ffffff" />
        </>
      )}

      {slot === 'fragment' && (fragmentType === 'devil_key' || !fragmentType) && (
        <>
          <rect x="3" y="3" width="5" height="5" fill="#fbbf24" />
          <rect x="4" y="4" width="3" height="3" fill="#451a03" />
          <rect x="8" y="5" width="6" height="2" fill="#fbbf24" />
          <rect x="10" y="7" width="2" height="3" fill="#f59e0b" />
          <rect x="13" y="7" width="2" height="4" fill="#f59e0b" />
        </>
      )}

      {slot === 'potion' && (() => {
        const isElite = potionType === 'eliteHp' || potionType === 'eliteMp';
        const sheen =
          potionType === 'mp' || potionType === 'eliteMp'
            ? '#bae6fd'
            : potionType === 'antidote'
            ? '#a7f3d0'
            : '#fecaca';
        return (
          <>
            <rect x="6" y="1" width="4" height="2" fill={isElite ? '#facc15' : '#d97706'} />
            <rect x="5" y="3" width="6" height="2" fill={isElite ? '#fef08a' : '#cbd5e1'} />
            <rect x="4" y="5" width="8" height="2" fill={isElite ? '#f59e0b' : '#e2e8f0'} />
            <rect x="3" y="7" width="10" height="6" fill={color} />
            <rect x="4" y="13" width="8" height="2" fill={color} />
            {isElite && (
              <>
                <rect x="2" y="7" width="1" height="5" fill="#facc15" />
                <rect x="13" y="7" width="1" height="5" fill="#facc15" />
                <rect x="4" y="14" width="8" height="1" fill="#fde047" />
                <rect x="7" y="8" width="2" height="4" fill="#fef9c3" fillOpacity="0.65" />
              </>
            )}
            <rect x="5" y="8" width="2" height="3" fill={sheen} />
            <rect x="9" y="11" width="2" height="1" fill="#09090d" fillOpacity="0.25" />
          </>
        );
      })()}
    </svg>
  );
}
