import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeDocId,
  stripUndefined,
  User,
} from '../firebase';
import { CLASS_META } from '../data/classes';
import { AccountVaultState, CharacterState } from '../types/game';

function isValidCharacter(item: unknown): item is CharacterState {
  if (!item || typeof item !== 'object') return false;
  const ch = item as Partial<CharacterState>;
  return Boolean(
    typeof ch.id === 'string' &&
      typeof ch.name === 'string' &&
      ch.classId &&
      ch.classId in CLASS_META &&
      ch.stats &&
      typeof ch.stats.str === 'number'
  );
}

export async function ensureUserAccount(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || 'Aventurero').slice(0, 80);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCloudCharacter(uid: string, char: CharacterState): Promise<void> {
  const safeId = sanitizeDocId(char.id);
  const path = `users/${uid}/characters/${safeId}`;
  const sanitizedChar = stripUndefined({
    ...char,
    id: safeId,
    name: (char.name || 'Héroe').slice(0, 40),
  });
  try {
    await setDoc(doc(db, 'users', uid, 'characters', safeId), {
      id: safeId,
      ownerId: uid,
      name: sanitizedChar.name,
      classId: sanitizedChar.classId,
      level: Math.max(1, Math.min(1000, Math.floor(sanitizedChar.level || 1))),
      resets: Math.max(0, Math.min(10000, Math.floor(sanitizedChar.resets || 0))),
      zen: Math.max(0, Math.min(2000000000, Math.floor(sanitizedChar.zen || 0))),
      data: sanitizedChar,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudCharacter(uid: string, charId: string): Promise<void> {
  const safeId = sanitizeDocId(charId);
  const path = `users/${uid}/characters/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'characters', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadCloudCharacters(uid: string): Promise<CharacterState[]> {
  const path = `users/${uid}/characters`;
  try {
    const q = query(collection(db, 'users', uid, 'characters'), where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    const list: CharacterState[] = [];
    for (const d of snap.docs) {
      const payload = d.data();
      if (payload?.data && isValidCharacter(payload.data)) {
        list.push(payload.data);
      }
    }
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudVault(uid: string, vault: AccountVaultState): Promise<void> {
  const path = `users/${uid}/private/vault`;
  try {
    const safeItems = stripUndefined((vault.items || []).slice(0, 80));
    await setDoc(doc(db, 'users', uid, 'private', 'vault'), {
      ownerId: uid,
      zen: Math.max(0, Math.min(2000000000, Math.floor(vault.zen || 0))),
      items: safeItems,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadCloudVault(uid: string): Promise<AccountVaultState | null> {
  const path = `users/${uid}/private/vault`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'vault'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      items: Array.isArray(d?.items) ? d.items : [],
      zen: typeof d?.zen === 'number' && d.zen >= 0 ? d.zen : 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

function charScore(c: CharacterState): number {
  return (c.resets || 0) * 100000 + (c.level || 1) * 100 + (c.xp || 0) * 0.0001;
}

/**
 * Syncs local characters & vault with the signed-in Google account in Firestore.
 * Keeps cloud characters, uploads local characters missing from cloud (or higher progress),
 * and returns the merged canonical state.
 */
export async function syncLocalAndCloudOnSignIn(
  user: User,
  localChars: CharacterState[],
  localVault: AccountVaultState
): Promise<{ chars: CharacterState[]; vault: AccountVaultState }> {
  await ensureUserAccount(user);
  const [cloudChars, cloudVault] = await Promise.all([
    loadCloudCharacters(user.uid),
    loadCloudVault(user.uid),
  ]);

  const byId = new Map<string, CharacterState>();
  const toUpload: CharacterState[] = [];

  for (const cc of cloudChars) {
    byId.set(sanitizeDocId(cc.id), cc);
  }

  for (const lc of localChars) {
    const safeId = sanitizeDocId(lc.id);
    const existing = byId.get(safeId);
    if (!existing) {
      byId.set(safeId, { ...lc, id: safeId });
      toUpload.push({ ...lc, id: safeId });
    } else if (charScore(lc) > charScore(existing)) {
      byId.set(safeId, { ...lc, id: safeId });
      toUpload.push({ ...lc, id: safeId });
    }
  }

  // Upload any missing or newer local characters (capped modestly to protect quota)
  for (const ch of toUpload.slice(0, 10)) {
    await saveCloudCharacter(user.uid, ch);
  }

  let mergedVault: AccountVaultState;
  if (!cloudVault) {
    mergedVault = localVault;
    await saveCloudVault(user.uid, mergedVault);
  } else if (cloudVault.items.length === 0 && cloudVault.zen === 0 && (localVault.items.length > 0 || localVault.zen > 0)) {
    mergedVault = localVault;
    await saveCloudVault(user.uid, mergedVault);
  } else {
    mergedVault = cloudVault;
  }

  const mergedChars = Array.from(byId.values()).sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
  );
  return { chars: mergedChars, vault: mergedVault };
}
