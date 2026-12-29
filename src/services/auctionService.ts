import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeDocId,
  stripUndefined,
} from '../firebase';
import {
  AuctionCurrency,
  AuctionDurationHours,
  AuctionListing,
  CharacterState,
  EquipmentItem,
  MailMessage,
} from '../types/game';

export const MAILBOX_MAX_SLOTS = 20;
export const AH_CUT_PCT = 5; // WoW standard 5% Auction House fee
export const MAIL_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days mail retention

export const AUCTION_DURATIONS: { hours: AuctionDurationHours; label: string; depositPct: number; jewelBaseZen: number }[] = [
  { hours: 12, label: '12 horas', depositPct: 0.02, jewelBaseZen: 1000 },
  { hours: 24, label: '24 horas', depositPct: 0.04, jewelBaseZen: 2500 },
  { hours: 48, label: '48 horas', depositPct: 0.07, jewelBaseZen: 5000 },
];

export const CURRENCY_META: Record<
  AuctionCurrency,
  { label: string; short: string; colorClass: string; badgeClass: string; dotColor: string }
> = {
  zen: {
    label: 'Zen',
    short: 'Zen',
    colorClass: 'text-amber-300',
    badgeClass: 'border-amber-500/60 bg-amber-950/50 text-amber-200',
    dotColor: '#fbbf24',
  },
  bless: {
    label: 'Jewel of Bless',
    short: 'Bless',
    colorClass: 'text-purple-300',
    badgeClass: 'border-purple-400/60 bg-purple-950/50 text-purple-200',
    dotColor: '#c084fc',
  },
  soul: {
    label: 'Jewel of Soul',
    short: 'Soul',
    colorClass: 'text-fuchsia-300',
    badgeClass: 'border-fuchsia-400/60 bg-fuchsia-950/50 text-fuchsia-200',
    dotColor: '#f472b6',
  },
  chaos: {
    label: 'Jewel of Chaos',
    short: 'Chaos',
    colorClass: 'text-emerald-300',
    badgeClass: 'border-emerald-400/60 bg-emerald-950/50 text-emerald-200',
    dotColor: '#4ade80',
  },
  life: {
    label: 'Jewel of Life',
    short: 'Life',
    colorClass: 'text-sky-300',
    badgeClass: 'border-sky-400/60 bg-sky-950/50 text-sky-200',
    dotColor: '#38bdf8',
  },
};

export function computeAuctionDepositZen(
  currency: AuctionCurrency,
  price: number,
  durationHours: AuctionDurationHours
): number {
  const meta = AUCTION_DURATIONS.find((d) => d.hours === durationHours) || AUCTION_DURATIONS[0];
  const safePrice = Math.max(1, Math.floor(price));
  if (currency === 'zen') {
    // WoW-style small upfront Zen deposit scaled by duration; refunded on sale, forfeited on cancel/expire
    return Math.min(250000, Math.max(1000, Math.round(safePrice * meta.depositPct)));
  }
  return Math.min(100000, meta.jewelBaseZen * Math.max(1, Math.min(20, safePrice)));
}

export function computeAuctionPayout(
  currency: AuctionCurrency,
  price: number
): { sellerReceives: number; fee: number } {
  const safePrice = Math.max(1, Math.floor(price));
  if (currency === 'zen') {
    const fee = Math.floor((safePrice * AH_CUT_PCT) / 100);
    return { sellerReceives: Math.max(1, safePrice - fee), fee };
  }
  // For jewels: 5% fee only applies on stacks of 20+ jewels so single-jewel trades stay exact
  const fee = safePrice >= 20 ? Math.floor((safePrice * AH_CUT_PCT) / 100) : 0;
  return { sellerReceives: Math.max(1, safePrice - fee), fee };
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function makeUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeDocId(`${prefix}_${Date.now()}_${rand}`);
}

function docToAuction(id: string, d: Record<string, unknown>): AuctionListing {
  return {
    id,
    sellerUid: String(d.sellerUid || ''),
    sellerName: String(d.sellerName || 'Aventurero'),
    sellerClassId: (d.sellerClassId as AuctionListing['sellerClassId']) || 'dk',
    item: d.item as EquipmentItem,
    itemName: String(d.itemName || 'Objeto'),
    itemSlot: (d.itemSlot as AuctionListing['itemSlot']) || 'weapon',
    itemRarity: (d.itemRarity as AuctionListing['itemRarity']) || 'normal',
    itemLevel: Number(d.itemLevel || 0),
    currency: (d.currency as AuctionCurrency) || 'zen',
    price: Number(d.price || 1),
    depositZen: Number(d.depositZen || 0),
    durationHours: ([12, 24, 48].includes(Number(d.durationHours)) ? Number(d.durationHours) : 24) as AuctionDurationHours,
    status: (d.status as AuctionListing['status']) || 'active',
    buyerUid: typeof d.buyerUid === 'string' ? d.buyerUid : undefined,
    buyerName: typeof d.buyerName === 'string' ? d.buyerName : undefined,
    createdAtMs: tsToMs(d.createdAt),
    expiresAtMs: Number(d.expiresAtMs || Date.now()),
  };
}

