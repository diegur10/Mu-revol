import { useEffect, useState } from 'react';
import { warmAllSpriteCaches } from '../engine/pixelSprites';
import { warmLorenciaAssets } from '../engine/lorenciaTiles';
import { warmDeviasAssets } from '../engine/deviasTiles';
import { warmNoriaAssets } from '../engine/noriaTiles';
import { warmAtlansAssets } from '../engine/atlansTiles';

const LOGO_SRC = '/assets/aistudio/file_0000000042e481f5849461416bac1030_ab4aa4a2.png';

const PRELOAD_AUDIO: string[] = [
  '/assets/aistudio/pGetItem_7c2f5d08.wav',
  '/assets/aistudio/pDrink_f1309859.wav',
  '/assets/aistudio/pLevelUp_3c7596be.wav',
  '/assets/aistudio/iBloodCastle_1775e2e0.wav',
  '/assets/aistudio/eCrow_688fd37a.wav',
  '/assets/aistudio/sKnightDefense_bb125c58.wav',
  '/assets/aistudio/sIce_6b3de30d.wav',
  '/assets/aistudio/eCrossbow_9110eaf0.wav',
  '/assets/aistudio/iButtonClick_1f24ea67.wav',
  '/assets/aistudio/iButtonError_2588e9c3.wav',
];

function getPhaseLabel(pct: number): string {
  if (pct < 20) return 'Cargando emblema...';
  if (pct < 48) return 'Cargando texturas de héroes...';
  if (pct < 74) return 'Preparando animaciones de combate...';
  if (pct < 92) return 'Cargando monstruos y mapas...';
  if (pct < 100) return 'Preparando efectos de sonido...';
  return '¡Todo listo!';
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

function preloadAudio(src: string): Promise<void> {
  return fetch(src)
    .then((res) => (res.ok ? res.arrayBuffer() : undefined))
    .then(() => undefined)
    .catch(() => undefined);
}

interface LoadingScreenProps {
  onComplete: () => void;
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    const startedAt = performance.now();
    const minDisplayMs = 2100;
    const maxTimeoutMs = 9500;

    const steps: Array<() => Promise<void>> = [
      () => preloadImage(LOGO_SRC),
      () => preloadImage('/assets/aistudio/file_0000000033dc81f58e57e221ad701de1_ccea7c3d.gif'),
      () => preloadImage('/assets/aistudio/Idle_rotations_8dir_ec8de032.gif'),
      () => warmLorenciaAssets(),
      () => warmDeviasAssets(),
      () => warmNoriaAssets(),
      () => warmAtlansAssets(),
      async () => {
        warmAllSpriteCaches();
      },
    ];
    const totalAssets = steps.length + PRELOAD_AUDIO.length;
    let loadedCount = 0;

    const finish = () => {
      if (cancelled || finished) return;
      finished = true;
      setProgress(100);

      const elapsed = performance.now() - startedAt;
      const remaining = Math.max(0, minDisplayMs - elapsed);

      window.setTimeout(() => {
        if (cancelled) return;
        setFadingOut(true);
        window.setTimeout(() => {
          if (!cancelled) onComplete();
        }, 420);
      }, remaining);
    };

    const bump = () => {
      if (cancelled || finished) return;
      loadedCount += 1;
      const pct = Math.min(99, Math.round((loadedCount / Math.max(1, totalAssets)) * 100));
      setProgress(pct);
      if (loadedCount >= totalAssets) {
        finish();
      }
    };

    // Single-pass sequential warmers (zero duplicate image bursts)
    const runQueue = async () => {
      for (const step of steps) {
        if (cancelled || finished) return;
        try {
          await step();
        } finally {
          bump();
        }
      }
      // Gently warm sound effects (2 at a time)
      const audioTasks = Array.from(new Set(PRELOAD_AUDIO));
      let idx = 0;
      const audioWorker = async () => {
        while (!cancelled && !finished && idx < audioTasks.length) {
          const url = audioTasks[idx++];
          try {
            await preloadAudio(url);
          } finally {
            bump();
          }
        }
      };
      await Promise.all([audioWorker(), audioWorker()]);
    };

    void runQueue();

    const safetyTimer = window.setTimeout(finish, maxTimeoutMs);

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
  }, [onComplete]);

  const barWidth = Math.round((progress / 100) * 260);

  return (
    <div
      className={`mu-load-backdrop fixed inset-0 z-[100] flex flex-col items-center justify-center px-4 transition-opacity duration-500 ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label="Cargando Mu Revol"
    >
      <div className="mu-logo-stage">
        <div className="mu-border-aura" aria-hidden="true" />

        <svg className="mu-loading-svg" viewBox="0 0 404 404" aria-hidden="true">
          <defs>
            <linearGradient id="arcGoldCyan" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.95" />
              <stop offset="85%" stopColor="#fde047" stopOpacity="1" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="arcAmber" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
              <stop offset="60%" stopColor="#fbbf24" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#fef08a" stopOpacity="1" />
            </linearGradient>
          </defs>

          <circle className="mu-track-ticks" cx="202" cy="202" r="191" />
          <circle className="mu-loading-arc-primary" cx="202" cy="202" r="191" />
          <circle className="mu-loading-arc-secondary" cx="202" cy="202" r="185" />
        </svg>

        <div className="mu-emblem-wrap">
          <img
            className="mu-emblem-img"
            src={LOGO_SRC}
            alt="Mu Revol Pixel Art Logo"
            draggable={false}
          />
        </div>

        <div className="mu-spark-orbit fast" aria-hidden="true">
          <div className="mu-pixel-spark mu-spark-top" />
        </div>
        <div className="mu-spark-orbit slow" aria-hidden="true">
          <div className="mu-pixel-spark gold mu-spark-bottom" />
          <div className="mu-pixel-spark gold mu-spark-left" />
        </div>
      </div>

      <div className="mt-5 flex w-[264px] max-w-[82vw] flex-col items-center gap-2">
        <svg
          className="h-[10px] w-full overflow-visible"
          viewBox="0 0 264 10"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="muLoadBarFill" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="65%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>
          <rect
            x="0"
            y="1"
            width="264"
            height="8"
            fill="#0b1020"
            stroke="#3b4d70"
            strokeWidth="1.5"
          />
          <rect x="2" y="3" width={Math.max(0, barWidth)} height="4" fill="url(#muLoadBarFill)" />
        </svg>

        <div className="flex w-full items-center justify-between font-pixel text-[12px] tracking-wide">
          <span className="text-sky-200/90">{getPhaseLabel(progress)}</span>
          <span className="font-mono-tabular font-bold text-amber-300">{progress}%</span>
        </div>
      </div>
    </div>
  );
}
