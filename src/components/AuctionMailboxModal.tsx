import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Gavel,
  Inbox,
  LogIn,
  Mail,
  Package,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { getJewelCounts, getMaxInventorySlots } from '../data/world';
import { User } from '../firebase';
import {
  AH_CUT_PCT,
  AUCTION_DURATIONS,
  buyAuctionListing,
  computeAuctionDepositZen,
  computeAuctionPayout,
  createAuctionListing,
  CURRENCY_META,
  deleteClaimedMail,
  MAILBOX_MAX_SLOTS,
  settleSellerAuction,
} from '../services/auctionService';
import {
  AuctionCurrency,
  AuctionDurationHours,
  AuctionListing,
  CharacterState,
  EquipmentItem,
  MailMessage,
} from '../types/game';
import { PixelItemIcon } from './PixelItemIcon';

export type AuctionModalTab = 'browse' | 'sell' | 'mine' | 'mail';

interface AuctionMailboxModalProps {
  char: CharacterState;
  authUser: User | null;
  authReady: boolean;
  onSignInGoogle: () => Promise<User>;
  activeAuctions: AuctionListing[];
  myAuctions: AuctionListing[];
  mailMessages: MailMessage[];
  initialTab?: AuctionModalTab;
  onDeductForListing: (itemId: string, depositZen: number) => boolean;
  onRefundFailedListing: (item: EquipmentItem, depositZen: number) => void;
  onDeductForPurchase: (currency: AuctionCurrency, price: number) => boolean;
  onRefundFailedPurchase: (currency: AuctionCurrency, price: number) => void;
  onClaimMail: (mail: MailMessage) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const SLOT_FILTERS: { id: string; label: string; match: (slot: string) => boolean }[] = [
  { id: 'all', label: 'Todos', match: () => true },
  { id: 'weapon', label: 'Armas', match: (s) => s === 'weapon' },
  { id: 'armor', label: 'Armadura', match: (s) => ['armor', 'helm', 'gloves', 'boots'].includes(s) },
  { id: 'wings', label: 'Alas', match: (s) => s === 'wings' },
  { id: 'jewel', label: 'Joyas', match: (s) => s === 'jewel' },
  { id: 'box', label: 'Cajas', match: (s) => s === 'box' },
  { id: 'acc', label: 'Otros', match: (s) => ['ring', 'pendant', 'pet', 'horse', 'bag', 'bag2', 'abyssal', 'fragment'].includes(s) },
];

const RARITY_TEXT: Record<string, string> = {
  normal: 'text-stone-100',
  excellent: 'text-emerald-300',
  ancient: 'text-sky-300',
};

function formatTimeLeft(expiresAtMs: number): string {
  const diff = expiresAtMs - Date.now();
  if (diff <= 0) return 'Expirada';
  const totalMin = Math.floor(diff / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return `${days}d ${remH}h`;
  }
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

function getItemBadge(item: EquipmentItem): string {
  if (item.slot === 'jewel') return `x${item.stackCount || 1}`;
  if (item.slot === 'fragment') return 'x1';
  if (item.slot === 'abyssal') return `${(item.abyssalSlots || []).length}/4`;
  if (item.extraSlots) return `+${item.extraSlots}`;
  return `+${item.level}`;
}

function renderEquipIcon(item: EquipmentItem, size: number) {
  return (
    <PixelItemIcon
      slot={item.slot}
      color={item.iconColor || '#f59e0b'}
      rarity={item.rarity}
      size={size}
      jewelType={item.jewelType}
      fragmentType={item.fragmentType}
      wingTier={item.wingTier}
      accessoryKind={item.accessoryKind}
      itemName={item.name}
    />
  );
}

export function AuctionMailboxModal({
  char,
  authUser,
  authReady,
  onSignInGoogle,
  activeAuctions,
  myAuctions,
  mailMessages,
  initialTab = 'browse',
  onDeductForListing,
  onRefundFailedListing,
  onDeductForPurchase,
  onRefundFailedPurchase,
  onClaimMail,
  onClose,
}: AuctionMailboxModalProps) {
  const [tab, setTab] = useState<AuctionModalTab>(initialTab);
  const [authBusy, setAuthBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Browse filters
  const [search, setSearch] = useState('');
  const [slotFilter, setSlotFilter] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | AuctionCurrency>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'expiring'>('newest');

  // Sell form state
  const [selectedSellItemId, setSelectedSellItemId] = useState<string | null>(null);
  const [sellCurrency, setSellCurrency] = useState<AuctionCurrency>('zen');
  const [sellPriceStr, setSellPriceStr] = useState('10000');
  const [sellDuration, setSellDuration] = useState<AuctionDurationHours>(24);

  const jewelCounts = useMemo(() => getJewelCounts(char.inventory), [char.inventory]);
  const unreadMailCount = mailMessages.filter((m) => !m.claimed).length;
  const maxBagSlots = getMaxInventorySlots(char);

  const filteredAuctions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sf = SLOT_FILTERS.find((f) => f.id === slotFilter) || SLOT_FILTERS[0];
    const now = Date.now();
    const list = activeAuctions.filter((a) => {
      if (a.status !== 'active' || a.expiresAtMs <= now) return false;
      if (currencyFilter !== 'all' && a.currency !== currencyFilter) return false;
      if (!sf.match(a.itemSlot)) return false;
      if (q && !a.itemName.toLowerCase().includes(q) && !a.sellerName.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'expiring') return a.expiresAtMs - b.expiresAtMs;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [activeAuctions, search, slotFilter, currencyFilter, sortBy]);

  const sellItem = useMemo(
    () => char.inventory.find((i) => i.id === selectedSellItemId) || null,
    [char.inventory, selectedSellItemId]
  );

  const parsedPrice = Math.max(0, Math.floor(Number(sellPriceStr) || 0));
  const previewDepositZen = parsedPrice > 0 ? computeAuctionDepositZen(sellCurrency, parsedPrice, sellDuration) : 0;
  const previewPayout = parsedPrice > 0 ? computeAuctionPayout(sellCurrency, parsedPrice) : { sellerReceives: 0, fee: 0 };

  const canAffordListing = (a: AuctionListing): boolean => {
    if (a.currency === 'zen') return char.zen >= a.price;
    return (jewelCounts[a.currency] || 0) >= a.price;
  };

  const handlePublish = async () => {
    if (!authUser || !sellItem) return;
    setFeedback(null);
    if (parsedPrice < 1) {
      setFeedback({ kind: 'err', text: 'Ingresa un precio válido mayor a 0.' });
      return;
    }
    if (char.zen < previewDepositZen) {
      setFeedback({
        kind: 'err',
        text: `No tienes suficiente Zen para el depósito (${previewDepositZen.toLocaleString()} Zen).`,
      });
      return;
    }
    setBusyId('publish');
    const itemSnapshot = { ...sellItem };
    const deducted = onDeductForListing(sellItem.id, previewDepositZen);
    if (!deducted) {
      setBusyId(null);
      setFeedback({ kind: 'err', text: 'No se pudo reservar el objeto o el depósito.' });
      return;
    }
    try {
      await createAuctionListing({
        sellerUid: authUser.uid,
        sellerChar: char,
        item: itemSnapshot,
        currency: sellCurrency,
        price: parsedPrice,
        durationHours: sellDuration,
      });
      setSelectedSellItemId(null);
      setFeedback({
        kind: 'ok',
        text: `Publicado: ${itemSnapshot.name} por ${parsedPrice.toLocaleString()} ${CURRENCY_META[sellCurrency].short}.`,
      });
      setTab('mine');
    } catch (err) {
      onRefundFailedListing(itemSnapshot, previewDepositZen);
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo publicar en la subasta.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleBuy = async (listing: AuctionListing) => {
    if (!authUser) return;
    setFeedback(null);
    if (listing.sellerUid === authUser.uid) {
      setFeedback({ kind: 'err', text: 'No puedes comprar tu propia subasta.' });
      return;
    }
    if (!canAffordListing(listing)) {
      setFeedback({
        kind: 'err',
        text: `Necesitas ${listing.price.toLocaleString()} ${CURRENCY_META[listing.currency].short}.`,
      });
      return;
    }
    setBusyId(listing.id);
    const deducted = onDeductForPurchase(listing.currency, listing.price);
    if (!deducted) {
      setBusyId(null);
      setFeedback({ kind: 'err', text: 'Saldo insuficiente para completar la compra.' });
      return;
    }
    try {
      await buyAuctionListing({
        auctionId: listing.id,
        buyerUid: authUser.uid,
        buyerChar: char,
      });
      setFeedback({
        kind: 'ok',
        text: `¡Compra exitosa! "${listing.itemName}" fue enviado a tu Buzón.`,
      });
      setTab('mail');
    } catch (err) {
      onRefundFailedPurchase(listing.currency, listing.price);
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo completar la compra.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSettle = async (listing: AuctionListing, mode: 'cancel' | 'expire') => {
    if (!authUser) return;
    setFeedback(null);
    setBusyId(listing.id);
    try {
      await settleSellerAuction({
        auctionId: listing.id,
        sellerUid: authUser.uid,
        mode,
      });
      setFeedback({
        kind: 'ok',
        text: `"${listing.itemName}" fue devuelto a tu Buzón.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar la subasta.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimOne = async (mail: MailMessage) => {
    setFeedback(null);
    setBusyId(mail.id);
    try {
      const res = await onClaimMail(mail);
      if (res.ok) {
        setFeedback({ kind: 'ok', text: `Reclamado: ${mail.title}` });
      } else {
        setFeedback({ kind: 'err', text: res.error || 'No se pudo reclamar el correo.' });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimAll = async () => {
    const unclaimed = mailMessages.filter((m) => !m.claimed);
    if (unclaimed.length === 0) return;
    setFeedback(null);
    setBusyId('claim_all');
    let okCount = 0;
    let lastErr = '';
    for (const m of unclaimed) {
      const res = await onClaimMail(m);
      if (res.ok) okCount++;
      else lastErr = res.error || 'Inventario lleno.';
    }
    setBusyId(null);
    if (okCount > 0) {
      setFeedback({
        kind: lastErr ? 'err' : 'ok',
        text: lastErr
          ? `Se reclamaron ${okCount} correos. Resto pendiente: ${lastErr}`
          : `¡Se reclamaron todos los correos (${okCount})!`,
      });
    } else if (lastErr) {
      setFeedback({ kind: 'err', text: lastErr });
    }
  };

  const handleDeleteMail = async (mail: MailMessage) => {
    if (!authUser || !mail.claimed) return;
    setBusyId(mail.id);
    try {
      await deleteClaimedMail(authUser.uid, mail.id);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo borrar el correo.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-[#12101a] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center border-2 border-amber-400/80 bg-amber-950/50">
              {tab === 'mail' ? (
                <Mail className="h-5 w-5 text-amber-300" />
              ) : (
                <Gavel className="h-5 w-5 text-amber-300" />
              )}
            </div>
            <div>
              <h2 className="font-pixel text-lg sm:text-xl font-bold text-amber-300">
                Casa de Subastas · Subastador Balthor
              </h2>
              <p className="text-[11px] text-stone-400">
                Compra directa en Zen o Joyas · Comisión {AH_CUT_PCT}% (estilo WoW) · Entrega por Buzón
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 shrink-0"
          >
            <X className="h-4 w-4" />
            Cerrar
          </button>
        </div>

        {/* Google Auth Gate */}
        {!authUser ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center border-2 border-sky-400/70 bg-sky-950/40">
              <LogIn className="h-7 w-7 text-sky-300" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-pixel text-xl font-bold text-amber-200">
                Conecta tu cuenta Google para comerciar
              </h3>
              <p className="max-w-md text-xs leading-relaxed text-stone-300">
                Para publicar artículos, comprar a otros jugadores y recibir tus objetos o pagos en el{' '}
                <strong className="text-amber-300">Buzón de Correo</strong>, inicia sesión con Google.
                Además, tus personajes y tu baúl quedarán guardados automáticamente en la nube.
              </p>
            </div>
            <button
              type="button"
              disabled={!authReady || authBusy}
              onClick={async () => {
                setAuthBusy(true);
                setFeedback(null);
                try {
                  await onSignInGoogle();
                } catch (err) {
                  setFeedback({
                    kind: 'err',
                    text: err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.',
                  });
                } finally {
                  setAuthBusy(false);
                }
              }}
              className="pixel-btn flex items-center gap-2 border-sky-400 bg-sky-950/60 px-5 py-2.5 font-pixel text-sm font-bold text-sky-200 hover:border-amber-300 hover:text-amber-200 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {authBusy ? 'Conectando con Google...' : 'Iniciar sesión con Google'}
            </button>
            {feedback?.kind === 'err' && (
              <p className="max-w-sm border border-rose-500/60 bg-rose-950/50 px-3 py-1.5 text-xs text-rose-200">
                {feedback.text}
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Player Balance Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-[#0c0d14] px-4 py-2 text-[11px] font-mono-tabular">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Coins className="h-3.5 w-3.5" />
                  {char.zen.toLocaleString()} Zen
                </span>
                <span className="text-purple-300">Bless: <strong>{jewelCounts.bless}</strong></span>
                <span className="text-fuchsia-300">Soul: <strong>{jewelCounts.soul}</strong></span>
                <span className="text-emerald-300">Chaos: <strong>{jewelCounts.chaos}</strong></span>
                <span className="text-sky-300">Life: <strong>{jewelCounts.life}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-stone-400">
                <span>Inventario: <strong className="text-stone-200">{char.inventory.length}/{maxBagSlots}</strong></span>
                <span className="hidden sm:inline text-emerald-300">• Nube activa</span>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-stone-800 bg-[#101018] px-4 py-2">
              {(
                [
                  { id: 'browse', label: `Explorar (${filteredAuctions.length})`, icon: Search },
                  { id: 'sell', label: 'Vender', icon: Tag },
                  { id: 'mine', label: `Mis Subastas (${myAuctions.filter((a) => a.status === 'active').length})`, icon: Gavel },
                  {
                    id: 'mail',
                    label: `Buzón (${mailMessages.length}/${MAILBOX_MAX_SLOTS})`,
                    icon: Inbox,
                    badge: unreadMailCount,
                  },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      setFeedback(null);
                    }}
                    className={`flex items-center gap-1.5 border px-3 py-1.5 font-pixel text-xs font-bold transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-700 bg-[#161522] text-stone-300 hover:border-amber-400/70'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                    {'badge' in t && t.badge > 0 && (
                      <span className="ml-0.5 border border-rose-300 bg-rose-600 px-1.5 py-0.2 font-mono-tabular text-[10px] font-bold text-white">
                        {t.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Feedback Banner */}
            {feedback && (
              <div
                className={`mx-4 mt-2.5 flex items-center justify-between gap-2 border px-3 py-2 text-xs ${
                  feedback.kind === 'ok'
                    ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200'
                    : 'border-rose-500/70 bg-rose-950/50 text-rose-200'
                }`}
              >
                <span>{feedback.text}</span>
                <button type="button" onClick={() => setFeedback(null)} className="text-stone-300 hover:text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4">
              {/* ============ TAB 1: EXPLORAR ============ */}
              {tab === 'browse' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar objeto o vendedor..."
                        className="w-full border border-stone-700 bg-[#0a0b12] py-1.5 pl-8 pr-3 text-xs text-stone-100 placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <select
                      value={slotFilter}
                      onChange={(e) => setSlotFilter(e.target.value)}
                      className="border border-stone-700 bg-[#0a0b12] px-2.5 py-1.5 text-xs text-stone-200 focus:border-amber-400 focus:outline-none"
                    >
                      {SLOT_FILTERS.map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </select>
                    <select
                      value={currencyFilter}
                      onChange={(e) => setCurrencyFilter(e.target.value as 'all' | AuctionCurrency)}
                      className="border border-stone-700 bg-[#0a0b12] px-2.5 py-1.5 text-xs text-stone-200 focus:border-amber-400 focus:outline-none"
                    >
                      <option value="all">Todas las monedas</option>
                      {(['zen', 'bless', 'soul', 'chaos', 'life'] as AuctionCurrency[]).map((c) => (
                        <option key={c} value={c}>{CURRENCY_META[c].label}</option>
                      ))}
                    </select>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                      className="border border-stone-700 bg-[#0a0b12] px-2.5 py-1.5 text-xs text-stone-200 focus:border-amber-400 focus:outline-none"
                    >
                      <option value="newest">Más recientes</option>
                      <option value="price_asc">Precio: menor a mayor</option>
                      <option value="price_desc">Precio: mayor a menor</option>
                      <option value="expiring">Expira pronto</option>
                    </select>
                  </div>

                  {filteredAuctions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-stone-700 bg-[#0c0d14]/70 py-14 text-center">
                      <Package className="h-9 w-9 text-stone-500" />
                      <div className="font-pixel text-base text-stone-300">No hay subastas activas</div>
                      <p className="text-xs text-stone-500">
                        Sé el primero en publicar un objeto en la pestaña <strong className="text-amber-300">Vender</strong>.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredAuctions.map((a) => {
                        const isMine = a.sellerUid === authUser.uid;
                        const affordable = canAffordListing(a);
                        const cm = CURRENCY_META[a.currency];
                        return (
                          <div
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-3 border border-stone-700/90 bg-[#0d101b]/95 px-3 py-2.5 hover:border-amber-500/60"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center border border-stone-600 bg-[#07080f]">
                                {renderEquipIcon(a.item, 36)}
                                <span className="absolute -bottom-1 -right-1 border border-stone-700 bg-[#05060b] px-1 font-mono-tabular text-[9px] font-bold text-amber-300">
                                  {getItemBadge(a.item)}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <div className={`truncate font-pixel text-sm font-bold ${RARITY_TEXT[a.itemRarity] || 'text-stone-100'}`}>
                                  {a.itemName} {a.item.slot !== 'jewel' && a.item.slot !== 'fragment' && `+${a.itemLevel}`}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-400">
                                  <span>Vendedor: <strong className="text-stone-200">{a.sellerName}</strong></span>
                                  <span className="flex items-center gap-1 text-stone-400">
                                    <Clock className="h-3 w-3" />
                                    {formatTimeLeft(a.expiresAtMs)}
                                  </span>
                                  {a.item.excellentOpts?.length > 0 && (
                                    <span className="text-emerald-300">
                                      {a.item.excellentOpts.slice(0, 2).join(' · ')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className={`border px-2.5 py-1 font-mono-tabular text-xs font-bold ${cm.badgeClass}`}>
                                {a.price.toLocaleString()} {cm.short}
                              </span>
                              <button
                                type="button"
                                disabled={isMine || !affordable || busyId === a.id}
                                onClick={() => void handleBuy(a)}
                                className="pixel-btn px-3 py-1.5 font-pixel text-xs font-bold text-amber-200 disabled:opacity-40 whitespace-nowrap"
                              >
                                {busyId === a.id
                                  ? 'Comprando...'
                                  : isMine
                                  ? 'Tu venta'
                                  : !affordable
                                  ? 'Sin saldo'
                                  : 'Comprar'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ============ TAB 2: VENDER ============ */}
              {tab === 'sell' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {/* Left: Inventory Picker */}
                  <div className="border border-stone-700 bg-[#0b0d16] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-pixel text-xs font-bold text-amber-300">
                        1. Selecciona un objeto de tu mochila
                      </span>
                      <span className="text-[11px] font-mono-tabular text-stone-400">
                        {char.inventory.length}/{maxBagSlots}
                      </span>
                    </div>
                    {char.inventory.length === 0 ? (
                      <p className="py-8 text-center text-xs text-stone-500">Tu mochila está vacía.</p>
                    ) : (
                      <div className="grid max-h-[320px] grid-cols-5 sm:grid-cols-6 gap-1.5 overflow-y-auto pr-1">
                        {char.inventory.map((item) => {
                          const selected = item.id === selectedSellItemId;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setSelectedSellItemId(item.id)}
                              title={`${item.name} ${item.slot === 'jewel' ? `x${item.stackCount || 1}` : `+${item.level}`}`}
                              className={`relative flex aspect-square flex-col items-center justify-center border p-1 transition-colors ${
                                selected
                                  ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-300'
                                  : 'border-stone-700 bg-[#121420] hover:border-amber-500/60'
                              }`}
                            >
                              {renderEquipIcon(item, 32)}
                              <span className="absolute bottom-0.5 right-0.5 font-mono-tabular text-[9px] font-bold text-amber-200">
                                {getItemBadge(item)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Listing Settings (WoW style) */}
                  <div className="flex flex-col justify-between gap-3 border border-stone-700 bg-[#0b0d16] p-3.5">
                    <div className="space-y-3">
                      <div className="font-pixel text-xs font-bold text-amber-300">
                        2. Configura tu subasta (compra directa)
                      </div>

                      {sellItem ? (
                        <div className="flex items-center gap-3 border border-amber-500/40 bg-[#121420] p-2.5">
                          <div className="flex h-11 w-11 items-center justify-center border border-stone-600 bg-[#07080f]">
                            {renderEquipIcon(sellItem, 34)}
                          </div>
                          <div className="min-w-0">
                            <div className={`truncate font-pixel text-sm font-bold ${RARITY_TEXT[sellItem.rarity] || 'text-white'}`}>
                              {sellItem.name} {getItemBadge(sellItem)}
                            </div>
                            {sellItem.excellentOpts?.length > 0 && (
                              <div className="text-[11px] text-emerald-300 truncate">
                                {sellItem.excellentOpts.join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="border border-dashed border-stone-700 bg-[#090a11] px-3 py-4 text-center text-xs text-stone-500">
                          Haz clic en un objeto de la izquierda para ponerlo en venta.
                        </div>
                      )}

                      {/* Currency Selector */}
                      <div>
                        <label className="mb-1 block text-[11px] text-stone-300">Moneda de pago</label>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                          {(['zen', 'bless', 'soul', 'chaos', 'life'] as AuctionCurrency[]).map((c) => {
                            const cm = CURRENCY_META[c];
                            const active = sellCurrency === c;
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => {
                                  setSellCurrency(c);
                                  setSellPriceStr(c === 'zen' ? '50000' : '1');
                                }}
                                className={`border px-2 py-1.5 font-pixel text-[11px] font-bold transition-colors ${
                                  active
                                    ? `${cm.badgeClass} ring-1 ring-amber-300`
                                    : 'border-stone-700 bg-[#121420] text-stone-300 hover:border-stone-500'
                                }`}
                              >
                                {cm.short}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Price */}
                      <div>
                        <label className="mb-1 block text-[11px] text-stone-300">
                          Precio de compra directa ({CURRENCY_META[sellCurrency].label})
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={2000000000}
                          value={sellPriceStr}
                          onChange={(e) => setSellPriceStr(e.target.value)}
                          className="w-full border border-stone-700 bg-[#090a11] px-3 py-2 font-mono-tabular text-sm font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      {/* Duration */}
                      <div>
                        <label className="mb-1 block text-[11px] text-stone-300">Duración (estilo WoW)</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {AUCTION_DURATIONS.map((d) => (
                            <button
                              key={d.hours}
                              type="button"
                              onClick={() => setSellDuration(d.hours)}
                              className={`border px-2 py-1.5 text-center text-xs font-bold transition-colors ${
                                sellDuration === d.hours
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                  : 'border-stone-700 bg-[#121420] text-stone-300 hover:border-stone-500'
                              }`}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Summary */}
                      <div className="space-y-1 border border-stone-700/80 bg-[#08090f] px-3 py-2 text-[11px] font-mono-tabular">
                        <div className="flex justify-between">
                          <span className="text-stone-400">Depósito ahora (se devuelve al vender):</span>
                          <span className={char.zen >= previewDepositZen ? 'text-amber-300 font-bold' : 'text-rose-400 font-bold'}>
                            {previewDepositZen.toLocaleString()} Zen
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-400">Comisión Casa de Subastas ({AH_CUT_PCT}%):</span>
                          <span className="text-stone-300">
                            {previewPayout.fee.toLocaleString()} {CURRENCY_META[sellCurrency].short}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-stone-800 pt-1">
                          <span className="text-emerald-300 font-semibold">Recibes en tu Buzón si vende:</span>
                          <span className="text-emerald-300 font-bold">
                            {previewPayout.sellerReceives.toLocaleString()} {CURRENCY_META[sellCurrency].short}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!sellItem || parsedPrice < 1 || char.zen < previewDepositZen || busyId === 'publish'}
                      onClick={() => void handlePublish()}
                      className="pixel-btn flex w-full items-center justify-center gap-2 border-amber-400 py-2.5 font-pixel text-sm font-bold text-amber-200 disabled:opacity-40"
                    >
                      <Gavel className="h-4 w-4" />
                      {busyId === 'publish' ? 'Publicando...' : 'Publicar en Subasta'}
                    </button>
                  </div>
                </div>
              )}

              {/* ============ TAB 3: MIS SUBASTAS ============ */}
              {tab === 'mine' && (
                <div className="space-y-2">
                  {myAuctions.length === 0 ? (
                    <div className="border border-dashed border-stone-700 bg-[#0c0d14]/70 py-14 text-center text-xs text-stone-400">
                      Todavía no tienes subastas registradas.
                    </div>
                  ) : (
                    myAuctions.map((a) => {
                      const cm = CURRENCY_META[a.currency];
                      const expired = a.status === 'active' && a.expiresAtMs <= Date.now();
                      return (
                        <div
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-3 border border-stone-700 bg-[#0d101b] px-3 py-2.5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center border border-stone-600 bg-[#07080f]">
                              {renderEquipIcon(a.item, 32)}
                            </div>
                            <div className="min-w-0">
                              <div className={`truncate font-pixel text-sm font-bold ${RARITY_TEXT[a.itemRarity] || 'text-white'}`}>
                                {a.itemName} {getItemBadge(a.item)}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
                                <span className={cm.colorClass}>{a.price.toLocaleString()} {cm.short}</span>
                                <span>•</span>
                                {a.status === 'active' && !expired && (
                                  <span className="text-emerald-300">Activa ({formatTimeLeft(a.expiresAtMs)})</span>
                                )}
                                {expired && <span className="text-amber-300">Expirada (lista para recoger)</span>}
                                {a.status === 'sold' && <span className="text-sky-300">Vendida a {a.buyerName || 'jugador'}</span>}
                                {a.status === 'cancelled' && <span className="text-stone-400">Cancelada</span>}
                                {a.status === 'expired' && <span className="text-stone-400">Devuelta al Buzón</span>}
                              </div>
                            </div>
                          </div>

                          {a.status === 'active' && (
                            <button
                              type="button"
                              disabled={busyId === a.id}
                              onClick={() => void handleSettle(a, expired ? 'expire' : 'cancel')}
                              className="pixel-btn px-3 py-1.5 font-pixel text-xs font-bold text-rose-300 disabled:opacity-40"
                            >
                              {busyId === a.id
                                ? 'Procesando...'
                                : expired
                                ? 'Enviar a Buzón'
                                : 'Cancelar'}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* ============ TAB 4: BUZÓN (MAILBOX) ============ */}
              {tab === 'mail' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-amber-500/40 bg-[#12101a] px-3 py-2">
                    <div className="flex items-center gap-2 text-xs text-stone-200">
                      <Inbox className="h-4 w-4 text-amber-300" />
                      <span>
                        Espacios del buzón:{' '}
                        <strong className={mailMessages.length >= MAILBOX_MAX_SLOTS ? 'text-rose-300' : 'text-amber-300'}>
                          {mailMessages.length} / {MAILBOX_MAX_SLOTS}
                        </strong>
                      </span>
                      <span className="hidden sm:inline text-stone-400">· Los correos reclamados pueden borrarse</span>
                    </div>
                    <button
                      type="button"
                      disabled={unreadMailCount === 0 || busyId === 'claim_all'}
                      onClick={() => void handleClaimAll()}
                      className="pixel-btn flex items-center gap-1.5 border-emerald-400 px-3 py-1 font-pixel text-xs font-bold text-emerald-300 disabled:opacity-40"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {busyId === 'claim_all' ? 'Reclamando...' : `Reclamar Todo (${unreadMailCount})`}
                    </button>
                  </div>

                  {/* Visual mailbox slot capacity bar */}
                  <div className="grid grid-cols-10 sm:grid-cols-20 gap-1">
                    {Array.from({ length: MAILBOX_MAX_SLOTS }).map((_, idx) => {
                      const msg = mailMessages[idx];
                      return (
                        <div
                          key={idx}
                          className={`h-2.5 border ${
                            !msg
                              ? 'border-stone-800 bg-[#0a0b11]'
                              : msg.claimed
                              ? 'border-stone-600 bg-stone-700/60'
                              : msg.kind === 'sale_payout'
                              ? 'border-emerald-400 bg-emerald-500/70'
                              : 'border-amber-400 bg-amber-500/70'
                          }`}
                          title={msg ? `${msg.title}${msg.claimed ? ' (reclamado)' : ' (pendiente)'}` : 'Espacio libre'}
                        />
                      );
                    })}
                  </div>

                  {mailMessages.length === 0 ? (
                    <div className="border border-dashed border-stone-700 bg-[#0c0d14]/70 py-14 text-center">
                      <Mail className="mx-auto h-9 w-9 text-stone-500" />
                      <div className="mt-2 font-pixel text-base text-stone-300">Tu buzón está vacío</div>
                      <p className="text-xs text-stone-500">
                        Aquí llegarán los objetos comprados, tus pagos de ventas y artículos devueltos.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {mailMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex flex-wrap items-center justify-between gap-3 border px-3 py-2.5 ${
                            m.claimed
                              ? 'border-stone-800 bg-[#090a10] opacity-75'
                              : 'border-amber-500/60 bg-[#121320]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-stone-600 bg-[#07080f]">
                              {m.item ? (
                                renderEquipIcon(m.item, 32)
                              ) : (
                                <Coins className="h-5 w-5 text-emerald-300" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-pixel text-sm font-bold text-amber-200">
                                  {m.title}
                                </span>
                                {m.claimed && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-300">
                                    <CheckCircle2 className="h-3 w-3" /> Recibido
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-stone-300">{m.body}</p>
                              <div className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-stone-400">
                                <span>Expira en {formatTimeLeft(m.expiresAtMs)}</span>
                                {m.payoutCurrency && m.payoutAmount ? (
                                  <span className={CURRENCY_META[m.payoutCurrency].colorClass}>
                                    +{m.payoutAmount.toLocaleString()} {CURRENCY_META[m.payoutCurrency].short}
                                  </span>
                                ) : null}
                                {m.refundDepositZen ? (
                                  <span className="text-amber-300">
                                    +{m.refundDepositZen.toLocaleString()} Zen depósito
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!m.claimed ? (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => void handleClaimOne(m)}
                                className="pixel-btn border-emerald-400 px-3 py-1.5 font-pixel text-xs font-bold text-emerald-300 disabled:opacity-40"
                              >
                                {busyId === m.id ? '...' : 'Reclamar'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => void handleDeleteMail(m)}
                                title="Borrar correo para liberar espacio"
                                className="pixel-btn flex items-center gap-1 px-2.5 py-1.5 text-xs text-stone-300 hover:text-rose-300 disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Borrar
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 bg-[#0d0d13] px-4 py-2 text-[11px] text-stone-400">
          <span>Atajos: [B] Subastas · [N] Buzón · [ESC] Cerrar</span>
          {authUser && (
            <span className="text-emerald-300/90">
              Conectado como {authUser.displayName || 'Cuenta Google'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