function docToMail(id: string, d: Record<string, unknown>): MailMessage {
  return {
    id,
    recipientUid: String(d.recipientUid || ''),
    auctionId: String(d.auctionId || ''),
    kind: (d.kind as MailMessage['kind']) || 'purchase',
    title: String(d.title || 'Correo de Subastas'),
    body: String(d.body || ''),
    item: d.item as EquipmentItem | undefined,
    payoutCurrency: d.payoutCurrency as AuctionCurrency | undefined,
    payoutAmount: typeof d.payoutAmount === 'number' ? d.payoutAmount : undefined,
    refundDepositZen: typeof d.refundDepositZen === 'number' ? d.refundDepositZen : undefined,
    claimed: Boolean(d.claimed),
    createdAtMs: tsToMs(d.createdAt),
    expiresAtMs: Number(d.expiresAtMs || Date.now() + MAIL_TTL_MS),
  };
}

export function subscribeActiveAuctions(
  onData: (listings: AuctionListing[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'auctions';
  const q = query(collection(db, path), where('status', '==', 'active'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => docToAuction(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeMyAuctions(
  uid: string,
  onData: (listings: AuctionListing[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'auctions';
  const q = query(collection(db, path), where('sellerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => docToAuction(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeMailbox(
  uid: string,
  onData: (messages: MailMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `mailboxes/${uid}/messages`;
  const q = query(
    collection(db, 'mailboxes', uid, 'messages'),
    where('recipientUid', '==', uid),
    limit(MAILBOX_MAX_SLOTS)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => docToMail(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function createAuctionListing(params: {
  sellerUid: string;
  sellerChar: CharacterState;
  item: EquipmentItem;
  currency: AuctionCurrency;
  price: number;
  durationHours: AuctionDurationHours;
}): Promise<AuctionListing> {
  const { sellerUid, sellerChar, item, currency, price, durationHours } = params;
  const auctionId = makeUniqueId('auc');
  const safePrice = Math.max(1, Math.min(2000000000, Math.floor(price)));
  const depositZen = computeAuctionDepositZen(currency, safePrice, durationHours);
  const expiresAtMs = Date.now() + durationHours * 60 * 60 * 1000;
  const safeItem = stripUndefined({
    ...item,
    id: sanitizeDocId(item.id),
    name: (item.name || 'Objeto').slice(0, 80),
  });
  const payload = {
    id: auctionId,
    sellerUid,
    sellerName: (sellerChar.name || 'Aventurero').slice(0, 40),
    sellerClassId: sellerChar.classId,
    item: safeItem,
    itemName: safeItem.name,
    itemSlot: safeItem.slot,
    itemRarity: safeItem.rarity,
    itemLevel: Math.max(0, Math.min(20, Math.floor(safeItem.level || 0))),
    currency,
    price: safePrice,
    depositZen,
    durationHours,
    status: 'active' as const,
    createdAt: serverTimestamp(),
    expiresAtMs,
  };
  const path = `auctions/${auctionId}`;
  try {
    await setDoc(doc(db, 'auctions', auctionId), payload);
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function buyAuctionListing(params: {
  auctionId: string;
  buyerUid: string;
  buyerChar: CharacterState;
}): Promise<AuctionListing> {
  const { auctionId, buyerUid, buyerChar } = params;
  const path = `auctions/${auctionId}`;
  const auctionRef = doc(db, 'auctions', auctionId);
  const buyerMailId = makeUniqueId('buy');
  const sellerMailId = makeUniqueId('pay');
  const buyerMailRef = doc(db, 'mailboxes', buyerUid, 'messages', buyerMailId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(auctionRef);
      if (!snap.exists()) {
        throw new Error('Esta subasta ya no existe.');
      }
      const d = snap.data() as Record<string, unknown>;
      const listing = docToAuction(auctionId, d);
      if (listing.status !== 'active') {
        throw new Error('Este objeto ya fue comprado o cancelado.');
      }
      if (listing.expiresAtMs <= Date.now()) {
        throw new Error('Esta subasta ya expiró.');
      }
      if (listing.sellerUid === buyerUid) {
        throw new Error('No puedes comprar tu propia subasta.');
      }

      const safeBuyerName = (buyerChar.name || 'Aventurero').slice(0, 40);
      const { sellerReceives, fee } = computeAuctionPayout(listing.currency, listing.price);
      const curLabel = CURRENCY_META[listing.currency].short;
      const sellerMailRef = doc(db, 'mailboxes', listing.sellerUid, 'messages', sellerMailId);
      const expiresAtMs = Date.now() + MAIL_TTL_MS;

      tx.update(auctionRef, {
        status: 'sold',
        buyerUid,
        buyerName: safeBuyerName,
        soldAt: serverTimestamp(),
      });

      tx.set(buyerMailRef, {
        id: buyerMailId,
        recipientUid: buyerUid,
        auctionId,
        kind: 'purchase',
        title: `Compra: ${listing.itemName}`.slice(0, 80),
        body: `Compraste ${listing.itemName} (+${listing.itemLevel}) a ${listing.sellerName} por ${listing.price.toLocaleString()} ${curLabel}.`.slice(0, 240),
        item: stripUndefined(listing.item),
        claimed: false,
        createdAt: serverTimestamp(),
        expiresAtMs,
      });

      tx.set(sellerMailRef, {
        id: sellerMailId,
        recipientUid: listing.sellerUid,
        auctionId,
        kind: 'sale_payout',
        title: `Venta: ${listing.itemName}`.slice(0, 80),
        body: `${safeBuyerName} compró tu objeto. Pago: ${sellerReceives.toLocaleString()} ${curLabel} (comisión ${fee.toLocaleString()}) + depósito devuelto (${listing.depositZen.toLocaleString()} Zen).`.slice(0, 240),
        payoutCurrency: listing.currency,
        payoutAmount: sellerReceives,
        refundDepositZen: listing.depositZen,
        claimed: false,
        createdAt: serverTimestamp(),
        expiresAtMs,
      });

      return {
        ...listing,
        status: 'sold',
        buyerUid,
        buyerName: safeBuyerName,
      };
    });
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission') && !err.message.includes('insufficient')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function settleSellerAuction(params: {
  auctionId: string;
  sellerUid: string;
  mode: 'cancel' | 'expire';
}): Promise<void> {
  const { auctionId, sellerUid, mode } = params;
  const path = `auctions/${auctionId}`;
  const auctionRef = doc(db, 'auctions', auctionId);
  const mailId = makeUniqueId(mode === 'cancel' ? 'can' : 'exp');
  const mailRef = doc(db, 'mailboxes', sellerUid, 'messages', mailId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(auctionRef);
      if (!snap.exists()) {
        throw new Error('Esta subasta ya no existe.');
      }
      const listing = docToAuction(auctionId, snap.data() as Record<string, unknown>);
      if (listing.sellerUid !== sellerUid) {
        throw new Error('Solo el vendedor puede cancelar esta subasta.');
      }
      if (listing.status !== 'active') {
        throw new Error('Esta subasta ya finalizó.');
      }

      const nextStatus = mode === 'cancel' ? 'cancelled' : 'expired';
      const mailKind = mode === 'cancel' ? 'return_cancelled' : 'return_expired';
      const title =
        mode === 'cancel'
          ? `Cancelada: ${listing.itemName}`.slice(0, 80)
          : `Expirada: ${listing.itemName}`.slice(0, 80);
      const body =
        mode === 'cancel'
          ? `Cancelaste la subasta de ${listing.itemName}. El depósito de ${listing.depositZen.toLocaleString()} Zen no se reembolsa.`.slice(0, 240)
          : `Tu subasta de ${listing.itemName} expiró sin comprador. El depósito de ${listing.depositZen.toLocaleString()} Zen no se reembolsa.`.slice(0, 240);

      tx.update(auctionRef, { status: nextStatus });
      tx.set(mailRef, {
        id: mailId,
        recipientUid: sellerUid,
        auctionId,
        kind: mailKind,
        title,
        body,
        item: stripUndefined(listing.item),
        claimed: false,
        createdAt: serverTimestamp(),
        expiresAtMs: Date.now() + MAIL_TTL_MS,
      });
    });
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission') && !err.message.includes('insufficient')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function markMailClaimed(uid: string, mailId: string): Promise<void> {
  const path = `mailboxes/${uid}/messages/${mailId}`;
  try {
    await updateDoc(doc(db, 'mailboxes', uid, 'messages', mailId), {
      claimed: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteClaimedMail(uid: string, mailId: string): Promise<void> {
  const path = `mailboxes/${uid}/messages/${mailId}`;
  try {
    await deleteDoc(doc(db, 'mailboxes', uid, 'messages', mailId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
