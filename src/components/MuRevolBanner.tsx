import { useEffect, useRef, useState } from 'react';

interface MuRevolBannerProps {
  className?: string;
}

const BANNER_SRC = '/assets/aistudio/file_0000000033dc81f58e57e221ad701de1_ccea7c3d.gif';
const PIXEL_W = 224;
const PIXEL_H = 148;

// 4x4 Bayer ordered dithering matrix normalized to [-0.5, 0.5]
const BAYER_4X4 = [
  [0 / 16 - 0.5, 8 / 16 - 0.5, 2 / 16 - 0.5, 10 / 16 - 0.5],
  [12 / 16 - 0.5, 4 / 16 - 0.5, 14 / 16 - 0.5, 6 / 16 - 0.5],
  [3 / 16 - 0.5, 11 / 16 - 0.5, 1 / 16 - 0.5, 9 / 16 - 0.5],
  [15 / 16 - 0.5, 7 / 16 - 0.5, 13 / 16 - 0.5, 5 / 16 - 0.5],
];

const STARS = [
  { x: 26, y: 14, phase: 0 },
  { x: 41, y: 24, phase: 2 },
  { x: 85, y: 11, phase: 4 },
  { x: 136, y: 15, phase: 1 },
  { x: 155, y: 25, phase: 3 },
  { x: 184, y: 13, phase: 5 },
  { x: 204, y: 28, phase: 2 },
  { x: 196, y: 46, phase: 0 },
];

const SWORD_SPARKS = [
  { x: 138, baseY: 128, speed: 1, phase: 0 },
  { x: 149, baseY: 118, speed: 1, phase: 3 },
  { x: 162, baseY: 108, speed: 1, phase: 6 },
  { x: 175, baseY: 132, speed: 1, phase: 2 },
];

const WARM_GLINTS = [
  { x: 108, y: 55, phase: 0 },
  { x: 114, y: 58, phase: 2 },
  { x: 85, y: 124, phase: 1 },
  { x: 19, y: 44, phase: 3 },
];

function quantize8Bit(imageData: ImageData): ImageData {
  const { data, width, height } = imageData;
  const step = 36; // ~8 levels per channel (classic retro 8/9-bit RGB palette)
  const ditherStrength = 22;

  for (let y = 0; y < height; y++) {
    const row = BAYER_4X4[y & 3];
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const bayer = row[x & 3] * ditherStrength;

      for (let c = 0; c < 3; c++) {
        // Mild contrast boost to keep 8-bit highlights & silhouettes crisp
        const boosted = (data[idx + c] - 128) * 1.08 + 128 + bayer;
        const clamped = Math.max(0, Math.min(255, boosted));
        const q = Math.round(clamped / step) * step;
        data[idx + c] = Math.max(0, Math.min(255, q));
      }
      data[idx + 3] = 255;
    }
  }
  return imageData;
}

