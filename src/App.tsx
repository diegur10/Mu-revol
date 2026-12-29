import { Component, ErrorInfo, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { sfx8Bit } from './audio/sfx8bit';
import { GameView } from './components/GameView';
import { LoadingScreen } from './components/LoadingScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TitleScreen } from './components/TitleScreen';
import { CLASS_META } from './data/classes';
import { auth, onAuthStateChanged, signInWithGoogle, signOutUser, User } from './firebase';
import {
  deleteCloudCharacter,
  saveCloudCharacter,
  saveCloudVault,
  syncLocalAndCloudOnSignIn,
} from './services/cloudStore';
import { AccountVaultState, CharacterState } from './types/game';

const STORAGE_KEY = 'mu_online_8bit_chars_v1';
const VAULT_STORAGE_KEY = 'mu_online_8bit_vault_v1';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(err: Error): ErrorBoundaryState {
    return { hasError: true, message: err?.message || 'Error inesperado al cargar el juego.' };
  }

  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error('Error de vista previa:', err, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#09090d] p-6 text-[#ece6d8]">
          <div className="pixel-panel-gold max-w-md space-y-4 p-6 text-center">
            <h1 className="font-pixel text-2xl font-bold text-amber-300">
              No se pudo mostrar la vista previa
            </h1>
            <p className="text-xs leading-relaxed text-stone-300">
              {this.state.message}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="pixel-btn px-4 py-2 font-pixel text-xs font-bold text-amber-300"
              >
                Recargar vista previa
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem(STORAGE_KEY);
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="pixel-btn px-4 py-2 font-pixel text-xs font-bold text-rose-300"
              >
                Reiniciar datos locales
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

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

function loadCharacters(): CharacterState[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidCharacter) : [];
  } catch {
    return [];
  }
}

function loadVault(): AccountVaultState {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return { items: [], zen: 0 };
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      zen: typeof parsed?.zen === 'number' && parsed.zen >= 0 ? parsed.zen : 0,
    };
  } catch {
    return { items: [], zen: 0 };
  }
}