export function MuRevolBanner({ className = '' }: MuRevolBannerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = BANNER_SRC;

    img.onload = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Capture a single static frame onto an offscreen 8-bit canvas
      const staticCanvas = document.createElement('canvas');
      staticCanvas.width = PIXEL_W;
      staticCanvas.height = PIXEL_H;
      const sCtx = staticCanvas.getContext('2d');
      if (!sCtx) return;

      sCtx.imageSmoothingEnabled = false;
      sCtx.drawImage(img, 0, 0, PIXEL_W, PIXEL_H);

      try {
        const raw = sCtx.getImageData(0, 0, PIXEL_W, PIXEL_H);
        const quantized = quantize8Bit(raw);
        sCtx.putImageData(quantized, 0, 0);
      } catch {
        // Keep nearest-neighbor static frame if pixel access is restricted
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(staticCanvas, 0, 0);
      setStatus('ready');

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) return;

      let lastTick = 0;
      let tick = 0;

      const drawFrame = (now: number) => {
        if (cancelled) return;
        if (now - lastTick >= 180) {
          lastTick = now;
          tick = (tick + 1) % 64;

          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(staticCanvas, 0, 0);

          // 1. Simple 8-bit twinkling stars in the night sky
          for (const star of STARS) {
            const step = (tick + star.phase * 3) % 12;
            if (step < 3) {
              ctx.fillStyle = '#e0f2fe';
              ctx.fillRect(star.x, star.y, 1, 1);
              if (step === 1) {
                ctx.fillStyle = '#7dd3fc';
                ctx.fillRect(star.x - 1, star.y, 1, 1);
                ctx.fillRect(star.x + 1, star.y, 1, 1);
                ctx.fillRect(star.x, star.y - 1, 1, 1);
                ctx.fillRect(star.x, star.y + 1, 1, 1);
              }
            } else if (step < 6) {
              ctx.fillStyle = '#60a5fa';
              ctx.fillRect(star.x, star.y, 1, 1);
            }
          }

          // 2. Simple rising 8-bit blue sparks near the sword & knight aura
          for (const spark of SWORD_SPARKS) {
            const age = (tick + spark.phase * 2) % 14;
            if (age < 10) {
              const py = spark.baseY - age * spark.speed;
              const px = spark.x + (age % 4 < 2 ? 0 : 1);
              ctx.fillStyle = age < 4 ? '#ffffff' : age < 7 ? '#7dd3fc' : '#2563eb';
              ctx.fillRect(px, py, 1, 1);
            }
          }

          // 3. Subtle 8-bit torch & ruby gem flicker
          for (const g of WARM_GLINTS) {
            const phase = (tick + g.phase * 2) % 8;
            if (phase === 1 || phase === 2) {
              ctx.fillStyle = phase === 1 ? '#fde047' : '#fb923c';
              ctx.fillRect(g.x, g.y, 1, 1);
            }
          }

          // 4. Slow periodic 8-bit glint across the MU emblem
          const sweep = tick % 28;
          if (sweep >= 2 && sweep <= 6) {
            const gx = 46 + (sweep - 2) * 10;
            ctx.fillStyle = 'rgba(255, 250, 210, 0.75)';
            ctx.fillRect(gx, 66, 1, 1);
            ctx.fillRect(gx + 1, 65, 1, 1);
          }
        }
        rafId = requestAnimationFrame(drawFrame);
      };

      rafId = requestAnimationFrame(drawFrame);
    };

    img.onerror = () => {
      if (!cancelled) setStatus('error');
    };

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className={`relative overflow-hidden border-2 border-[#7d5b28] bg-[#0b0d17] shadow-[0_12px_32px_rgba(0,0,0,0.75)] ${className}`}
      style={{ aspectRatio: `${PIXEL_W} / ${PIXEL_H}` }}
    >
      <canvas
        ref={canvasRef}
        width={PIXEL_W}
        height={PIXEL_H}
        aria-label="Banner de MU REVOL en estilo 8 bits"
        className={`pixelated block h-full w-full object-cover transition-opacity duration-200 ${
          status === 'ready' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {status !== 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0e1530] via-[#11152b] to-[#09090d] p-4 text-center">
          <span className="font-pixel text-4xl font-bold tracking-wider text-amber-300 drop-shadow-[0_2px_0_#000]">
            MU REVOL
          </span>
          <span className="mt-1 font-pixel text-xs text-sky-200">
            {status === 'error' ? 'Edición 8-Bits' : 'Cargando banner 8-bits...'}
          </span>
        </div>
      )}

      {/* Subtle 8-bit corner rivets for authentic retro frame */}
      <span aria-hidden="true" className="pointer-events-none absolute top-1 left-1 h-1.5 w-1.5 bg-amber-400/70" />
      <span aria-hidden="true" className="pointer-events-none absolute top-1 right-1 h-1.5 w-1.5 bg-amber-400/70" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1 h-1.5 w-1.5 bg-amber-400/70" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-1 right-1 h-1.5 w-1.5 bg-amber-400/70" />
    </div>
  );
}