export default function App() {
  const [savedChars, setSavedChars] = useState<CharacterState[]>(() => loadCharacters());
  const [vault, setVault] = useState<AccountVaultState>(() => loadVault());
  const [activeCharId, setActiveCharId] = useState<string | null>(null);
  const [isAssetsReady, setIsAssetsReady] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);

  const savedCharsRef = useRef<CharacterState[]>(savedChars);
  const vaultRef = useRef<AccountVaultState>(vault);
  const authUserRef = useRef<User | null>(authUser);
  const charSyncTimersRef = useRef<Map<string, number>>(new Map());
  const vaultSyncTimerRef = useRef<number | null>(null);
  const syncedUidRef = useRef<string | null>(null);

  useEffect(() => { savedCharsRef.current = savedChars; }, [savedChars]);
  useEffect(() => { vaultRef.current = vault; }, [vault]);
  useEffect(() => { authUserRef.current = authUser; }, [authUser]);

  const handleLoadingComplete = useCallback(() => {
    setIsAssetsReady(true);
  }, []);

  // Auth listener & initial cloud merge
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user && syncedUidRef.current !== user.uid) {
        syncedUidRef.current = user.uid;
        setIsCloudSyncing(true);
        try {
          const merged = await syncLocalAndCloudOnSignIn(
            user,
            savedCharsRef.current,
            vaultRef.current
          );
          setSavedChars(merged.chars);
          setVault(merged.vault);
        } catch (err) {
          console.error('Error sincronizando cuenta con la nube:', err);
        } finally {
          setIsCloudSyncing(false);
        }
      } else if (!user) {
        syncedUidRef.current = null;
      }
    });
    return () => unsub();
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    const user = await signInWithGoogle();
    setAuthUser(user);
    return user;
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    await signOutUser();
    setAuthUser(null);
    syncedUidRef.current = null;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChars));
    } catch {
      // ignore storage quota errors
    }
  }, [savedChars]);

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // ignore storage quota errors
    }
    const uid = authUserRef.current?.uid;
    if (!uid || !syncedUidRef.current) return;
    if (vaultSyncTimerRef.current) window.clearTimeout(vaultSyncTimerRef.current);
    vaultSyncTimerRef.current = window.setTimeout(() => {
      void saveCloudVault(uid, vaultRef.current).catch(() => {});
    }, 1500);
  }, [vault]);

  useEffect(() => {
    const handleUiClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;
      const label = (
        btn.getAttribute('aria-label') ||
        btn.getAttribute('title') ||
        btn.textContent ||
        ''
      )
        .trim()
        .toLowerCase();
      const isCloseBtn =
        label === 'cerrar' ||
        label === 'salir' ||
        label === 'x' ||
        label === '×' ||
        label.includes('cerrar ventana') ||
        label.includes('cerrar panel') ||
        (btn.querySelector('svg.lucide-x') !== null && label.length <= 8);
      if (isCloseBtn) {
        sfx8Bit.playButtonClose();
      } else {
        sfx8Bit.playButtonClick();
      }
    };
    document.addEventListener('click', handleUiClick, true);
    return () => document.removeEventListener('click', handleUiClick, true);
  }, []);

  const scheduleCloudCharSave = useCallback((updated: CharacterState, immediate = false) => {
    const uid = authUserRef.current?.uid;
    if (!uid) return;
    const prevTimer = charSyncTimersRef.current.get(updated.id);
    if (prevTimer) window.clearTimeout(prevTimer);
    if (immediate) {
      charSyncTimersRef.current.delete(updated.id);
      void saveCloudCharacter(uid, updated).catch(() => {});
      return;
    }
    const timer = window.setTimeout(() => {
      charSyncTimersRef.current.delete(updated.id);
      const current = savedCharsRef.current.find((c) => c.id === updated.id) || updated;
      void saveCloudCharacter(uid, current).catch(() => {});
    }, 1800);
    charSyncTimersRef.current.set(updated.id, timer);
  }, []);

  const handleSaveChar = useCallback((updated: CharacterState) => {
    setSavedChars((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      if (exists) {
        return prev.map((c) => (c.id === updated.id ? updated : c));
      }
      return [updated, ...prev];
    });
    scheduleCloudCharSave(updated, false);
  }, [scheduleCloudCharSave]);

  const handleCreateChar = useCallback((created: CharacterState) => {
    setSavedChars((prev) => [created, ...prev]);
    setActiveCharId(created.id);
    scheduleCloudCharSave(created, true);
  }, [scheduleCloudCharSave]);

  const handleDeleteChar = useCallback((id: string) => {
    setSavedChars((prev) => prev.filter((c) => c.id !== id));
    setActiveCharId((prev) => (prev === id ? null : prev));
    const uid = authUserRef.current?.uid;
    if (uid) {
      void deleteCloudCharacter(uid, id).catch(() => {});
    }
  }, []);

  const handleExitToTitle = useCallback(() => {
    const current = savedCharsRef.current.find((c) => c.id === activeCharId);
    if (current) {
      scheduleCloudCharSave(current, true);
    }
    setActiveCharId(null);
  }, [activeCharId, scheduleCloudCharSave]);

  const activeChar = savedChars.find((c) => c.id === activeCharId) || null;

  return (
    <AppErrorBoundary>
      {!activeChar ? (
        <TitleScreen
          savedChars={savedChars}
          authUser={authUser}
          authReady={authReady}
          isCloudSyncing={isCloudSyncing}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onSelectChar={(ch) => setActiveCharId(ch.id)}
          onCreateChar={handleCreateChar}
          onDeleteChar={handleDeleteChar}
        />
      ) : (
        <GameView
          key={activeChar.id}
          initialChar={activeChar}
          vault={vault}
          authUser={authUser}
          authReady={authReady}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onUpdateVault={setVault}
          onSaveChar={handleSaveChar}
          onExitToTitle={handleExitToTitle}
        />
      )}
      {!isAssetsReady && <LoadingScreen onComplete={handleLoadingComplete} />}
      <OfflineIndicator />
    </AppErrorBoundary>
  );
}
