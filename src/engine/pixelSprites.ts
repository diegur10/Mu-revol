import {
  ActiveProjectile,
  ActiveVfx,
  ClassId,
  LootDrop,
  MonsterEntity,
  OtherPlayerEntity,
} from '../types/game';
import { NpcEntity } from './dungeonGenerator';
import { loadGifFramesAsCanvases } from './gifDecoder';

export type HeroActionKind = 'normal' | 'heavy' | 'ranged' | 'aura' | 'twisting';

// Crisp 8-bit/16-bit pixel rectangle helper
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

interface SpriteCrop {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorXRatio?: number;
}

interface SheetEntry {
  frames: HTMLCanvasElement[];
  crops: SpriteCrop[];
  ready: boolean;
}

const SHEET_CACHE: Record<string, SheetEntry> = {};

interface ElfSheetEntry {
  // 8-way run rows indexed by octant:
  // 0: right(E), 1: down-right(SE), 2: down(S), 3: down-left(SW), 4: left(W), 5: up-left(NW), 6: up(N), 7: up-right(NE)
  walk: HTMLCanvasElement[][];
  // 8-way bow attack rows indexed by octant (frame 0 is idle, frames 1..8 are draw/release/follow-through)
  attack: HTMLCanvasElement[][];
  // Subtle per-octant vertical nudge (px) to keep run feet aligned on the ground shadow line (y=56)
  runOffsetsY: number[];
  // Per-octant frame durations (ms) for natural animation pacing
  walkDelaysMs: number[][];
  ready: boolean;
}
let ELF_SHEET_CACHE: ElfSheetEntry | null = null;

function extractNeutralGrayFrames(
  img: HTMLImageElement,
  crops: SpriteCrop[],
  alignTorsoX = false,
  clearInteriorGray = true
): HTMLCanvasElement[] {
  return crops.map((crop) => {
    const work = document.createElement('canvas');
    work.width = crop.w;
    work.height = crop.h;
    const wctx = work.getContext('2d');
    if (!wctx) return work;
    wctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);

    try {
      const imgData = wctx.getImageData(0, 0, crop.w, crop.h);
      const { data, width, height } = imgData;
      const total = width * height;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isBgPixel = (idx: number, x: number, y: number) => {
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const a = data[o + 3];
        if (a < 20) return true;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const avg = (r + g + b) / 3;
        // Neutral mid-gray cell background + soft baked ground shadow
        if (sat <= 14 && avg >= 82 && avg <= 128) return true;
        // Strip faint light-gray grid border bleed strictly on the outer 2px margin
        const nearEdge = x < 2 || y < 2 || x >= width - 2 || y >= height - 2;
        if (nearEdge && sat <= 12 && avg >= 118 && avg <= 195) return true;
        return false;
      };

      const tryPush = (x: number, y: number) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return;
        const idx = y * width + x;
        if (visited[idx] || !isBgPixel(idx, x, y)) return;
        visited[idx] = 1;
        queue[tail++] = idx;
      };

      for (let x = 0; x < width; x++) {
        tryPush(x, 0);
        tryPush(x, height - 1);
      }
      for (let y = 1; y < height - 1; y++) {
        tryPush(0, y);
        tryPush(width - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % width;
        const y = Math.floor(idx / width);
        data[idx * 4 + 3] = 0;
        tryPush(x + 1, y);
        tryPush(x - 1, y);
        tryPush(x, y + 1);
        tryPush(x, y - 1);
      }

      // Clear enclosed neutral mid-gray pockets (e.g. between bow and bowstring or between legs)
      // Skipped when clearInteriorGray=false so metallic gray armor/helmets stay fully intact
      if (clearInteriorGray) {
        for (let i = 0; i < total; i++) {
          const o = i * 4;
          if (data[o + 3] === 0) continue;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          const avg = (r + g + b) / 3;
          if (sat <= 11 && avg >= 94 && avg <= 116) {
            data[o + 3] = 0;
          }
        }
      }

      wctx.putImageData(imgData, 0, 0);

      // Compute foot baseline (lowest opaque pixel) and optional torso/spine X median
      let maxY = 0;
      const spineXs: number[] = [];
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (data[(y * width + x) * 4 + 3] > 20) {
            if (y > maxY) maxY = y;
          }
        }
      }
      const bandTop = Math.max(0, maxY - 56);
      const bandBot = Math.max(bandTop + 1, maxY - 12);
      if (alignTorsoX && maxY > 10) {
        for (let y = bandTop; y <= bandBot; y++) {
          for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * 4 + 3] > 20) {
              spineXs.push(x);
            }
          }
        }
      }

      let dx = 0;
      if (alignTorsoX && spineXs.length > 0) {
        spineXs.sort((a, b) => a - b);
        const medianX = spineXs[Math.floor(spineXs.length / 2)];
        dx = Math.round(width / 2 - medianX);
      }
      const dy = maxY > 10 ? Math.round(height - 3 - maxY) : 0;

      if (dx !== 0 || dy !== 0) {
        const aligned = document.createElement('canvas');
        aligned.width = width;
        aligned.height = height;
        const actx = aligned.getContext('2d');
        if (actx) {
          actx.imageSmoothingEnabled = false;
          actx.drawImage(work, dx, dy);
          return aligned;
        }
      }
    } catch {
      // keep unmodified frame if canvas tainted
    }

    return work;
  });
}

function flipFramesHorizontal(frames: HTMLCanvasElement[]): HTMLCanvasElement[] {
  return frames.map((src) => {
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.translate(src.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src, 0, 0);
    }
    return out;
  });
}

interface PenetrationSheetEntry {
  // Ordered trajectory frames along arrow flight: P1 -> P2 -> P4 (drill) -> P3 (piercing blast) -> P5 (comet)
  flight: HTMLCanvasElement[];
  // Ordered piercing impact sequence: I1 -> I2 -> I3 -> I4 -> I5
  impact: HTMLCanvasElement[];
  // Cast vortex swirl (V1)
  castVortex: HTMLCanvasElement | null;
  ready: boolean;
}
let PENETRATION_SHEET_CACHE: PenetrationSheetEntry | null = null;

function extractNavyBgFrames(
  img: HTMLImageElement,
  crops: SpriteCrop[],
  softMist = false
): HTMLCanvasElement[] {
  return crops.map((crop) => {
    const c = document.createElement('canvas');
    c.width = crop.w;
    c.height = crop.h;
    const cctx = c.getContext('2d');
    if (!cctx) return c;
    cctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);

    try {
      const imgData = cctx.getImageData(0, 0, crop.w, crop.h);
      const { data, width, height } = imgData;
      const total = width * height;

      for (let i = 0; i < total; i++) {
        const x = i % width;
        const y = Math.floor(i / width);
        const o = i * 4;
        // Clear tiny top-left corner cell label ("01".."07") safely away from center sprite
        if (x < 24 && y < 20) {
          data[o + 3] = 0;
          continue;
        }
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        if (softMist) {
          // Pure dark navy blueprint & grid lines (keep pure black outlines, warm wood, and bright ice/white energy)
          const isPureBg = r < 46 && g < 76 && b < 102 && b >= r + 10 && g >= r;
          if (isPureBg) {
            data[o + 3] = 0;
          } else if (r < 76 && g < 110 && b < 138 && b >= r + 12 && g >= r) {
            // Feather wispy frost mist smoothly so trails and fading clouds don't hard-clip
            const lift = Math.max(0, (g - 70) / 42, (b - 96) / 44, (r - 42) / 36);
            data[o + 3] = Math.round(Math.min(1, lift) * 235);
          }
        } else {
          // Remove dark navy blueprint background & faint grid lines while keeping
          // pure black outlines (b < 32), warm wooden shafts (r > b + 12), and bright cyan/white energy
          const isNavyBg = r < 70 && g < 92 && b < 118 && b >= r + 6 && g >= r - 2;
          if (isNavyBg) {
            data[o + 3] = 0;
          }
        }
      }

      // Remove stray 1px border edge pixels along outer crop perimeter
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (x > 1 && y > 1 && x < width - 2 && y < height - 2) continue;
          const o = (y * width + x) * 4;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          if (r < 120 && g < 140 && b < 165 && b >= r + 10) {
            data[o + 3] = 0;
          }
        }
      }

      cctx.putImageData(imgData, 0, 0);
    } catch {
      // keep unmodified frame if canvas tainted
    }
    return c;
  });
}

function getPenetrationSheet(): PenetrationSheetEntry {
  if (PENETRATION_SHEET_CACHE) return PENETRATION_SHEET_CACHE;
  const entry: PenetrationSheetEntry = { flight: [], impact: [], castVortex: null, ready: false };
  PENETRATION_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/Elf_penetration_skill_sprites_48e3057e_c830fa9f.jpg';
  img.onload = () => {
    try {
      // Projectile trajectory ordered for best visual flow:
      // 01 clean arrow -> 02 spiral energy -> 04 drill cone -> 03 piercing blast -> 05 comet streak
      const flightCrops: SpriteCrop[] = [
        { x: 42, y: 112, w: 190, h: 86 }, // P1
        { x: 256, y: 112, w: 190, h: 86 }, // P2
        { x: 42, y: 248, w: 190, h: 98 }, // P4 (drill)
        { x: 468, y: 110, w: 244, h: 90 }, // P3 (full blast)
        { x: 256, y: 254, w: 190, h: 82 }, // P5 (comet streak)
      ];
      // Piercing impact & penetration burst sequence: I1 -> I2 -> I3 -> I4 -> I5
      const impactCrops: SpriteCrop[] = [
        { x: 42, y: 472, w: 118, h: 112 }, // I1 spark flash
        { x: 180, y: 472, w: 118, h: 112 }, // I2 piercing ring + arrow
        { x: 318, y: 472, w: 118, h: 112 }, // I3 piercing blast cone
        { x: 456, y: 470, w: 118, h: 116 }, // I4 star impact burst
        { x: 594, y: 472, w: 118, h: 112 }, // I5 shattering sparks
      ];
      const vortexCrop: SpriteCrop[] = [
        { x: 42, y: 726, w: 80, h: 96 }, // V1 ice vortex swirl
      ];

      entry.flight = extractNavyBgFrames(img, flightCrops);
      entry.impact = extractNavyBgFrames(img, impactCrops);
      entry.castVortex = extractNavyBgFrames(img, vortexCrop)[0] || null;
      entry.ready = true;
    } catch {
      // fallback to procedural arrow
    }
  };
  return entry;
}

interface IceArrowSheetEntry {
  // Ordered trajectory sequence: P1 -> P2 -> P4 -> P3 -> P5
  flight: HTMLCanvasElement[];
  // Ordered impact & freezing sequence: I1 -> I2 -> I3 -> I4 -> I5
  impact: HTMLCanvasElement[];
  // Cast frost launch ring (V3)
  castRing: HTMLCanvasElement | null;
  ready: boolean;
}
let ICE_ARROW_SHEET_CACHE: IceArrowSheetEntry | null = null;

function getIceArrowSheet(): IceArrowSheetEntry {
  if (ICE_ARROW_SHEET_CACHE) return ICE_ARROW_SHEET_CACHE;
  const entry: IceArrowSheetEntry = { flight: [], impact: [], castRing: null, ready: false };
  ICE_ARROW_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/Requesting_ice_arrow_skill_b93c0721_cac37954.jpg';
  img.onload = () => {
    try {
      // Projectile trajectory aligned on arrow shaft Y centerline and ordered for best flow:
      // 01 icy arrow -> 02 light frost trail -> 04 high-speed burst -> 03 surging frost mist -> 05 comet streak
      const flightCrops: SpriteCrop[] = [
        { x: 42, y: 278, w: 190, h: 128 }, // P1
        { x: 255, y: 278, w: 190, h: 128 }, // P2
        { x: 41, y: 441, w: 192, h: 128 }, // P4
        { x: 468, y: 279, w: 244, h: 128 }, // P3
        { x: 255, y: 441, w: 190, h: 128 }, // P5
      ];
      // Impact & freezing sequence: spark -> shattering arrow -> crystal burst -> snowflake -> frost mist
      const impactCrops: SpriteCrop[] = [
        { x: 40, y: 738, w: 120, h: 130 }, // I1
        { x: 179, y: 738, w: 120, h: 130 }, // I2
        { x: 317, y: 738, w: 120, h: 130 }, // I3
        { x: 456, y: 738, w: 120, h: 130 }, // I4
        { x: 594, y: 738, w: 120, h: 130 }, // I5
      ];
      const castCrop: SpriteCrop[] = [
        { x: 238, y: 1037, w: 80, h: 100 }, // V3 frost launch ring
      ];

      entry.flight = extractNavyBgFrames(img, flightCrops, true);
      entry.impact = extractNavyBgFrames(img, impactCrops, true);
      entry.castRing = extractNavyBgFrames(img, castCrop, true)[0] || null;
      entry.ready = true;
    } catch {
      // fallback to procedural arrow
    }
  };
  return entry;
}

interface TripleShootSheetEntry {
  // Ordered center volley trajectory: P1 -> P2 -> P4 -> P3 -> P5
  flightVolley: HTMLCanvasElement[];
  // Ordered flanking single golden arrow trajectory: V1 -> V2 -> P5
  flightSingle: HTMLCanvasElement[];
  // Ordered impact & explosion sequence: I1 -> I2 -> I3 -> I4 -> I5
  impact: HTMLCanvasElement[];
  // Cast golden launch ring (V3)
  castRing: HTMLCanvasElement | null;
  ready: boolean;
}
let TRIPLE_SHOOT_SHEET_CACHE: TripleShootSheetEntry | null = null;

function getTripleShootSheet(): TripleShootSheetEntry {
  if (TRIPLE_SHOOT_SHEET_CACHE) return TRIPLE_SHOOT_SHEET_CACHE;
  const entry: TripleShootSheetEntry = {
    flightVolley: [],
    flightSingle: [],
    impact: [],
    castRing: null,
    ready: false,
  };
  TRIPLE_SHOOT_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/Requesting_ice_arrow_skill_1bf9fd93_d014532c.jpg';
  img.onload = () => {
    try {
      // Center triple-arrow trajectory aligned on shaft Y centerline:
      // 01 sparkled volley -> 02 light gold trail -> 04 high-speed burst -> 03 surging golden mist -> 05 comet streak
      const volleyCrops: SpriteCrop[] = [
        { x: 42, y: 278, w: 190, h: 128 }, // P1
        { x: 255, y: 278, w: 190, h: 128 }, // P2
        { x: 40, y: 441, w: 194, h: 128 }, // P4
        { x: 467, y: 279, w: 246, h: 128 }, // P3
        { x: 255, y: 441, w: 190, h: 128 }, // P5
      ];
      // Flanking single golden arrows from VFX row + shared comet streak
      const singleCrops: SpriteCrop[] = [
        { x: 42, y: 1037, w: 78, h: 100 }, // V1 clean golden arrow
        { x: 141, y: 1037, w: 78, h: 100 }, // V2 speed-burst golden arrow
        { x: 255, y: 441, w: 190, h: 128 }, // P5 golden comet streak
      ];
      // Impact & explosion sequence: spark -> shattering arrow -> burst -> starburst -> golden smoke
      const impactCrops: SpriteCrop[] = [
        { x: 40, y: 732, w: 120, h: 136 }, // I1
        { x: 179, y: 732, w: 120, h: 136 }, // I2
        { x: 317, y: 732, w: 120, h: 136 }, // I3
        { x: 456, y: 732, w: 120, h: 136 }, // I4
        { x: 594, y: 732, w: 120, h: 136 }, // I5
      ];
      const castCrop: SpriteCrop[] = [
        { x: 240, y: 1037, w: 78, h: 100 }, // V3 golden launch ring
      ];

      entry.flightVolley = extractNavyBgFrames(img, volleyCrops, true);
      entry.flightSingle = extractNavyBgFrames(img, singleCrops, true);
      entry.impact = extractNavyBgFrames(img, impactCrops, true);
      entry.castRing = extractNavyBgFrames(img, castCrop, true)[0] || null;
      entry.ready = true;
    } catch {
      // fallback to procedural arrow
    }
  };
  return entry;
}

function getElfSheet(): ElfSheetEntry {
  if (ELF_SHEET_CACHE) return ELF_SHEET_CACHE;
  const entry: ElfSheetEntry = {
    walk: [],
    attack: [],
    runOffsetsY: [],
    walkDelaysMs: [],
    ready: false,
  };
  ELF_SHEET_CACHE = entry;

  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof fetch === 'undefined') {
    return entry;
  }

  // Indexed by octant: 0:E, 1:SE, 2:S, 3:SW, 4:W, 5:NW, 6:N, 7:NE
  const runUrls = [
    '/assets/aistudio/Idle_v3_running_east_d303265c.gif',
    '/assets/aistudio/Idle_v3_running_south-east_c1b38c10.gif',
    '/assets/aistudio/Idle_v3_running_south_7ec497f5.gif',
    '/assets/aistudio/Idle_v3_running_south-west_ab484fc5.gif',
    '/assets/aistudio/Idle_v3_running_west_b7c3ad55.gif',
    '/assets/aistudio/Idle_v3_running_north-west_bdefe48f.gif',
    '/assets/aistudio/Idle_v3_running_north_eea76f7c.gif',
    '/assets/aistudio/Idle_v3_running_north-east_8ac20ee8.gif',
  ];

  const attackUrls = [
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_east_279695f2.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_south-east_a9bcaf6e.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_south_52a58a1d.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_south-west_f012f982.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_west_48ab25c2.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_north-west_a173b2a1.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_north_77c88afb.gif',
    '/assets/aistudio/Idle_custom-Create_a_complete_2D_pixel_art_north-east_08492dfd.gif',
  ];

  const fetchWithRetry = async (url: string, attempts = 2) => {
    for (let i = 0; i < attempts; i++) {
      try {
        return await loadGifFramesAsCanvases(url);
      } catch (err) {
        if (i === attempts - 1) throw err;
        await new Promise((res) => window.setTimeout(res, 350));
      }
    }
    throw new Error(`Failed to load ${url}`);
  };

  const runBatched = async (urls: string[]) => {
    const results = new Array(urls.length);
    let idx = 0;
    const worker = async () => {
      while (idx < urls.length) {
        const cur = idx++;
        results[cur] = await fetchWithRetry(urls[cur]);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return results as Awaited<ReturnType<typeof loadGifFramesAsCanvases>>[];
  };

  (async () => {
    const runSeqs = await runBatched(runUrls);
    const atkSeqs = await runBatched(attackUrls);
    entry.walk = runSeqs.map((s) => s.canvases);
    entry.walkDelaysMs = runSeqs.map((s) => s.delaysMs);
    entry.runOffsetsY = runSeqs.map((s) => Math.max(-2, Math.min(3, 56 - s.bbox.maxY)));
    entry.attack = atkSeqs.map((s) => s.canvases);
    entry.ready = true;
  })().catch(() => {
    // Allow automatic retry on next render rather than permanently sticking on fallback
    if (ELF_SHEET_CACHE === entry) {
      ELF_SHEET_CACHE = null;
    }
  });

  return entry;
}

interface MgSheetEntry {
  rows: HTMLCanvasElement[][]; // [0: up, 1: right, 2: down, 3: left] x 4 frames
  attack: HTMLCanvasElement[]; // 7 frames Magic Slash
  death: HTMLCanvasElement[];  // 6 frames death
  ready: boolean;
}
let MG_SHEET_CACHE: MgSheetEntry | null = null;

function getMgSheet(): MgSheetEntry {
  if (MG_SHEET_CACHE) return MG_SHEET_CACHE;
  const entry: MgSheetEntry = { rows: [], attack: [], death: [], ready: false };
  MG_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/file_00000000582081f5ae58aa4d92a554b2_95d472d4.png';
  img.onload = () => {
    try {
      const box = (x0: number, x1: number, y0: number, y1: number): SpriteCrop => ({
        x: Math.max(0, x0 - 2),
        y: Math.max(0, y0 - 2),
        w: Math.min(img.width - Math.max(0, x0 - 2), x1 - x0 + 4),
        h: Math.min(img.height - Math.max(0, y0 - 2), y1 - y0 + 4),
      });

      const upCrops: SpriteCrop[] = [
        box(48, 175, 60, 236),
        box(236, 356, 60, 236),
        box(423, 534, 60, 236),
        box(600, 716, 60, 236),
      ];
      const rightCrops: SpriteCrop[] = [
        box(809, 949, 54, 236),
        box(991, 1131, 54, 236),
        box(1165, 1302, 54, 236),
        box(1338, 1474, 54, 236),
      ];
      const downCrops: SpriteCrop[] = [
        box(53, 170, 310, 483),
        box(237, 351, 310, 483),
        box(419, 533, 310, 483),
        box(600, 716, 310, 483),
      ];
      const leftCrops: SpriteCrop[] = [
        box(843, 977, 314, 483),
        box(1021, 1156, 314, 483),
        box(1205, 1334, 314, 483),
        box(1389, 1513, 314, 483),
      ];
      const atkCrops: SpriteCrop[] = [
        box(20, 133, 564, 743),
        box(178, 295, 564, 743),
        box(332, 491, 564, 743),
        box(500, 642, 564, 743),
        box(656, 800, 564, 743),
        box(813, 948, 564, 743),
        box(948, 1144, 564, 743),
      ];
      const deathCrops: SpriteCrop[] = [
        box(28, 171, 815, 976),
        box(220, 349, 815, 976),
        box(349, 542, 815, 976),
        box(542, 713, 815, 976),
        box(756, 940, 815, 976),
        box(972, 1149, 815, 976),
      ];

      entry.rows = [
        extractSpriteFrames(img, upCrops, 'black'),
        extractSpriteFrames(img, rightCrops, 'black'),
        extractSpriteFrames(img, downCrops, 'black'),
        extractSpriteFrames(img, leftCrops, 'black'),
      ];
      entry.attack = extractSpriteFrames(img, atkCrops, 'black');
      entry.death = extractSpriteFrames(img, deathCrops, 'black');
      entry.ready = true;
    } catch {
      // fallback to procedural sprite
    }
  };
  return entry;
}

interface DlSheetEntry {
  rows: HTMLCanvasElement[][]; // [0: up, 1: right, 2: down, 3: left] x 4 frames
  attack: HTMLCanvasElement[]; // 6 frames Force Wave
  death: HTMLCanvasElement[];  // 6 full-scale frames death (with raven)
  ready: boolean;
}
let DL_SHEET_CACHE: DlSheetEntry | null = null;

function getDlSheet(): DlSheetEntry {
  if (DL_SHEET_CACHE) return DL_SHEET_CACHE;
  const entry: DlSheetEntry = { rows: [], attack: [], death: [], ready: false };
  DL_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/file_00000000afe481f5b9ca438d16fe80b5_c0a30573.png';
  img.onload = () => {
    try {
      const box = (x0: number, x1: number, y0: number, y1: number): SpriteCrop => ({
        x: Math.max(0, x0 - 2),
        y: Math.max(0, y0 - 2),
        w: Math.min(img.width - Math.max(0, x0 - 2), x1 - x0 + 4),
        h: Math.min(img.height - Math.max(0, y0 - 2), y1 - y0 + 4),
      });

      const upCrops: SpriteCrop[] = [
        box(48, 190, 56, 235),
        box(229, 369, 56, 235),
        box(429, 541, 56, 235),
        box(583, 714, 56, 235),
      ];
      const rightCrops: SpriteCrop[] = [
        box(816, 968, 58, 233),
        box(994, 1142, 58, 233),
        box(1172, 1313, 58, 233),
        box(1349, 1495, 58, 233),
      ];
      const downCrops: SpriteCrop[] = [
        box(39, 188, 306, 486),
        box(222, 365, 306, 486),
        box(406, 547, 306, 486),
        box(584, 723, 306, 486),
      ];
      const leftCrops: SpriteCrop[] = [
        box(813, 985, 308, 482),
        box(1027, 1164, 308, 482),
        box(1205, 1342, 308, 482),
        box(1353, 1516, 308, 482),
      ];
      const atkCrops: SpriteCrop[] = [
        box(16, 163, 552, 742),
        box(178, 298, 552, 742),
        box(298, 461, 552, 742),
        box(462, 625, 552, 742),
        box(625, 800, 552, 742),
        box(840, 1081, 552, 742),
      ];
      // Use frames 0..5 to preserve full consistent hero scale (frame 6 in sheet is zoomed out)
      const deathCrops: SpriteCrop[] = [
        box(32, 197, 812, 992),
        box(244, 425, 812, 992),
        box(472, 655, 812, 992),
        box(688, 886, 812, 992),
        box(919, 1129, 812, 992),
        box(1160, 1362, 812, 992),
      ];

      entry.rows = [
        extractSpriteFrames(img, upCrops, 'black'),
        extractSpriteFrames(img, rightCrops, 'black'),
        extractSpriteFrames(img, downCrops, 'black'),
        extractSpriteFrames(img, leftCrops, 'black'),
      ];
      entry.attack = extractSpriteFrames(img, atkCrops, 'black');
      entry.death = extractSpriteFrames(img, deathCrops, 'black');
      entry.ready = true;
    } catch {
      // fallback to procedural sprite
    }
  };
  return entry;
}

function sliceDirectFrames(img: HTMLImageElement, crops: SpriteCrop[]): HTMLCanvasElement[] {
  return crops.map((crop) => {
    const c = document.createElement('canvas');
    c.width = crop.w;
    c.height = crop.h;
    const cctx = c.getContext('2d');
    if (cctx) {
      cctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
    }
    return c;
  });
}

interface DkSheetEntry {
  // 8-way walk rows indexed by octant:
  // 0: right, 1: down-right, 2: down, 3: down-left, 4: left, 5: up-left, 6: up, 7: up-right
  walk: HTMLCanvasElement[][];
  // 4-way cardinal sword attack rows: [0: right, 1: down, 2: left, 3: up] x 5 frames
  attack: HTMLCanvasElement[][];
  death: HTMLCanvasElement[]; // 6 frames death (preserved from previous DK sheet)
  ready: boolean;
}
let DK_SHEET_CACHE: DkSheetEntry | null = null;

function getDkSheet(): DkSheetEntry {
  if (DK_SHEET_CACHE) return DK_SHEET_CACHE;
  const entry: DkSheetEntry = { walk: [], attack: [], death: [], ready: false };
  DK_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/Creando_animaci_n_de_sprites_14d1cb01_59b01326.jpg';
  img.onload = () => {
    try {
      const colXs = [218, 299, 380, 461, 542];
      const cellW = 76;
      const makeRow = (y0: number, y1: number, count: number): SpriteCrop[] =>
        colXs.slice(0, count).map((x) => ({
          x,
          y: y0,
          w: cellW,
          h: y1 - y0,
        }));

      const walkDown = makeRow(171, 248, 5);
      const walkUp = makeRow(252, 329, 5);
      const walkRight = makeRow(333, 410, 5);
      const walkLeft = makeRow(414, 491, 5);

      const walkDownRight = makeRow(578, 654, 4);
      const walkDownLeft = makeRow(658, 735, 4);
      const walkUpRight = makeRow(739, 817, 4);
      const walkUpLeft = makeRow(821, 897, 4);

      const atkDown = makeRow(984, 1061, 5);
      const atkUp = makeRow(1065, 1142, 5);
      const atkRight = makeRow(1146, 1223, 5);
      const atkLeft = makeRow(1227, 1304, 5);

      // clearInteriorGray=false preserves the DK's silver/gray helmet & sword steel pixels
      entry.walk = [
        extractNeutralGrayFrames(img, walkRight, true, false),
        extractNeutralGrayFrames(img, walkDownRight, true, false),
        extractNeutralGrayFrames(img, walkDown, true, false),
        extractNeutralGrayFrames(img, walkDownLeft, true, false),
        extractNeutralGrayFrames(img, walkLeft, true, false),
        extractNeutralGrayFrames(img, walkUpLeft, true, false),
        extractNeutralGrayFrames(img, walkUp, true, false),
        extractNeutralGrayFrames(img, walkUpRight, true, false),
      ];
      entry.attack = [
        extractNeutralGrayFrames(img, atkRight, false, false),
        extractNeutralGrayFrames(img, atkDown, false, false),
        extractNeutralGrayFrames(img, atkLeft, false, false),
        extractNeutralGrayFrames(img, atkUp, false, false),
      ];
      entry.ready = true;
    } catch {
      // fallback to procedural sprite
    }
  };

  // Preserve the existing 6-frame DK death animation
  const deathImg = new Image();
  deathImg.crossOrigin = 'anonymous';
  deathImg.src = '/assets/aistudio/file_0000000077d881f5a52462bb7d960b00_2c2b3df2.png';
  deathImg.onload = () => {
    try {
      const box = (x0: number, x1: number, y0: number, y1: number): SpriteCrop => ({
        x: Math.max(0, x0 - 2),
        y: Math.max(0, y0 - 2),
        w: Math.min(deathImg.width - Math.max(0, x0 - 2), x1 - x0 + 4),
        h: Math.min(deathImg.height - Math.max(0, y0 - 2), y1 - y0 + 4),
      });
      const deathCrops: SpriteCrop[] = [
        box(45, 193, 812, 998),
        box(278, 432, 812, 998),
        box(499, 671, 830, 998),
        box(736, 951, 830, 998),
        box(1001, 1242, 830, 998),
        box(1275, 1490, 830, 998),
      ];
      const probe = document.createElement('canvas');
      probe.width = 2;
      probe.height = 2;
      const pctx = probe.getContext('2d');
      let hasTransparentBg = false;
      if (pctx) {
        pctx.drawImage(deathImg, 0, 0, 2, 2, 0, 0, 2, 2);
        hasTransparentBg = pctx.getImageData(0, 0, 1, 1).data[3] < 40;
      }
      entry.death = hasTransparentBg
        ? sliceDirectFrames(deathImg, deathCrops)
        : extractSpriteFrames(deathImg, deathCrops, 'white');
    } catch {
      // ignore death sheet failure
    }
  };

  return entry;
}

interface DwSheetEntry {
  // 8-way walk rows indexed by octant:
  // 0: right, 1: down-right, 2: down, 3: down-left, 4: left, 5: up-left, 6: up, 7: up-right
  walk: HTMLCanvasElement[][];
  // 4-way cardinal magic attack rows: [0: right, 1: down, 2: left, 3: up] x 5 frames
  attack: HTMLCanvasElement[][];
  ready: boolean;
}
let DW_SHEET_CACHE: DwSheetEntry | null = null;

function getDwSheet(): DwSheetEntry {
  if (DW_SHEET_CACHE) return DW_SHEET_CACHE;
  const entry: DwSheetEntry = { walk: [], attack: [], ready: false };
  DW_SHEET_CACHE = entry;

  if (typeof Image === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/assets/aistudio/Creando_animaci_n_de_sprites_da2f5c94_360a7d66.jpg';
  img.onload = () => {
    try {
      const colXs = [218, 299, 380, 461, 542];
      const cellW = 76;
      const makeRow = (y0: number, y1: number, count: number): SpriteCrop[] =>
        colXs.slice(0, count).map((x) => ({
          x,
          y: y0,
          w: cellW,
          h: y1 - y0,
        }));

      const walkDown = makeRow(171, 248, 5);
      const walkUp = makeRow(252, 329, 5);
      const walkRight = makeRow(333, 410, 5);
      const walkLeft = makeRow(414, 491, 5);

      const walkDownRight = makeRow(578, 654, 4);
      const walkDownLeft = makeRow(658, 735, 4);
      const walkUpRight = makeRow(739, 817, 4);
      const walkUpLeft = makeRow(821, 897, 4);

      const atkDown = makeRow(984, 1061, 5);
      const atkUp = makeRow(1065, 1142, 5);
      const atkRight = makeRow(1146, 1223, 5);
      const atkLeft = makeRow(1227, 1304, 5);

      // clearInteriorGray=false preserves the Mage's silver/gray hair & crystal staff highlights
      entry.walk = [
        extractNeutralGrayFrames(img, walkRight, true, false),
        extractNeutralGrayFrames(img, walkDownRight, true, false),
        extractNeutralGrayFrames(img, walkDown, true, false),
        extractNeutralGrayFrames(img, walkDownLeft, true, false),
        extractNeutralGrayFrames(img, walkLeft, true, false),
        extractNeutralGrayFrames(img, walkUpLeft, true, false),
        extractNeutralGrayFrames(img, walkUp, true, false),
        extractNeutralGrayFrames(img, walkUpRight, true, false),
      ];
      entry.attack = [
        extractNeutralGrayFrames(img, atkRight, false, false),
        extractNeutralGrayFrames(img, atkDown, false, false),
        extractNeutralGrayFrames(img, atkLeft, false, false),
        extractNeutralGrayFrames(img, atkUp, false, false),
      ];
      entry.ready = true;
    } catch {
      // fallback to procedural sprite
    }
  };
  return entry;
}

function extractSpriteFrames(
  img: HTMLImageElement,
  crops: SpriteCrop[],
  bgType: 'white' | 'black'
): HTMLCanvasElement[] {
  return crops.map((crop) => {
    const c = document.createElement('canvas');
    c.width = crop.w;
    c.height = crop.h;
    const cctx = c.getContext('2d');
    if (!cctx) return c;
    cctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);

    try {
      const imgData = cctx.getImageData(0, 0, crop.w, crop.h);
      const { data, width, height } = imgData;
      const total = width * height;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isBgPixel = (idx: number) => {
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const a = data[o + 3];
        if (a < 20) return true;
        return bgType === 'black'
          ? r < 30 && g < 30 && b < 30
          : r > 232 && g > 232 && b > 232;
      };

      const tryPush = (x: number, y: number) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return;
        const idx = y * width + x;
        if (visited[idx] || !isBgPixel(idx)) return;
        visited[idx] = 1;
        queue[tail++] = idx;
      };

      for (let x = 0; x < width; x++) {
        tryPush(x, 0);
        tryPush(x, height - 1);
      }
      for (let y = 1; y < height - 1; y++) {
        tryPush(0, y);
        tryPush(width - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        data[idx * 4 + 3] = 0;
        const x = idx % width;
        const y = (idx - x) / width;
        tryPush(x + 1, y);
        tryPush(x - 1, y);
        tryPush(x, y + 1);
        tryPush(x, y - 1);
      }

      // Soften 1px halo fringe next to keyed background
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          if (visited[idx]) continue;
          const touchesTransparent =
            visited[idx - 1] || visited[idx + 1] || visited[idx - width] || visited[idx + width];
          if (!touchesTransparent) continue;
          const o = idx * 4;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          const nearBg =
            bgType === 'black'
              ? r < 48 && g < 48 && b < 48
              : r > 212 && g > 212 && b > 212;
          if (nearBg) data[o + 3] = 90;
        }
      }

      cctx.putImageData(imgData, 0, 0);
    } catch {
      // ignore if canvas readback fails
    }

    return c;
  });
}

function getInvasionSheet(
  key: 'white_wizard' | 'orc_sword' | 'orc_archer' | 'beetle_monster'
): SheetEntry {
  if (SHEET_CACHE[key]) return SHEET_CACHE[key];

  const cfg: Record<
    'white_wizard' | 'orc_sword' | 'orc_archer' | 'beetle_monster',
    { src: string; bgType: 'white' | 'black'; crops: SpriteCrop[] }
  > = {
    white_wizard: {
      src: '/assets/aistudio/file_0000000097ac81f5879a4970e7fcd237_01774b64.png',
      bgType: 'white',
      crops: [
        { x: 84, y: 84, w: 200, h: 340, anchorXRatio: 0.5 }, // 0: walk 1
        { x: 348, y: 88, w: 192, h: 336, anchorXRatio: 0.5 }, // 1: walk 2
        { x: 592, y: 88, w: 192, h: 336, anchorXRatio: 0.5 }, // 2: walk 3
        { x: 848, y: 92, w: 188, h: 340, anchorXRatio: 0.5 }, // 3: walk 4
        { x: 1188, y: 40, w: 248, h: 460, anchorXRatio: 0.5 }, // 4: levitate purple aura
        { x: 72, y: 556, w: 212, h: 320, anchorXRatio: 0.5 }, // 5: cast windup
        { x: 320, y: 556, w: 276, h: 332, anchorXRatio: 0.38 }, // 6: cast purple orb
        { x: 608, y: 564, w: 580, h: 328, anchorXRatio: 0.18 }, // 7: cast purple beam!
      ],
    },
    orc_sword: {
      src: '/assets/aistudio/file_000000006b6081f5afb65e843511b466_5fa83f18.png',
      bgType: 'black',
      crops: [
        { x: 96, y: 36, w: 480, h: 500, anchorXRatio: 0.5 }, // 0: idle
        { x: 708, y: 36, w: 484, h: 500, anchorXRatio: 0.5 }, // 1: walk step
        { x: 108, y: 584, w: 428, h: 556, anchorXRatio: 0.5 }, // 2: overhead sword slash
        { x: 708, y: 660, w: 520, h: 492, anchorXRatio: 0.5 }, // 3: shield brace
      ],
    },
    orc_archer: {
      src: '/assets/aistudio/file_00000000cf6081f5b1397210b36a2282_92487f32.png',
      bgType: 'white',
      crops: [
        { x: 684, y: 132, w: 228, h: 404, anchorXRatio: 0.5 }, // 0: ready bow
        { x: 980, y: 128, w: 240, h: 412, anchorXRatio: 0.5 }, // 1: walk step
        { x: 692, y: 664, w: 244, h: 408, anchorXRatio: 0.5 }, // 2: aim/draw bow
        { x: 996, y: 664, w: 216, h: 416, anchorXRatio: 0.5 }, // 3: shoot/stride
      ],
    },
    beetle_monster: {
      src: '/assets/aistudio/Game_Boy___GBC_-_Harry_Potter_and_the_Chamber_of_Secrets_-_Enemies_-_Wasp_f72611fd.png',
      bgType: 'white',
      crops: [
        // 0..5: idle (alternating wings up/down)
        { x: 61, y: 8, w: 20, h: 23, anchorXRatio: 0.5 },
        { x: 86, y: 17, w: 19, h: 13, anchorXRatio: 0.5 },
        { x: 110, y: 9, w: 20, h: 23, anchorXRatio: 0.5 },
        { x: 133, y: 18, w: 21, h: 12, anchorXRatio: 0.5 },
        { x: 156, y: 9, w: 22, h: 23, anchorXRatio: 0.5 },
        { x: 181, y: 17, w: 21, h: 14, anchorXRatio: 0.5 },
        // 6..8: hurt
        { x: 68, y: 42, w: 14, h: 20, anchorXRatio: 0.5 },
        { x: 84, y: 51, w: 20, h: 14, anchorXRatio: 0.5 },
        { x: 107, y: 47, w: 22, h: 19, anchorXRatio: 0.5 },
        // 9..13: attacking
        { x: 61, y: 69, w: 20, h: 21, anchorXRatio: 0.5 },
        { x: 84, y: 80, w: 21, h: 13, anchorXRatio: 0.5 },
        { x: 110, y: 81, w: 18, h: 15, anchorXRatio: 0.5 },
        { x: 134, y: 80, w: 20, h: 16, anchorXRatio: 0.5 },
        { x: 155, y: 79, w: 21, h: 13, anchorXRatio: 0.5 },
        // 14: flee (faces left natively in sheet)
        { x: 60, y: 108, w: 22, h: 19, anchorXRatio: 0.5 },
      ],
    },
  };

  const entry: SheetEntry = {
    frames: [],
    crops: cfg[key].crops,
    ready: false,
  };
  SHEET_CACHE[key] = entry;

  if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = cfg[key].src;
    img.onload = () => {
      entry.frames = extractSpriteFrames(img, cfg[key].crops, cfg[key].bgType);
      entry.ready = entry.frames.length > 0;
    };
  }

  return entry;
}

function drawSlashCrescent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAng: number,
  endAng: number,
  thickness: number
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(234, 88, 12, 0.72)';
  ctx.lineWidth = thickness + 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = thickness + 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, thickness - 2);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, startAng + 0.08, endAng - 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawTwistingSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAng: number,
  endAng: number,
  thickness: number,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(126, 34, 206, 0.82)';
  ctx.lineWidth = thickness + 5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = thickness + 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = '#f3e8ff';
  ctx.lineWidth = Math.max(1.5, thickness - 1);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startAng + 0.08, endAng - 0.08);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, thickness - 3);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startAng + 0.16, endAng - 0.16);
  ctx.stroke();
  ctx.restore();
}

export function drawHeroPixelSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    classId: ClassId;
    armorTint: string;
    hairTint: string;
    hasWings: boolean;
    wingColor?: string;
    wingTier?: 1 | 2 | 3;
    gearLevel: number; // max/avg +0..+13 glow
    walkPhase: number;
    attackAnim: number; // 0..1 (1 -> 0 over action duration)
    actionKind?: HeroActionKind;
    isMoving?: boolean;
    specialAuraActive?: boolean;
    elfBuffActive?: boolean;
    manaShieldActive?: boolean;
    facing: number; // radians
    name: string;
    isSelf?: boolean;
    hasRaven?: boolean;
    hasHorse?: boolean;
    horseColor?: string;
    pkLevel?: 0 | 1 | 2 | 3;
    deathProgress?: number; // 0..1 during death collapse, undefined or < 0 when alive
    time: number;
  }
) {
  const {
    x,
    y,
    classId,
    armorTint,
    hairTint,
    hasWings,
    wingColor,
    wingTier = 1,
    gearLevel,
    walkPhase,
    attackAnim,
    actionKind = 'normal',
    isMoving = false,
    specialAuraActive = false,
    elfBuffActive = false,
    manaShieldActive = false,
    facing,
    name,
    isSelf,
    hasRaven,
    hasHorse = false,
    horseColor = '#27272a',
    pkLevel = 0,
    deathProgress,
    time,
  } = opts;

  // 8-directional octant quantization matching Caminata - 16 Bits sheet
  // 0: Derecha, 1: Abajo-Der, 2: Abajo, 3: Abajo-Izq, 4: Izquierda, 5: Arriba-Izq, 6: Arriba, 7: Arriba-Der
  const deg = ((facing * 180) / Math.PI + 360) % 360;
  const octant = Math.round(deg / 45) % 8;
  const dirMode: 'front' | 'front_diag' | 'side' | 'back_diag' | 'back' =
    octant === 2
      ? 'front'
      : octant === 6
      ? 'back'
      : octant === 0 || octant === 4
      ? 'side'
      : octant === 1 || octant === 3
      ? 'front_diag'
      : 'back_diag';
  const flip = octant === 3 || octant === 4 || octant === 5 ? -1 : 1;

  // 3-frame walk stride (0: left step, 1: neutral, 2: right step)
  const strideSeq = [0, 1, 2, 1];
  const stepFrame = isMoving ? strideSeq[Math.floor(walkPhase * 0.9) % 4] : 1;
  const strideOffset = stepFrame === 0 ? -1 : stepFrame === 2 ? 1 : 0;
  const bob = isMoving ? (stepFrame === 1 ? 0 : -1.5) : Math.sin(time * 0.004) * 0.5;
  const saddleY = hasHorse ? -9 : 0;

  // Action progress 0 -> 1 when attacking/casting
  const isActing = attackAnim > 0.01;
  const actProg = isActing ? Math.min(0.999, Math.max(0, 1 - attackAnim)) : 0;
  const normFrame = isActing && actionKind === 'normal' ? Math.floor(actProg * 6) : -1; // 0..5
  const heavyFrame = isActing && actionKind === 'heavy' ? Math.floor(actProg * 5) : -1; // 0..4
  const rangedFrame = isActing && actionKind === 'ranged' ? Math.floor(actProg * 5) : -1; // 0..4
  const auraFrame = isActing && actionKind === 'aura' ? Math.floor(actProg * 4) : -1; // 0..3
  const twistFrame = isActing && actionKind === 'twisting' ? Math.min(13, Math.floor(actProg * 14)) : -1; // 0..13

  // Palette blending 16-bit dark steel + golden trim with character's selected tint
  const darkMetal = '#1b1a1f';
  const outline = '#09090d';
  const goldBright = '#fde047';
  const goldMid = '#d99b26';
  const goldDark = '#925e14';
  const skinLight = '#ecc29c';
  const skinShadow = '#c68d65';
  const hairMain = isSelf && classId === 'dk' ? '#7c3f21' : hairTint || '#7c3f21';
  const hairHi = '#b76d42';
  const armorPlate = armorTint || '#2b2930';

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // === CLASS-SPECIFIC & 16-BIT DEATH ANIMATIONS ===
  if (deathProgress !== undefined && deathProgress >= 0) {
    const dp = Math.max(0, Math.min(1, deathProgress));

    if (classId === 'dk') {
      const dkSheet = getDkSheet();
      if (dkSheet.ready && dkSheet.death.length >= 6) {
        const f = dp >= 0.999 ? 5 : Math.floor(dp * 6);
        const frameCanvas = dkSheet.death[f] || dkSheet.death[0];
        const deathFlip = Math.cos(facing) < -0.25 ? -1 : 1;
        const shadowW = f <= 1 ? 24 : f <= 3 ? 34 : 44;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(-Math.round(shadowW / 2), 11, shadowW, 5);
        ctx.save();
        ctx.scale(deathFlip, 1);
        const scale = 38 / 178;
        const dw = Math.round(frameCanvas.width * scale);
        const dh = Math.round(frameCanvas.height * scale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(14 - dh), dw, dh);
        ctx.restore();
        const plateY = f <= 1 ? -24 : f <= 3 ? -14 : -9;
        ctx.font = 'bold 11px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillText(name, 1, plateY + 1);
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(name, 0, plateY);
        ctx.restore();
        return;
      }
    }

    if (classId === 'dl') {
      const dlSheet = getDlSheet();
      if (dlSheet.ready && dlSheet.death.length >= 6) {
        const f = dp >= 0.999 ? 5 : Math.floor(dp * 6);
        const frameCanvas = dlSheet.death[f] || dlSheet.death[0];
        const deathFlip = Math.cos(facing) < -0.25 ? -1 : 1;
        const shadowW = f <= 1 ? 24 : f <= 3 ? 34 : 44;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(-Math.round(shadowW / 2), 11, shadowW, 5);
        ctx.save();
        ctx.scale(deathFlip, 1);
        const scale = 38 / 172;
        const dw = Math.round(frameCanvas.width * scale);
        const dh = Math.round(frameCanvas.height * scale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(14 - dh), dw, dh);
        ctx.restore();
        const plateY = f <= 1 ? -24 : f <= 3 ? -14 : -9;
        ctx.font = 'bold 11px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillText(name, 1, plateY + 1);
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(name, 0, plateY);
        ctx.restore();
        return;
      }
    }

    if (classId === 'mg') {
      const mgSheet = getMgSheet();
      if (mgSheet.ready && mgSheet.death.length >= 6) {
        const f = dp >= 0.999 ? 5 : Math.floor(dp * 6);
        const frameCanvas = mgSheet.death[f] || mgSheet.death[0];
        const deathFlip = Math.cos(facing) < -0.25 ? -1 : 1;
        const shadowW = f <= 1 ? 24 : f <= 3 ? 32 : 42;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(-Math.round(shadowW / 2), 11, shadowW, 5);
        ctx.save();
        ctx.scale(deathFlip, 1);
        const scale = 38 / 165;
        const dw = Math.round(frameCanvas.width * scale);
        const dh = Math.round(frameCanvas.height * scale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(14 - dh), dw, dh);
        ctx.restore();
        const plateY = f <= 1 ? -24 : f <= 3 ? -14 : -9;
        ctx.font = 'bold 11px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillText(name, 1, plateY + 1);
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(name, 0, plateY);
        ctx.restore();
        return;
      }
    }

    if (classId === 'fe') {
      // 7-frame Fairy Elf death animation matching reference sheet
      const f = dp >= 0.999 ? 6 : Math.floor(dp * 7);
      const shadowW = f <= 2 ? 22 : f <= 4 ? 28 : 38;
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(-Math.round(shadowW / 2), 11, shadowW, 5);

      const eHair = '#f5c156';
      const eHairHi = '#fef08a';
      const eHairDark = '#b45309';
      const eGreen = '#15803d';
      const eGreenHi = '#22c55e';
      const eLeaf = '#4ade80';
      const eGold = '#facc15';
      const eSkin = '#fed7aa';
      const eSkinDark = '#e7b98f';
      const eEye = '#0f766e';
      const eOut = '#09090b';

      if (f <= 2) {
        const tilt = f === 0 ? 0 : f === 1 ? 0.08 : 0.16;
        const dropY = f === 0 ? 0 : f === 1 ? 1 : 3;
        const legSpread = f === 1 ? 2 : 0;
        ctx.save();
        ctx.translate(0, dropY);
        ctx.rotate(tilt);
        // Boots & legs
        px(ctx, -5 - legSpread, 6, 4, 8, eOut);
        px(ctx, 1 + legSpread, 6, 4, 8, eOut);
        px(ctx, -4 - legSpread, 7, 2, 6, eGreen);
        px(ctx, 2 + legSpread, 7, 2, 6, eGreen);
        px(ctx, -4 - legSpread, 11, 2, 2, eGold);
        px(ctx, 2 + legSpread, 11, 2, 2, eGold);
        // Emerald & gold dress
        px(ctx, -7, -5, 14, 12, eOut);
        px(ctx, -6, -4, 12, 10, eGreen);
        px(ctx, -4, -3, 8, 5, eGreenHi);
        px(ctx, -5, 4, 10, 2, eGold);
        px(ctx, -2, -2, 4, 2, eGold);
        // Outstretched arms when staggering
        if (f >= 1) {
          px(ctx, -10, -3, 4, 6, eGreen);
          px(ctx, 6, -3, 4, 6, eGreen);
          px(ctx, -10, 1, 3, 2, eSkin);
          px(ctx, 7, 1, 3, 2, eSkin);
        }
        // Head & blonde hair + green leaf clip
        px(ctx, -6, -15, 12, 10, eOut);
        px(ctx, -5, -14, 10, 8, eSkin);
        px(ctx, -5, -8, 10, 2, eSkinDark);
        if (f === 0) {
          px(ctx, -4, -12, 2, 3, eEye);
          px(ctx, 2, -12, 2, 3, eEye);
          px(ctx, -4, -12, 1, 1, '#ffffff');
          px(ctx, 2, -12, 1, 1, '#ffffff');
        } else {
          // Closed eyes
          px(ctx, -4, -11, 3, 1, eOut);
          px(ctx, 1, -11, 3, 1, eOut);
        }
        // Pointy elf ears
        px(ctx, -8, -12, 2, 3, eSkin);
        px(ctx, 6, -12, 2, 3, eSkin);
        // Hair & leaf hair clip
        px(ctx, -6, -18, 12, 5, eHair);
        px(ctx, -7, -15, 2, 6, eHair);
        px(ctx, 5, -15, 2, 6, eHair);
        px(ctx, -4, -17, 7, 2, eHairHi);
        px(ctx, -3, -15, 2, 3, eHairDark);
        px(ctx, 2, -15, 2, 2, eHairDark);
        px(ctx, -6, -19, 3, 4, eGreenHi);
        px(ctx, -7, -20, 2, 2, eLeaf);
        ctx.restore();
      } else if (f === 3) {
        // Kneeling/sitting crouch on ground
        px(ctx, -8, 5, 16, 8, eOut);
        px(ctx, -7, 6, 14, 6, eGreen);
        px(ctx, -5, 10, 10, 2, eGold);
        px(ctx, -6, -1, 12, 8, eOut);
        px(ctx, -5, 0, 10, 6, eGreenHi);
        px(ctx, -6, -10, 12, 10, eOut);
        px(ctx, -5, -9, 10, 8, eSkin);
        px(ctx, -4, -6, 3, 1, eOut);
        px(ctx, 1, -6, 3, 1, eOut);
        px(ctx, -8, -7, 2, 3, eSkin);
        px(ctx, 6, -7, 2, 3, eSkin);
        px(ctx, -6, -13, 12, 5, eHair);
        px(ctx, -4, -12, 7, 2, eHairHi);
        px(ctx, -7, -14, 3, 4, eLeaf);
      } else if (f === 4) {
        // Falling forward onto hands & chest
        px(ctx, -11, 5, 20, 8, eOut);
        px(ctx, -9, 6, 14, 6, eGreen);
        px(ctx, -7, 10, 9, 2, eGold);
        px(ctx, 5, 9, 6, 4, eSkin); // hands braced forward
        px(ctx, -4, -4, 12, 10, eOut);
        px(ctx, -3, -3, 10, 8, eSkin);
        px(ctx, -1, 0, 3, 1, eOut);
        px(ctx, 3, 0, 3, 1, eOut);
        px(ctx, -6, -6, 13, 5, eHair);
        px(ctx, -4, -5, 8, 2, eHairHi);
        px(ctx, -8, -5, 4, 3, eLeaf);
      } else if (f === 5) {
        // Collapsed low on stomach, blonde hair spilled forward
        px(ctx, -15, 7, 28, 7, eOut);
        px(ctx, -13, 8, 12, 5, eGreen);
        px(ctx, -10, 9, 6, 2, eGold);
        px(ctx, -3, 5, 13, 7, eHair);
        px(ctx, -1, 6, 9, 3, eHairHi);
        px(ctx, 1, 9, 7, 3, eSkin);
        px(ctx, 3, 10, 3, 1, eOut);
        px(ctx, -6, 6, 4, 3, eLeaf);
        px(ctx, 11, 9, 4, 3, eGreen);
      } else {
        // Frame 6: Completely flat unconscious on ground
        px(ctx, -18, 9, 34, 5, eOut);
        px(ctx, -16, 10, 10, 3, eGreen);
        px(ctx, -14, 10, 4, 2, eGold);
        px(ctx, -8, 7, 14, 6, eHair);
        px(ctx, -5, 8, 8, 2, eHairHi);
        px(ctx, 6, 10, 7, 3, eSkin);
        px(ctx, -11, 8, 4, 3, eLeaf);
        px(ctx, 12, 10, 4, 3, eGreenHi);
      }

      const plateY = f <= 2 ? -24 : f <= 4 ? -12 : -8;
      ctx.font = 'bold 11px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText(name, 1, plateY + 1);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(name, 0, plateY);
      ctx.restore();
      return;
    }

    if (classId === 'dk' || classId === 'dw') {
      // 6-frame Dark Knight (red cape + sword) & Dark Wizard (blue robe + glowing staff) death animation
      const f = dp >= 0.999 ? 5 : Math.floor(dp * 6);
      const isDk = classId === 'dk';
      const deathFlip = Math.cos(facing) > 0.25 ? -1 : 1;
      const shadowW = f <= 1 ? 24 : f <= 3 ? 32 : 42;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-Math.round(shadowW * 0.45), 11, shadowW, 5);

      const cHair = isDk ? '#7c4a2d' : '#cbd5e1';
      const cHairHi = isDk ? '#a1623b' : '#f8fafc';
      const cMain = isDk ? '#52525b' : '#1d4ed8';
      const cLight = isDk ? '#d4d4d8' : '#3b82f6';
      const cCape = isDk ? '#dc2626' : '#1e3a8a';
      const cTrim = '#facc15';
      const cOut = '#09090b';

      ctx.save();
      ctx.scale(deathFlip, 1);

      if (f <= 2) {
        const drop = f === 0 ? 0 : f === 1 ? 2 : 5;
        const lean = f === 0 ? 0 : f === 1 ? -0.1 : -0.22;
        ctx.save();
        ctx.translate(0, drop);
        ctx.rotate(lean);
        // Cape/robe behind
        px(ctx, -9, -4, 18, 16, cOut);
        px(ctx, -8, -3, 16, 14, cCape);
        // Boots / hem
        px(ctx, -5, 7, 4, 6, cOut);
        px(ctx, 1, 7, 4, 6, cOut);
        px(ctx, -5, 11, 10, 2, cTrim);
        // Armor / robe body
        px(ctx, -7, -6, 14, 13, cOut);
        px(ctx, -6, -5, 12, 11, cMain);
        px(ctx, -4, -3, 8, 6, cLight);
        px(ctx, -5, 3, 10, 2, cTrim);
        px(ctx, -9, -6, 4, 5, cTrim);
        px(ctx, 5, -6, 4, 5, cTrim);
        // Head & spiky hair
        px(ctx, -6, -16, 12, 10, cOut);
        px(ctx, -5, -15, 10, 8, skinLight);
        if (f === 0) {
          px(ctx, -4, -12, 2, 3, '#18181b');
          px(ctx, 2, -12, 2, 3, '#18181b');
        } else {
          px(ctx, -4, -11, 3, 1, '#18181b');
          px(ctx, 1, -11, 3, 1, '#18181b');
        }
        px(ctx, -6, -19, 12, 5, cHair);
        px(ctx, -7, -21, 4, 4, cHair);
        px(ctx, -2, -22, 5, 4, cHair);
        px(ctx, 3, -20, 4, 3, cHair);
        px(ctx, -4, -19, 7, 2, cHairHi);
        // Weapon (broadsword for DK, glowing crystal staff for DW)
        if (isDk) {
          px(ctx, 7, 2, 3, 10, '#e4e4e7');
          px(ctx, 5, 3, 7, 2, cTrim);
        } else {
          px(ctx, 8, -10, 3, 22, '#78350f');
          px(ctx, 6, -14, 7, 6, '#38bdf8');
          px(ctx, 8, -13, 3, 4, '#e0f2fe');
        }
        ctx.restore();
      } else if (f === 3) {
        // Kneeling / falling onto hands
        px(ctx, -13, 4, 24, 9, cOut);
        px(ctx, -11, 5, 16, 7, cCape);
        px(ctx, -8, 6, 12, 5, cMain);
        px(ctx, -4, 9, 8, 2, cTrim);
        px(ctx, -3, -3, 12, 10, cOut);
        px(ctx, -2, -2, 10, 8, skinLight);
        px(ctx, 0, 1, 3, 1, '#18181b');
        px(ctx, 4, 1, 3, 1, '#18181b');
        px(ctx, -5, -6, 13, 6, cHair);
        px(ctx, -3, -5, 8, 2, cHairHi);
        if (isDk) {
          px(ctx, 4, 10, 14, 3, '#e4e4e7');
          px(ctx, 2, 9, 3, 5, cTrim);
        } else {
          px(ctx, 3, 9, 14, 3, '#78350f');
          px(ctx, 15, 7, 6, 6, '#38bdf8');
          px(ctx, 17, 8, 2, 3, '#e0f2fe');
        }
      } else if (f === 4) {
        // Collapsing flat on ground
        px(ctx, -17, 7, 32, 7, cOut);
        px(ctx, -15, 8, 16, 5, cCape);
        px(ctx, -9, 9, 10, 3, cMain);
        px(ctx, -6, 10, 4, 2, cTrim);
        px(ctx, 1, 6, 12, 6, cHair);
        px(ctx, 3, 7, 7, 2, cHairHi);
        px(ctx, 6, 10, 7, 3, skinLight);
        if (isDk) {
          px(ctx, -12, 12, 15, 2, '#e4e4e7');
          px(ctx, -2, 11, 2, 4, cTrim);
        } else {
          px(ctx, -2, 12, 15, 2, '#78350f');
          px(ctx, 12, 10, 5, 5, '#38bdf8');
        }
      } else {
        // Frame 5: Completely flat face-down
        px(ctx, -19, 8, 36, 6, cOut);
        px(ctx, -17, 9, 18, 4, cCape);
        px(ctx, -13, 10, 10, 2, cTrim);
        px(ctx, -2, 7, 14, 6, cHair);
        px(ctx, 0, 8, 8, 2, cHairHi);
        px(ctx, 10, 10, 6, 3, skinShadow);
        if (isDk) {
          px(ctx, -16, 12, 16, 2, '#e4e4e7');
          px(ctx, -3, 11, 3, 4, cTrim);
        } else {
          px(ctx, 4, 12, 14, 2, '#78350f');
          px(ctx, 16, 10, 5, 5, '#38bdf8');
          px(ctx, 18, 11, 2, 2, '#e0f2fe');
        }
      }

      ctx.restore();
      const plateY = f <= 2 ? -24 : f === 3 ? -12 : -8;
      ctx.font = 'bold 11px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText(name, 1, plateY + 1);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(name, 0, plateY);
      ctx.restore();
      return;
    }

    const deathFrame = dp >= 0.999 ? 8 : Math.floor(dp * 9); // 0..8
    // Reference sprite collapses leftward; mirror when facing right
    const deathFlip = Math.cos(facing) > 0.25 ? -1 : 1;

    // Ground shadow expands horizontally as hero collapses flat
    const shadowW = deathFrame <= 2 ? 24 : deathFrame <= 5 ? 32 : 42;
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillRect(-Math.round(shadowW * 0.42), 11, shadowW, 5);

    ctx.save();
    ctx.scale(deathFlip, 1);

    const drawHairSpikes = (hx: number, hy: number, angled = false) => {
      px(ctx, hx, hy, 12, 5, hairMain);
      px(ctx, hx - (angled ? 2 : 1), hy - 2, 5, 4, hairMain);
      px(ctx, hx + 4, hy - 3, 5, 4, hairMain);
      px(ctx, hx + 8, hy - 1, 4, 4, hairMain);
      px(ctx, hx + 2, hy, 7, 2, hairHi);
    };

    if (deathFrame === 0) {
      // Frame 0: Stagger / Shocked recoil upright
      const ox = 1;
      px(ctx, ox - 6, 5, 6, 10, outline);
      px(ctx, ox + 1, 5, 6, 10, outline);
      px(ctx, ox - 5, 6, 4, 8, darkMetal);
      px(ctx, ox + 2, 6, 4, 8, darkMetal);
      px(ctx, ox - 5, 7, 4, 2, goldMid);
      px(ctx, ox + 2, 7, 4, 2, goldMid);
      px(ctx, ox - 5, 12, 4, 2, goldDark);
      px(ctx, ox + 2, 12, 4, 2, goldDark);

      px(ctx, ox - 8, -7, 16, 14, outline);
      px(ctx, ox - 7, -6, 14, 12, darkMetal);
      px(ctx, ox - 5, -4, 10, 8, armorPlate);
      px(ctx, ox - 2, -2, 4, 3, goldBright);
      px(ctx, ox - 6, 4, 12, 2, goldMid);
      px(ctx, ox - 10, -7, 4, 6, darkMetal);
      px(ctx, ox + 6, -7, 4, 6, darkMetal);
      px(ctx, ox - 10, -7, 4, 2, goldBright);
      px(ctx, ox + 6, -7, 4, 2, goldBright);
      px(ctx, ox - 10, -1, 4, 6, darkMetal);
      px(ctx, ox + 6, -1, 4, 6, darkMetal);

      px(ctx, ox - 6, -17, 12, 10, outline);
      px(ctx, ox - 5, -16, 10, 8, skinLight);
      px(ctx, ox - 4, -13, 2, 3, '#18181b');
      px(ctx, ox + 1, -13, 2, 3, '#18181b');
      px(ctx, ox - 4, -13, 1, 1, '#ffffff');
      px(ctx, ox + 1, -13, 1, 1, '#ffffff');
      drawHairSpikes(ox - 6, -20);
    } else if (deathFrame === 1) {
      // Frame 1: Hunched forward clutching chest, eyes squeezed shut
      px(ctx, -6, 6, 6, 9, outline);
      px(ctx, 1, 6, 6, 9, outline);
      px(ctx, -5, 7, 4, 7, darkMetal);
      px(ctx, 2, 7, 4, 7, darkMetal);
      px(ctx, -5, 8, 4, 2, goldMid);
      px(ctx, 2, 8, 4, 2, goldMid);

      px(ctx, -8, -4, 16, 12, outline);
      px(ctx, -7, -3, 14, 10, darkMetal);
      px(ctx, -5, -1, 10, 6, armorPlate);
      px(ctx, -6, 4, 12, 2, goldMid);
      // Pauldrons + arms clutching chest
      px(ctx, -10, -5, 5, 6, darkMetal);
      px(ctx, 5, -5, 5, 6, darkMetal);
      px(ctx, -10, -5, 5, 2, goldBright);
      px(ctx, 5, -5, 5, 2, goldBright);
      px(ctx, -7, 0, 5, 4, darkMetal);
      px(ctx, 1, 0, 5, 4, darkMetal);
      px(ctx, -4, 1, 3, 2, goldBright);
      px(ctx, 0, 1, 3, 2, goldBright);

      // Tilted head with wincing eyes
      px(ctx, -7, -14, 12, 10, outline);
      px(ctx, -6, -13, 10, 8, skinLight);
      px(ctx, -6, -7, 10, 2, skinShadow);
      px(ctx, -5, -10, 3, 2, '#18181b');
      px(ctx, 0, -10, 3, 2, '#18181b');
      drawHairSpikes(-7, -17);
    } else if (deathFrame === 2) {
      // Frame 2: Dropping toward knees, front arm falling low
      px(ctx, -6, 8, 6, 7, outline);
      px(ctx, 2, 8, 6, 7, outline);
      px(ctx, -5, 9, 4, 5, darkMetal);
      px(ctx, 3, 9, 4, 5, darkMetal);
      px(ctx, -5, 10, 4, 2, goldMid);
      px(ctx, 3, 10, 4, 2, goldMid);

      px(ctx, -8, -1, 16, 11, outline);
      px(ctx, -7, 0, 14, 9, darkMetal);
      px(ctx, -5, 1, 10, 6, armorPlate);
      px(ctx, -10, -2, 5, 6, darkMetal);
      px(ctx, 5, -2, 5, 6, darkMetal);
      px(ctx, -10, -2, 5, 2, goldBright);
      px(ctx, 5, -2, 5, 2, goldBright);
      // Front arm dangling down
      px(ctx, -9, 4, 4, 7, darkMetal);
      px(ctx, -9, 9, 4, 2, goldMid);

      px(ctx, -9, -11, 12, 10, outline);
      px(ctx, -8, -10, 10, 8, skinLight);
      px(ctx, -7, -7, 3, 2, '#18181b');
      px(ctx, -2, -7, 3, 2, '#18181b');
      drawHairSpikes(-9, -14, true);
    } else if (deathFrame === 3) {
      // Frame 3: Hands & knees (on all fours)
      // Rear bent legs
      px(ctx, 5, 6, 9, 7, outline);
      px(ctx, 6, 7, 7, 5, darkMetal);
      px(ctx, 8, 10, 5, 3, goldDark);
      // Horizontal torso & pauldrons
      px(ctx, -6, 0, 15, 8, outline);
      px(ctx, -5, 1, 13, 6, darkMetal);
      px(ctx, -3, 2, 9, 4, armorPlate);
      px(ctx, -3, 2, 5, 2, goldMid);
      px(ctx, -5, 0, 6, 4, goldBright);
      // Hands planted on floor
      px(ctx, -11, 6, 5, 7, outline);
      px(ctx, -10, 7, 3, 5, darkMetal);
      px(ctx, -11, 10, 4, 2, goldMid);
      px(ctx, -4, 6, 5, 7, outline);
      px(ctx, -3, 7, 3, 5, darkMetal);
      px(ctx, -4, 10, 4, 2, goldMid);
      // Head bowed forward
      px(ctx, -13, -3, 10, 9, outline);
      px(ctx, -12, -1, 7, 6, skinShadow);
      drawHairSpikes(-14, -6, true);
    } else if (deathFrame === 4) {
      // Frame 4: Collapsing onto forearms, head very low
      px(ctx, 6, 7, 10, 6, outline);
      px(ctx, 7, 8, 8, 4, darkMetal);
      px(ctx, 11, 10, 5, 3, goldDark);

      px(ctx, -6, 2, 15, 8, outline);
      px(ctx, -5, 3, 13, 6, darkMetal);
      px(ctx, -3, 4, 9, 4, armorPlate);
      px(ctx, -5, 2, 6, 3, goldBright);

      // Forearms flat on ground
      px(ctx, -12, 8, 9, 4, darkMetal);
      px(ctx, -12, 9, 3, 3, goldMid);
      px(ctx, -5, 9, 6, 3, darkMetal);

      px(ctx, -15, 0, 10, 8, outline);
      px(ctx, -13, 3, 6, 4, skinShadow);
      drawHairSpikes(-16, -2, true);
    } else if (deathFrame === 5) {
      // Frame 5: Sliding & extending legs backward
      px(ctx, 7, 7, 13, 6, outline);
      px(ctx, 8, 8, 11, 4, darkMetal);
      px(ctx, 11, 8, 3, 3, goldMid);
      px(ctx, 16, 9, 4, 3, goldDark);

      px(ctx, -7, 4, 16, 7, outline);
      px(ctx, -6, 5, 14, 5, darkMetal);
      px(ctx, -3, 6, 9, 3, armorPlate);
      px(ctx, -5, 4, 6, 3, goldBright);

      px(ctx, -14, 9, 9, 4, darkMetal);
      px(ctx, -14, 10, 3, 2, goldMid);

      px(ctx, -16, 2, 10, 8, outline);
      px(ctx, -14, 5, 6, 4, skinShadow);
      drawHairSpikes(-17, 0, true);
    } else if (deathFrame === 6) {
      // Frame 6: Torso sinking flat, legs stretching straight back
      px(ctx, 8, 8, 15, 5, outline);
      px(ctx, 9, 9, 13, 3, darkMetal);
      px(ctx, 13, 9, 3, 3, goldMid);
      px(ctx, 18, 9, 4, 3, goldDark);

      px(ctx, -7, 5, 17, 7, outline);
      px(ctx, -6, 6, 15, 5, darkMetal);
      px(ctx, -3, 7, 10, 3, armorPlate);
      px(ctx, -5, 5, 6, 3, goldBright);

      px(ctx, -14, 10, 9, 3, darkMetal);
      px(ctx, -14, 10, 3, 2, goldMid);

      px(ctx, -17, 3, 10, 8, outline);
      px(ctx, -14, 6, 6, 4, skinShadow);
      drawHairSpikes(-18, 1, true);
    } else if (deathFrame === 7) {
      // Frame 7: Prone flat on ground, arms forward
      px(ctx, 8, 8, 16, 5, outline);
      px(ctx, 9, 9, 14, 3, darkMetal);
      px(ctx, 14, 9, 3, 3, goldMid);
      px(ctx, 19, 9, 4, 3, goldDark);

      px(ctx, -6, 6, 16, 6, outline);
      px(ctx, -5, 7, 14, 4, darkMetal);
      px(ctx, -2, 8, 9, 3, armorPlate);
      px(ctx, -4, 6, 6, 3, goldBright);

      // Arms forward on floor
      px(ctx, -13, 10, 9, 3, darkMetal);
      px(ctx, -13, 10, 3, 2, goldMid);

      px(ctx, -17, 4, 11, 8, outline);
      px(ctx, -14, 7, 6, 4, skinLight);
      drawHairSpikes(-19, 3, true);
    } else {
      // Frame 8: Final defeated resting pose — flat on ground, cheek resting, eyes closed
      px(ctx, 9, 8, 16, 5, outline);
      px(ctx, 10, 9, 14, 3, darkMetal);
      px(ctx, 14, 9, 3, 3, goldMid);
      px(ctx, 20, 9, 4, 3, goldDark);

      // Flat armored body & golden shoulder pauldron
      px(ctx, -4, 6, 15, 7, outline);
      px(ctx, -3, 7, 13, 5, darkMetal);
      px(ctx, 1, 8, 8, 3, armorPlate);
      px(ctx, -3, 6, 6, 4, darkMetal);
      px(ctx, -3, 6, 6, 2, goldBright);
      px(ctx, 2, 7, 2, 4, goldMid);

      // Limp front arm resting on ground
      px(ctx, -6, 11, 9, 3, darkMetal);
      px(ctx, -6, 11, 3, 2, goldMid);

      // Head resting sideways facing viewer with peaceful/defeated closed eye
      px(ctx, -15, 5, 11, 8, outline);
      px(ctx, -13, 6, 8, 6, skinLight);
      px(ctx, -13, 10, 8, 2, skinShadow);
      px(ctx, -11, 9, 4, 1, '#18181b'); // closed eye slit
      // Spiky hair spread behind head on ground
      px(ctx, -19, 4, 7, 8, hairMain);
      px(ctx, -21, 6, 4, 5, hairMain);
      px(ctx, -17, 2, 6, 4, hairMain);
      px(ctx, -16, 5, 4, 2, hairHi);
    }

    ctx.restore(); // undo deathFlip

    // Subtle dimmed nameplate hovering above fallen hero
    const plateY = deathFrame <= 2 ? -24 : deathFrame <= 5 ? -14 : -9;
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(name, 1, plateY + 1);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(name, 0, plateY);

    ctx.restore();
    return;
  }

  // Shadow (wider when mounted on Dark Horse)
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(hasHorse ? -17 : -11, 12, hasHorse ? 34 : 22, 5);

  // Elf Soldier Buff Dual Aura: Red Damage Aura + Green Defense Aura!
  if (elfBuffActive) {
    const pulse = 0.52 + 0.28 * Math.sin(time * 0.008);
    ctx.save();
    // Outer Crimson-Red Damage Ring
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 11, 21, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Inner Emerald-Green Defense Shield Ring
    ctx.strokeStyle = `rgba(34, 197, 94, ${pulse + 0.1})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 10, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Swirling Red (DMG) and Green (DEF) ascending aura sparks around hero
    for (let i = 0; i < 6; i++) {
      const ang = time * 0.0045 + (i * Math.PI) / 3;
      const isRed = i % 2 === 0;
      const rx = Math.cos(ang) * (isRed ? 17 : 12);
      const ry = 8 - ((time * 0.032 + i * 9) % 28) + saddleY;
      px(ctx, rx - 1, ry, 3, 4, isRed ? '#ef4444' : '#22c55e');
      px(ctx, rx, ry + 1, 1, 2, isRed ? '#fca5a5' : '#bbf7d0');
    }
    ctx.restore();
  }

  // Persistent Golden Flame Aura when Habilidad Especial (Aura) buff is active!
  if (specialAuraActive && auraFrame < 0) {
    const aPulse = 0.5 + 0.3 * Math.sin(time * 0.01);
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${aPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 11, 17, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const ang = time * 0.005 + (i * Math.PI) / 2;
      const fx = Math.cos(ang) * 14;
      const fy = -2 + Math.sin(ang * 2) * 8 - ((time * 0.04 + i * 7) % 14);
      px(ctx, fx - 1, fy, 3, 4, i % 2 === 0 ? '#fde047' : '#f97316');
    }
    ctx.restore();
  }

  // Aura Frame Back Layer (Golden Ground Ring behind hero)
  if (auraFrame >= 0) {
    ctx.save();
    const ringR = auraFrame === 0 ? 15 : auraFrame === 1 ? 22 : auraFrame === 2 ? 20 : 17;
    ctx.strokeStyle = auraFrame === 1 ? '#ffffff' : '#facc15';
    ctx.lineWidth = auraFrame === 1 ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 10, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 10, ringR + 2, ringR * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // +7 / +9 / +11 / +13 MU Online Glowing Aura!
  if (gearLevel >= 7) {
    const pulse = 0.25 + 0.15 * Math.sin(time * 0.008);
    const auraCol =
      gearLevel >= 11
        ? `rgba(250, 204, 21, ${pulse + 0.15})`
        : gearLevel >= 9
        ? `rgba(244, 114, 182, ${pulse})`
        : `rgba(96, 165, 250, ${pulse})`;
    ctx.strokeStyle = auraCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -19 + bob + saddleY, 28, hasHorse ? 41 : 33);
  }

  ctx.save();
  // When executing a directional attack, face toward the cast angle cleanly
  const effectiveFlip = isActing ? (Math.cos(facing) < 0 ? -1 : 1) : flip;
  const effectiveDir = isActing ? 'front_diag' : dirMode;
  ctx.scale(effectiveFlip, 1);

  // Crouch / lunge offsets for action frames
  const lungeX =
    normFrame === 2 || normFrame === 4
      ? 3
      : heavyFrame === 2 || heavyFrame === 3
      ? 4
      : rangedFrame === 3
      ? 3
      : twistFrame >= 5 && twistFrame <= 11
      ? twistFrame === 10 || twistFrame === 11
        ? 4
        : 2
      : 0;
  const crouchY =
    heavyFrame === 1
      ? 2
      : heavyFrame === 2
      ? 1
      : rangedFrame === 3
      ? 3
      : twistFrame === 0 || twistFrame === 1
      ? 2
      : twistFrame >= 9 && twistFrame <= 11
      ? 2
      : twistFrame === 12
      ? 1
      : 0;

  ctx.translate(lungeX, crouchY);

  // 8-Bit Armored Dark Horse Mount (Dark Lord)
  if (hasHorse) {
    const gallop = isMoving ? Math.sin(walkPhase) * 3 : Math.sin(time * 0.005) * 1;
    const bodyCol = horseColor === '#ca8a04' ? '#3f3f46' : horseColor;
    const bardingCol = horseColor === '#ca8a04' ? '#facc15' : '#eab308';

    px(ctx, -17, -1 + bob, 5, 4, '#18181b');
    px(ctx, -19, 2 + bob, 4, 4, '#09090d');
    px(ctx, -11, 6 + gallop * 0.6, 3, 8, '#18181b');
    px(ctx, -6, 6 - gallop * 0.6, 3, 8, '#27272a');
    px(ctx, 4, 6 - gallop * 0.7, 3, 8, '#18181b');
    px(ctx, 9, 6 + gallop * 0.7, 3, 8, '#27272a');
    px(ctx, -11, 12 + gallop * 0.6, 3, 2, bardingCol);
    px(ctx, 9, 12 + gallop * 0.7, 3, 2, bardingCol);

    px(ctx, -13, -3 + bob, 24, 10, bodyCol);
    px(ctx, -11, -1 + bob, 20, 6, '#18181b');
    px(ctx, -7, -4 + bob, 11, 3, bardingCol);
    px(ctx, 7, -3 + bob, 5, 7, bardingCol);

    px(ctx, 8, -11 + bob, 6, 9, bodyCol);
    px(ctx, 11, -13 + bob, 7, 5, bodyCol);
    px(ctx, 13, -15 + bob, 3, 3, bardingCol);
    px(ctx, 14, -12 + bob, 2, 2, '#ef4444');
    px(ctx, 16, -9 + bob, 3, 2, '#71717a');
  }

  // Flapping 8-bit Pixel Wings / Cape (S1 compact -> S2 broad -> S3 imperial layered)
  if (hasWings && effectiveDir !== 'back') {
    const flap = Math.sin(time * 0.01) * (wingTier === 3 ? 3.5 : 3);
    const wc =
      wingColor ||
      (classId === 'dk'
        ? '#ef4444'
        : classId === 'dw'
        ? '#60a5fa'
        : classId === 'fe'
        ? '#34d399'
        : classId === 'mg'
        ? '#a855f7'
        : '#eab308');
    const trimCol = wingTier === 3 ? '#ffffff' : wingTier === 2 ? '#fef08a' : '#fde047';
    if (wingTier >= 3) {
      px(ctx, -22, -16 + bob + saddleY + flap, 14, 7, wc);
      px(ctx, -27, -23 + bob + saddleY + flap, 11, 8, wc);
      px(ctx, -25, -25 + bob + saddleY + flap, 6, 3, trimCol);
      px(ctx, -18, -9 + bob + saddleY + flap, 10, 7, '#facc15');
      px(ctx, -15, -3 + bob + saddleY + flap, 6, 4, trimCol);
      px(ctx, 8, -16 + bob + saddleY + flap, 14, 7, wc);
      px(ctx, 16, -23 + bob + saddleY + flap, 11, 8, wc);
      px(ctx, 19, -25 + bob + saddleY + flap, 6, 3, trimCol);
      px(ctx, 8, -9 + bob + saddleY + flap, 10, 7, '#facc15');
      px(ctx, 9, -3 + bob + saddleY + flap, 6, 4, trimCol);
    } else if (wingTier === 2) {
      px(ctx, -20, -15 + bob + saddleY + flap, 12, 6, wc);
      px(ctx, -25, -20 + bob + saddleY + flap, 9, 7, wc);
      px(ctx, -16, -9 + bob + saddleY + flap, 8, 6, trimCol);
      px(ctx, 8, -15 + bob + saddleY + flap, 12, 6, wc);
      px(ctx, 16, -20 + bob + saddleY + flap, 9, 7, wc);
      px(ctx, 8, -9 + bob + saddleY + flap, 8, 6, trimCol);
    } else {
      px(ctx, -18, -14 + bob + saddleY + flap, 10, 6, wc);
      px(ctx, -22, -18 + bob + saddleY + flap, 8, 6, wc);
      px(ctx, -15, -8 + bob + saddleY + flap, 7, 5, '#fef08a');
      px(ctx, 8, -14 + bob + saddleY + flap, 10, 6, wc);
      px(ctx, 14, -18 + bob + saddleY + flap, 8, 6, wc);
      px(ctx, 8, -8 + bob + saddleY + flap, 7, 5, '#fef08a');
    }
  }

  const elfSheet = classId === 'fe' ? getElfSheet() : null;
  const dwSheet = classId === 'dw' ? getDwSheet() : null;
  const mgSheet = classId === 'mg' ? getMgSheet() : null;
  const dlSheet = classId === 'dl' ? getDlSheet() : null;
  const dkSheet = classId === 'dk' ? getDkSheet() : null;
  const usingDlSheet = Boolean(dlSheet && dlSheet.ready && dlSheet.rows.length === 4);
  if (dkSheet && dkSheet.ready && dkSheet.walk.length === 8) {
    // Undo flip because the DK sheet has native 8-way walk and 4-way sword attack rows
    ctx.save();
    ctx.scale(effectiveFlip, 1);
    let frameCanvas: HTMLCanvasElement | undefined;
    let drawBob = Math.sin(time * 0.004) * 0.45;
    if (isActing && dkSheet.attack.length === 4) {
      const cosF = Math.cos(facing);
      const sinF = Math.sin(facing);
      const atkDirIdx =
        Math.abs(cosF) >= Math.abs(sinF)
          ? cosF >= 0
            ? 0 // Right
            : 2 // Left
          : sinF >= 0
          ? 1 // Down
          : 3; // Up
      const atkFrames = dkSheet.attack[atkDirIdx];
      const aIdx = Math.min(atkFrames.length - 1, Math.floor(actProg * atkFrames.length));
      frameCanvas = atkFrames[aIdx] || atkFrames[0];
      drawBob = 0;
    } else {
      const rowFrames = dkSheet.walk[octant] || dkSheet.walk[2];
      if (isMoving && rowFrames.length > 1) {
        // Smooth ping-pong cycle at natural RPG cadence (~7 FPS) matching the Elf
        const dkAnimT = walkPhase * 0.52;
        const cycleLen = rowFrames.length * 2 - 2; // 5 frames -> 8-step, 4 frames -> 6-step
        const step = Math.floor(dkAnimT) % cycleLen;
        const fIdx = step < rowFrames.length ? step : cycleLen - step;
        frameCanvas = rowFrames[fIdx] || rowFrames[0];
        // Subtle vertical stride bounce synced smoothly to the DK's own step phase
        drawBob = -Math.abs(Math.sin(dkAnimT * (Math.PI / (rowFrames.length - 1)))) * 1.35;
      } else {
        frameCanvas = rowFrames.length >= 5 ? rowFrames[2] : rowFrames[0];
      }
    }
    if (frameCanvas && frameCanvas.height > 0) {
      const targetH = 42;
      const scale = targetH / frameCanvas.height;
      const dw = Math.round(frameCanvas.width * scale);
      const dh = Math.round(frameCanvas.height * scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(16 + drawBob + saddleY - dh), dw, dh);
    }
    ctx.restore();
  } else if (dlSheet && usingDlSheet) {
    ctx.save();
    ctx.scale(effectiveFlip, 1);
    const scale = 38 / 174;
    let frameCanvas: HTMLCanvasElement | undefined;
    let flipAtk = 1;
    if (isActing && dlSheet.attack.length >= 6) {
      const aIdx = Math.min(dlSheet.attack.length - 1, Math.floor(actProg * dlSheet.attack.length));
      frameCanvas = dlSheet.attack[aIdx];
      flipAtk = Math.cos(facing) < -0.15 ? -1 : 1;
    } else {
      const dlRowIdx =
        deg >= 225 && deg < 315
          ? 0 // Arriba
          : deg >= 315 || deg < 45
          ? 1 // Derecha
          : deg >= 45 && deg < 135
          ? 2 // Abajo
          : 3; // Izquierda
      const rowFrames = dlSheet.rows[dlRowIdx];
      const fIdx = isMoving ? Math.floor(walkPhase * 1.15) % rowFrames.length : 0;
      frameCanvas = rowFrames[fIdx] || rowFrames[0];
    }
    if (frameCanvas && frameCanvas.height > 0) {
      const dw = Math.round(frameCanvas.width * scale);
      const dh = Math.round(frameCanvas.height * scale);
      ctx.save();
      ctx.scale(flipAtk, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(14 + bob + saddleY - dh), dw, dh);
      ctx.restore();
    }
    ctx.restore();
  } else if (dwSheet && dwSheet.ready && dwSheet.walk.length === 8) {
    // Undo flip because the Mage (DW) sheet has native 8-way walk and 4-way magic attack rows
    ctx.save();
    ctx.scale(effectiveFlip, 1);
    let frameCanvas: HTMLCanvasElement | undefined;
    let drawBob = Math.sin(time * 0.004) * 0.45;
    if (isActing && actionKind !== 'aura' && dwSheet.attack.length === 4) {
      const cosF = Math.cos(facing);
      const sinF = Math.sin(facing);
      const atkDirIdx =
        Math.abs(cosF) >= Math.abs(sinF)
          ? cosF >= 0
            ? 0 // Right
            : 2 // Left
          : sinF >= 0
          ? 1 // Down
          : 3; // Up
      const atkFrames = dwSheet.attack[atkDirIdx];
      const aIdx = Math.min(atkFrames.length - 1, Math.floor(actProg * atkFrames.length));
      frameCanvas = atkFrames[aIdx] || atkFrames[0];
      drawBob = 0;
    } else {
      const rowFrames = dwSheet.walk[octant] || dwSheet.walk[2];
      if (isMoving && rowFrames.length > 1) {
        // Smooth ping-pong cycle at natural RPG cadence (~7 FPS) matching DK & Elf
        const dwAnimT = walkPhase * 0.52;
        const cycleLen = rowFrames.length * 2 - 2; // 5 frames -> 8-step, 4 frames -> 6-step
        const step = Math.floor(dwAnimT) % cycleLen;
        const fIdx = step < rowFrames.length ? step : cycleLen - step;
        frameCanvas = rowFrames[fIdx] || rowFrames[0];
        drawBob = -Math.abs(Math.sin(dwAnimT * (Math.PI / (rowFrames.length - 1)))) * 1.35;
      } else {
        frameCanvas = rowFrames.length >= 5 ? rowFrames[2] : rowFrames[0];
      }
    }
    if (frameCanvas && frameCanvas.height > 0) {
      const targetH = 42;
      const scale = targetH / frameCanvas.height;
      const dw = Math.round(frameCanvas.width * scale);
      const dh = Math.round(frameCanvas.height * scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(16 + drawBob + saddleY - dh), dw, dh);
      if (isActing && actionKind === 'aura') {
        const ax = Math.cos(facing) * 14;
        const ay = -6 + drawBob + saddleY + Math.sin(facing) * 10;
        ctx.fillStyle = 'rgba(56,189,248,0.8)';
        ctx.beginPath();
        ctx.arc(ax, ay, 5 + (1 - actProg) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (mgSheet && mgSheet.ready && mgSheet.rows.length === 4) {
    ctx.save();
    ctx.scale(effectiveFlip, 1);
    const scale = 38 / 172;
    let frameCanvas: HTMLCanvasElement | undefined;
    let flipAtk = 1;
    if (isActing && mgSheet.attack.length >= 7) {
      const aIdx = Math.min(mgSheet.attack.length - 1, Math.floor(actProg * mgSheet.attack.length));
      frameCanvas = mgSheet.attack[aIdx];
      flipAtk = Math.cos(facing) < -0.15 ? -1 : 1;
    } else {
      const mgRowIdx =
        deg >= 225 && deg < 315
          ? 0 // Arriba
          : deg >= 315 || deg < 45
          ? 1 // Derecha
          : deg >= 45 && deg < 135
          ? 2 // Abajo
          : 3; // Izquierda
      const rowFrames = mgSheet.rows[mgRowIdx];
      const fIdx = isMoving ? Math.floor(walkPhase * 1.15) % rowFrames.length : 0;
      frameCanvas = rowFrames[fIdx] || rowFrames[0];
    }
    if (frameCanvas && frameCanvas.height > 0) {
      const dw = Math.round(frameCanvas.width * scale);
      const dh = Math.round(frameCanvas.height * scale);
      ctx.save();
      ctx.scale(flipAtk, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frameCanvas, Math.round(-dw / 2), Math.round(14 + bob + saddleY - dh), dw, dh);
      ctx.restore();
    }
    ctx.restore();
  } else if (elfSheet && elfSheet.ready && elfSheet.walk.length === 8) {
    // Undo flip because the Elf GIF animations have native 8-way running, idle, and bow attack frames
    ctx.save();
    ctx.scale(effectiveFlip, 1);
    let frameCanvas: HTMLCanvasElement | undefined;
    let groundNudgeY = 0;

    if (isActing && actionKind !== 'aura' && elfSheet.attack.length === 8) {
      const atkFrames = elfSheet.attack[octant] || elfSheet.attack[2];
      // Frame 0 is the exact idle pose; play frames 1..8 so the bow snaps immediately into the draw
      const activeFrames = atkFrames.length > 1 ? atkFrames.slice(1) : atkFrames;
      const aIdx = Math.min(activeFrames.length - 1, Math.floor(actProg * activeFrames.length));
      frameCanvas = activeFrames[aIdx] || atkFrames[0];
    } else if (isMoving) {
      const rowFrames = elfSheet.walk[octant] || elfSheet.walk[2];
      const fIdx = Math.floor(walkPhase * 0.72) % rowFrames.length;
      frameCanvas = rowFrames[fIdx] || rowFrames[0];
      groundNudgeY = elfSheet.runOffsetsY[octant] || 0;
    } else {
      // Frame 0 of each attack GIF is pixel-identical to the matching 8-dir idle rotation frame
      const atkFrames = elfSheet.attack[octant] || elfSheet.attack[2];
      frameCanvas = atkFrames?.[0] || elfSheet.walk[octant]?.[0];
    }

    if (frameCanvas && frameCanvas.height > 0) {
      // Render at crisp 1:1 native pixel resolution (68x68 cell -> ~45px tall Elf) with shared feet pivot (34, 56)
      const dw = frameCanvas.width;
      const dh = frameCanvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        frameCanvas,
        Math.round(-dw / 2),
        Math.round(16 + saddleY + groundNudgeY - 56),
        dw,
        dh
      );
      // Keep aura cast glow for buff/healing skills
      if (isActing && actionKind === 'aura') {
        const ax = Math.cos(facing) * 14;
        const ay = -6 + saddleY + Math.sin(facing) * 10;
        ctx.fillStyle = 'rgba(250,204,21,0.8)';
        ctx.beginPath();
        ctx.arc(ax, ay, 5 + (1 - actProg) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else {
  // === 16-BIT LEGS & GREAVES (8-Dir + Stride + Action Stance) ===
  if (hasHorse) {
    px(ctx, -5, 4 + bob + saddleY, 4, 7, darkMetal);
    px(ctx, 1, 4 + bob + saddleY, 4, 7, darkMetal);
    px(ctx, -5, 9 + bob + saddleY, 5, 3, goldMid);
    px(ctx, 1, 9 + bob + saddleY, 5, 3, goldMid);
  } else {
    const wideStance = heavyFrame >= 0 && heavyFrame <= 3 ? 2 : rangedFrame === 3 ? 3 : 0;
    const lLegY = effectiveDir === 'side' ? 6 : 6 + (strideOffset < 0 ? -2 : strideOffset > 0 ? 1 : 0);
    const rLegY = effectiveDir === 'side' ? 6 : 6 + (strideOffset > 0 ? -2 : strideOffset < 0 ? 1 : 0);
    const lLegX = effectiveDir === 'side' ? -4 + strideOffset * 4 - wideStance : -6 - wideStance;
    const rLegX = effectiveDir === 'side' ? 0 - strideOffset * 4 + wideStance : 1 + wideStance;

    // Dark outline & armored greaves + golden knee/boot trim
    px(ctx, lLegX - 1, lLegY - 1, 7, 10, outline);
    px(ctx, rLegX - 1, rLegY - 1, 7, 10, outline);
    px(ctx, lLegX, lLegY, 5, 8, darkMetal);
    px(ctx, rLegX, rLegY, 5, 8, darkMetal);
    px(ctx, lLegX, lLegY + 1, 5, 2, goldMid); // knee trim
    px(ctx, rLegX, rLegY + 1, 5, 2, goldMid);
    px(ctx, lLegX, lLegY + 6, 5, 2, goldDark); // boots
    px(ctx, rLegX, rLegY + 6, 5, 2, goldDark);
  }

  // === 16-BIT ARMORED TORSO, CLASS CAPE/ROBE & GOLDEN PAULDRONS ===
  if (classId === 'dk' || classId === 'dw') {
    const isDk = classId === 'dk';
    const capeColor = isDk ? '#dc2626' : '#1e3a8a';
    const capeEdge = isDk ? '#991b1b' : '#facc15';
    const capeSway = isMoving ? Math.sin(walkPhase * 1.4) * 2.5 : Math.sin(time * 0.004) * 1;
    // Flowing Crimson Cape (DK) or Royal Blue Mage Cape (DW)
    if (effectiveDir === 'back' || effectiveDir === 'back_diag') {
      px(ctx, -9, -6 + bob + saddleY, 18, 18, outline);
      px(ctx, -8, -5 + bob + saddleY, 16, 16, capeColor);
      px(ctx, -8, 9 + bob + saddleY, 16, 2, capeEdge);
      // Ornate gold emblem on back (sword crest for DK, cross for DW)
      px(ctx, -1, -2 + bob + saddleY, 2, 9, goldBright);
      px(ctx, -4, 1 + bob + saddleY, 8, 2, goldBright);
    } else if (effectiveDir === 'side') {
      px(ctx, -11 + capeSway * 0.5, -5 + bob + saddleY, 9, 16, outline);
      px(ctx, -10 + capeSway * 0.5, -4 + bob + saddleY, 7, 14, capeColor);
      px(ctx, -10 + capeSway * 0.5, 8 + bob + saddleY, 7, 2, capeEdge);
    } else {
      px(ctx, -10, -5 + bob + saddleY, 4, 16, capeColor);
      px(ctx, 6, -5 + bob + saddleY, 4, 16, capeColor);
      px(ctx, -10, 9 + bob + saddleY, 4, 2, capeEdge);
      px(ctx, 6, 9 + bob + saddleY, 4, 2, capeEdge);
    }
  }
  const torsoW = effectiveDir === 'side' ? 12 : 16;
  const torsoX = -torsoW / 2;
  const clsTorsoDark = classId === 'dw' ? '#1e3a8a' : classId === 'dk' ? '#3f3f46' : darkMetal;
  const clsTorsoPlate = classId === 'dw' ? '#2563eb' : classId === 'dk' ? '#d4d4d8' : armorPlate;
  px(ctx, torsoX - 1, -7 + bob + saddleY, torsoW + 2, 15, outline);
  px(ctx, torsoX, -6 + bob + saddleY, torsoW, 13, clsTorsoDark);
  px(ctx, torsoX + 2, -4 + bob + saddleY, torsoW - 4, 8, clsTorsoPlate);

  if (effectiveDir === 'back' || effectiveDir === 'back_diag') {
    // Ornate golden backplate cross emblem (matches Arriba / Arriba-Der in sheet)
    px(ctx, -2, -4 + bob + saddleY, 4, 7, goldMid);
    px(ctx, -4, -2 + bob + saddleY, 8, 2, goldBright);
    px(ctx, torsoX + 1, 3 + bob + saddleY, torsoW - 2, 2, goldMid); // back belt
  } else {
    // Front/Diag/Side golden chest cross-straps + belt buckle
    px(ctx, torsoX + 2, -4 + bob + saddleY, 2, 7, goldMid);
    px(ctx, torsoX + torsoW - 4, -4 + bob + saddleY, 2, 7, goldMid);
    px(ctx, -2, -2 + bob + saddleY, 4, 3, goldBright);
    px(ctx, torsoX + 1, 4 + bob + saddleY, torsoW - 2, 2, goldMid);
    px(ctx, -1, 4 + bob + saddleY, 3, 3, goldBright);
  }

  // Layered 16-bit Gold-Trimmed Pauldrons
  if (effectiveDir === 'side') {
    // Centered side pauldron
    px(ctx, -5, -8 + bob + saddleY, 9, 6, outline);
    px(ctx, -4, -7 + bob + saddleY, 7, 5, darkMetal);
    px(ctx, -4, -7 + bob + saddleY, 7, 2, goldBright);
    px(ctx, -3, -4 + bob + saddleY, 5, 1, goldMid);
  } else {
    px(ctx, -11, -8 + bob + saddleY, 5, 7, outline);
    px(ctx, 6, -8 + bob + saddleY, 5, 7, outline);
    px(ctx, -10, -7 + bob + saddleY, 4, 6, darkMetal);
    px(ctx, 6, -7 + bob + saddleY, 4, 6, darkMetal);
    px(ctx, -10, -7 + bob + saddleY, 4, 2, goldBright);
    px(ctx, 6, -7 + bob + saddleY, 4, 2, goldBright);
  }

  // === BACK ARM / SHIELD ARM ===
  const armSwing = isMoving ? strideOffset * 2 : 0;
  if (effectiveDir !== 'side') {
    const backArmY = rangedFrame === 1 || rangedFrame === 2 ? -6 : -1 + armSwing;
    px(ctx, -10, backArmY + bob + saddleY, 4, 7, darkMetal);
    px(ctx, -10, backArmY + 4 + bob + saddleY, 4, 2, goldMid);
  }

  // === 16-BIT HEAD, FACE & LAYERED SPIKY HAIR (Direction-aware) ===
  px(ctx, -6, -16 + bob + saddleY, 12, 10, outline);
  if (effectiveDir === 'back') {
    // Full back of spiky hair
    px(ctx, -6, -19 + bob + saddleY, 12, 12, hairMain);
    px(ctx, -4, -21 + bob + saddleY, 8, 4, hairMain);
    px(ctx, -7, -17 + bob + saddleY, 3, 5, hairMain);
    px(ctx, 4, -17 + bob + saddleY, 3, 5, hairMain);
    px(ctx, -3, -18 + bob + saddleY, 6, 3, hairHi);
    px(ctx, -5, -14 + bob + saddleY, 2, 4, hairHi);
    px(ctx, 3, -14 + bob + saddleY, 2, 4, hairHi);
  } else if (effectiveDir === 'back_diag') {
    // 3/4 Back: cheek peek + full hair sweep
    px(ctx, 1, -12 + bob + saddleY, 4, 5, skinShadow);
    px(ctx, -6, -19 + bob + saddleY, 11, 11, hairMain);
    px(ctx, -4, -21 + bob + saddleY, 8, 4, hairMain);
    px(ctx, -7, -16 + bob + saddleY, 3, 5, hairMain);
    px(ctx, -3, -18 + bob + saddleY, 6, 3, hairHi);
  } else {
    // Front, Front-Diag, or Side Face
    px(ctx, -5, -15 + bob + saddleY, 10, 9, skinLight);
    px(ctx, -5, -8 + bob + saddleY, 10, 2, skinShadow); // chin shadow

    // Eyes by direction
    if (effectiveDir === 'front') {
      px(ctx, -4, -12 + bob + saddleY, 2, 3, '#18181b');
      px(ctx, 2, -12 + bob + saddleY, 2, 3, '#18181b');
      px(ctx, -4, -12 + bob + saddleY, 1, 1, '#ffffff');
      px(ctx, 2, -12 + bob + saddleY, 1, 1, '#ffffff');
    } else if (effectiveDir === 'front_diag') {
      px(ctx, -1, -12 + bob + saddleY, 2, 3, '#18181b');
      px(ctx, 3, -12 + bob + saddleY, 2, 3, '#18181b');
      px(ctx, -1, -12 + bob + saddleY, 1, 1, '#ffffff');
      px(ctx, 3, -12 + bob + saddleY, 1, 1, '#ffffff');
    } else {
      // Side profile eye
      px(ctx, 2, -12 + bob + saddleY, 2, 3, '#18181b');
      px(ctx, 3, -12 + bob + saddleY, 1, 1, '#ffffff');
      px(ctx, -5, -15 + bob + saddleY, 5, 9, hairMain); // back hair sideburn
    }

    // Spiky 16-bit layered hair (distinct DK spiky brown & DW icy-white hair)
    const hMain = classId === 'dw' ? '#cbd5e1' : classId === 'dk' ? '#7c4a2d' : hairMain;
    const hHi = classId === 'dw' ? '#f8fafc' : classId === 'dk' ? '#a1623b' : hairHi;
    px(ctx, -6, -19 + bob + saddleY, 12, 5, hMain);
    px(ctx, -7, -21 + bob + saddleY, 4, 4, hMain);
    px(ctx, -2, -22 + bob + saddleY, 5, 4, hMain);
    px(ctx, 3, -20 + bob + saddleY, 4, 3, hMain);
    px(ctx, -4, -19 + bob + saddleY, 7, 2, hHi);
    px(ctx, -5, -15 + bob + saddleY, 2, 3, hMain); // bangs
    px(ctx, 0, -15 + bob + saddleY, 2, 2, hMain);
    if (classId === 'dl') {
      // Dark Lord small royal gold circlet
      px(ctx, -4, -17 + bob + saddleY, 8, 2, goldBright);
    } else if (classId === 'fe') {
      px(ctx, -3, -17 + bob + saddleY, 6, 1, '#34d399');
    } else if (classId === 'dw') {
      px(ctx, -3, -17 + bob + saddleY, 6, 1, '#60a5fa');
    }
  }

  // Wings behind/on back when facing up
  if (hasWings && effectiveDir === 'back') {
    const flap = Math.sin(time * 0.01) * (wingTier === 3 ? 3.5 : 3);
    const wc =
      wingColor ||
      (classId === 'dk'
        ? '#ef4444'
        : classId === 'dw'
        ? '#60a5fa'
        : classId === 'fe'
        ? '#34d399'
        : classId === 'mg'
        ? '#a855f7'
        : '#eab308');
    if (wingTier >= 3) {
      px(ctx, -22, -16 + bob + saddleY + flap, 14, 7, wc);
      px(ctx, -27, -23 + bob + saddleY + flap, 11, 8, wc);
      px(ctx, -24, -24 + bob + saddleY + flap, 5, 3, '#ffffff');
      px(ctx, 8, -16 + bob + saddleY + flap, 14, 7, wc);
      px(ctx, 16, -23 + bob + saddleY + flap, 11, 8, wc);
      px(ctx, 19, -24 + bob + saddleY + flap, 5, 3, '#ffffff');
    } else if (wingTier === 2) {
      px(ctx, -20, -15 + bob + saddleY + flap, 12, 6, wc);
      px(ctx, -25, -20 + bob + saddleY + flap, 9, 7, wc);
      px(ctx, 8, -15 + bob + saddleY + flap, 12, 6, wc);
      px(ctx, 16, -20 + bob + saddleY + flap, 9, 7, wc);
    } else {
      px(ctx, -18, -14 + bob + saddleY + flap, 10, 6, wc);
      px(ctx, -22, -18 + bob + saddleY + flap, 8, 6, wc);
      px(ctx, 8, -14 + bob + saddleY + flap, 10, 6, wc);
      px(ctx, 14, -18 + bob + saddleY + flap, 8, 6, wc);
    }
  }

  // === FRONT ARM & WEAPON / ACTION ANIMATIONS ===
  let weaponAngle = -0.35;
  let weaponOffsetX = 7;
  let weaponOffsetY = -1;

  if (normFrame >= 0) {
    // 6-Frame Ataque Normal
    const angles = [-0.8, -1.7, 1.3, 0.7, 1.5, 0.2];
    weaponAngle = angles[normFrame];
    if (normFrame === 2) {
      drawSlashCrescent(ctx, 9, 0 + saddleY, 17, 14, -1.25, 0.9, 4);
    } else if (normFrame === 4) {
      drawSlashCrescent(ctx, 7, 5 + saddleY, 19, 10, -0.3, 2.2, 4);
    }
  } else if (heavyFrame >= 0) {
    // 5-Frame Ataque Especial (Golpe Fuerte)
    const angles = [-1.1, -2.35, 1.45, 0.95, 0.15];
    weaponAngle = angles[heavyFrame];
    if (heavyFrame === 1) {
      // Charging golden flame at low blade behind hero
      px(ctx, -15, 3 + saddleY, 8, 4, '#f97316');
      px(ctx, -13, 4 + saddleY, 5, 2, '#fef08a');
    } else if (heavyFrame === 2) {
      // Huge tall crescent wave slash!
      drawSlashCrescent(ctx, 12, -4 + saddleY, 22, 24, -1.4, 1.25, 6);
    } else if (heavyFrame === 3) {
      drawSlashCrescent(ctx, 14, 0 + saddleY, 18, 16, -0.7, 0.9, 3);
    }
  } else if (rangedFrame >= 0) {
    // 5-Frame Ataque a Distancia (Proyectil)
    weaponAngle = rangedFrame === 1 ? -1.4 : rangedFrame >= 2 ? 1.45 : 0.1;
    weaponOffsetX = rangedFrame >= 2 ? 9 : 7;
    weaponOffsetY = rangedFrame === 1 ? -7 : rangedFrame === 3 ? -2 : -3;
    // Outstretched gauntlet firing golden spark burst
    px(ctx, 6, weaponOffsetY - 2 + bob + saddleY, 7, 4, darkMetal);
    px(ctx, 11, weaponOffsetY - 2 + bob + saddleY, 3, 4, goldBright);
    if (rangedFrame === 2 || rangedFrame === 3) {
      const burstR = rangedFrame === 3 ? 7 : 4;
      ctx.fillStyle = '#f97316';
      ctx.fillRect(14 - burstR / 2, weaponOffsetY - burstR / 2 + bob + saddleY, burstR + 4, burstR);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(14, weaponOffsetY - 2 + bob + saddleY, 5, 4);
    }
  } else if (auraFrame >= 0) {
    // 4-Frame Habilidad Especial (Aura) — arms braced, golden flame pillars surging!
    weaponAngle = -0.2;
  } else if (twistFrame >= 0) {
    // 14-Frame Twisting Slash - Dark Knight (windup 0..4, 360 purple-white spin 5..9, follow-through 10..13)
    const twistAngles = [
      2.25, 2.4, -1.05, -0.85, -0.7, // Row 1: ready -> crouch -> high overhead greatsword
      -1.8, -2.4, 1.6, 1.35, 2.0,    // Row 2: 360° purple/white tornado spin
      1.55, 1.55, 1.75, 2.2,         // Row 3: low forward lunge -> recovery
    ];
    weaponAngle = twistAngles[twistFrame];
    if (twistFrame >= 2 && twistFrame <= 4) {
      weaponOffsetX = 4;
      weaponOffsetY = -11;
    } else if (twistFrame === 5 || twistFrame === 6) {
      weaponOffsetX = -4;
      weaponOffsetY = -2;
    } else if (twistFrame >= 7 && twistFrame <= 11) {
      weaponOffsetX = 8;
      weaponOffsetY = 1;
    }

    // Back-layer purple whirlwind trail for Row 2 & Row 3
    if (twistFrame === 5) {
      drawTwistingSlashArc(ctx, -6, -4 + saddleY, 22, 16, 1.7, 4.4, 5, 0.95);
    } else if (twistFrame === 6) {
      drawTwistingSlashArc(ctx, -2, -3 + saddleY, 24, 18, 1.2, 4.9, 6, 0.98);
    } else if (twistFrame === 7) {
      drawTwistingSlashArc(ctx, 0, -2 + saddleY, 25, 18, 0.5, 5.7, 6, 1);
    } else if (twistFrame === 8) {
      drawTwistingSlashArc(ctx, 2, -2 + saddleY, 24, 18, -1.8, 2.5, 6, 1);
    } else if (twistFrame === 9) {
      drawTwistingSlashArc(ctx, 4, 1 + saddleY, 24, 17, -1.1, 2.2, 7, 1);
    } else if (twistFrame === 10) {
      drawTwistingSlashArc(ctx, 2, -5 + saddleY, 20, 14, -1.7, 0.6, 4, 0.72);
    } else if (twistFrame === 11) {
      drawTwistingSlashArc(ctx, 0, -7 + saddleY, 18, 12, -2.1, 0.1, 3, 0.42);
    } else if (twistFrame === 12) {
      drawTwistingSlashArc(ctx, -2, -9 + saddleY, 16, 10, -2.3, -0.3, 2, 0.25);
    }
  } else if (effectiveDir !== 'back') {
    weaponAngle = -0.35 - armSwing * 0.12;
  }

  // Draw sword/staff/bow/scepter when not hiding behind body or in ranged cast crouch
  if (effectiveDir !== 'back' && rangedFrame < 0) {
    ctx.save();
    ctx.translate(weaponOffsetX, weaponOffsetY + bob + saddleY);
    ctx.rotate(weaponAngle);
    if (twistFrame >= 0) {
      // Two-handed Dark Knight greatsword matching Twisting Slash sheet
      px(ctx, -2, -2, 8, 3, goldMid);
      px(ctx, 0, -22, 4, 20, '#cbd5e1');
      px(ctx, 1, -24, 2, 22, '#f8fafc');
    } else if (classId === 'dk' || classId === 'mg') {
      px(ctx, -1, -2, 6, 3, goldMid); // crossguard
      px(ctx, 1, -17, 3, 15, classId === 'mg' ? '#c084fc' : '#e2e8f0');
      px(ctx, 2, -19, 2, 3, '#ffffff');
    } else if (classId === 'dw') {
      px(ctx, 1, -15, 3, 18, '#78350f');
      px(ctx, -1, -20, 7, 6, '#38bdf8');
      px(ctx, 1, -19, 3, 4, '#e0f2fe');
    } else if (classId === 'fe') {
      px(ctx, 2, -12, 3, 20, '#eab308');
      px(ctx, -1, -10, 3, 3, '#fef08a');
      px(ctx, -1, 5, 3, 3, '#fef08a');
    } else {
      px(ctx, 1, -14, 3, 17, '#a16207');
      px(ctx, -2, -20, 9, 7, '#facc15');
      px(ctx, 0, -18, 5, 3, '#dc2626');
    }
    ctx.restore();
  }
  } // end Elf sprite replacement else block

  // Front-layer bright crescent highlight during Twisting Slash peak spin (frames 5..9)
  if (twistFrame >= 5 && twistFrame <= 9) {
    if (twistFrame === 5) {
      drawTwistingSlashArc(ctx, -4, 3 + saddleY, 21, 9, 0.2, 2.7, 4, 0.9);
    } else if (twistFrame === 6) {
      drawTwistingSlashArc(ctx, 0, 5 + saddleY, 22, 10, -0.2, 2.9, 5, 0.95);
    } else if (twistFrame === 7) {
      drawTwistingSlashArc(ctx, 2, 4 + saddleY, 23, 10, -0.4, 2.6, 5, 0.95);
    } else if (twistFrame === 8) {
      drawTwistingSlashArc(ctx, 5, 2 + saddleY, 22, 12, -0.9, 2.1, 5, 0.95);
    } else if (twistFrame === 9) {
      drawTwistingSlashArc(ctx, 7, 4 + saddleY, 21, 10, -0.3, 2.4, 6, 1);
    }
  }

  ctx.restore(); // undo flip & lunge

  // Dark Wizard Mana Shield (geodesic cyan energy dome!)
  if (classId === 'dw' && manaShieldActive) {
    const msPulse = 0.45 + 0.25 * Math.sin(time * 0.008);
    ctx.save();
    ctx.fillStyle = `rgba(56, 189, 248, ${msPulse * 0.26})`;
    ctx.strokeStyle = `rgba(56, 189, 248, ${msPulse + 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4 + saddleY, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = `rgba(224, 242, 254, ${msPulse * 0.6})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -4 + saddleY, 21, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -4 + saddleY, 9, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Aura Frame Front Layer (Surging Golden Flames around hero for Habilidad Especial Aura)
  if (auraFrame >= 0) {
    ctx.save();
    if (auraFrame === 1 || auraFrame === 2) {
      const h = auraFrame === 1 ? 30 : 26;
      const w = auraFrame === 1 ? 22 : 19;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, w, h * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 6; i++) {
        const fx = -16 + i * 6.4;
        const fy = 8 - ((auraFrame * 6 + i * 5) % 24);
        px(ctx, fx, fy - 7, 3, 8, '#f97316');
        px(ctx, fx + 1, fy - 5, 2, 5, '#fef08a');
      }
    } else if (auraFrame === 3) {
      for (let i = 0; i < 6; i++) {
        const fx = -14 + i * 5.5;
        const fy = -2 - (i % 3) * 6;
        px(ctx, fx, fy, 2, 5, '#facc15');
      }
    }
    ctx.restore();
  }

  // Dark Raven companion orbiting Dark Lord! (Skip duplicate when DL sprite sheet already includes raven)
  if (hasRaven && !usingDlSheet) {
    const rx = Math.cos(time * 0.004) * 20;
    const ry = -22 + saddleY + Math.sin(time * 0.006) * 5;
    px(ctx, rx - 4, ry, 8, 5, '#18181b');
    px(ctx, rx - 6, ry - 2 + Math.sin(time * 0.02) * 2, 4, 3, '#3f3f46');
    px(ctx, rx + 2, ry - 2 + Math.sin(time * 0.02) * 2, 4, 3, '#3f3f46');
    px(ctx, rx + 3, ry + 1, 2, 2, '#ef4444');
    px(ctx, rx + 5, ry + 2, 2, 1, '#facc15');
  }

  // PK Crimson Aura for Murderer / Assassin
  if (pkLevel > 0) {
    const pulse = 0.4 + 0.25 * Math.sin(time * 0.01);
    ctx.strokeStyle =
      pkLevel === 3
        ? `rgba(220, 38, 38, ${pulse + 0.2})`
        : pkLevel === 2
        ? `rgba(239, 68, 68, ${pulse})`
        : `rgba(251, 146, 60, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(-16, -20 + bob + saddleY, 32, hasHorse ? 44 : 36);
  }

  // Pixel Nameplate
  const pkPrefix =
    pkLevel === 3 ? '[Asesino Serial] ' : pkLevel === 2 ? '[Asesino] ' : pkLevel === 1 ? '[Murder] ' : '';
  const displayName = `${pkPrefix}${name}`;
  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillText(displayName, 1, -28 + bob + saddleY);
  ctx.fillStyle =
    pkLevel === 3
      ? '#ef4444'
      : pkLevel === 2
      ? '#f87171'
      : pkLevel === 1
      ? '#fb923c'
      : isSelf
      ? '#fde047'
      : '#93c5fd';
  ctx.fillText(displayName, 0, -29 + bob + saddleY);

  ctx.restore();
}

const ICE_QUEEN_FRAME_URLS = {
  idle_front: '/assets/ice_queen/idle_front.png',
  idle_right: '/assets/ice_queen/idle_right.png',
  idle_back: '/assets/ice_queen/idle_back.png',
  idle_left: '/assets/ice_queen/idle_left.png',
  walk_0: '/assets/ice_queen/walk_0.png',
  walk_1: '/assets/ice_queen/walk_1.png',
  walk_2: '/assets/ice_queen/walk_2.png',
  run_0: '/assets/ice_queen/run_0.png',
  run_1: '/assets/ice_queen/run_1.png',
  attack_0: '/assets/ice_queen/attack_0.png',
  attack_1: '/assets/ice_queen/attack_1.png',
  attack_blast: '/assets/ice_queen/attack_blast.png',
  skill_freeze: '/assets/ice_queen/skill_freeze.png',
  skill_storm: '/assets/ice_queen/skill_storm.png',
  skill_prison: '/assets/ice_queen/skill_prison.png',
  death: '/assets/ice_queen/death.png',
} as const;

type IceQueenFrameKey = keyof typeof ICE_QUEEN_FRAME_URLS;

const iceQueenCache: Partial<Record<IceQueenFrameKey, HTMLImageElement>> = {};
let iceQueenInit = false;

function getIceQueenFrame(key: IceQueenFrameKey): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  if (!iceQueenInit) {
    iceQueenInit = true;
    (Object.keys(ICE_QUEEN_FRAME_URLS) as IceQueenFrameKey[]).forEach((k) => {
      const img = new Image();
      img.src = ICE_QUEEN_FRAME_URLS[k];
      iceQueenCache[k] = img;
    });
  }
  const el = iceQueenCache[key];
  return el && el.complete && el.naturalWidth > 0 ? el : null;
}

const SPIDER_SHEET_URL = '/assets/aistudio/MS-DOS_-_Witchaven_-_Enemies_-_Spider_2eaed0c1.png';

interface SpiderFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
}

interface SpiderSheetEntry {
  rows: SpiderFrame[][];
  ready: boolean;
}

let SPIDER_SHEET_CACHE: SpiderSheetEntry | null = null;

// Exact non-cyan row bands measured from 1588x892 sheet; watermark starts at y=872 and is excluded.
const SPIDER_ROW_BANDS: ReadonlyArray<[number, number]> = [
  [22, 85],   // 0: front (south)
  [172, 239], // 1: side (west; flipX for east)
  [324, 393], // 2: front-diagonal
  [474, 547], // 3: back-diagonal
  [636, 689], // 4: back (north)
  [758, 870], // 5: death flip (strictly above credit text at y=872)
];

function getSpiderSheet(): SpiderSheetEntry {
  if (SPIDER_SHEET_CACHE) return SPIDER_SHEET_CACHE;

  const entry: SpiderSheetEntry = {
    rows: [[], [], [], [], [], []],
    ready: false,
  };
  SPIDER_SHEET_CACHE = entry;

  if (typeof window === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const sheetW = img.naturalWidth || 1588;
      const sheetH = img.naturalHeight || 892;
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = sheetW;
      fullCanvas.height = sheetH;
      const fctx = fullCanvas.getContext('2d', { willReadFrequently: true });
      if (!fctx) return;

      fctx.imageSmoothingEnabled = false;
      fctx.drawImage(img, 0, 0);

      // Clip bottom-left credit watermark band safely
      const safeBottom = Math.min(sheetH, 871);
      const colCount = 8;
      const colStride = sheetW / colCount;

      const rows: SpiderFrame[][] = SPIDER_ROW_BANDS.map(([y0, y1]) => {
        const clampedY0 = Math.max(0, Math.min(y0, safeBottom - 1));
        const clampedY1 = Math.max(clampedY0 + 1, Math.min(y1, safeBottom));
        const rowH = clampedY1 - clampedY0;
        const frames: SpiderFrame[] = [];

        for (let c = 0; c < colCount; c++) {
          const sx = Math.max(0, Math.floor(c * colStride));
          const sw = Math.min(sheetW - sx, Math.ceil(colStride));
          if (sw <= 0 || rowH <= 0) continue;

          const imgData = fctx.getImageData(sx, clampedY0, sw, rowH);
          const data = imgData.data;

          // Remove pure #00FFFF cyan background and tightly crop non-transparent pixels
          let minX = sw;
          let minY = rowH;
          let maxX = -1;
          let maxY = -1;

          for (let y = 0; y < rowH; y++) {
            for (let x = 0; x < sw; x++) {
              const o = (y * sw + x) * 4;
              const r = data[o];
              const g = data[o + 1];
              const b = data[o + 2];
              const isCyan = r < 95 && g > 155 && b > 155 && g - r > 70 && b - r > 70;
              if (isCyan) {
                data[o + 3] = 0;
              } else if (data[o + 3] > 20) {
                // Soften faint cyan fringe on monochrome spider edges
                if (g - r > 45 && b - r > 45) {
                  data[o + 3] = 0;
                } else {
                  if (x < minX) minX = x;
                  if (y < minY) minY = y;
                  if (x > maxX) maxX = x;
                  if (y > maxY) maxY = y;
                }
              }
            }
          }

          if (maxX < minX || maxY < minY) continue;

          const cellCanvas = document.createElement('canvas');
          cellCanvas.width = sw;
          cellCanvas.height = rowH;
          const cctx = cellCanvas.getContext('2d');
          if (!cctx) continue;
          cctx.putImageData(imgData, 0, 0);

          const cw = maxX - minX + 1;
          const ch = maxY - minY + 1;
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = cw;
          cropCanvas.height = ch;
          const crCtx = cropCanvas.getContext('2d');
          if (!crCtx) continue;
          crCtx.imageSmoothingEnabled = false;
          crCtx.drawImage(cellCanvas, minX, minY, cw, ch, 0, 0, cw, ch);

          frames.push({
            canvas: cropCanvas,
            w: cw,
            h: ch,
            anchorX: Math.round(cw * 0.5),
            anchorY: ch,
          });
        }
        return frames;
      });

      entry.rows = rows;
      entry.ready = rows.every((r) => r.length > 0);
    } catch {
      // non-fatal if canvas extraction fails
    }
  };
  img.src = SPIDER_SHEET_URL;
  return entry;
}

const YETI_SHEET_URL =
  '/assets/aistudio/PC___Computer_-_The_Way_Home__Pixel_Roguelike_-_Enemies_-_Yeti_2f6f1334.png';

interface YetiSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let YETI_SHEET_CACHE: YetiSheetEntry | null = null;

// Exact 7x7 grid on 203x210 transparent RGBA PNG (cell = 29x30 px)
const YETI_CELL_W = 29;
const YETI_CELL_H = 30;
const YETI_IDLE_FRAMES: ReadonlyArray<[number, number]> = [
  [0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
];
const YETI_WALK_FRAMES: ReadonlyArray<[number, number]> = [
  [1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5],
];
const YETI_HURT_FRAMES: ReadonlyArray<[number, number]> = [
  [1, 6], [2, 0],
];
const YETI_ATTACK_FRAMES: ReadonlyArray<[number, number]> = [
  [3, 4], [3, 5], [3, 6], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4],
];
const YETI_DEATH_FRAMES: ReadonlyArray<[number, number]> = [
  [2, 4], [2, 5], [2, 6], [3, 0], [3, 1], [3, 2], [3, 3],
];

function getYetiSheet(): YetiSheetEntry {
  if (YETI_SHEET_CACHE) return YETI_SHEET_CACHE;
  const entry: YetiSheetEntry = { img: null, ready: false };
  YETI_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = YETI_SHEET_URL;
  entry.img = img;
  return entry;
}

const DRAGON_SHEET_URL =
  '/assets/aistudio/DS___DSi_-_Nora_to_Toki_no_Koubou__Kiri_no_Mori_no_Majo_-_Pets_-_Dragon__2_d4505c2f.png';

interface DragonFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

interface DragonSheetEntry {
  idle: DragonFrame[][];   // [dir 0..3][0..3]
  walk: DragonFrame[][];   // [dir 0..3][0..3]
  run: DragonFrame[][];    // [dir 0..3][0..10]
  attack: DragonFrame[][]; // [dir 0..3][0..8]
  ready: boolean;
}

let DRAGON_SHEET_CACHE: DragonSheetEntry | null = null;

// Exact row bands measured from 440x820 sheet (dir order: 0=SW, 1=NW, 2=NE, 3=SE)
const DRAGON_IDLE_BANDS: ReadonlyArray<[number, number]> = [[0, 38], [40, 78], [80, 118], [120, 158]];
const DRAGON_WALK_BANDS: ReadonlyArray<[number, number]> = [[160, 198], [200, 239], [241, 280], [282, 320]];
const DRAGON_RUN_BANDS: ReadonlyArray<[number, number]> = [[322, 360], [362, 400], [402, 440], [442, 480]];
const DRAGON_ATTACK_BANDS: ReadonlyArray<[number, number]> = [[482, 525], [527, 569], [571, 613], [615, 658]];

function extractDragonFrames(
  fctx: CanvasRenderingContext2D,
  sheetW: number,
  bands: ReadonlyArray<[number, number]>,
  cols: number
): DragonFrame[][] {
  return bands.map(([y0, y1]) => {
    const rowH = y1 - y0;
    const frames: DragonFrame[] = [];
    for (let c = 0; c < cols; c++) {
      const sx = c * 40;
      const sw = Math.min(40, sheetW - sx);
      if (sw <= 0 || rowH <= 0) continue;

      const imgData = fctx.getImageData(sx, y0, sw, rowH);
      const data = imgData.data;

      let minX = sw;
      let minY = rowH;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < rowH; y++) {
        for (let x = 0; x < sw; x++) {
          const o = (y * sw + x) * 4;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          // Remove sky-blue background rgb(141,207,244) and magenta dashed cell dividers
          const isSkyBlue =
            Math.abs(r - 141) < 22 && Math.abs(g - 207) < 22 && Math.abs(b - 244) < 22;
          const isMagenta = r > 185 && g < 85 && b > 185;
          if (isSkyBlue || isMagenta || data[o + 3] < 20) {
            data[o + 3] = 0;
          } else {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < minX || maxY < minY) continue;

      const cellCanvas = document.createElement('canvas');
      cellCanvas.width = sw;
      cellCanvas.height = rowH;
      const cctx = cellCanvas.getContext('2d');
      if (!cctx) continue;
      cctx.putImageData(imgData, 0, 0);

      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = cw;
      cropCanvas.height = ch;
      const crCtx = cropCanvas.getContext('2d');
      if (!crCtx) continue;
      crCtx.imageSmoothingEnabled = false;
      crCtx.drawImage(cellCanvas, minX, minY, cw, ch, 0, 0, cw, ch);

      frames.push({ canvas: cropCanvas, w: cw, h: ch });
    }
    return frames;
  });
}

function getDragonSheet(): DragonSheetEntry {
  if (DRAGON_SHEET_CACHE) return DRAGON_SHEET_CACHE;
  const entry: DragonSheetEntry = {
    idle: [[], [], [], []],
    walk: [[], [], [], []],
    run: [[], [], [], []],
    attack: [[], [], [], []],
    ready: false,
  };
  DRAGON_SHEET_CACHE = entry;

  if (typeof window === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    try {
      const sheetW = img.naturalWidth || 440;
      const sheetH = img.naturalHeight || 820;
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = sheetW;
      fullCanvas.height = sheetH;
      const fctx = fullCanvas.getContext('2d', { willReadFrequently: true });
      if (!fctx) return;
      fctx.imageSmoothingEnabled = false;
      fctx.drawImage(img, 0, 0);

      entry.idle = extractDragonFrames(fctx, sheetW, DRAGON_IDLE_BANDS, 4);
      entry.walk = extractDragonFrames(fctx, sheetW, DRAGON_WALK_BANDS, 4);
      entry.run = extractDragonFrames(fctx, sheetW, DRAGON_RUN_BANDS, 11);
      entry.attack = extractDragonFrames(fctx, sheetW, DRAGON_ATTACK_BANDS, 9);
      entry.ready =
        entry.idle.every((r) => r.length > 0) &&
        entry.walk.every((r) => r.length > 0) &&
        entry.attack.every((r) => r.length > 0);
    } catch {
      // non-fatal during preload
    }
  };
  img.src = DRAGON_SHEET_URL;
  return entry;
}

const GOBLIN_SHEET_URL =
  '/assets/aistudio/PC___Computer_-_Deep_Dungeons_of_Doom_-_Enemies_-_Goblin_73ca3d86.png';

interface GoblinSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let GOBLIN_SHEET_CACHE: GoblinSheetEntry | null = null;

// Exact 32x32 transparent cells (33px stride, starting at x=1) excluding top title logo and 1px black borders
const GOBLIN_CELL_SIZE = 32;
const GOBLIN_CELL_STRIDE = 33;
const GOBLIN_ROWS = {
  idle: { y: 71, count: 5 },
  attack: { y: 104, count: 10 },
  walk: { y: 137, count: 6 },
  death: { y: 170, count: 9 },
} as const;

function getGoblinSheet(): GoblinSheetEntry {
  if (GOBLIN_SHEET_CACHE) return GOBLIN_SHEET_CACHE;
  const entry: GoblinSheetEntry = { img: null, ready: false };
  GOBLIN_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = GOBLIN_SHEET_URL;
  entry.img = img;
  return entry;
}

const SKELETON_SHEET_URL =
  '/assets/aistudio/PC___Computer_-_Heroes_of_Might_and_Magic_3_-_Necropolis_Units_-_Skeleton_123d1660.png';

interface SkeletonFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

interface SkeletonSheetEntry {
  idle: SkeletonFrame[];
  walk: SkeletonFrame[];
  attack: SkeletonFrame[];
  hurt: SkeletonFrame[];
  death: SkeletonFrame[];
  ready: boolean;
}

let SKELETON_SHEET_CACHE: SkeletonSheetEntry | null = null;

// Exact transparent-background bounding rects from 1125x1235 HoMM3 sheet (excludes logos/credits)
const SKELETON_RECTS = {
  idle: [
    [550, 9, 52, 110],
    [658, 9, 52, 110],
    [755, 9, 52, 110],
    [869, 9, 52, 110],
    [983, 9, 52, 110],
  ],
  walk: [
    [22, 150, 60, 82],
    [146, 150, 80, 82],
    [289, 150, 75, 82],
    [448, 150, 74, 82],
    [611, 150, 67, 82],
    [753, 150, 62, 82],
  ],
  attack: [
    [457, 517, 112, 116],
    [614, 517, 103, 116],
    [757, 517, 84, 116],
    [906, 517, 82, 116],
    [1026, 517, 65, 116],
  ],
  hurt: [
    [38, 820, 58, 112],
    [126, 820, 98, 112],
    [270, 820, 98, 112],
  ],
  death: [
    [40, 960, 84, 128],
    [167, 960, 68, 128],
    [308, 960, 54, 128],
    [463, 960, 54, 128],
    [620, 960, 56, 128],
    [763, 960, 50, 128],
  ],
} as const;

function extractSkeletonRects(
  fctx: CanvasRenderingContext2D,
  rects: ReadonlyArray<readonly [number, number, number, number]>
): SkeletonFrame[] {
  const frames: SkeletonFrame[] = [];
  for (const [sx, sy, sw, sh] of rects) {
    const imgData = fctx.getImageData(sx, sy, sw, sh);
    const data = imgData.data;

    let minX = sw;
    let minY = sh;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if (data[(y * sw + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) continue;

    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cw;
    cropCanvas.height = ch;
    const crCtx = cropCanvas.getContext('2d');
    if (!crCtx) continue;
    crCtx.imageSmoothingEnabled = false;
    crCtx.putImageData(imgData, -minX, -minY, minX, minY, cw, ch);
    frames.push({ canvas: cropCanvas, w: cw, h: ch });
  }
  return frames;
}

function getSkeletonSheet(): SkeletonSheetEntry {
  if (SKELETON_SHEET_CACHE) return SKELETON_SHEET_CACHE;
  const entry: SkeletonSheetEntry = {
    idle: [],
    walk: [],
    attack: [],
    hurt: [],
    death: [],
    ready: false,
  };
  SKELETON_SHEET_CACHE = entry;

  if (typeof window === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    try {
      const sheetW = img.naturalWidth || 1125;
      const sheetH = img.naturalHeight || 1235;
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = sheetW;
      fullCanvas.height = sheetH;
      const fctx = fullCanvas.getContext('2d', { willReadFrequently: true });
      if (!fctx) return;
      fctx.imageSmoothingEnabled = false;
      fctx.drawImage(img, 0, 0);

      entry.idle = extractSkeletonRects(fctx, SKELETON_RECTS.idle);
      entry.walk = extractSkeletonRects(fctx, SKELETON_RECTS.walk);
      entry.attack = extractSkeletonRects(fctx, SKELETON_RECTS.attack);
      entry.hurt = extractSkeletonRects(fctx, SKELETON_RECTS.hurt);
      entry.death = extractSkeletonRects(fctx, SKELETON_RECTS.death);
      entry.ready =
        entry.idle.length > 0 &&
        entry.walk.length > 0 &&
        entry.attack.length > 0 &&
        entry.death.length > 0;
    } catch {
      // non-fatal during preload
    }
  };
  img.src = SKELETON_SHEET_URL;
  return entry;
}

const ICE_QUEEN_SHEET_URL =
  '/assets/aistudio/Mobile_-_Dungeon_Maker_-_Dark_Lord_-_Ice_Queen_Elizabeth__1__e9738272.png';

interface IceQueenSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let ICE_QUEEN_SHEET_CACHE: IceQueenSheetEntry | null = null;

// Exact transparent bounding rects measured from 768x384 sheet (native facing = LEFT)
const ICE_QUEEN_RECTS = {
  idle: [
    [124, 26, 118, 102], // (0,0) idle 1
    [380, 26, 120, 102], // (0,1) idle 2
    [124, 154, 116, 102], // (1,0) idle 3
    [380, 154, 118, 102], // (1,1) idle 4
    [124, 288, 118, 96], // (2,0) idle 5
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  attack: [640, 26, 114, 102] as const, // (0,2) cloak spread cast
  hurt: [632, 154, 122, 102] as const, // (1,2) recoil / collapse
  spikes: [516, 289, 154, 95] as const, // (2,2) sweeping ice spikes blast
};

function getIceQueenSheet(): IceQueenSheetEntry {
  if (ICE_QUEEN_SHEET_CACHE) return ICE_QUEEN_SHEET_CACHE;
  const entry: IceQueenSheetEntry = { img: null, ready: false };
  ICE_QUEEN_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = ICE_QUEEN_SHEET_URL;
  entry.img = img;
  return entry;
}

const GHOST_SHEET_URL =
  '/assets/aistudio/PC___Computer_-_MapleStory_-_Monsters__Perion__Excavation_Site___Ruins__-_Black_Knight_09663b2c.png';

interface GhostSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let GHOST_SHEET_CACHE: GhostSheetEntry | null = null;

// Exact transparent bounding rects from 1425x949 sheet (native facing = LEFT, excludes bottom-left credit)
const GHOST_RECTS = {
  idle: [
    [6, 14, 63, 91],
    [90, 14, 61, 91],
    [173, 14, 61, 91],
    [255, 14, 61, 91],
    [333, 14, 62, 91],
    [416, 14, 65, 91],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  walk: [
    [7, 118, 77, 84],
    [106, 118, 78, 84],
    [212, 118, 78, 84],
    [317, 118, 77, 84],
    [413, 118, 79, 84],
    [517, 118, 78, 84],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  hurt: [10, 221, 84, 92] as const,
  attack: [
    [7, 491, 84, 89],
    [112, 491, 88, 89],
    [222, 491, 84, 89],
    [328, 491, 88, 89],
    [439, 491, 84, 89],
    [542, 491, 88, 89],
    [649, 491, 84, 89],
    [759, 491, 112, 89],
    [894, 491, 108, 89],
    [1028, 491, 112, 89],
    [1167, 491, 106, 89],
    [1301, 491, 111, 89],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  death: [
    [9, 761, 74, 83],
    [114, 761, 78, 83],
    [235, 761, 59, 83],
    [337, 761, 57, 83],
    [429, 761, 51, 83],
    [517, 761, 42, 83],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
};

function getGhostSheet(): GhostSheetEntry {
  if (GHOST_SHEET_CACHE) return GHOST_SHEET_CACHE;
  const entry: GhostSheetEntry = { img: null, ready: false };
  GHOST_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = GHOST_SHEET_URL;
  entry.img = img;
  return entry;
}

const RABBIT_SHEET_URL =
  '/assets/aistudio/PC___Computer_-_To_the_Moon_-_Animals_-_Rabbit_c9e29dad.png';

interface RabbitSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let RABBIT_SHEET_CACHE: RabbitSheetEntry | null = null;

// Exact 32x32 transparent cells from 138x213 sheet (excludes teal borders and row labels)
const RABBIT_CELL_SIZE = 32;
const RABBIT_COL_X = [2, 36, 70, 104] as const;
const RABBIT_ROW_Y = {
  down: 21,
  left: 74,
  right: 127,
  up: 180,
} as const;

function getRabbitSheet(): RabbitSheetEntry {
  if (RABBIT_SHEET_CACHE) return RABBIT_SHEET_CACHE;
  const entry: RabbitSheetEntry = { img: null, ready: false };
  RABBIT_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = RABBIT_SHEET_URL;
  entry.img = img;
  return entry;
}

const CYCLOPS_SHEET_URL =
  '/assets/aistudio/NEC_PC-9801_-_Farland_Story__Arc_O_no_Ensei_-_Enemies_-_Cyclops_851c19b0.png';

interface CyclopsSheetEntry {
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

let CYCLOPS_SHEET_CACHE: CyclopsSheetEntry | null = null;

// Exact bounding rects from 704x864 PC-98 sheet (native facing = LEFT, excludes bottom-right credit)
const CYCLOPS_RECTS = {
  idle: [25, 43, 114, 148] as const,
  roar: [163, 17, 166, 174] as const,
  frontRoar: [20, 369, 194, 159] as const,
  back: [240, 383, 168, 148] as const,
  lunge: [432, 378, 167, 152] as const,
  walk: [
    [21, 208, 194, 143],
    [245, 208, 194, 144],
    [469, 208, 190, 143],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  attack: [
    [21, 619, 117, 148],
    [169, 605, 130, 163],
    [323, 575, 130, 193],
    [491, 658, 190, 110],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  boulder: [29, 786, 63, 59] as const,
};

function getCyclopsSheet(): CyclopsSheetEntry {
  if (CYCLOPS_SHEET_CACHE) return CYCLOPS_SHEET_CACHE;
  const entry: CyclopsSheetEntry = { canvas: null, ready: false };
  CYCLOPS_SHEET_CACHE = entry;
  if (typeof window === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    try {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w <= 0 || h <= 0) return;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const cctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!cctx) return;
      cctx.drawImage(img, 0, 0);
      const imageData = cctx.getImageData(0, 0, w, h);
      const d = imageData.data;
      // Strip the pure magenta matte (pal[1]: rgb(254, 109, 254))
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0 && d[i] > 190 && d[i + 2] > 190 && d[i + 1] < 160) {
          d[i + 3] = 0;
        }
      }
      cctx.putImageData(imageData, 0, 0);
      entry.canvas = canvas;
      entry.ready = true;
    } catch {
      // non-fatal during decode
    }
  };
  img.src = CYCLOPS_SHEET_URL;
  return entry;
}

const LICH_SHEET_URL =
  '/assets/aistudio/PC___Computer_-_Hammerwatch_-_Bosses_-_The_Lich_c4795469.png';

interface LichSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let LICH_SHEET_CACHE: LichSheetEntry | null = null;

// Exact 64x64 grid for rows 0..8 (8 directions CCW starting East: E, NE, N, NW, W, SW, S, SE)
const LICH_CELL_SIZE = 64;
const LICH_CAST_RECTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [16, 590, 25, 39],
  [83, 586, 22, 43],
  [128, 578, 44, 51],
  [192, 578, 44, 51],
  [256, 579, 46, 50],
  [320, 578, 50, 51],
  [384, 584, 49, 45],
];
// Vertical soul/ash disintegration sequence (row 10, excludes bottom credit banner)
const LICH_DEATH_RECTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [87, 652, 18, 43],
  [151, 648, 18, 51],
  [216, 641, 18, 61],
  [281, 641, 15, 60],
  [345, 654, 9, 42],
];

function getLichSheet(): LichSheetEntry {
  if (LICH_SHEET_CACHE) return LICH_SHEET_CACHE;
  const entry: LichSheetEntry = { img: null, ready: false };
  LICH_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = LICH_SHEET_URL;
  entry.img = img;
  return entry;
}

const HOUND_SHEET_URL =
  '/assets/aistudio/Mobile_-_Dungeon_Maker_-_Monster_-_Skull_Hound_e37efe15.png';

interface HoundSheetEntry {
  img: HTMLImageElement | null;
  ready: boolean;
}

let HOUND_SHEET_CACHE: HoundSheetEntry | null = null;

// Exact 256x128 grid slices (right-justified content at x=128..255, y=22..117 inside each cell)
// Native facing = LEFT
const houndSlice = (col: number, row: number): readonly [number, number, number, number] => [
  col * 256 + 128,
  row * 128 + 22,
  128,
  96,
];
const HOUND_RECTS = {
  run: [houndSlice(0, 0), houndSlice(0, 1), houndSlice(0, 2)] as const,
  trot: [houndSlice(1, 0), houndSlice(1, 1), houndSlice(1, 2)] as const,
  idle: [
    houndSlice(2, 0),
    houndSlice(2, 1),
    houndSlice(2, 2),
    houndSlice(3, 0),
    houndSlice(3, 1),
  ] as const,
  attackSwipe: houndSlice(4, 0),
  attackBite: houndSlice(4, 1),
  slashVfx: [1150, 278, 80, 86] as const,
};

function getHoundSheet(): HoundSheetEntry {
  if (HOUND_SHEET_CACHE) return HOUND_SHEET_CACHE;
  const entry: HoundSheetEntry = { img: null, ready: false };
  HOUND_SHEET_CACHE = entry;
  if (typeof window === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.src = HOUND_SHEET_URL;
  entry.img = img;
  return entry;
}

const STATUE_SHEET_URL =
  '/assets/aistudio/Wii_-_Barbie_and_the_Three_Musketeers_-_Objects_-_Statues_1131aef6.png';

interface StatueSheetEntry {
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

let STATUE_SHEET_CACHE: StatueSheetEntry | null = null;

// Exact front-view and progressive destruction rects from 416x436 white-statue sheet (skips tipping/upside-down & gargoyle)
const STATUE_RECTS = {
  front: [2, 2, 46, 98] as const,
  shatter: [247, 120, 61, 83] as const,
  rubble1: [2, 206, 96, 65] as const,
  rubble2: [101, 213, 108, 58] as const,
  rubble3: [211, 223, 115, 48] as const,
  pile1: [2, 274, 120, 36] as const,
  pile2: [125, 280, 121, 30] as const,
  pile3: [249, 287, 119, 23] as const,
};

function getStatueSheet(): StatueSheetEntry {
  if (STATUE_SHEET_CACHE) return STATUE_SHEET_CACHE;
  const entry: StatueSheetEntry = { canvas: null, ready: false };
  STATUE_SHEET_CACHE = entry;
  if (typeof window === 'undefined' || typeof document === 'undefined') return entry;

  const img = new Image();
  img.onload = () => {
    try {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w <= 0 || h <= 0) return;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const cctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!cctx) return;
      cctx.drawImage(img, 0, 0);
      const imageData = cctx.getImageData(0, 0, w, h);
      const d = imageData.data;

      // Strip exact teal matte (#008080) and recolor white marble into shimmering celeste crystal
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a === 0) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        if (r < 12 && Math.abs(g - 128) < 12 && Math.abs(b - 128) < 12) {
          d[i + 3] = 0;
          continue;
        }
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.25) {
          d[i] = Math.min(255, Math.round(lum * 130));
          d[i + 1] = Math.min(255, Math.round(lum * 290));
          d[i + 2] = Math.min(255, Math.round(lum * 480));
        } else {
          d[i] = Math.min(255, Math.round(28 + Math.pow(lum, 1.35) * 212));
          d[i + 1] = Math.min(255, Math.round(120 + Math.pow(lum, 0.85) * 134));
          d[i + 2] = Math.min(255, Math.round(185 + Math.pow(lum, 0.45) * 70));
        }
      }

      cctx.putImageData(imageData, 0, 0);
      entry.canvas = canvas;
      entry.ready = true;
    } catch {
      // non-fatal during decode
    }
  };
  img.src = STATUE_SHEET_URL;
  return entry;
}

const ARCHANGEL_GIF_URL =
  '/assets/aistudio/file_00000000bc149212bb4473628e7fead0_4c5f1e5a.gif';

interface ArchangelSheetEntry {
  frames: HTMLCanvasElement[];
  delaysMs: number[];
  totalMs: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  ready: boolean;
  loading: boolean;
}

let ARCHANGEL_SHEET_CACHE: ArchangelSheetEntry | null = null;

function stripConnectedBlackBackground(canvas: HTMLCanvasElement): void {
  const w = canvas.width;
  const h = canvas.height;
  if (w <= 0 || h <= 0) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const isOuterBlack = (idx: number): boolean => {
    const p = idx * 4;
    return d[p + 3] > 20 && d[p] < 24 && d[p + 1] < 24 && d[p + 2] < 24;
  };

  // Only run edge flood-fill if the outer corners actually hold opaque black
  const cornerCheck = [0, w - 1, (h - 1) * w, h * w - 1];
  if (!cornerCheck.some(isOuterBlack)) return;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const push = (idx: number) => {
    if (visited[idx]) return;
    if (!isOuterBlack(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(idx - 1);
    if (x < w - 1) push(idx + 1);
    if (y > 0) push(idx - w);
    if (y < h - 1) push(idx + w);
  }

  ctx.putImageData(imgData, 0, 0);
}

function getArchangelSheet(): ArchangelSheetEntry {
  if (!ARCHANGEL_SHEET_CACHE) {
    ARCHANGEL_SHEET_CACHE = {
      frames: [],
      delaysMs: [],
      totalMs: 0,
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      ready: false,
      loading: false,
    };
  }
  const entry = ARCHANGEL_SHEET_CACHE;
  if (entry.ready || entry.loading || typeof window === 'undefined' || typeof document === 'undefined') {
    return entry;
  }
  entry.loading = true;
  loadGifFramesAsCanvases(ARCHANGEL_GIF_URL)
    .then((meta) => {
      if (!meta.canvases.length) {
        entry.loading = false;
        return;
      }
      let minX = meta.canvases[0].width;
      let minY = meta.canvases[0].height;
      let maxX = 0;
      let maxY = 0;

      for (const c of meta.canvases) {
        stripConnectedBlackBackground(c);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) continue;
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        const cw = c.width;
        const ch = c.height;
        // Stride by 2 for 4x faster bbox scan on large GIF frames
        for (let y = 0; y < ch; y += 2) {
          const rowOff = y * cw * 4;
          for (let x = 0; x < cw; x += 2) {
            if (data[rowOff + x * 4 + 3] > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        minX = 0;
        minY = 0;
        maxX = meta.canvases[0].width - 1;
        maxY = meta.canvases[0].height - 1;
      }

      // Pre-downscale all 4 frames once to exact rendered height (92px) to eliminate per-frame resampling
      const sw = maxX - minX + 1;
      const sh = maxY - minY + 1;
      const targetH = 92;
      const scale = targetH / Math.max(1, sh);
      const drawW = Math.max(1, Math.round(sw * scale));
      const drawH = Math.max(1, Math.round(sh * scale));

      const smallFrames: HTMLCanvasElement[] = [];
      for (const c of meta.canvases) {
        const sc = document.createElement('canvas');
        sc.width = drawW;
        sc.height = drawH;
        const sctx = sc.getContext('2d');
        if (sctx) {
          sctx.imageSmoothingEnabled = true;
          sctx.drawImage(c, minX, minY, sw, sh, 0, 0, drawW, drawH);
        }
        smallFrames.push(sc);
      }

      entry.frames = smallFrames;
      entry.delaysMs = meta.delaysMs.map((ms) => Math.max(80, ms));
      entry.totalMs = entry.delaysMs.reduce((acc, v) => acc + v, 0);
      entry.bbox = { minX: 0, minY: 0, maxX: drawW - 1, maxY: drawH - 1 };
      entry.ready = true;
      entry.loading = false;
    })
    .catch(() => {
      entry.loading = false;
    });
  return entry;
}

const BC_WARRIOR_SHEET_URL =
  '/assets/aistudio/file_00000000a7c092129a88df9c9ad6f3bb_af1624e1.png';
const BC_ARCHER_SHEET_URL =
  '/assets/aistudio/file_000000001e54921283cb1bf40cf2844b_7806b658.png';

interface CleanSheetEntry {
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

let BC_WARRIOR_CACHE: CleanSheetEntry | null = null;
let BC_ARCHER_CACHE: CleanSheetEntry | null = null;

// Exact alpha-trimmed bounding rects from 1536x1024 Blood Castle Warrior sheet (native facing = RIGHT)
const BC_WARRIOR_RECTS = {
  walk: [
    [68, 38, 202, 263],
    [332, 34, 189, 267],
    [596, 35, 172, 266],
    [840, 35, 183, 263],
    [1077, 35, 191, 266],
    [1323, 35, 181, 266],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  attack: [
    [33, 376, 258, 278],
    [321, 362, 244, 292],
    [603, 371, 269, 286],
    [908, 369, 285, 287],
    [1210, 368, 312, 288],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  idle: [
    [50, 728, 214, 236],
    [349, 721, 206, 244],
    [641, 718, 193, 252],
    [929, 715, 176, 259],
    [1216, 715, 169, 255],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
};

// Exact alpha-trimmed bounding rects from 1536x1024 Blood Castle Archer sheet (native facing = RIGHT)
const BC_ARCHER_RECTS = {
  walk: [
    [84, 43, 180, 265],
    [346, 42, 172, 267],
    [608, 39, 161, 273],
    [843, 40, 192, 269],
    [1106, 38, 163, 271],
    [1324, 39, 173, 270],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  attack: [
    [54, 382, 197, 251],
    [304, 344, 221, 290],
    [568, 355, 247, 278],
    [832, 366, 212, 268],
    [1044, 380, 324, 254],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
  arrow: [1414, 445, 109, 33] as const,
  idle: [
    [80, 725, 171, 247],
    [357, 720, 169, 250],
    [623, 707, 160, 269],
    [879, 699, 158, 283],
    [1123, 703, 159, 273],
    [1328, 707, 168, 278],
  ] as ReadonlyArray<readonly [number, number, number, number]>,
};

function loadAlphaCleanedSheet(
  url: string,
  minAlpha: number,
  downscale = 1,
  sliceGrid?: { cols: number; rows: number; drawW: number; drawH: number }
): CleanSheetEntry & { scale: number; frames?: HTMLCanvasElement[] } {
  const entry: CleanSheetEntry & { scale: number; frames?: HTMLCanvasElement[] } = {
    canvas: null,
    ready: false,
    scale: downscale,
  };
  if (typeof window === 'undefined' || typeof document === 'undefined') return entry;
  const img = new Image();
  img.onload = () => {
    try {
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      if (nw <= 0 || nh <= 0) return;

      if (sliceGrid) {
        // Pre-slice & downscale directly into tiny per-frame canvases (huge RAM & FPS savings)
        const cw = nw / sliceGrid.cols;
        const ch = nh / sliceGrid.rows;
        const frames: HTMLCanvasElement[] = [];
        for (let r = 0; r < sliceGrid.rows; r++) {
          for (let c = 0; c < sliceGrid.cols; c++) {
            const fc = document.createElement('canvas');
            fc.width = sliceGrid.drawW;
            fc.height = sliceGrid.drawH;
            const fctx = fc.getContext('2d', { willReadFrequently: true });
            if (!fctx) continue;
            fctx.imageSmoothingEnabled = true;
            fctx.imageSmoothingQuality = 'high';
            fctx.drawImage(img, c * cw, r * ch, cw, ch, 0, 0, sliceGrid.drawW, sliceGrid.drawH);
            const imgData = fctx.getImageData(0, 0, sliceGrid.drawW, sliceGrid.drawH);
            const d = imgData.data;
            for (let i = 3; i < d.length; i += 4) {
              if (d[i] < minAlpha) d[i] = 0;
            }
            fctx.putImageData(imgData, 0, 0);
            frames.push(fc);
          }
        }
        entry.frames = frames;
        entry.ready = frames.length > 0;
        return;
      }

      const w = Math.max(1, Math.round(nw * downscale));
      const h = Math.max(1, Math.round(nh * downscale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const cctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!cctx) return;
      cctx.imageSmoothingEnabled = true;
      cctx.drawImage(img, 0, 0, nw, nh, 0, 0, w, h);
      const imageData = cctx.getImageData(0, 0, w, h);
      const d = imageData.data;
      // Remove faint semi-transparent haze around generated sprites
      for (let i = 3; i < d.length; i += 4) {
        if (d[i] < minAlpha) d[i] = 0;
      }
      cctx.putImageData(imageData, 0, 0);
      entry.canvas = canvas;
      entry.scale = downscale;
      entry.ready = true;
    } catch {
      // non-fatal during decode
    }
  };
  img.src = url;
  return entry;
}

// Per-source WeakMap cache of pre-filtered & pre-downscaled offscreen canvases so ctx.filter NEVER runs in the live render loop!
const BAKED_SPRITE_CACHE = new WeakMap<CanvasImageSource, Map<string, HTMLCanvasElement>>();
const MAX_BAKED_PER_SOURCE = 320;

function drawBakedSprite(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  filter = '',
  smooth = false
): void {
  const rdW = Math.max(1, Math.round(dw));
  const rdH = Math.max(1, Math.round(dh));
  const rdX = Math.round(dx);
  const rdY = Math.round(dy);

  // Fast path: unfiltered and already close to draw size
  if (!filter && sw <= rdW * 1.5 && sh <= rdH * 1.5) {
    ctx.imageSmoothingEnabled = smooth;
    ctx.drawImage(source, sx, sy, sw, sh, rdX, rdY, rdW, rdH);
    return;
  }

  let map = BAKED_SPRITE_CACHE.get(source);
  if (!map) {
    map = new Map<string, HTMLCanvasElement>();
    BAKED_SPRITE_CACHE.set(source, map);
  }

  const key = `${filter}|${sx},${sy},${sw},${sh}|${rdW}x${rdH}|${smooth ? 1 : 0}`;
  let baked = map.get(key);
  if (!baked) {
    if (map.size >= MAX_BAKED_PER_SOURCE) {
      map.clear();
    }
    baked = document.createElement('canvas');
    baked.width = rdW;
    baked.height = rdH;
    const bctx = baked.getContext('2d');
    if (bctx) {
      bctx.imageSmoothingEnabled = smooth;
      if (filter) bctx.filter = filter;
      bctx.drawImage(source, sx, sy, sw, sh, 0, 0, rdW, rdH);
      if (filter) bctx.filter = 'none';
    }
    map.set(key, baked);
  }

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baked, rdX, rdY);
}

function drawBakedWhole(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  filter = '',
  smooth = false
): void {
  drawBakedSprite(ctx, source, 0, 0, source.width, source.height, dx, dy, dw, dh, filter, smooth);
}

function getBcWarriorSheet(): CleanSheetEntry & { scale: number } {
  if (!BC_WARRIOR_CACHE) {
    BC_WARRIOR_CACHE = loadAlphaCleanedSheet(BC_WARRIOR_SHEET_URL, 95, 0.5);
  }
  return BC_WARRIOR_CACHE as CleanSheetEntry & { scale: number };
}

function getBcArcherSheet(): CleanSheetEntry & { scale: number } {
  if (!BC_ARCHER_CACHE) {
    BC_ARCHER_CACHE = loadAlphaCleanedSheet(BC_ARCHER_SHEET_URL, 95, 0.5);
  }
  return BC_ARCHER_CACHE as CleanSheetEntry & { scale: number };
}

const ELF_SOLDIER_NPC_SHEET_URL =
  '/assets/aistudio/file_000000009f809212bcc45991f57d636d_e69e8657.png';
let ELF_SOLDIER_NPC_CACHE: (CleanSheetEntry & { frames?: HTMLCanvasElement[] }) | null = null;

function getElfSoldierNpcSheet(): CleanSheetEntry & { frames?: HTMLCanvasElement[] } {
  if (!ELF_SOLDIER_NPC_CACHE) {
    // Pre-slice 4x2 grid straight into compact 38x50 canvases (~43px visible height, matching Hanzo/player scale)
    ELF_SOLDIER_NPC_CACHE = loadAlphaCleanedSheet(ELF_SOLDIER_NPC_SHEET_URL, 35, 1, {
      cols: 4,
      rows: 2,
      drawW: 38,
      drawH: 50,
    });
  }
  return ELF_SOLDIER_NPC_CACHE;
}

const DEVIAS_GUARD_SHEET_URL =
  '/assets/aistudio/file_00000000447c9212a4823a2be45f0307_f2a55d6d.png';
let DEVIAS_GUARD_CACHE: (CleanSheetEntry & { frames?: HTMLCanvasElement[] }) | null = null;

function getDeviasGuardSheet(): CleanSheetEntry & { frames?: HTMLCanvasElement[] } {
  if (!DEVIAS_GUARD_CACHE) {
    // Pre-slice 4x2 grid straight into tiny 68x91 canvases (zero runtime scaling!)
    DEVIAS_GUARD_CACHE = loadAlphaCleanedSheet(DEVIAS_GUARD_SHEET_URL, 35, 1, {
      cols: 4,
      rows: 2,
      drawW: 68,
      drawH: 91,
    });
  }
  return DEVIAS_GUARD_CACHE;
}

/** Triggers decoding and offscreen caching of all hero, skill, monster, and boss sprite sheets. */
export function warmAllSpriteCaches(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    getElfSheet();
    getDkSheet();
    getDwSheet();
    getDlSheet();
    getMgSheet();
    getPenetrationSheet();
    getIceArrowSheet();
    getTripleShootSheet();
    getInvasionSheet('white_wizard');
    getInvasionSheet('orc_sword');
    getInvasionSheet('orc_archer');
    getInvasionSheet('beetle_monster');
    getSpiderSheet();
    getYetiSheet();
    getDragonSheet();
    getGoblinSheet();
    getSkeletonSheet();
    getIceQueenSheet();
    getGhostSheet();
    getRabbitSheet();
    getCyclopsSheet();
    getLichSheet();
    getHoundSheet();
    getStatueSheet();
    getArchangelSheet();
    getBcWarriorSheet();
    getBcArcherSheet();
    getElfSoldierNpcSheet();
    getDeviasGuardSheet();
  } catch {
    // non-fatal during preload
  }
}

export function drawMonsterPixelSprite(
  ctx: CanvasRenderingContext2D,
  mob: MonsterEntity,
  time: number,
  isTarget: boolean
) {
  const bob = Math.sin(time * 0.006 + mob.x) * 1.5;
  const flash = mob.hitFlashUntil > time;
  const frozen = mob.frozenUntil > time;
  const poisoned = mob.poisonUntil > time;
  const burning = mob.burnUntil > time;

  ctx.save();
  ctx.translate(Math.round(mob.x), Math.round(mob.y));

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(-mob.size * 0.7, mob.size * 0.65, mob.size * 1.4, 5);

  if (mob.isInvasion) {
    const pulse = 0.4 + 0.28 * Math.sin(time * 0.01);
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, mob.size * 0.65, mob.size * 0.95, mob.size * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mob.isHardElite) {
    const pulse = 0.38 + 0.28 * Math.sin(time * 0.008);
    ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, mob.size * 0.65, mob.size * 0.9, mob.size * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const mainCol = flash ? '#ffffff' : frozen ? '#38bdf8' : mob.color;
  const accCol = flash ? '#ffffff' : mob.accentColor;
  const s = mob.size;

  if (mob.spriteKind === 'spider') {
    const spiderSheet = getSpiderSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (spiderSheet.ready) {
      let rowIdx = 0;
      let frameIdx = 0;
      let flipX = 1;
      let alpha = 1;

      if (isDead) {
        rowIdx = 5;
        const frames = spiderSheet.rows[rowIdx];
        const progress = Math.min(1, deadElapsed / 820);
        frameIdx = Math.min(frames.length - 1, Math.floor(progress * frames.length));
        if (deadElapsed > 820) {
          alpha = Math.max(0, 1 - (deadElapsed - 820) / 330);
        }
        flipX = Math.cos(mob.facing || 0) > 0 ? -1 : 1;
      } else {
        const speed = Math.hypot(mob.vx, mob.vy);
        const isMoving = speed > 4;
        const dirAngle = isMoving ? Math.atan2(mob.vy, mob.vx) : mob.facing || 0;
        const dx = Math.cos(dirAngle);
        const dy = Math.sin(dirAngle);

        if (dy > 0 && Math.abs(dx) < Math.abs(dy) * 0.48) {
          rowIdx = 0; // south/front
          flipX = 1;
        } else if (dy < 0 && Math.abs(dx) < Math.abs(dy) * 0.48) {
          rowIdx = 4; // north/back
          flipX = 1;
        } else if (Math.abs(dy) < Math.abs(dx) * 0.48) {
          rowIdx = 1; // west side (flip for east)
          flipX = dx > 0 ? -1 : 1;
        } else if (dy > 0) {
          rowIdx = 2; // front-diagonal
          flipX = dx > 0 ? -1 : 1;
        } else {
          rowIdx = 3; // back-diagonal
          flipX = dx < 0 ? -1 : 1;
        }

        const frames = spiderSheet.rows[rowIdx];
        if (isMoving) {
          frameIdx = Math.floor(time / 85 + (mob.homeX || 0) * 0.05) % frames.length;
        } else {
          frameIdx = Math.floor(time / 240 + (mob.homeX || 0) * 0.05) % frames.length;
        }
      }

      const fr = spiderSheet.rows[rowIdx][frameIdx];
      if (fr) {
        // Scale spider crisply around ~44px wide while preserving native aspect ratio
        const baseScale = Math.max(0.24, Math.min(0.36, (s * 2.55) / 150));
        const drawW = Math.round(fr.w * baseScale);
        const drawH = Math.round(fr.h * baseScale);
        const footY = Math.round(mob.size * 0.65 + 4);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.scale(flipX, 1);
        let spFilter = '';
        if (!isDead && flash) {
          spFilter = 'brightness(2.3) contrast(1.1)';
        } else if (!isDead && frozen) {
          spFilter = 'sepia(1) hue-rotate(170deg) saturate(3) brightness(1.15)';
        }
        drawBakedWhole(ctx, fr.canvas, -Math.round(drawW * 0.5), footY - drawH, drawW, drawH, spFilter, false);
        ctx.restore();
      }
    } else {
      // Fallback while sprite sheet finishes decoding
      px(ctx, -8, -5 + bob, 16, 10, mainCol);
      px(ctx, -14, -7 + bob, 5, 3, mainCol);
      px(ctx, 9, -7 + bob, 5, 3, mainCol);
      px(ctx, -14, 2 + bob, 5, 3, mainCol);
      px(ctx, 9, 2 + bob, 5, 3, mainCol);
      px(ctx, -4, -3 + bob, 3, 3, accCol);
      px(ctx, 2, -3 + bob, 3, 3, accCol);
    }
  } else if (mob.spriteKind === 'yeti' && mob.templateId !== 'forest_monster') {
    const yetiSheet = getYetiSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (yetiSheet.ready && yetiSheet.img) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 640;
      const hurtElapsed = mob.hitFlashUntil > 0 ? time - (mob.hitFlashUntil - 130) : 9999;
      const isHurt = !isDead && !isAttacking && hurtElapsed >= 0 && hurtElapsed < 220;
      const isMoving = !isDead && Math.hypot(mob.vx, mob.vy) > 4;

      let frame: readonly [number, number] = YETI_IDLE_FRAMES[0];
      let alpha = 1;

      if (isDead) {
        const progress = Math.min(1, deadElapsed / 860);
        const idx = Math.min(
          YETI_DEATH_FRAMES.length - 1,
          Math.floor(progress * YETI_DEATH_FRAMES.length)
        );
        frame = YETI_DEATH_FRAMES[idx];
        if (deadElapsed > 860) {
          alpha = Math.max(0, 1 - (deadElapsed - 860) / 340);
        }
      } else if (isHurt) {
        frame = hurtElapsed < 110 ? YETI_HURT_FRAMES[0] : YETI_HURT_FRAMES[1];
      } else if (isAttacking) {
        const idx = Math.min(
          YETI_ATTACK_FRAMES.length - 1,
          Math.floor((atkElapsed / 640) * YETI_ATTACK_FRAMES.length)
        );
        frame = YETI_ATTACK_FRAMES[idx];
      } else if (isMoving) {
        const idx = Math.floor(time / 110 + (mob.homeX || 0) * 0.04) % YETI_WALK_FRAMES.length;
        frame = YETI_WALK_FRAMES[idx];
      } else {
        const idx = Math.floor(time / 165 + (mob.homeX || 0) * 0.04) % YETI_IDLE_FRAMES.length;
        frame = YETI_IDLE_FRAMES[idx];
      }

      const [rowIdx, colIdx] = frame;
      // Crisp 2x pixel scale (58x60 for standard yeti, slightly larger for elite/invasion)
      const pixelScale = mob.isElite || mob.templateId === 'elite_yeti' || mob.isInvasion ? 2.18 : 1.92;
      const drawW = Math.round(YETI_CELL_W * pixelScale);
      const drawH = Math.round(YETI_CELL_H * pixelScale);
      const footY = Math.round(mob.size * 0.65 + 7);
      // Attack frames lunge right natively, so flip horizontally when facing left
      const flipX = Math.cos(mob.facing || 0) < 0 ? -1 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.scale(flipX, 1);
      ctx.imageSmoothingEnabled = false;
      let yetiFilter = '';
      if (!isDead && mob.isInvasion && !isHurt) {
        yetiFilter = 'sepia(0.95) hue-rotate(8deg) saturate(3.2) brightness(1.05)';
      } else if (!isDead && frozen && !isHurt) {
        yetiFilter = 'hue-rotate(15deg) saturate(1.8) brightness(1.12)';
      } else if (!isDead && mob.templateId === 'elite_yeti' && !isHurt) {
        yetiFilter = 'hue-rotate(18deg) contrast(1.08) brightness(0.98)';
      }
      drawBakedSprite(
        ctx,
        yetiSheet.img,
        colIdx * YETI_CELL_W,
        rowIdx * YETI_CELL_H,
        YETI_CELL_W,
        YETI_CELL_H,
        -Math.round(drawW * 0.5),
        footY - drawH,
        drawW,
        drawH,
        yetiFilter,
        false
      );
      ctx.restore();
    } else {
      // Crisp fallback while PNG loads
      px(ctx, -s * 0.55, -s * 0.65 + bob, s * 1.1, s * 1.25, mainCol);
      px(ctx, -5, -s * 0.35 + bob, 3, 3, accCol);
      px(ctx, 2, -s * 0.35 + bob, 3, 3, accCol);
    }
  } else if (mob.spriteKind === 'larva') {
    // Segmented glowing Dungeon Larva
    const wiggle = Math.sin(time * 0.01 + mob.x) * 2;
    px(ctx, -11, -3 + bob, 7, 7, mainCol);
    px(ctx, -5, -5 + bob + wiggle * 0.5, 8, 9, mainCol);
    px(ctx, 2, -6 + bob - wiggle * 0.5, 9, 9, mainCol);
    px(ctx, -3, -3 + bob, 4, 3, accCol);
    px(ctx, 5, -4 + bob, 3, 3, '#fde047');
    px(ctx, 8, -2 + bob, 2, 2, '#ef4444');
  } else if (mob.spriteKind === 'cyclops') {
    const cyclopsSheet = getCyclopsSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (cyclopsSheet.ready && cyclopsSheet.canvas) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 720;
      const isHurt = !isDead && !isAttacking && flash;
      const isMoving = !isDead && Math.hypot(mob.vx, mob.vy) > 4;

      let rect: readonly [number, number, number, number] = CYCLOPS_RECTS.idle;
      let alpha = 1;
      let rockProgress = -1;
      let bounceY = 0;

      if (isDead) {
        // Dramatic roar recoil then drop/collapse & fade
        if (deadElapsed < 320) {
          rect = CYCLOPS_RECTS.roar;
          bounceY = -Math.sin((deadElapsed / 320) * Math.PI) * 5;
        } else {
          rect = CYCLOPS_RECTS.attack[3];
          bounceY = Math.min(8, (deadElapsed - 320) * 0.03);
        }
        if (deadElapsed > 650) {
          alpha = Math.max(0, 1 - (deadElapsed - 650) / 450);
        }
      } else if (isHurt) {
        rect = CYCLOPS_RECTS.roar;
      } else if (isAttacking) {
        const p = Math.min(0.999, atkElapsed / 720);
        if (p < 0.22) {
          rect = CYCLOPS_RECTS.attack[0];
        } else if (p < 0.44) {
          rect = CYCLOPS_RECTS.attack[1];
        } else if (p < 0.68) {
          rect = CYCLOPS_RECTS.attack[2];
        } else {
          rect = CYCLOPS_RECTS.attack[3];
          rockProgress = (p - 0.68) / 0.32;
        }
      } else if (isMoving) {
        const walkIdx = Math.floor(time / 120 + (mob.homeX || 0) * 0.05) % CYCLOPS_RECTS.walk.length;
        rect = CYCLOPS_RECTS.walk[walkIdx];
        bounceY = walkIdx === 1 ? -2 : 0;
      } else {
        // Subtle breathing crouch with occasional threatening roar
        const idlePhase = Math.floor(time / 420 + (mob.homeX || 0) * 0.07) % 8;
        rect = idlePhase === 5 ? CYCLOPS_RECTS.frontRoar : CYCLOPS_RECTS.idle;
        bounceY = idlePhase % 2 === 0 ? 0 : -1;
      }

      const [sx, sy, sw, sh] = rect;
      const scale = mob.isInvasion ? 0.4 : 0.35;
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);
      const footY = Math.round(mob.size * 0.65 + 7 + bounceY);
      // Native sprite faces LEFT; flip horizontally when facing RIGHT
      const flipX = Math.cos(mob.facing || 0) > 0 ? -1 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.scale(flipX, 1);
      let cycFilter = '';
      if (!isDead && isHurt) {
        cycFilter = 'brightness(2.2) contrast(1.1)';
      } else if (!isDead && frozen) {
        cycFilter = 'sepia(0.85) hue-rotate(175deg) saturate(3) brightness(1.25)';
      } else if (!isDead && poisoned) {
        cycFilter = 'sepia(0.75) hue-rotate(70deg) saturate(2.5) brightness(1.05)';
      } else if (!isDead && burning) {
        cycFilter = 'sepia(0.85) hue-rotate(-18deg) saturate(3.2) brightness(1.12)';
      } else if (!isDead && mob.isInvasion) {
        cycFilter = 'sepia(0.82) hue-rotate(12deg) saturate(2.9) brightness(1.16)';
      } else if (!isDead && mob.color === '#a855f7') {
        cycFilter = 'hue-rotate(245deg) saturate(1.5) brightness(1.05)';
      } else if (!isDead && mob.color === '#38bdf8') {
        cycFilter = 'hue-rotate(170deg) saturate(1.6) brightness(1.08)';
      }

      drawBakedSprite(
        ctx,
        cyclopsSheet.canvas,
        sx,
        sy,
        sw,
        sh,
        -Math.round(drawW * 0.5),
        footY - drawH,
        drawW,
        drawH,
        cycFilter,
        false
      );

      // Flying boulder during the throw release frame
      if (rockProgress >= 0) {
        const [bx, by, bw, bh] = CYCLOPS_RECTS.boulder;
        const rSizeW = Math.round(bw * scale * 0.9);
        const rSizeH = Math.round(bh * scale * 0.9);
        const rx = -Math.round(drawW * 0.42 + rockProgress * 34);
        const ry = footY - Math.round(drawH * 0.55) - Math.round(Math.sin(rockProgress * Math.PI) * 14);
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(-rockProgress * Math.PI * 1.6);
        drawBakedSprite(
          ctx,
          cyclopsSheet.canvas,
          bx,
          by,
          bw,
          bh,
          -Math.round(rSizeW * 0.5),
          -Math.round(rSizeH * 0.5),
          rSizeW,
          rSizeH,
          cycFilter,
          false
        );
        ctx.restore();
      }

      ctx.restore();
    } else {
      // Fallback while PNG decodes
      px(ctx, -s * 0.65, -s * 0.72 + bob, s * 1.3, s * 1.35, mainCol);
      px(ctx, -s * 0.38, -s * 0.92 + bob, s * 0.76, s * 0.35, mainCol);
      px(ctx, -3, -s * 0.72 + bob, 6, 5, '#f8fafc');
      px(ctx, -1, -s * 0.68 + bob, 3, 3, '#ef4444');
      px(ctx, s * 0.55, -s * 0.45 + bob, 6, 15, '#78350f');
      px(ctx, s * 0.5, -s * 0.55 + bob, 8, 6, accCol);
    }
  } else if (mob.spriteKind === 'ghost') {
    const ghostSheet = getGhostSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (ghostSheet.ready && ghostSheet.img) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 760;
      const isHurt = !isDead && !isAttacking && flash;
      const isMoving = !isDead && Math.hypot(mob.vx, mob.vy) > 4;

      let rect: readonly [number, number, number, number];
      let alpha = 1;
      let floatY = Math.sin(time * 0.006 + mob.x * 0.05) * 2.5;

      if (isDead) {
        const progress = Math.min(1, deadElapsed / 850);
        const idx = Math.min(
          GHOST_RECTS.death.length - 1,
          Math.floor(progress * GHOST_RECTS.death.length)
        );
        rect = GHOST_RECTS.death[idx];
        floatY = 0;
        if (deadElapsed > 850) {
          alpha = Math.max(0, 1 - (deadElapsed - 850) / 300);
        }
      } else if (isHurt) {
        rect = GHOST_RECTS.hurt;
        floatY = 0;
      } else if (isAttacking) {
        const idx = Math.min(
          GHOST_RECTS.attack.length - 1,
          Math.floor((atkElapsed / 760) * GHOST_RECTS.attack.length)
        );
        rect = GHOST_RECTS.attack[idx];
        floatY *= 0.4;
      } else if (isMoving) {
        rect = GHOST_RECTS.walk[Math.floor(time / 105 + (mob.homeX || 0) * 0.05) % GHOST_RECTS.walk.length];
      } else {
        rect = GHOST_RECTS.idle[Math.floor(time / 145 + (mob.homeX || 0) * 0.05) % GHOST_RECTS.idle.length];
      }

      const [sx, sy, sw, sh] = rect;
      const scale = mob.isInvasion ? 0.7 : 0.62;
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);
      const footY = Math.round(mob.size * 0.65 + 6 + floatY);
      // Native sprite faces LEFT; flip horizontally when facing RIGHT
      const flipX = Math.cos(mob.facing || 0) > 0 ? -1 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.scale(flipX, 1);
      let ghFilter = '';
      if (!isDead && isHurt) {
        ghFilter = 'brightness(2.2) contrast(1.1)';
      } else if (!isDead && frozen) {
        ghFilter = 'sepia(0.8) hue-rotate(175deg) saturate(3.2) brightness(1.3)';
      } else if (!isDead && mob.isInvasion) {
        ghFilter = 'sepia(0.9) hue-rotate(14deg) saturate(3.2) brightness(1.4)';
      } else if (!isDead && mob.templateId?.includes('poison')) {
        ghFilter = 'hue-rotate(95deg) saturate(2.5) brightness(1.15)';
      } else if (!isDead && mob.templateId?.includes('shadow')) {
        ghFilter = 'hue-rotate(250deg) saturate(2.1) brightness(1.08)';
      }
      drawBakedSprite(
        ctx,
        ghostSheet.img,
        sx,
        sy,
        sw,
        sh,
        -Math.round(drawW * 0.5),
        footY - drawH,
        drawW,
        drawH,
        ghFilter,
        false
      );
      ctx.restore();
    } else {
      // Fallback while PNG loads
      const floatY = Math.sin(time * 0.008 + mob.x) * 3.5;
      ctx.save();
      ctx.globalAlpha = flash ? 1 : 0.82;
      px(ctx, -s * 0.5, -s * 0.8 + floatY, s, s * 1.15, mainCol);
      px(ctx, -5, -s * 0.45 + floatY, 3, 4, accCol);
      px(ctx, 2, -s * 0.45 + floatY, 3, 4, accCol);
      ctx.restore();
    }
  } else if (mob.spriteKind === 'skeleton') {
    const skelSheet = getSkeletonSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (skelSheet.ready) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 580;
      const hurtElapsed = mob.hitFlashUntil > 0 ? time - (mob.hitFlashUntil - 130) : 9999;
      const isHurt = !isDead && !isAttacking && hurtElapsed >= 0 && hurtElapsed < 240;
      const isMoving = !isDead && Math.hypot(mob.vx, mob.vy) > 4;

      let fr: SkeletonFrame | undefined;
      let alpha = 1;

      if (isDead) {
        const progress = Math.min(1, deadElapsed / 1050);
        const idx = Math.min(
          skelSheet.death.length - 1,
          Math.floor(progress * skelSheet.death.length)
        );
        fr = skelSheet.death[idx];
        if (deadElapsed > 1050) {
          alpha = Math.max(0, 1 - (deadElapsed - 1050) / 350);
        }
      } else if (isHurt && skelSheet.hurt.length > 0) {
        const idx = Math.min(
          skelSheet.hurt.length - 1,
          Math.floor((hurtElapsed / 240) * skelSheet.hurt.length)
        );
        fr = skelSheet.hurt[idx];
      } else if (isAttacking) {
        const idx = Math.min(
          skelSheet.attack.length - 1,
          Math.floor((atkElapsed / 580) * skelSheet.attack.length)
        );
        fr = skelSheet.attack[idx];
      } else if (isMoving) {
        fr = skelSheet.walk[Math.floor(time / 105 + (mob.homeX || 0) * 0.05) % skelSheet.walk.length];
      } else {
        fr = skelSheet.idle[Math.floor(time / 200 + (mob.homeX || 0) * 0.05) % skelSheet.idle.length];
      }

      if (fr) {
        const isChief = mob.templateId === 'chief_skeleton' || mob.size >= 20;
        const isBlood = Boolean(mob.bcPhase);
        const isDevias = mob.templateId === 'assassin_ice';
        const isArcher = mob.templateId === 'skeleton_archer';

        const scale = isChief ? 0.68 : 0.6;
        const drawW = Math.round(fr.w * scale);
        const drawH = Math.round(fr.h * scale);
        const footY = Math.round(mob.size * 0.65 + 6);
        // Native sprites face right; flip horizontally when facing left
        const flipX = Math.cos(mob.facing || 0) < 0 ? -1 : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.scale(flipX, 1);
        let skFilter = '';
        if (!isDead && flash) {
          skFilter = 'brightness(2.3) contrast(1.1)';
        } else if (!isDead && frozen) {
          skFilter = 'sepia(0.6) hue-rotate(175deg) saturate(3.2) brightness(1.18)';
        } else if (isBlood) {
          skFilter = 'sepia(0.9) hue-rotate(-38deg) saturate(3.4) brightness(0.95)';
        } else if (isDevias) {
          skFilter = 'sepia(0.55) hue-rotate(175deg) saturate(2.8) brightness(1.12)';
        } else if (isArcher) {
          skFilter = 'sepia(0.65) hue-rotate(235deg) saturate(2.4) brightness(1.05)';
        } else if (isChief) {
          skFilter = 'sepia(0.85) hue-rotate(10deg) saturate(2.6) brightness(1.05)';
        }
        drawBakedWhole(ctx, fr.canvas, -Math.round(drawW * 0.5), footY - drawH, drawW, drawH, skFilter, false);
        ctx.restore();
      }
    } else {
      // Fallback while PNG decodes
      px(ctx, -6, -s * 0.9 + bob, 12, 9, mainCol);
      px(ctx, -4, -s * 0.65 + bob, 3, 3, '#09090d');
      px(ctx, 1, -s * 0.65 + bob, 3, 3, '#09090d');
      px(ctx, -5, -s * 0.35 + bob, 10, 9, mainCol);
      px(ctx, -4, s * 0.15 + bob, 3, 7, mainCol);
      px(ctx, 1, s * 0.15 + bob, 3, 7, mainCol);
      px(ctx, s * 0.42, -s * 0.35 + bob, 5, 13, accCol);
    }
  } else if (mob.spriteKind === 'dragon') {
    const dragonSheet = getDragonSheet();
    if (dragonSheet.ready) {
      const speed = Math.hypot(mob.vx, mob.vy);
      const isMoving = speed > 4;
      const isRunning = speed > 62;
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 760;

      const angle = isMoving ? Math.atan2(mob.vy, mob.vx) : mob.facing || 0;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      // Row direction order: 0=SW, 1=NW, 2=NE, 3=SE
      let dirIdx = 0;
      if (dx <= 0 && dy >= 0) dirIdx = 0;
      else if (dx <= 0 && dy < 0) dirIdx = 1;
      else if (dx > 0 && dy < 0) dirIdx = 2;
      else dirIdx = 3;

      let fr: DragonFrame | undefined;
      if (isAttacking) {
        const frames = dragonSheet.attack[dirIdx];
        const idx = Math.min(frames.length - 1, Math.floor((atkElapsed / 760) * frames.length));
        fr = frames[idx];
      } else if (isRunning && dragonSheet.run[dirIdx].length > 0) {
        const frames = dragonSheet.run[dirIdx];
        fr = frames[Math.floor(time / 85 + (mob.homeX || 0) * 0.05) % frames.length];
      } else if (isMoving) {
        const frames = dragonSheet.walk[dirIdx];
        fr = frames[Math.floor(time / 130 + (mob.homeX || 0) * 0.05) % frames.length];
      } else {
        const frames = dragonSheet.idle[dirIdx];
        fr = frames[Math.floor(time / 220 + (mob.homeX || 0) * 0.05) % frames.length];
      }

      if (fr) {
        const isGolden = Boolean(mob.isBoss || mob.isInvasion || mob.templateId === 'golden_dragon');
        const pixelScale = mob.isBoss ? 2.15 : isGolden ? 1.8 : 1.55;
        const drawW = Math.round(fr.w * pixelScale);
        const drawH = Math.round(fr.h * pixelScale);
        const footY = Math.round(mob.size * 0.65 + 6);

        ctx.save();
        let drFilter = '';
        if (flash) {
          drFilter = 'brightness(2.3) contrast(1.1)';
        } else if (frozen) {
          drFilter = 'sepia(1) hue-rotate(170deg) saturate(3) brightness(1.15)';
        } else if (isGolden) {
          drFilter = 'sepia(0.85) hue-rotate(12deg) saturate(3.2) brightness(1.12)';
        }
        drawBakedWhole(ctx, fr.canvas, -Math.round(drawW * 0.5), footY - drawH, drawW, drawH, drFilter, false);
        ctx.restore();
      }
    } else {
      // Fallback while sprite sheet loads
      px(ctx, -9, -7 + bob, 18, 12, mainCol);
      px(ctx, -16, -12 + bob, 8, 6, accCol);
      px(ctx, 8, -12 + bob, 8, 6, accCol);
      px(ctx, 4, -10 + bob, 6, 6, mainCol);
      px(ctx, 7, -8 + bob, 2, 2, '#ef4444');
    }
  } else if (mob.spriteKind === 'gate') {
    // Tall gothic iron portcullis spanning the HD Blood Castle bridge archway
    px(ctx, -18, -108, 36, 216, '#27171c');
    px(ctx, -14, -104, 28, 208, '#451a1a');
    for (let gx = -12; gx <= 10; gx += 6) {
      px(ctx, gx, -104, 3, 208, '#7f1d1d');
      px(ctx, gx + 1, -104, 1, 208, '#a8a29e');
    }
    for (let gy = -92; gy <= 88; gy += 28) {
      px(ctx, -16, gy, 32, 5, '#57534e');
      px(ctx, -14, gy + 1, 28, 2, accCol);
    }
    px(ctx, -20, -110, 40, 8, '#44403c');
    px(ctx, -20, 102, 40, 8, '#44403c');
  } else if (mob.spriteKind === 'statue') {
    const statueSheet = getStatueSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;
    const hpRatio = Math.max(0, Math.min(1, mob.hp / Math.max(1, mob.maxHp)));

    // Radiant celeste crystal aura (dims as the statue breaks)
    const auraStrength = isDead ? Math.max(0, 0.2 - deadElapsed / 5000) : 0.14 + hpRatio * 0.2;
    if (auraStrength > 0.01) {
      ctx.save();
      ctx.globalAlpha = auraStrength + Math.sin(time * 0.006) * 0.05;
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.ellipse(0, -18 + (1 - hpRatio) * 18, 34, 46 * (0.45 + hpRatio * 0.55), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (statueSheet.ready && statueSheet.canvas) {
      let rect: readonly [number, number, number, number] = STATUE_RECTS.front;
      let scale = 1.15;
      let alpha = 1;
      let showCracks = false;

      if (isDead) {
        scale = 0.92;
        if (deadElapsed < 480) {
          rect = STATUE_RECTS.pile1;
        } else if (deadElapsed < 1020) {
          rect = STATUE_RECTS.pile2;
        } else {
          rect = STATUE_RECTS.pile3;
          alpha = Math.max(0, 1 - (deadElapsed - 1020) / 700);
        }
      } else if (hpRatio > 0.72) {
        rect = STATUE_RECTS.front;
        scale = 1.15;
      } else if (hpRatio > 0.52) {
        rect = STATUE_RECTS.front;
        scale = 1.15;
        showCracks = true;
      } else if (hpRatio > 0.36) {
        rect = STATUE_RECTS.shatter;
        scale = 1.06;
      } else if (hpRatio > 0.22) {
        rect = STATUE_RECTS.rubble1;
        scale = 0.98;
      } else if (hpRatio > 0.1) {
        rect = STATUE_RECTS.rubble2;
        scale = 0.95;
      } else {
        rect = STATUE_RECTS.rubble3;
        scale = 0.92;
      }

      const [sx, sy, sw, sh] = rect;
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);
      const footY = 24;
      const shakeX = !isDead && flash ? Math.round(Math.sin(time * 0.14) * 2.5) : 0;

      ctx.save();
      ctx.globalAlpha = alpha;
      drawBakedSprite(
        ctx,
        statueSheet.canvas,
        sx,
        sy,
        sw,
        sh,
        Math.round(-drawW * 0.5 + shakeX),
        footY - drawH,
        drawW,
        drawH,
        !isDead && flash ? 'brightness(1.9) contrast(1.1)' : '',
        false
      );

      // Crisp crystalline hairline cracks when damaged but still standing
      if (showCracks && !isDead) {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8 + shakeX, footY - 82);
        ctx.lineTo(1 + shakeX, footY - 62);
        ctx.lineTo(-5 + shakeX, footY - 46);
        ctx.lineTo(6 + shakeX, footY - 26);
        ctx.moveTo(1 + shakeX, footY - 62);
        ctx.lineTo(12 + shakeX, footY - 52);
        ctx.moveTo(-5 + shakeX, footY - 46);
        ctx.lineTo(-14 + shakeX, footY - 34);
        ctx.stroke();
      }

      // Shimmering crystal glint sparkles while intact/standing
      if (!isDead && hpRatio > 0.22) {
        const sp = time * 0.0045;
        const sparkleCount = hpRatio > 0.52 ? 3 : 2;
        for (let k = 0; k < sparkleCount; k++) {
          const ph = sp + k * 2.1;
          const glint = Math.max(0, Math.sin(ph * 1.9));
          if (glint < 0.25) continue;
          const gx = Math.round(Math.cos(ph) * (drawW * 0.42));
          const gy = Math.round(footY - drawH * (0.28 + ((k * 0.27) % 0.62)));
          ctx.fillStyle = `rgba(224, 242, 254, ${glint.toFixed(2)})`;
          ctx.fillRect(gx - 1, gy, 3, 1);
          ctx.fillRect(gx, gy - 1, 1, 3);
        }
      }

      ctx.restore();
    } else {
      // Fallback while PNG decodes
      const glow = Math.sin(time * 0.008) * 3;
      px(ctx, -18, 12, 36, 12, '#334155');
      px(ctx, -15, 8, 30, 6, '#64748b');
      px(ctx, -14, -30 + glow, 28, 42, '#0284c7');
      px(ctx, -10, -38 + glow, 20, 32, '#38bdf8');
      px(ctx, -5, -32 + glow, 10, 20, '#e0f2fe');
    }
  } else if (mob.spriteKind === 'white_wizard') {
    const sheet = getInvasionSheet('white_wizard');
    const atkElapsed = time - mob.lastAttackAt;
    const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 620;
    const isMoving = Math.hypot(mob.vx, mob.vy) > 4;

    let frameIdx = 0;
    if (isAttacking) {
      frameIdx = atkElapsed < 180 ? 5 : atkElapsed < 360 ? 6 : 7;
    } else if (isMoving) {
      frameIdx = Math.floor(time / 180) % 4;
    } else {
      const idleSeq = [0, 1, 2, 4];
      frameIdx = idleSeq[Math.floor(time / 340) % idleSeq.length];
    }

    const dir = Math.cos(mob.facing || 0) < 0 ? -1 : 1;
    // Arcane Boss aura beneath feet
    const auraPulse = 0.35 + 0.25 * Math.sin(time * 0.008);
    ctx.save();
    ctx.strokeStyle = `rgba(168, 85, 247, ${auraPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 18, 22, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (sheet.ready && sheet.frames[frameIdx]) {
      const fr = sheet.frames[frameIdx];
      const crop = sheet.crops[frameIdx];
      const targetH = frameIdx === 4 ? 70 : 60;
      const scale = targetH / crop.h;
      const drawW = Math.round(crop.w * scale);
      const drawH = Math.round(crop.h * scale);
      const anchorX = Math.round(drawW * (crop.anchorXRatio ?? 0.5));
      ctx.scale(dir, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fr, -anchorX, 22 - drawH + bob * 0.4, drawW, drawH);
      if (flash) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-16, 22 - drawH, 32, drawH);
      }
    } else {
      // Fallback pixel White Wizard while sprite loads
      px(ctx, -10, -24 + bob, 20, 38, '#e2e8f0');
      px(ctx, -7, -30 + bob, 14, 10, '#f8fafc');
      px(ctx, -4, -26 + bob, 2, 2, '#a855f7');
      px(ctx, 2, -26 + bob, 2, 2, '#a855f7');
      px(ctx, 10, -14 + bob, 6, 6, '#c084fc');
    }
    ctx.restore();
  } else if (mob.spriteKind === 'ice_queen') {
    const iqSheet = getIceQueenSheet();
    const isDead = mob.hp <= 0;
    const atkElapsed = time - mob.lastAttackAt;
    const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 660;
    const skillElapsed = mob.lastSkillAt ? time - mob.lastSkillAt : 99999;
    const isCastingSkill = !isDead && skillElapsed >= 0 && skillElapsed < 920;
    const isHurt = !isDead && !isAttacking && !isCastingSkill && flash;
    const isMoving = !isDead && Math.hypot(mob.vx, mob.vy) > 4;

    // Native sprite faces LEFT; flip horizontally when facing RIGHT
    const flipX = Math.cos(mob.facing || 0) > 0 ? -1 : 1;

    ctx.save();
    // Frost boss aura beneath feet
    if (!isDead) {
      const auraPulse = 0.4 + 0.25 * Math.sin(time * 0.007);
      ctx.strokeStyle = `rgba(56, 189, 248, ${auraPulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 18, 28, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(125, 211, 252, ${auraPulse * 0.24})`;
      ctx.fill();
    } else if (mob.deadAt) {
      const deadAge = time - mob.deadAt;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, deadAge - 1350) / 1050);
    }

    if (iqSheet.ready && iqSheet.img) {
      let rect: readonly [number, number, number, number];
      let glideY = 0;

      if (isDead || isHurt) {
        rect = ICE_QUEEN_RECTS.hurt;
        if (isDead) glideY = 4;
      } else if (isAttacking || isCastingSkill) {
        rect = ICE_QUEEN_RECTS.attack;
      } else {
        const idleSeq = ICE_QUEEN_RECTS.idle;
        const speedMs = isMoving ? 115 : 190;
        rect = idleSeq[Math.floor(time / speedMs) % idleSeq.length];
        glideY = isMoving ? Math.sin(time * 0.009) * 2.5 - 2 : bob * 0.45;
      }

      const [sx, sy, sw, sh] = rect;
      const targetH = isCastingSkill ? 82 : 76;
      const scale = targetH / sh;
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);

      ctx.save();
      ctx.scale(flipX, 1);
      const iqFilter = isHurt
        ? 'brightness(1.9) contrast(1.1)'
        : isDead
          ? 'saturate(0.45) brightness(0.88)'
          : '';
      drawBakedSprite(
        ctx,
        iqSheet.img,
        sx,
        sy,
        sw,
        sh,
        -Math.round(drawW * 0.55),
        Math.round(22 + glideY - drawH),
        drawW,
        drawH,
        iqFilter,
        false
      );

      // Sweeping crystalline ice spikes blast during attacks & boss skills
      const showSpikes =
        (isAttacking && atkElapsed >= 160 && atkElapsed < 650) ||
        (isCastingSkill && skillElapsed >= 160 && skillElapsed < 880);
      if (showSpikes) {
        const [bx, by, bw, bh] = ICE_QUEEN_RECTS.spikes;
        const t = isCastingSkill ? (skillElapsed - 160) / 720 : (atkElapsed - 160) / 490;
        const spikeAlpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : Math.min(1, t * 4);
        const spikeScale = isCastingSkill ? 0.72 : 0.54;
        const spW = Math.round(bw * spikeScale);
        const spH = Math.round(bh * spikeScale);
        ctx.globalAlpha = spikeAlpha;
        ctx.drawImage(
          iqSheet.img,
          bx,
          by,
          bw,
          bh,
          Math.round(-drawW * 0.55 - spW * 0.58 - t * 14),
          Math.round(22 - spH),
          spW,
          spH
        );
      }
      ctx.restore();
    } else {
      // Crisp fallback while PNG loads
      px(ctx, -10, -24 + bob, 20, 38, '#38bdf8');
      px(ctx, -6, -32 + bob, 12, 10, '#e0f2fe');
      px(ctx, 10, -26 + bob, 4, 42, '#bae6fd');
    }
    ctx.restore();
  } else if (mob.spriteKind === 'orc_sword') {
    if (mob.bcPhase) {
      const bcSheet = getBcWarriorSheet();
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 580;
      const isMoving = Math.hypot(mob.vx, mob.vy) > 4;
      const flipX = Math.cos(mob.facing || 0) < 0 ? -1 : 1;

      if (bcSheet.ready && bcSheet.canvas) {
        let rect: readonly [number, number, number, number];
        if (isAttacking) {
          const idx = Math.min(
            BC_WARRIOR_RECTS.attack.length - 1,
            Math.floor((atkElapsed / 580) * BC_WARRIOR_RECTS.attack.length)
          );
          rect = BC_WARRIOR_RECTS.attack[idx];
        } else if (isMoving) {
          rect =
            BC_WARRIOR_RECTS.walk[
              Math.floor(time / 105 + (mob.homeX || 0) * 0.04) % BC_WARRIOR_RECTS.walk.length
            ];
        } else {
          rect =
            BC_WARRIOR_RECTS.idle[
              Math.floor(time / 190 + (mob.homeX || 0) * 0.04) % BC_WARRIOR_RECTS.idle.length
            ];
        }
        const [sx, sy, sw, sh] = rect;
        const targetH = mob.size >= 21 ? 56 : isAttacking ? 54 : 50;
        const scale = targetH / Math.max(1, sh);
        const drawW = Math.round(sw * scale);
        const drawH = Math.round(sh * scale);

        ctx.save();
        ctx.scale(flipX, 1);
        let bwFilter = '';
        if (flash) {
          bwFilter = 'brightness(2.1) contrast(1.1)';
        } else if (frozen) {
          bwFilter = 'sepia(0.85) hue-rotate(175deg) saturate(3) brightness(1.22)';
        } else if (poisoned) {
          bwFilter = 'sepia(0.75) hue-rotate(70deg) saturate(2.4) brightness(1.08)';
        } else if (burning) {
          bwFilter = 'sepia(0.88) hue-rotate(-18deg) saturate(3.2) brightness(1.12)';
        }
        const bs = bcSheet.scale;
        drawBakedSprite(
          ctx,
          bcSheet.canvas,
          sx * bs,
          sy * bs,
          sw * bs,
          sh * bs,
          -Math.round(drawW * 0.45),
          19 - drawH,
          drawW,
          drawH,
          bwFilter,
          true
        );
        ctx.restore();
      } else {
        px(ctx, -11, -18 + bob, 22, 28, '#ca8a04');
        px(ctx, -15, -14 + bob, 4, 18, '#fef08a');
        px(ctx, 10, -10 + bob, 6, 14, '#713f12');
      }
    } else {
      const sheet = getInvasionSheet('orc_sword');
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 500;
      const isMoving = Math.hypot(mob.vx, mob.vy) > 4;

      let frameIdx = 0;
      if (isAttacking) {
        frameIdx = atkElapsed < 290 ? 2 : 3;
      } else if (isMoving) {
        frameIdx = Math.floor(time / 190) % 2 === 0 ? 1 : 0;
      } else {
        frameIdx = Math.floor(time / 550) % 2 === 0 ? 0 : 3;
      }

      // Native sprite faces front-left, so flip when facing right
      const dir = Math.cos(mob.facing || 0) > 0 ? -1 : 1;
      if (sheet.ready && sheet.frames[frameIdx]) {
        const fr = sheet.frames[frameIdx];
        const crop = sheet.crops[frameIdx];
        const targetH = frameIdx === 2 ? 52 : 47;
        const scale = targetH / crop.h;
        const drawW = Math.round(crop.w * scale);
        const drawH = Math.round(crop.h * scale);
        ctx.save();
        ctx.scale(dir, 1);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fr, -Math.round(drawW * 0.5), 18 - drawH + (isMoving ? bob * 0.5 : 0), drawW, drawH);
        if (flash) {
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-14, 18 - drawH, 28, drawH);
        }
        ctx.restore();
      } else {
        px(ctx, -11, -18 + bob, 22, 28, '#475569');
        px(ctx, -15, -14 + bob, 4, 18, '#cbd5e1');
        px(ctx, 10, -10 + bob, 6, 14, '#334155');
      }
    }
  } else if (mob.spriteKind === 'orc_archer') {
    if (mob.bcPhase) {
      const bcSheet = getBcArcherSheet();
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 620;
      const isMoving = Math.hypot(mob.vx, mob.vy) > 4;
      const flipX = Math.cos(mob.facing || 0) < 0 ? -1 : 1;

      if (bcSheet.ready && bcSheet.canvas) {
        let rect: readonly [number, number, number, number];
        let showArrow = -1;
        if (isAttacking) {
          const p = Math.min(0.999, atkElapsed / 620);
          const idx = Math.min(
            BC_ARCHER_RECTS.attack.length - 1,
            Math.floor(p * BC_ARCHER_RECTS.attack.length)
          );
          rect = BC_ARCHER_RECTS.attack[idx];
          if (p >= 0.7) {
            showArrow = (p - 0.7) / 0.3;
          }
        } else if (isMoving) {
          rect =
            BC_ARCHER_RECTS.walk[
              Math.floor(time / 105 + (mob.homeX || 0) * 0.04) % BC_ARCHER_RECTS.walk.length
            ];
        } else {
          rect =
            BC_ARCHER_RECTS.idle[
              Math.floor(time / 185 + (mob.homeX || 0) * 0.04) % BC_ARCHER_RECTS.idle.length
            ];
        }
        const [sx, sy, sw, sh] = rect;
        const targetH = mob.size >= 21 ? 55 : 50;
        const scale = targetH / Math.max(1, sh);
        const drawW = Math.round(sw * scale);
        const drawH = Math.round(sh * scale);

        ctx.save();
        ctx.scale(flipX, 1);
        let baFilter = '';
        if (flash) {
          baFilter = 'brightness(2.1) contrast(1.1)';
        } else if (frozen) {
          baFilter = 'sepia(0.85) hue-rotate(175deg) saturate(3) brightness(1.22)';
        } else if (poisoned) {
          baFilter = 'sepia(0.75) hue-rotate(70deg) saturate(2.4) brightness(1.08)';
        } else if (burning) {
          baFilter = 'sepia(0.88) hue-rotate(-18deg) saturate(3.2) brightness(1.12)';
        }
        const bs = bcSheet.scale;
        drawBakedSprite(
          ctx,
          bcSheet.canvas,
          sx * bs,
          sy * bs,
          sw * bs,
          sh * bs,
          -Math.round(drawW * 0.46),
          19 - drawH,
          drawW,
          drawH,
          baFilter,
          true
        );

        // Streaking golden arrow on bow release
        if (showArrow >= 0) {
          const [ax, ay, aw, ah] = BC_ARCHER_RECTS.arrow;
          const aW = Math.round(aw * scale * 1.1);
          const aH = Math.round(ah * scale * 1.1);
          ctx.globalAlpha = Math.max(0.2, 1 - showArrow * 0.65);
          drawBakedSprite(
            ctx,
            bcSheet.canvas,
            ax * bs,
            ay * bs,
            aw * bs,
            ah * bs,
            Math.round(drawW * 0.35 + showArrow * 38),
            19 - Math.round(drawH * 0.62),
            aW,
            aH,
            baFilter,
            true
          );
        }

        ctx.restore();
      } else {
        px(ctx, -9, -18 + bob, 18, 28, '#ca8a04');
        px(ctx, 9, -14 + bob, 3, 18, '#fef08a');
      }
    } else {
      const sheet = getInvasionSheet('orc_archer');
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 500;
      const isMoving = Math.hypot(mob.vx, mob.vy) > 4;

      let frameIdx = 0;
      if (isAttacking) {
        frameIdx = atkElapsed < 260 ? 2 : 3;
      } else if (isMoving) {
        frameIdx = Math.floor(time / 180) % 2 === 0 ? 1 : 3;
      } else {
        frameIdx = Math.floor(time / 480) % 2 === 0 ? 0 : 1;
      }

      const dir = Math.cos(mob.facing || 0) < 0 ? -1 : 1;
      if (sheet.ready && sheet.frames[frameIdx]) {
        const fr = sheet.frames[frameIdx];
        const crop = sheet.crops[frameIdx];
        const targetH = 45;
        const scale = targetH / crop.h;
        const drawW = Math.round(crop.w * scale);
        const drawH = Math.round(crop.h * scale);
        ctx.save();
        ctx.scale(dir, 1);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fr, -Math.round(drawW * 0.5), 18 - drawH + (isMoving ? bob * 0.5 : 0), drawW, drawH);
        if (flash) {
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-12, 18 - drawH, 24, drawH);
        }
        ctx.restore();
      } else {
        px(ctx, -9, -18 + bob, 18, 28, '#334155');
        px(ctx, 9, -14 + bob, 3, 18, '#94a3b8');
      }
    }
  } else if (mob.spriteKind === 'golden_rabbit') {
    const atkElapsed = time - mob.lastAttackAt;
    const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 500;
    const hurtElapsed = mob.hitFlashUntil > 0 ? time - (mob.hitFlashUntil - 110) : 9999;
    const isHurt = hurtElapsed >= 0 && hurtElapsed < 360;
    const speed = Math.hypot(mob.vx, mob.vy);
    const isFleeing = speed > 42 && !isAttacking && !isHurt;

    let pose: 'idle' | 'hurt' | 'attack' | 'flee' = 'idle';
    let frameIdx = 0;
    if (isHurt) {
      pose = 'hurt';
      frameIdx = Math.min(3, Math.floor(hurtElapsed / 90));
    } else if (isAttacking) {
      pose = 'attack';
      frameIdx = Math.min(4, Math.floor(atkElapsed / 100));
    } else if (isFleeing) {
      pose = 'flee';
      frameIdx = 0;
    } else {
      pose = 'idle';
      frameIdx = Math.floor(time / 145) % 6;
    }

    const dir = Math.cos(mob.facing || 0) < 0 ? -1 : 1;

    // Golden invasion ground aura so rabbits stand out cleanly
    const auraPulse = 0.35 + 0.22 * Math.sin(time * 0.008);
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${auraPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 14, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle sparkle pixel orbiting around the rabbit
    const spAng = time * 0.005 + (mob.homeX || 0) * 0.03;
    px(
      ctx,
      Math.round(Math.cos(spAng) * 14),
      Math.round(-6 + Math.sin(spAng * 2) * 8),
      2,
      2,
      '#fef08a'
    );

    const rabbitSheet = getRabbitSheet();
    if (rabbitSheet.ready && rabbitSheet.img) {
      const moving = speed > 4 && !isAttacking && !isHurt;
      const moveX = moving ? mob.vx : Math.cos(mob.facing || 0);
      const moveY = moving ? mob.vy : Math.sin(mob.facing || 0);
      const rowKey: keyof typeof RABBIT_ROW_Y =
        Math.abs(moveX) >= Math.abs(moveY)
          ? moveX >= 0
            ? 'right'
            : 'left'
          : moveY >= 0
            ? 'down'
            : 'up';

      let colIdx = 0;
      let hopLift = 0;
      if (isHurt) {
        colIdx = 2;
        hopLift = -3;
      } else if (isAttacking) {
        const atkSeq = [1, 2, 3, 0] as const;
        colIdx = atkSeq[Math.min(atkSeq.length - 1, Math.floor((atkElapsed / 500) * atkSeq.length))];
        hopLift = colIdx === 2 ? -4 : colIdx === 3 ? -2 : 0;
      } else if (isFleeing || moving) {
        const stepMs = isFleeing ? 95 : 130;
        const hopSeq = [2, 3, 1, 0] as const;
        colIdx = hopSeq[Math.floor(time / stepMs + (mob.homeX || 0) * 0.04) % hopSeq.length];
      } else {
        colIdx = Math.floor(time / 340 + (mob.homeX || 0) * 0.04) % 2;
      }

      const drawSize = Math.round(RABBIT_CELL_SIZE * 1.48);
      let rabFilter = 'sepia(0.85) hue-rotate(10deg) saturate(2.6) brightness(1.06)';
      if (flash) {
        rabFilter = 'brightness(2.3) contrast(1.1)';
      } else if (frozen) {
        rabFilter = 'sepia(1) hue-rotate(170deg) saturate(3) brightness(1.15)';
      } else if (poisoned) {
        rabFilter = 'sepia(0.75) hue-rotate(70deg) saturate(2.4) brightness(1.05)';
      } else if (burning) {
        rabFilter = 'sepia(0.9) hue-rotate(-18deg) saturate(3.2) brightness(1.12)';
      }

      drawBakedSprite(
        ctx,
        rabbitSheet.img,
        RABBIT_COL_X[colIdx],
        RABBIT_ROW_Y[rowKey],
        RABBIT_CELL_SIZE,
        RABBIT_CELL_SIZE,
        Math.round(-drawSize / 2),
        Math.round(16 - drawSize + hopLift),
        drawSize,
        drawSize,
        rabFilter,
        false
      );
      ctx.restore();
    } else {
    ctx.scale(dir, 1);

    // 2px crisp pixel art helper anchored at feet (y = 14)
    const p = 2;
    const drawPx = (x: number, y: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x * p), Math.round(14 + y * p), Math.round(w * p), Math.round(h * p));
    };

    const O = '#110e08';
    const D = '#8f7422';
    const G = '#ccb344';
    const L = '#f1e486';
    const W = '#fffde2';
    const E = '#221706';

    // Exact silhouette transforms per animation row
    let bodyX = -5;
    let bodyY = -7;
    let bodyStretchX = 0;
    let headX = 1;
    let headY = -10;
    let earTilt = 0; // -1 left/back, 0 default diag-left, +1 upright/forward
    let hopY = 0;
    let legShift = 0;

    if (pose === 'idle') {
      const breathe = [0, 0, -0.5, -0.5, 0, 0.25][frameIdx];
      bodyY += breathe;
      headY += breathe + (frameIdx === 2 ? -0.5 : 0);
      earTilt = frameIdx === 1 || frameIdx === 4 ? -0.4 : 0;
      legShift = frameIdx === 3 ? 0.5 : 0;
    } else if (pose === 'hurt') {
      // Recoil frames matching sheet: duck -> tall upright ears -> tilt back -> recover
      if (frameIdx === 0) {
        bodyX = -6;
        bodyY = -6;
        headX = 0;
        headY = -9;
        earTilt = 0.8;
        hopY = 0.5;
      } else if (frameIdx === 1) {
        bodyX = -5;
        bodyY = -8;
        headX = 0;
        headY = -12;
        earTilt = 1.2;
        hopY = -1.5;
      } else if (frameIdx === 2) {
        bodyX = -6;
        bodyY = -7.5;
        headX = -0.5;
        headY = -11.5;
        earTilt = 0.9;
        hopY = -0.5;
      } else {
        bodyX = -5.5;
        bodyY = -7;
        headX = 0.5;
        headY = -10.5;
        earTilt = 0.3;
      }
    } else if (pose === 'attack') {
      // 5-frame pounce/bite matching sheet: crouch -> rear up -> lunge stretch -> low snap -> recover
      if (frameIdx === 0) {
        bodyX = -5;
        bodyY = -6;
        headX = 1;
        headY = -9;
        earTilt = -0.3;
        hopY = 0.5;
      } else if (frameIdx === 1) {
        bodyX = -4.5;
        bodyY = -8;
        headX = 2;
        headY = -11.5;
        earTilt = 0.2;
        hopY = -1;
      } else if (frameIdx === 2) {
        bodyX = -4;
        bodyY = -7;
        bodyStretchX = 2;
        headX = 4;
        headY = -9;
        earTilt = -1.1;
        hopY = -1.5;
      } else if (frameIdx === 3) {
        bodyX = -3.5;
        bodyY = -5.5;
        bodyStretchX = 2;
        headX = 4.5;
        headY = -7.5;
        earTilt = -0.5;
        hopY = 0;
      } else {
        bodyX = -4.5;
        bodyY = -6.5;
        headX = 2;
        headY = -9.5;
        earTilt = 0;
      }
    } else {
      // Flee: compact tucked hopping sprite
      const fleeHop = Math.abs(Math.sin(time * 0.017));
      hopY = -fleeHop * 3.2;
      bodyX = -5;
      bodyY = -6.5;
      headX = 0.5;
      headY = -9.5;
      earTilt = -0.7;
      legShift = fleeHop > 0.4 ? 1 : -0.5;
    }

    const by = bodyY + hopY;
    const hy = headY + hopY;
    const bw = 9 + bodyStretchX;

    // Back ear (outline + inner gold + shadow)
    const e1x = Math.round(headX - 1 - earTilt * 1.4);
    const e1y = Math.round(hy - 5 + (earTilt < -0.5 ? 1 : 0));
    drawPx(e1x - 1, e1y - 1, 3, 6, O);
    drawPx(e1x, e1y, 1, 5, D);
    drawPx(e1x, e1y, 1, 2, L);

    // Fluffy golden tail
    drawPx(bodyX - 2, by + 2, 3, 3, O);
    drawPx(bodyX - 1, by + 2, 2, 2, W);
    drawPx(bodyX - 1, by + 4, 2, 1, G);

    // Hind leg (outline + shaded fur + bright thigh highlight)
    drawPx(bodyX - 1 - legShift * 0.5, by + 4, 5, 4, O);
    drawPx(bodyX, by + 4, 3, 3, G);
    drawPx(bodyX, by + 4, 2, 1, L);
    drawPx(bodyX + 1, by + 6, 3, 1, D);

    // Main torso
    drawPx(bodyX - 1, by - 1, bw + 2, 7, O);
    drawPx(bodyX, by, bw, 5, G);
    drawPx(bodyX + 1, by, bw - 3, 2, L);
    drawPx(bodyX + 2, by, bw - 5, 1, W);
    drawPx(bodyX, by + 4, bw, 1, D);

    // Front paws
    const fpX = bodyX + bw - 3 + legShift * 0.5;
    drawPx(fpX, by + 4, 3, 4, O);
    drawPx(fpX + 1, by + 4, 1, 3, G);
    drawPx(fpX + 1, by + 6, 2, 1, D);

    // Front ear (diagonal-left like sheet, shifts with earTilt)
    const e2x = Math.round(headX - 2.6 - earTilt * 1.8);
    const e2y = Math.round(hy - 4 + (earTilt < -0.5 ? 1.5 : 0));
    drawPx(e2x - 1, e2y - 1, 4, 5, O);
    drawPx(e2x, e2y, 2, 4, L);
    drawPx(e2x + 1, e2y + 1, 1, 3, D);
    drawPx(e2x, e2y, 1, 2, W);

    // Head
    drawPx(headX - 1, hy - 1, 7, 6, O);
    drawPx(headX, hy, 5, 4, G);
    drawPx(headX, hy, 4, 2, L);
    drawPx(headX + 1, hy, 2, 1, W);
    drawPx(headX + 4, hy + 2, 1, 1, D); // nose shadow
    // Eye
    drawPx(headX + 3, hy + 1, 1, 1, isHurt ? '#ef4444' : E);
    // Cheek highlight
    drawPx(headX + 1, hy + 2, 2, 1, W);
    // Attack flash teeth/slash
    if (pose === 'attack' && (frameIdx === 2 || frameIdx === 3)) {
      drawPx(headX + 5, hy + 1, 2, 1, '#fef08a');
      drawPx(headX + 6, hy + 2, 1, 2, '#ffffff');
    }

    if (flash) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-14, -22, 30, 36);
    }
    ctx.restore();
    }
  } else if (mob.spriteKind === 'goblin') {
    const goblinSheet = getGoblinSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (goblinSheet.ready && goblinSheet.img) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 620;
      const isMoving = !isDead && Math.hypot(mob.vx, mob.vy) > 4;

      let rowY: number = GOBLIN_ROWS.idle.y;
      let frameIdx = 0;
      let alpha = 1;

      if (isDead) {
        rowY = GOBLIN_ROWS.death.y;
        const progress = Math.min(1, deadElapsed / 900);
        frameIdx = Math.min(
          GOBLIN_ROWS.death.count - 1,
          Math.floor(progress * GOBLIN_ROWS.death.count)
        );
        if (deadElapsed > 900) {
          alpha = Math.max(0, 1 - (deadElapsed - 900) / 300);
        }
      } else if (isAttacking) {
        rowY = GOBLIN_ROWS.attack.y;
        frameIdx = Math.min(
          GOBLIN_ROWS.attack.count - 1,
          Math.floor((atkElapsed / 620) * GOBLIN_ROWS.attack.count)
        );
      } else if (isMoving) {
        rowY = GOBLIN_ROWS.walk.y;
        frameIdx = Math.floor(time / 95 + (mob.homeX || 0) * 0.05) % GOBLIN_ROWS.walk.count;
      } else {
        rowY = GOBLIN_ROWS.idle.y;
        frameIdx = Math.floor(time / 180 + (mob.homeX || 0) * 0.05) % GOBLIN_ROWS.idle.count;
      }

      // Native sprite faces left; flip horizontally when facing right
      const flipX = Math.cos(mob.facing || 0) > 0 ? -1 : 1;
      const pixelScale = mob.isInvasion ? 1.85 : mob.size >= 17 ? 1.78 : 1.55;
      const drawSize = Math.round(GOBLIN_CELL_SIZE * pixelScale);
      const footY = Math.round(mob.size * 0.65 + 6);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.scale(flipX, 1);
      let gobFilter = '';
      if (!isDead && flash) {
        gobFilter = 'brightness(2.3) contrast(1.1)';
      } else if (!isDead && frozen) {
        gobFilter = 'sepia(1) hue-rotate(170deg) saturate(3) brightness(1.15)';
      } else if (!isDead && mob.isInvasion) {
        gobFilter = 'sepia(0.9) hue-rotate(12deg) saturate(3.2) brightness(1.1)';
      } else if (!isDead && mob.size >= 17) {
        gobFilter = 'hue-rotate(10deg) contrast(1.12) brightness(0.95)';
      }
      drawBakedSprite(
        ctx,
        goblinSheet.img,
        1 + frameIdx * GOBLIN_CELL_STRIDE,
        rowY,
        GOBLIN_CELL_SIZE,
        GOBLIN_CELL_SIZE,
        -Math.round(drawSize * 0.5),
        footY - drawSize,
        drawSize,
        drawSize,
        gobFilter,
        false
      );
      ctx.restore();
    } else {
      // Fallback while PNG loads
      const dir = Math.cos(mob.facing || 0) < 0 ? -1 : 1;
      ctx.save();
      ctx.scale(dir, 1);
      px(ctx, -12, -16 + bob, 6, 4, mainCol);
      px(ctx, 6, -16 + bob, 6, 4, mainCol);
      px(ctx, -7, -18 + bob, 14, 11, mainCol);
      px(ctx, -6, -7 + bob, 12, 13, '#443222');
      px(ctx, -4, -6 + bob, 8, 9, mainCol);
      px(ctx, -5, 6 + bob, 4, 7, mainCol);
      px(ctx, 1, 6 + bob, 4, 7, mainCol);
      ctx.restore();
    }
  } else if (mob.spriteKind === 'beetle_monster') {
    const sheet = getInvasionSheet('beetle_monster');
    const atkElapsed = time - mob.lastAttackAt;
    const isAttacking = mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 480;
    const hurtElapsed = mob.hitFlashUntil > 0 ? time - (mob.hitFlashUntil - 110) : 9999;
    const isHurt = hurtElapsed >= 0 && hurtElapsed < 330;
    const isMoving = Math.hypot(mob.vx, mob.vy) > 42;

    let frameIdx = 0;
    if (isHurt) {
      frameIdx = 6 + Math.min(2, Math.floor(hurtElapsed / 110));
    } else if (isAttacking) {
      frameIdx = 9 + Math.min(4, Math.floor(atkElapsed / 96));
    } else if (isMoving) {
      frameIdx = 14;
    } else {
      frameIdx = Math.floor(time / 95) % 6;
    }

    const dir = Math.cos(mob.facing || 0) < 0 ? -1 : 1;
    const scaleX = frameIdx === 14 ? -dir : dir;
    const hoverY = Math.sin(time * 0.011 + (mob.homeX || 0) * 0.04) * 3.5;

    ctx.save();
    // Ground hover shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sheet.ready && sheet.frames[frameIdx]) {
      const fr = sheet.frames[frameIdx];
      const crop = sheet.crops[frameIdx];
      const scale = 2;
      const drawW = Math.round(crop.w * scale);
      const drawH = Math.round(crop.h * scale);
      ctx.scale(scaleX, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fr, -Math.round(drawW * 0.5), Math.round(10 - drawH + hoverY), drawW, drawH);
      if (flash) {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-Math.round(drawW * 0.5), Math.round(10 - drawH + hoverY), drawW, drawH);
      }
    } else {
      // Crisp fallback wasp while sheet loads
      px(ctx, -9, -8 + hoverY, 18, 12, '#f59e0b');
      px(ctx, -4, -15 + hoverY, 9, 8, '#fef08a');
    }
    ctx.restore();
  } else if (mob.spriteKind === 'bahamut') {
    // Aquatic armored fish-serpent beast with glowing dorsal fin
    px(ctx, -11, -7 + bob, 22, 16, mainCol);
    px(ctx, -15, -3 + bob, 5, 8, '#083344'); // tail fin
    px(ctx, -6, -13 + bob, 12, 6, accCol); // dorsal crest
    px(ctx, 7, -6 + bob, 6, 11, '#0c4a6e'); // jaw
    px(ctx, 9, -4 + bob, 3, 3, '#fef08a'); // eye
    px(ctx, -8, 9 + bob, 5, 5, accCol);
    px(ctx, 3, 9 + bob, 5, 5, accCol);
  } else if (mob.spriteKind === 'vepar') {
    // Graceful aqua siren mage with floating arcane pearl
    px(ctx, -8, -11 + bob, 16, 20, mainCol);
    px(ctx, -6, -18 + bob, 12, 8, '#bae6fd'); // head/hood
    px(ctx, -3, -15 + bob, 2, 2, accCol);
    px(ctx, 2, -15 + bob, 2, 2, accCol);
    px(ctx, -12, -2 + bob, 5, 10, '#38bdf8');
    px(ctx, 8, -12 + bob * 1.4, 6, 6, accCol); // floating orb
    px(ctx, -6, 9 + bob, 12, 5, '#075985'); // tail wave
  } else if (mob.spriteKind === 'valkyrie') {
    // Winged aquatic spear maiden (Valkyrie / Silver Valkyrie)
    const wingBeat = Math.sin(time * 0.015 + (mob.homeX || 0) * 0.05) * 3;
    px(ctx, -16, -12 + bob + wingBeat, 8, 12, '#e0f2fe');
    px(ctx, 8, -12 + bob + wingBeat, 8, 12, '#e0f2fe');
    px(ctx, -7, -10 + bob, 14, 18, mainCol);
    px(ctx, -5, -18 + bob, 10, 8, '#f8fafc'); // helm
    px(ctx, -3, -15 + bob, 2, 2, '#38bdf8');
    px(ctx, 2, -15 + bob, 2, 2, '#38bdf8');
    px(ctx, 9, -20 + bob, 3, 28, accCol); // gleaming spear
  } else if (mob.spriteKind === 'lizard_king') {
    // Crowned sea reptile king with jagged spine & trident
    px(ctx, -11, -12 + bob, 22, 22, mainCol);
    px(ctx, -8, -20 + bob, 16, 9, '#0f766e');
    px(ctx, -7, -24 + bob, 3, 4, accCol); // crown left
    px(ctx, -1, -26 + bob, 3, 6, accCol); // crown mid
    px(ctx, 4, -24 + bob, 3, 4, accCol); // crown right
    px(ctx, -4, -17 + bob, 3, 3, '#fde047');
    px(ctx, 2, -17 + bob, 3, 3, '#fde047');
    px(ctx, 11, -18 + bob, 4, 24, '#f59e0b');
    px(ctx, -9, 10 + bob, 6, 5, '#042f2e');
    px(ctx, 3, 10 + bob, 6, 5, '#042f2e');
  } else if (mob.spriteKind === 'hydra') {
    // Towering 3-headed sea boss Hydra
    const sway = Math.sin(time * 0.008) * 3;
    px(ctx, -16, -6 + bob, 32, 22, '#0c4a6e'); // massive torso
    px(ctx, -12, -4 + bob, 24, 16, mainCol);
    // Left head
    px(ctx, -20 + sway, -24 + bob, 8, 18, '#0891b2');
    px(ctx, -23 + sway, -29 + bob, 11, 8, '#06b6d4');
    px(ctx, -21 + sway, -26 + bob, 3, 3, '#fef08a');
    // Center head
    px(ctx, -5, -30 + bob, 10, 24, '#0891b2');
    px(ctx, -8, -36 + bob, 16, 10, '#22d3ee');
    px(ctx, -5, -33 + bob, 3, 3, '#fef08a');
    px(ctx, 2, -33 + bob, 3, 3, '#fef08a');
    // Right head
    px(ctx, 12 - sway, -24 + bob, 8, 18, '#0891b2');
    px(ctx, 11 - sway, -29 + bob, 11, 8, '#06b6d4');
    px(ctx, 16 - sway, -26 + bob, 3, 3, '#fef08a');
    // Crown fins
    px(ctx, -3, -40 + bob, 6, 5, '#facc15');
  } else if (mob.spriteKind === 'mutant') {
    // Hulking desert mutant brute with spiked shoulders
    px(ctx, -12, -13 + bob, 24, 24, mainCol);
    px(ctx, -16, -15 + bob, 6, 10, '#7c2d12'); // left shoulder
    px(ctx, 10, -15 + bob, 6, 10, '#7c2d12'); // right shoulder
    px(ctx, -7, -20 + bob, 14, 8, '#d97706');
    px(ctx, -4, -17 + bob, 3, 3, accCol);
    px(ctx, 2, -17 + bob, 3, 3, accCol);
    px(ctx, -10, 11 + bob, 7, 5, '#451a03');
    px(ctx, 3, 11 + bob, 7, 5, '#451a03');
  } else if (mob.spriteKind === 'bloody_wolf') {
    // Crimson desert wolf prowling forward
    px(ctx, -13, -6 + bob, 26, 13, mainCol);
    px(ctx, 8, -12 + bob, 10, 10, '#7f1d1d'); // snout/head
    px(ctx, 9, -16 + bob, 3, 5, '#450a0a'); // ear
    px(ctx, 13, -16 + bob, 3, 5, '#450a0a'); // ear
    px(ctx, 13, -9 + bob, 3, 3, accCol); // glowing eye
    px(ctx, -17, -9 + bob, 6, 5, '#b91c1c'); // bushy tail
    px(ctx, -10, 7 + bob, 5, 6, '#450a0a');
    px(ctx, 4, 7 + bob, 5, 6, '#450a0a');
  } else if (mob.spriteKind === 'iron_wheel') {
    // Spinning spiked metallic wheel construct with fiery core
    ctx.save();
    ctx.rotate(time * 0.012);
    px(ctx, -13, -13, 26, 26, mainCol);
    px(ctx, -9, -9, 18, 18, '#27272a');
    px(ctx, -5, -5, 10, 10, accCol);
    px(ctx, -17, -2, 34, 4, '#d4d4d8'); // horizontal spikes
    px(ctx, -2, -17, 4, 34, '#d4d4d8'); // vertical spikes
    ctx.restore();
  } else if (mob.spriteKind === 'tantalos') {
    // Massive bronze-and-lava giant swinging glowing warblade
    px(ctx, -14, -16 + bob, 28, 28, mainCol);
    px(ctx, -10, -24 + bob, 20, 10, '#7c2d12');
    px(ctx, -13, -28 + bob, 4, 8, accCol); // horn
    px(ctx, 9, -28 + bob, 4, 8, accCol); // horn
    px(ctx, -5, -20 + bob, 3, 3, '#fde047');
    px(ctx, 2, -20 + bob, 3, 3, '#fde047');
    px(ctx, 14, -22 + bob, 6, 28, '#f97316'); // blazing blade
    px(ctx, -11, 12 + bob, 8, 6, '#431407');
    px(ctx, 3, 12 + bob, 8, 6, '#431407');
  } else if (mob.spriteKind === 'beam_knight') {
    // Tall sleek desert knight with glowing beam lance
    px(ctx, -9, -15 + bob, 18, 26, mainCol);
    px(ctx, -7, -23 + bob, 14, 9, '#27272a'); // helm
    px(ctx, -6, -19 + bob, 12, 3, accCol); // energy visor
    px(ctx, 10, -28 + bob, 3, 36, accCol); // long energy lance
    px(ctx, 8, -28 + bob, 7, 5, '#ffffff');
    px(ctx, -7, 11 + bob, 5, 6, '#18181b');
    px(ctx, 2, 11 + bob, 5, 6, '#18181b');
  } else if (mob.spriteKind === 'zaikan') {
    // Colossal winged fire-demon Boss Zaikan of Tarkan
    const wFlap = Math.sin(time * 0.01) * 4;
    // Blazing wings
    px(ctx, -28, -22 + bob + wFlap, 14, 22, '#7f1d1d');
    px(ctx, -24, -18 + bob + wFlap, 8, 14, '#f97316');
    px(ctx, 14, -22 + bob + wFlap, 14, 22, '#7f1d1d');
    px(ctx, 16, -18 + bob + wFlap, 8, 14, '#f97316');
    // Armored demon body
    px(ctx, -15, -18 + bob, 30, 32, mainCol);
    px(ctx, -10, -14 + bob, 20, 12, '#450a0a');
    // Crowned horned head
    px(ctx, -10, -30 + bob, 20, 13, '#991b1b');
    px(ctx, -15, -39 + bob, 5, 13, accCol);
    px(ctx, 10, -39 + bob, 5, 13, accCol);
    px(ctx, -5, -25 + bob, 4, 3, '#fde047');
    px(ctx, 2, -25 + bob, 4, 3, '#fde047');
    // Inferno aura core
    px(ctx, -6, -8 + bob, 12, 8, '#fde047');
  } else if (mob.spriteKind === 'lich') {
    const lichSheet = getLichSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (lichSheet.ready && lichSheet.img) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 650;
      const isHurt = !isDead && !isAttacking && flash;
      const speed = Math.hypot(mob.vx, mob.vy);
      const isMoving = !isDead && speed > 4;

      const dirX = isMoving ? mob.vx : Math.cos(mob.facing || 0);
      const dirY = isMoving ? mob.vy : Math.sin(mob.facing || 0);
      // 8-direction sector matching sheet CCW order: E, NE, N, NW, W, SW, S, SE
      const dirCol = ((Math.round(Math.atan2(-dirY, dirX) / (Math.PI / 4)) % 8) + 8) % 8;

      const scale = mob.isInvasion
        ? 1.38
        : mob.templateId === 'thunder_lich' || mob.templateId === 'cursed_wizard'
          ? 1.25
          : 1.15;
      const footY = Math.round(mob.size * 0.65 + 7);
      const floatY = isDead ? 0 : Math.sin(time * 0.0055 + (mob.homeX || 0) * 0.04) * 1.5;

      let alpha = 1;
      let sx = dirCol * LICH_CELL_SIZE;
      let sy = 0;
      let sw = LICH_CELL_SIZE;
      let sh = LICH_CELL_SIZE;
      let drawW = Math.round(sw * scale);
      let drawH = Math.round(sh * scale);
      let dstX = -Math.round(drawW * 0.5);
      let dstY = footY + Math.round(floatY - 52 * scale);
      let flipX = 1;

      if (isDead) {
        const progress = Math.min(1, deadElapsed / 900);
        const idx = Math.min(
          LICH_DEATH_RECTS.length - 1,
          Math.floor(progress * LICH_DEATH_RECTS.length)
        );
        [sx, sy, sw, sh] = LICH_DEATH_RECTS[idx];
        drawW = Math.round(sw * scale);
        drawH = Math.round(sh * scale);
        dstX = -Math.round(drawW * 0.5);
        dstY = footY - drawH;
        if (deadElapsed > 800) {
          alpha = Math.max(0, 1 - (deadElapsed - 800) / 350);
        }
      } else if (isAttacking) {
        // Use dramatic glowing red-orb spell cast for elite/invasion/alternating casts
        const useOrbCast =
          mob.isInvasion ||
          mob.templateId === 'thunder_lich' ||
          mob.templateId === 'cursed_wizard' ||
          Math.floor(mob.lastAttackAt) % 2 === 0;
        if (useOrbCast) {
          const idx = Math.min(
            LICH_CAST_RECTS.length - 1,
            Math.floor((atkElapsed / 650) * LICH_CAST_RECTS.length)
          );
          [sx, sy, sw, sh] = LICH_CAST_RECTS[idx];
          drawW = Math.round(sw * scale);
          drawH = Math.round(sh * scale);
          // Cast sequence natively faces LEFT; mirror horizontally when facing RIGHT
          flipX = dirX > 0 ? -1 : 1;
          dstX = -Math.round(drawW * 0.42);
          dstY = footY - drawH + Math.round(floatY);
        } else {
          // 8-direction staff-thrust attack across rows 6..8
          const atkRow = 6 + Math.min(2, Math.floor((atkElapsed / 650) * 3));
          sy = atkRow * LICH_CELL_SIZE;
        }
      } else if (isMoving) {
        const walkRow = Math.floor(time / 105 + (mob.homeX || 0) * 0.05) % 6;
        sy = walkRow * LICH_CELL_SIZE;
      } else {
        const idleSeq = [0, 1, 0, 5] as const;
        sy = idleSeq[Math.floor(time / 320 + (mob.homeX || 0) * 0.05) % idleSeq.length] * LICH_CELL_SIZE;
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.scale(flipX, 1);
      let lichFilter = '';
      if (!isDead && isHurt) {
        lichFilter = 'brightness(2.3) contrast(1.1)';
      } else if (!isDead && frozen) {
        lichFilter = 'sepia(0.85) hue-rotate(175deg) saturate(3) brightness(1.25)';
      } else if (!isDead && poisoned) {
        lichFilter = 'sepia(0.75) hue-rotate(70deg) saturate(2.5) brightness(1.08)';
      } else if (!isDead && burning) {
        lichFilter = 'sepia(0.9) hue-rotate(-18deg) saturate(3.2) brightness(1.14)';
      } else if (!isDead && mob.isInvasion) {
        lichFilter = 'sepia(0.88) hue-rotate(14deg) saturate(3.2) brightness(1.32)';
      } else if (!isDead && mob.templateId === 'thunder_lich') {
        lichFilter = 'hue-rotate(195deg) saturate(1.85) brightness(1.22)';
      } else if (!isDead && mob.bcPhase) {
        lichFilter = 'hue-rotate(25deg) saturate(1.7) brightness(1.15)';
      } else if (!isDead && mob.templateId === 'cursed_wizard') {
        lichFilter = 'hue-rotate(-30deg) saturate(1.7) brightness(1.14)';
      }

      drawBakedSprite(ctx, lichSheet.img, sx, sy, sw, sh, dstX, dstY, drawW, drawH, lichFilter, false);
      ctx.restore();
    } else {
      // Fallback while PNG decodes
      px(ctx, -s * 0.55, -s * 0.65 + bob, s * 1.1, s * 1.25, mainCol);
      px(ctx, -5, -s * 0.35 + bob, 3, 3, accCol);
      px(ctx, 2, -s * 0.35 + bob, 3, 3, accCol);
      px(ctx, s * 0.5, -s * 0.2 + bob, 6, 12, accCol);
    }
  } else if (mob.spriteKind === 'hound') {
    const houndSheet = getHoundSheet();
    const isDead = mob.hp <= 0 && Boolean(mob.deadAt);
    const deadElapsed = isDead && mob.deadAt ? Math.max(0, time - mob.deadAt) : 0;

    if (houndSheet.ready && houndSheet.img) {
      const atkElapsed = time - mob.lastAttackAt;
      const isAttacking = !isDead && mob.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 540;
      const isHurt = !isDead && !isAttacking && flash;
      const speed = Math.hypot(mob.vx, mob.vy);
      const isMoving = !isDead && speed > 4;

      let rect: readonly [number, number, number, number] = HOUND_RECTS.idle[0];
      let alpha = 1;
      let sinkY = 0;
      let showSlash = -1;

      if (isDead) {
        if (deadElapsed < 240) {
          rect = HOUND_RECTS.attackBite;
          sinkY = -Math.sin((deadElapsed / 240) * Math.PI) * 3;
        } else {
          rect = HOUND_RECTS.idle[0];
          sinkY = Math.min(7, (deadElapsed - 240) * 0.025);
        }
        if (deadElapsed > 520) {
          alpha = Math.max(0, 1 - (deadElapsed - 520) / 400);
        }
      } else if (isHurt) {
        rect = HOUND_RECTS.attackBite;
      } else if (isAttacking) {
        const p = Math.min(0.999, atkElapsed / 540);
        rect = p < 0.45 ? HOUND_RECTS.attackSwipe : HOUND_RECTS.attackBite;
        if (p >= 0.2 && p <= 0.85) {
          showSlash = (p - 0.2) / 0.65;
        }
      } else if (isMoving) {
        if (speed > 55) {
          const idx = Math.floor(time / 95 + (mob.homeX || 0) * 0.04) % HOUND_RECTS.run.length;
          rect = HOUND_RECTS.run[idx];
        } else {
          const idx = Math.floor(time / 130 + (mob.homeX || 0) * 0.04) % HOUND_RECTS.trot.length;
          rect = HOUND_RECTS.trot[idx];
        }
      } else {
        const idx = Math.floor(time / 150 + (mob.homeX || 0) * 0.04) % HOUND_RECTS.idle.length;
        rect = HOUND_RECTS.idle[idx];
      }

      const [sx, sy, sw, sh] = rect;
      const scale = mob.isInvasion
        ? 0.78
        : mob.templateId === 'hell_hound' || mob.templateId === 'agon'
          ? 0.7
          : 0.64;
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);
      const footY = Math.round(mob.size * 0.65 + 7 + sinkY);
      // Native sprite faces LEFT; flip horizontally when facing RIGHT
      const flipX = Math.cos(mob.facing || 0) > 0 ? -1 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.scale(flipX, 1);
      let houndFilter = '';
      if (!isDead && isHurt) {
        houndFilter = 'brightness(2.3) contrast(1.1)';
      } else if (!isDead && frozen) {
        houndFilter = 'sepia(0.85) hue-rotate(175deg) saturate(3) brightness(1.25)';
      } else if (!isDead && poisoned) {
        houndFilter = 'sepia(0.75) hue-rotate(70deg) saturate(2.4) brightness(1.08)';
      } else if (!isDead && burning) {
        houndFilter = 'sepia(0.9) hue-rotate(-18deg) saturate(3.2) brightness(1.14)';
      } else if (!isDead && mob.isInvasion) {
        houndFilter = 'sepia(0.85) hue-rotate(12deg) saturate(3.1) brightness(1.18)';
      } else if (!isDead && mob.templateId === 'hell_hound') {
        houndFilter = 'hue-rotate(115deg) saturate(2.1) brightness(1.1)';
      } else if (!isDead && mob.templateId === 'agon') {
        houndFilter = 'hue-rotate(-110deg) saturate(1.9) brightness(1.06)';
      }

      drawBakedSprite(
        ctx,
        houndSheet.img,
        sx,
        sy,
        sw,
        sh,
        -Math.round(drawW * 0.52),
        footY - drawH + Math.round(4 * scale),
        drawW,
        drawH,
        houndFilter,
        false
      );

      // Crescent slash VFX sweeping forward during attack
      if (showSlash >= 0) {
        const [vx, vy, vw, vh] = HOUND_RECTS.slashVfx;
        const vW = Math.round(vw * scale * 0.8);
        const vH = Math.round(vh * scale * 0.8);
        ctx.save();
        ctx.globalAlpha = alpha * Math.sin(showSlash * Math.PI);
        drawBakedSprite(
          ctx,
          houndSheet.img,
          vx,
          vy,
          vw,
          vh,
          -Math.round(drawW * 0.55 + vW * 0.45 + showSlash * 12),
          footY - Math.round(vH * 0.92),
          vW,
          vH,
          houndFilter,
          false
        );
        ctx.restore();
      }

      ctx.restore();
    } else {
      // Fallback while PNG decodes
      px(ctx, -s * 0.55, -s * 0.65 + bob, s * 1.1, s * 1.25, mainCol);
      px(ctx, -5, -s * 0.35 + bob, 3, 3, accCol);
      px(ctx, 2, -s * 0.35 + bob, 3, 3, accCol);
      px(ctx, s * 0.5, -s * 0.2 + bob, 6, 12, accCol);
    }
  } else {
    // Humanoid / Demon / Yeti / Boss pixel body
    px(ctx, -s * 0.55, -s * 0.65 + bob, s * 1.1, s * 1.25, mainCol);
    // Horns / Crown for Bosses & Devils
    if (mob.isBoss || mob.spriteKind === 'devil' || mob.spriteKind === 'balrog' || mob.spriteKind === 'bull' || mob.spriteKind === 'gorgon') {
      px(ctx, -s * 0.65, -s * 0.95 + bob, 4, 7, accCol);
      px(ctx, s * 0.65 - 4, -s * 0.95 + bob, 4, 7, accCol);
    }
    // Eyes
    px(ctx, -5, -s * 0.35 + bob, 3, 3, accCol);
    px(ctx, 2, -s * 0.35 + bob, 3, 3, accCol);
    // Weapon/claws
    px(ctx, s * 0.5, -s * 0.2 + bob, 6, 12, accCol);
  }

  // Translucent animated light-blue 3D ice cube encasing frozen enemies
  if (frozen && mob.hp > 0) {
    const pulse = 0.85 + 0.15 * Math.sin(time * 0.012 + mob.x * 0.1);
    const cw = Math.max(24, Math.round(s * 1.45));
    const ch = Math.max(28, Math.round(s * 1.75));
    const topY = Math.round(-ch * 0.52);
    const botY = Math.round(topY + ch);
    const bevel = Math.round(cw * 0.22);

    ctx.save();
    // Base translucent cyan ice body
    ctx.fillStyle = `rgba(125, 211, 252, ${0.34 * pulse})`;
    ctx.fillRect(-cw / 2, topY, cw, ch);

    // Top beveled 3D face (brighter sky ice)
    ctx.beginPath();
    ctx.moveTo(-cw / 2, topY);
    ctx.lineTo(-cw / 2 + bevel, topY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2 + bevel, topY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2, topY);
    ctx.closePath();
    ctx.fillStyle = `rgba(224, 242, 254, ${0.52 * pulse})`;
    ctx.fill();

    // Right beveled 3D face (deeper translucent glacial blue)
    ctx.beginPath();
    ctx.moveTo(cw / 2, topY);
    ctx.lineTo(cw / 2 + bevel, topY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2 + bevel, botY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2, botY);
    ctx.closePath();
    ctx.fillStyle = `rgba(56, 189, 248, ${0.42 * pulse})`;
    ctx.fill();

    // Diagonal animated ice shine streaks inside the cube
    const shimmer = ((time * 0.04 + mob.x) % (cw + 16)) - 8;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-cw / 2 + 1, topY + 1, cw - 2, ch - 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.moveTo(-cw / 2 + shimmer, topY);
    ctx.lineTo(-cw / 2 + shimmer + 6, topY);
    ctx.lineTo(-cw / 2 + shimmer - 8, botY);
    ctx.lineTo(-cw / 2 + shimmer - 14, botY);
    ctx.closePath();
    ctx.fill();
    // Static frost crack facets
    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.fillRect(-cw / 2 + 3, topY + 3, Math.round(cw * 0.32), 2);
    ctx.fillRect(-cw / 2 + 3, topY + 3, 2, Math.round(ch * 0.28));
    ctx.restore();

    // Crisp glacial cube edges
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-cw / 2, topY, cw, ch);
    ctx.beginPath();
    ctx.moveTo(-cw / 2, topY);
    ctx.lineTo(-cw / 2 + bevel, topY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2 + bevel, topY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2 + bevel, botY - Math.round(bevel * 0.7));
    ctx.lineTo(cw / 2, botY);
    ctx.moveTo(cw / 2, topY);
    ctx.lineTo(cw / 2 + bevel, topY - Math.round(bevel * 0.7));
    ctx.stroke();

    // Twinkling frost sparkles around cube corners
    const spTick = Math.floor(time / 180 + mob.x) % 4;
    ctx.fillStyle = '#ffffff';
    if (spTick === 0 || spTick === 2) {
      ctx.fillRect(-cw / 2 - 2, topY + 2, 3, 3);
    }
    if (spTick === 1 || spTick === 3) {
      ctx.fillRect(cw / 2 + bevel - 2, topY - Math.round(bevel * 0.7) + 4, 3, 3);
    }
    if (spTick === 2) {
      ctx.fillRect(cw / 2 - 3, botY - 5, 3, 3);
    }
    ctx.restore();
  }

  // Status indicators
  if (poisoned) {
    px(ctx, -4, -s - 10, 8, 3, '#4ade80');
  } else if (burning) {
    px(ctx, -4, -s - 10, 8, 3, '#fb923c');
  }

  // HP Bar
  const barW = mob.isBoss ? 54 : 32;
  const pct = Math.max(0, Math.min(1, mob.hp / mob.maxHp));
  px(ctx, -barW / 2, -s - 15, barW, 5, '#09090d');
  px(ctx, -barW / 2 + 1, -s - 14, (barW - 2) * pct, 3, mob.isBoss ? '#f59e0b' : '#ef4444');

  // Boss / Elite Name
  if (mob.isBoss || mob.isElite || isTarget) {
    ctx.font = 'bold 10px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = mob.isBoss
      ? '#fde047'
      : mob.isHardElite
      ? '#fb7185'
      : mob.isElite
      ? '#c084fc'
      : '#e2e8f0';
    ctx.fillText(mob.name, 0, -s - 20);
  }

  ctx.restore();
}

export function drawNpcPixelSprite(
  ctx: CanvasRenderingContext2D,
  npc: NpcEntity,
  time: number,
  questMarker?: '!' | '?' | null,
  speechBubble?: string | null
) {
  const bob = Math.sin(time * 0.004 + npc.x) * 1.5;
  ctx.save();
  ctx.translate(Math.round(npc.x), Math.round(npc.y));

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(-10, 12, 20, 5);

  if (npc.id === 'npc_hanzo' || npc.name.toLowerCase().includes('hanzo') || npc.name.toLowerCase().includes('hans')) {
    // 4-Frame 16-Bit Blacksmith Hammering Anvil Animation (Frames 0..3)
    const smithFrame = Math.floor(time / 260) % 4;
    const outline = '#09090d';
    const skin = '#ecc29c';
    const skinSh = '#c68d65';
    const apron = '#b48a5a';
    const apronSh = '#7c5832';
    const clothDark = '#27272a';
    const bandana = '#f5f5f4';
    const bandanaSh = '#a8a29e';
    const glove = '#57534e';

    const leanX = smithFrame === 1 ? -1 : smithFrame === 2 ? 2 : smithFrame === 3 ? 1 : 0;
    const leanY = smithFrame === 1 ? -1 : smithFrame === 2 ? 2 : smithFrame === 3 ? 1 : 0;

    // Wider ground shadow covering blacksmith + stone anvil pedestal
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(-16, 13, 38, 6);

    // === BLACKSMITH BODY (behind/left of anvil) ===
    // Boots & dark trousers
    px(ctx, -14 + leanX, 6, 5, 9, outline);
    px(ctx, -13 + leanX, 7, 3, 7, '#57534e');
    px(ctx, -7 + leanX, 7, 5, 8, outline);
    px(ctx, -6 + leanX, 8, 3, 6, clothDark);

    // Torso + Leather Apron + Belt
    px(ctx, -12 + leanX, -8 + leanY, 13, 16, outline);
    px(ctx, -11 + leanX, -7 + leanY, 11, 14, clothDark);
    px(ctx, -10 + leanX, -6 + leanY, 9, 13, apron);
    px(ctx, -10 + leanX, 0 + leanY, 9, 2, '#78350f'); // belt
    px(ctx, -7 + leanX, 0 + leanY, 3, 2, '#eab308'); // buckle
    px(ctx, -9 + leanX, 3 + leanY, 7, 4, apronSh);

    // Muscular left shoulder & gloved steady hand resting on anvil edge
    px(ctx, -2 + leanX, -6 + leanY, 4, 5, skin);
    px(ctx, 1, -5, 4, 4, glove);

    // Head + White/Cream Bandana Cap
    px(ctx, -10 + leanX, -18 + leanY, 11, 11, outline);
    px(ctx, -8 + leanX, -15 + leanY, 8, 7, skin);
    px(ctx, -8 + leanX, -10 + leanY, 8, 2, skinSh);
    px(ctx, -4 + leanX, -13 + leanY, 2, 2, '#18181b'); // focused eye
    // Bandana cap + knot tail
    px(ctx, -11 + leanX, -20 + leanY, 12, 5, outline);
    px(ctx, -10 + leanX, -19 + leanY, 10, 4, bandana);
    px(ctx, -10 + leanX, -16 + leanY, 10, 1, bandanaSh);
    px(ctx, -13 + leanX, -18 + leanY, 3, 3, bandanaSh);

    // === STONE PEDESTAL & IRON ANVIL ===
    // Stone base
    px(ctx, 1, 5, 19, 11, outline);
    px(ctx, 2, 6, 17, 9, '#44403c');
    px(ctx, 4, 7, 6, 4, '#57534e');
    px(ctx, 11, 7, 7, 4, '#292524');
    px(ctx, 3, 12, 7, 3, '#292524');
    px(ctx, 11, 12, 7, 3, '#57534e');

    // Iron anvil body + horn
    px(ctx, 0, -2, 21, 8, outline);
    px(ctx, 1, -1, 18, 4, '#71717a'); // top face
    px(ctx, 16, -1, 5, 2, '#a1a1aa'); // anvil horn tip
    px(ctx, 5, 3, 10, 4, '#3f3f46'); // waist

    // White-hot / Orange Glowing Ingot on Anvil
    px(ctx, 5, -3, 8, 3, '#ea580c');
    px(ctx, 6, -3, 6, 2, smithFrame >= 2 ? '#fef08a' : '#fb923c');

    // === ANIMATED HAMMER & RIGHT ARM (4 Frames) ===
    if (smithFrame === 0) {
      // Frame 0: Ready low stance holding hammer down at side
      px(ctx, -15, -5, 5, 8, skin);
      px(ctx, -15, 1, 4, 4, glove);
      px(ctx, -17, 2, 7, 2, '#78350f'); // handle
      px(ctx, -19, 0, 5, 6, outline);
      px(ctx, -18, 1, 4, 4, '#94a3b8'); // hammer head
    } else if (smithFrame === 1) {
      // Frame 1: High overhead wind-up!
      px(ctx, -15, -18, 5, 8, skin);
      px(ctx, -16, -22, 4, 4, glove);
      px(ctx, -17, -26, 2, 7, '#78350f'); // handle angled up
      px(ctx, -20, -28, 7, 5, outline);
      px(ctx, -19, -27, 5, 3, '#cbd5e1');
    } else if (smithFrame === 2) {
      // Frame 2: Heavy Strike Down + Bright Spark Burst!
      px(ctx, -10, -6, 6, 7, skin);
      px(ctx, -5, -4, 5, 4, glove);
      px(ctx, -2, -5, 7, 2, '#78350f'); // handle striking forward
      px(ctx, 4, -8, 6, 6, outline);
      px(ctx, 5, -7, 4, 4, '#cbd5e1');

      // Impact Flash & Diagonal Spark Rays
      px(ctx, 4, -6, 9, 5, '#fef08a');
      px(ctx, 6, -5, 5, 3, '#ffffff');
      ctx.save();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(18, -14);
      ctx.moveTo(8, -4);
      ctx.lineTo(20, -5);
      ctx.moveTo(8, -4);
      ctx.lineTo(-2, -13);
      ctx.moveTo(8, -4);
      ctx.lineTo(16, 4);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(16, -12);
      ctx.moveTo(8, -4);
      ctx.lineTo(17, -4);
      ctx.stroke();
      ctx.restore();
    } else {
      // Frame 3: Rebound & Floating Hot Embers
      px(ctx, -11, -7, 5, 7, skin);
      px(ctx, -7, -6, 5, 4, glove);
      px(ctx, -3, -8, 7, 2, '#78350f');
      px(ctx, 2, -12, 6, 6, outline);
      px(ctx, 3, -11, 4, 4, '#94a3b8');

      // Rising Sparks / Embers
      px(ctx, 13, -11, 2, 2, '#fde047');
      px(ctx, 18, -15, 2, 2, '#f97316');
      px(ctx, 16, -7, 2, 2, '#fde047');
      px(ctx, 21, -10, 2, 2, '#ef4444');
    }
  } else if (
    npc.id === 'npc_amy' ||
    npc.name.toLowerCase().includes('amy') ||
    npc.role.toLowerCase().includes('pocion')
  ) {
    // Chunky 16-bit Potion Girl matching updated sheet:
    // IDLE (4f), WALK (4f), RUN (4f), ATTACK (4f red orb), CAST (4f pink aura) — NO death animation
    const animState = npc.animState || 'idle';
    const dir = npc.facing === -1 ? -1 : 1;

    const outline = '#120907';
    const kerchief = '#ffffff';
    const kerchiefSh = '#cbd5e1';
    const hairDark = '#5c1f0c';
    const hairMid = '#9a3412';
    const hairLight = '#c2410c';
    const skin = '#fbd3b6';
    const skinSh = '#e5a985';
    const dressRed = '#dc2626';
    const dressDark = '#991b1b';
    const goldTrim = '#facc15';
    const apronWhite = '#ffffff';
    const apronSh = '#e2e8f0';
    const satchelCol = '#854d0e';
    const satchelDark = '#451a03';
    const shoeCol = '#dc2626';

    let frame = 0;
    if (animState === 'walk') {
      frame = Math.floor((npc.walkPhase ?? time * 0.006) * 1.1) % 4;
    } else if (animState === 'run') {
      frame = Math.floor((npc.walkPhase ?? time * 0.009) * 1.35) % 4;
    } else if (animState === 'attack' || animState === 'cast') {
      if (npc.stateUntil && npc.stateUntil >= time) {
        const elapsed = Math.max(0, 1000 - (npc.stateUntil - time));
        frame = Math.min(3, Math.floor(elapsed / 250));
      } else {
        frame = Math.floor(time / 250) % 4;
      }
    } else {
      frame = Math.floor(time / 260) % 4;
    }

    ctx.save();
    ctx.scale(dir, 1);

    const bodyBob =
      animState === 'idle'
        ? frame === 1 || frame === 3
          ? -1
          : 0
        : animState === 'walk'
        ? frame === 1 || frame === 3
          ? -1
          : 0
        : animState === 'run'
        ? frame === 1 || frame === 3
          ? -2
          : 0
        : 0;
    const bodyLean =
      animState === 'run'
        ? 2
        : animState === 'attack'
        ? frame === 1 || frame === 2
          ? 2
          : 0
        : animState === 'cast'
        ? frame >= 1
          ? 1
          : 0
        : 0;

    // 1. Thick wavy chestnut ponytail behind back
    if (animState === 'run') {
      const lag = frame % 2;
      px(ctx, -14 - lag, -14 + bodyBob, 10, 13, outline);
      px(ctx, -13 - lag, -13 + bodyBob, 8, 11, hairMid);
      px(ctx, -12 - lag, -12 + bodyBob, 5, 4, hairLight);
      px(ctx, -13 - lag, -6 + bodyBob, 6, 4, hairDark);
    } else {
      const sway = animState === 'walk' && (frame === 1 || frame === 2) ? -1 : 0;
      px(ctx, -10 + sway, -14 + bodyBob, 8, 18, outline);
      px(ctx, -9 + sway, -13 + bodyBob, 6, 16, hairMid);
      px(ctx, -8 + sway, -11 + bodyBob, 4, 4, hairLight);
      px(ctx, -9 + sway, -5 + bodyBob, 5, 8, hairDark);
    }

    // 2. Legs & Red Shoes
    if (animState === 'idle') {
      px(ctx, -5, 8, 4, 5, outline);
      px(ctx, -4, 9, 3, 3, shoeCol);
      px(ctx, 1, 8, 4, 5, outline);
      px(ctx, 2, 9, 3, 3, shoeCol);
    } else if (animState === 'walk') {
      const walkLegs: [number, number][] = [
        [-3, 2],
        [-1, 1],
        [2, -3],
        [1, -1],
      ];
      const [lx, rx] = walkLegs[frame];
      px(ctx, -4 + lx, 8, 4, 5, outline);
      px(ctx, -3 + lx, 9, 3, 3, shoeCol);
      px(ctx, 1 + rx, 8, 4, 5, outline);
      px(ctx, 2 + rx, 9, 3, 3, shoeCol);
    } else if (animState === 'run') {
      const runLegs: [number, number, number, number][] = [
        [3, 8, -6, 8],
        [4, 7, -5, 9],
        [-5, 9, 3, 8],
        [-6, 7, 4, 8],
      ];
      const [fx, fy, bx, by] = runLegs[frame];
      px(ctx, bx, by, 4, 5, outline);
      px(ctx, bx + 1, by + 1, 3, 3, shoeCol);
      px(ctx, fx, fy, 4, 5, outline);
      px(ctx, fx + 1, fy + 1, 3, 3, shoeCol);
    } else {
      const wide = frame === 1 || frame === 2 ? 1 : 0;
      px(ctx, -6 - wide, 8, 4, 5, outline);
      px(ctx, -5 - wide, 9, 3, 3, shoeCol);
      px(ctx, 2 + wide, 8, 4, 5, outline);
      px(ctx, 3 + wide, 9, 3, 3, shoeCol);
    }

    // 3. Red Skirt + Gold Hem + Crisp White Apron
    const flare = animState === 'run' ? 2 : animState === 'walk' && frame % 2 === 0 ? 1 : 0;
    px(ctx, -7 - flare + bodyLean, 0 + bodyBob, 15 + flare * 2, 10, outline);
    px(ctx, -6 - flare + bodyLean, 1 + bodyBob, 13 + flare * 2, 8, dressRed);
    px(ctx, -6 - flare + bodyLean, 1 + bodyBob, 3, 8, dressDark);
    px(ctx, -6 - flare + bodyLean, 8 + bodyBob, 13 + flare * 2, 1, goldTrim);
    // White Apron on front
    px(ctx, 0 + bodyLean, 1 + bodyBob, 7 + Math.min(1, flare), 7, apronWhite);
    px(ctx, 0 + bodyLean, 1 + bodyBob, 2, 7, apronSh);
    px(ctx, 0 + bodyLean, 7 + bodyBob, 7 + Math.min(1, flare), 1, goldTrim);

    // 4. Red Bodice + Gold Waist Belt
    px(ctx, -5 + bodyLean, -6 + bodyBob, 11, 7, outline);
    px(ctx, -4 + bodyLean, -5 + bodyBob, 9, 5, dressRed);
    px(ctx, -1 + bodyLean, -5 + bodyBob, 5, 3, apronWhite);
    px(ctx, -4 + bodyLean, -1 + bodyBob, 9, 1, goldTrim);

    // 5. Leather Satchel on hip
    px(ctx, -8 + bodyLean, 1 + bodyBob, 5, 6, outline);
    px(ctx, -7 + bodyLean, 2 + bodyBob, 3, 4, satchelCol);
    px(ctx, -7 + bodyLean, 4 + bodyBob, 3, 1, satchelDark);

    // 6. Chunky Chibi Head, Tall Eyes & White Bonnet/Kerchief
    px(ctx, -6 + bodyLean, -18 + bodyBob, 13, 12, outline);
    px(ctx, -4 + bodyLean, -15 + bodyBob, 10, 8, skin);
    px(ctx, -4 + bodyLean, -9 + bodyBob, 10, 2, skinSh);
    // Chestnut bangs
    px(ctx, -5 + bodyLean, -17 + bodyBob, 11, 4, hairMid);
    px(ctx, -2 + bodyLean, -16 + bodyBob, 6, 2, hairLight);
    px(ctx, 3 + bodyLean, -15 + bodyBob, 2, 4, hairDark);
    // Tall 2px dark eyes (right + subtle left side)
    px(ctx, 0 + bodyLean, -13 + bodyBob, 2, 3, '#120907');
    px(ctx, 4 + bodyLean, -13 + bodyBob, 2, 3, '#120907');
    // White Kerchief Cap + Tail
    px(ctx, -8 + bodyLean, -20 + bodyBob, 13, 5, outline);
    px(ctx, -7 + bodyLean, -19 + bodyBob, 11, 4, kerchief);
    px(ctx, -7 + bodyLean, -16 + bodyBob, 11, 1, kerchiefSh);
    px(ctx, -11 + bodyLean - (animState === 'run' ? 2 : 0), -18 + bodyBob, 4, 3, outline);
    px(ctx, -10 + bodyLean - (animState === 'run' ? 2 : 0), -17 + bodyBob, 3, 2, kerchiefSh);

    // 7. Puffed White Sleeve + Arm + Potion Attack / Pink Cast VFX
    px(ctx, -1 + bodyLean, -6 + bodyBob, 4, 4, apronWhite);
    px(ctx, -1 + bodyLean, -4 + bodyBob, 2, 2, apronSh);

    if (animState === 'attack') {
      // 4-frame Attack: hold red potion -> thrust red potion -> bright red orb burst -> retract
      if (frame === 0) {
        px(ctx, 3 + bodyLean, -4 + bodyBob, 4, 3, skin);
        // Bright Red Potion Bottle
        px(ctx, 6 + bodyLean, -7 + bodyBob, 3, 2, '#e2e8f0');
        px(ctx, 5 + bodyLean, -5 + bodyBob, 5, 6, outline);
        px(ctx, 6 + bodyLean, -4 + bodyBob, 3, 4, '#ef4444');
        px(ctx, 6 + bodyLean, -4 + bodyBob, 2, 2, '#fecaca');
      } else if (frame === 1 || frame === 2) {
        px(ctx, 3 + bodyLean, -5 + bodyBob, 6, 3, skin);
        const orbX = frame === 1 ? 11 + bodyLean : 15 + bodyLean;
        const orbY = -4 + bodyBob;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(orbX, orbY, frame === 1 ? 5 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(orbX, orbY, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (frame === 2) {
          px(ctx, orbX - 4, orbY - 8, 2, 2, '#fb7185');
          px(ctx, orbX - 3, orbY + 6, 2, 2, '#ef4444');
        }
      } else {
        px(ctx, 3 + bodyLean, -3 + bodyBob, 3, 4, skin);
      }
    } else if (animState === 'cast') {
      // 4-frame Cast: extend red potion -> turns bright pink w/ sparkles -> pink energy orb -> full magenta aura ring!
      px(ctx, 3 + bodyLean, -5 + bodyBob, 6, 3, skin);
      const bx = 9 + bodyLean;
      const by = -7 + bodyBob;
      if (frame === 0 || frame === 1) {
        const liq = frame === 0 ? '#ef4444' : '#ec4899';
        const hi = frame === 0 ? '#fecaca' : '#fbcfe8';
        px(ctx, bx + 1, by - 2, 3, 2, '#e2e8f0');
        px(ctx, bx, by, 5, 6, outline);
        px(ctx, bx + 1, by + 1, 3, 4, liq);
        px(ctx, bx + 1, by + 1, 2, 2, hi);
        if (frame === 1) {
          px(ctx, bx + 1, by - 6, 2, 2, '#f472b6');
          px(ctx, bx + 6, by - 2, 2, 2, '#fbcfe8');
        }
      } else {
        // Pink magic orb + swirling magenta sparkles (Frame 2 -> Frame 3 full aura!)
        const orbX = bx + 4;
        const orbY = by + 3;
        ctx.save();
        ctx.globalAlpha = frame === 3 ? 0.92 : 0.78;
        ctx.fillStyle = '#db2777';
        ctx.beginPath();
        ctx.arc(orbX, orbY, frame === 3 ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(orbX, orbY, frame === 3 ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(orbX, orbY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sparkle stars around Potion Girl
        px(ctx, orbX - 2, orbY - 9, 2, 2, '#f472b6');
        px(ctx, orbX + 5, orbY - 6, 2, 2, '#fbcfe8');
        px(ctx, orbX + 4, orbY + 6, 2, 2, '#ec4899');
        if (frame === 3) {
          px(ctx, -11, -14, 2, 2, '#f472b6');
          px(ctx, -13, -3, 2, 2, '#ec4899');
          px(ctx, -9, 7, 2, 2, '#fbcfe8');
          px(ctx, 2, -23, 2, 2, '#f472b6');
          px(ctx, 11, -16, 2, 2, '#ec4899');
        }
      }
    } else if (animState === 'run') {
      const pump = frame % 2 === 0 ? 1 : -1;
      px(ctx, 3 + bodyLean, -4 + bodyBob + pump, 4, 3, skin);
    } else if (animState === 'walk') {
      const armSw = frame === 0 ? -1 : frame === 2 ? 2 : 0;
      px(ctx, 2 + bodyLean + armSw, -3 + bodyBob, 3, 4, skin);
    } else {
      const handBob = frame === 1 || frame === 3 ? -1 : 0;
      px(ctx, 2 + bodyLean, -3 + bodyBob + handBob, 3, 4, skin);
    }

    ctx.restore();
  } else if (npc.id === 'npc_goblin') {
    // 16-Bit Animated Chaos Goblin — Artificer Goggles, Cream Vest, Silver Belt Buckle & Glowing Chaos Jewel
    const gFrame = Math.floor(time / 270) % 4;
    const gBob = gFrame === 1 || gFrame === 3 ? -1 : 0;
    const handLift = gFrame === 1 ? -1 : gFrame === 2 ? -2 : 0;
    const sparklePhase = Math.floor(time / 160) % 4;

    const outline = '#1a2409';
    const skinDark = '#3f5716';
    const skinMid = '#658529';
    const skinLight = '#84a93c';
    const shoeGreen = '#a3e635';
    const vestLight = '#f5ebd1';
    const vestMid = '#d6c69e';
    const vestDark = '#a6946c';
    const beltBrown = '#78350f';
    const strapLight = '#b45309';
    const silverBright = '#f8fafc';
    const silverMid = '#94a3b8';
    const silverDark = '#475569';
    const chaosCyan = '#38bdf8';
    const chaosLight = '#bae6fd';

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(-11, 13, 22, 5);

    // 1. Legs, Brown Shin Wraps & Green Goblin Shoes
    // Right leg (planted forward-left)
    px(ctx, -6, 3, 4, 10, outline);
    px(ctx, -5, 4, 3, 4, skinDark);
    px(ctx, -5, 7, 3, 4, beltBrown); // brown shin wrap
    px(ctx, -9, 11, 6, 3, outline);
    px(ctx, -8, 11, 4, 2, skinLight);
    px(ctx, -8, 11, 2, 1, shoeGreen);
    // Left leg (planted back-right)
    px(ctx, 2, 4, 4, 10, outline);
    px(ctx, 3, 4, 3, 4, skinDark);
    px(ctx, 3, 7, 3, 4, beltBrown); // brown shin wrap
    px(ctx, 1, 12, 5, 3, outline);
    px(ctx, 2, 12, 3, 2, skinLight);
    px(ctx, 2, 12, 2, 1, shoeGreen);

    // 2. Torso, Sleeveless Cream/Beige Open Vest & Belt + Big Silver Buckle
    px(ctx, -6, -7 + gBob, 13, 12, outline);
    px(ctx, -5, -6 + gBob, 11, 7, vestMid); // chest wrap
    // Left & right open cream vest lapels hanging down over thighs
    px(ctx, -6, -6 + gBob, 4, 12, vestLight);
    px(ctx, -6, 2 + gBob, 3, 5, vestMid);
    px(ctx, 2, -6 + gBob, 5, 14, vestLight);
    px(ctx, 4, 2 + gBob, 3, 6, vestDark);
    // Brown leather belt
    px(ctx, -5, 0 + gBob, 11, 3, beltBrown);
    px(ctx, -4, 0 + gBob, 9, 1, strapLight);
    // Big Round Silver Belt Buckle
    px(ctx, -2, -1 + gBob, 5, 5, outline);
    px(ctx, -1, 0 + gBob, 3, 3, silverMid);
    px(ctx, -1, 0 + gBob, 2, 2, silverBright);

    // 3. Left Arm (bent sharply resting hand on hip)
    px(ctx, 6, -6 + gBob, 5, 5, outline);
    px(ctx, 6, -5 + gBob, 4, 4, skinMid);
    px(ctx, 8, -3 + gBob, 3, 5, outline);
    px(ctx, 8, -2 + gBob, 2, 4, skinLight);
    px(ctx, 5, 0 + gBob, 4, 3, skinMid); // hand on hip

    // 4. Right Arm Extended Forward Holding the Glowing Chaos Jewel!
    px(ctx, -9, -6 + gBob, 4, 6, outline);
    px(ctx, -8, -5 + gBob, 3, 5, skinMid);
    px(ctx, -12, -2 + gBob + handLift, 5, 4, outline);
    px(ctx, -11, -1 + gBob + handLift, 4, 3, skinLight);
    px(ctx, -14, -1 + gBob + handLift, 4, 4, outline);
    px(ctx, -13, 0 + gBob + handLift, 3, 3, skinMid); // cupped palm

    // Glowing Silver-and-Cyan Chaos Jewel in Right Hand
    const jx = -14;
    const jy = -6 + gBob + handLift;
    ctx.save();
    ctx.globalAlpha = gFrame === 2 ? 0.65 : 0.4;
    ctx.fillStyle = chaosCyan;
    ctx.beginPath();
    ctx.arc(jx + 2, jy + 2, gFrame === 2 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    px(ctx, jx, jy, 5, 6, outline);
    px(ctx, jx + 1, jy + 2, 3, 3, silverBright); // silver setting
    px(ctx, jx + 2, jy + 3, 2, 2, silverMid);
    px(ctx, jx + 1, jy - 1, 3, 3, chaosCyan); // glowing blue crystal top
    px(ctx, jx + 2, jy, 1, 1, '#ffffff');
    // Twinkling Chaos sparks around the held crystal
    if (sparklePhase === 0 || sparklePhase === 2) {
      px(ctx, jx - 3, jy - 3, 2, 2, chaosLight);
      px(ctx, jx + 5, jy - 2, 1, 2, '#facc15');
    } else {
      px(ctx, jx + 1, jy - 5, 2, 2, '#ffffff');
      px(ctx, jx - 2, jy + 4, 1, 2, chaosCyan);
    }

    // 5. Goblin Head, Long Pointed Ears, Sly Grin & Artificer Goggles
    // Pointed left & right ears
    px(ctx, -12, -17 + gBob, 6, 4, outline);
    px(ctx, -11, -16 + gBob, 5, 2, skinLight);
    px(ctx, -10, -15 + gBob, 4, 1, skinDark);
    px(ctx, 5, -15 + gBob, 6, 4, outline);
    px(ctx, 5, -14 + gBob, 5, 2, skinLight);
    px(ctx, 5, -13 + gBob, 4, 1, skinDark);
    // Head silhouette
    px(ctx, -6, -18 + gBob, 11, 11, outline);
    px(ctx, -5, -17 + gBob, 9, 9, skinMid);
    px(ctx, -4, -17 + gBob, 7, 3, skinLight);
    px(ctx, -3, -10 + gBob, 5, 2, skinDark); // chin
    // Mischievous open grin + red tongue
    px(ctx, -4, -12 + gBob, 4, 2, outline);
    px(ctx, -3, -11 + gBob, 2, 1, '#fb7185');
    // Leather Goggle Strap + Two Round Silver Lenses
    px(ctx, -6, -16 + gBob, 11, 3, beltBrown);
    px(ctx, -2, -17 + gBob, 3, 4, strapLight); // nose bridge
    // Left lens
    px(ctx, -6, -16 + gBob, 4, 4, outline);
    px(ctx, -5, -15 + gBob, 3, 2, silverMid);
    px(ctx, -5, -15 + gBob, 1, 1, silverBright);
    // Right lens
    px(ctx, 0, -16 + gBob, 4, 4, outline);
    px(ctx, 1, -15 + gBob, 3, 2, silverMid);
    px(ctx, 1, -15 + gBob, 1, 1, sparklePhase === 1 ? '#ffffff' : silverBright);
  } else if (npc.action === 'vault') {
    // 8-Frame 16-Bit Animated Crimson & Gold City Vault Chest ("Baúl de Ciudad")
    const chestFrame = Math.floor(time / 250) % 8;
    const outline = '#120907';
    const woodRed = '#b91c1c';
    const woodDark = '#7f1d1d';
    const woodLight = '#dc2626';
    const goldLight = '#fde047';
    const goldMid = '#eab308';
    const goldDark = '#b45309';

    // Lid lift offset per frame (0: closed -> 3..5: wide open -> 7: closing)
    const lidLift = [0, 2, 5, 7, 7, 7, 6, 3][chestFrame];
    const showRays = chestFrame >= 3 && chestFrame <= 5;
    const showTreasure = chestFrame >= 4 && chestFrame <= 7;
    const showOuterSparkles = chestFrame === 5 || chestFrame === 6;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-14, 12, 28, 5);

    // Lower chest box (base)
    px(ctx, -13, 0, 26, 14, outline);
    px(ctx, -12, 1, 24, 12, woodDark);
    px(ctx, -10, 2, 14, 9, woodRed); // front panel
    px(ctx, 5, 2, 6, 9, woodDark); // shaded side face

    // Gold frame straps, corner rivets & lower trim on base
    px(ctx, -13, 0, 26, 3, outline);
    px(ctx, -12, 1, 24, 2, goldMid);
    px(ctx, -12, 1, 16, 1, goldLight);
    px(ctx, -12, 11, 24, 2, goldDark);
    px(ctx, -12, 11, 16, 1, goldMid);

    // Left / Center / Right vertical gold bands on base
    px(ctx, -12, 1, 3, 12, goldMid);
    px(ctx, -11, 2, 1, 10, goldLight);
    px(ctx, 2, 1, 3, 12, goldMid);
    px(ctx, 3, 2, 1, 10, goldLight);
    px(ctx, 10, 1, 2, 12, goldDark);

    // Dark chest cavity revealed when lid opens
    if (lidLift > 0) {
      px(ctx, -11, 0 - Math.min(4, lidLift), 22, Math.min(5, lidLift) + 1, '#1c0f0a');
    }

    // Golden Treasure Pile, Blue/Red Gems & Sunbeam Rays inside open chest (Frames 3..7)
    if (showRays) {
      ctx.save();
      ctx.globalAlpha = chestFrame === 4 || chestFrame === 5 ? 0.8 : 0.55;
      const beamCols = [-7, -2, 3, 7];
      for (const bx of beamCols) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx, -13, 2, 14);
      }
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(-10, -11, 20, 12);
      ctx.restore();
    }

    if (showTreasure) {
      // Heap of gleaming gold coins
      px(ctx, -9, -1, 17, 3, '#f59e0b');
      px(ctx, -8, -3, 14, 3, '#fde047');
      px(ctx, -5, -4, 8, 2, '#fef9c3');
      // Blue sapphire gem (left) & crimson ruby gem (right)
      if (chestFrame <= 6) {
        px(ctx, -7, -3, 3, 3, '#0284c7');
        px(ctx, -6, -3, 2, 2, '#7dd3fc');
      }
      px(ctx, 3, -3, 3, 3, '#dc2626');
      px(ctx, 4, -3, 2, 2, '#fca5a5');
    }

    // Animated Domed Lid (crimson panels + 3 curved golden straps)
    const lidY = -9 - lidLift;
    px(ctx, -13, lidY, 26, 10, outline);
    px(ctx, -11, lidY - 2, 22, 3, outline);
    px(ctx, -12, lidY + 1, 24, 8, woodRed);
    px(ctx, -10, lidY - 1, 20, 3, woodLight);
    px(ctx, 5, lidY + 1, 6, 8, woodDark); // shaded right lid curve
    // Left, center, and right golden domed straps
    px(ctx, -12, lidY, 3, 9, goldMid);
    px(ctx, -11, lidY + 1, 1, 7, goldLight);
    px(ctx, -3, lidY - 1, 3, 10, goldMid);
    px(ctx, -2, lidY, 1, 8, goldLight);
    px(ctx, 3, lidY, 3, 9, goldMid);
    px(ctx, 4, lidY + 1, 1, 7, goldLight);
    px(ctx, 10, lidY + 1, 2, 8, goldDark);
    // Lid bottom golden rim
    px(ctx, -12, lidY + 8, 24, 2, goldLight);
    px(ctx, -12, lidY + 9, 24, 1, goldDark);

    // Front Golden Shield Keyhole Lock (moves with seam/base cleanly)
    const lockY = lidLift >= 3 ? 2 : 0;
    px(ctx, -6, lockY - 1, 6, 7, outline);
    px(ctx, -5, lockY, 4, 5, goldLight);
    px(ctx, -5, lockY + 3, 4, 2, goldMid);
    px(ctx, -4, lockY + 1, 2, 3, outline); // keyhole slot

    // 4-point Golden Cross Sparkles around chest during peak open frames (Frames 5 & 6)
    if (showOuterSparkles) {
      const spOffset = chestFrame === 5 ? 0 : 1;
      const drawSpark = (sx: number, sy: number) => {
        px(ctx, sx, sy - 2, 1, 5, goldLight);
        px(ctx, sx - 2, sy, 5, 1, goldLight);
        px(ctx, sx, sy, 1, 1, '#ffffff');
      };
      drawSpark(-17, -4 - spOffset);
      drawSpark(16, -6 + spOffset);
      drawSpark(-15, 9 + spOffset);
      drawSpark(15, 7 - spOffset);
    }
  } else if (npc.id === 'npc_marlon' || npc.name.toLowerCase().includes('marlon')) {
    // 16-Bit Animated Sabio Marlon — Silver-White & Ice-Blue Dragon Knight + Glowing Crystal Glaive
    const mFrame = Math.floor(time / 300) % 4;
    const breathe = mFrame === 1 || mFrame === 2 ? -1 : 0;
    const armShift = mFrame === 2 ? -1 : 0;
    const shimmerStep = Math.floor(time / 180) % 6;

    const navy = '#0f172a';
    const steelDark = '#334155';
    const steelMid = '#94a3b8';
    const silver = '#e2e8f0';
    const white = '#ffffff';
    const iceBlue = '#38bdf8';
    const iceLight = '#bae6fd';
    const goldAccent = '#facc15';

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(-11, 13, 22, 5);

    // 1. Diagonal Crystalline Glaive / Halberd slung behind back (bottom-left -> top-right)
    const glaiveShift = breathe;
    // Lower cyan crystal tail peeking below hip
    px(ctx, -8, 4 + glaiveShift, 2, 2, iceBlue);
    px(ctx, -9, 6 + glaiveShift, 2, 2, iceLight);
    px(ctx, -7, 2 + glaiveShift, 2, 2, navy);
    // Diagonal shaft rising over right shoulder
    for (let i = 0; i < 12; i++) {
      const sx = 2 + Math.floor(i * 0.75);
      const sy = -10 - i + glaiveShift;
      px(ctx, sx, sy, 2, 2, i === 5 ? goldAccent : navy);
      px(ctx, sx, sy, 1, 1, i === 5 ? '#fef08a' : silver);
    }
    // Curved Glowing Ice-White Glaive Blade at top-right
    const gx = 10;
    const gy = -22 + glaiveShift;
    px(ctx, gx - 1, gy, 3, 2, goldAccent);
    px(ctx, gx, gy - 5, 4, 6, iceBlue);
    px(ctx, gx + 1, gy - 6, 4, 5, white);
    px(ctx, gx + 3, gy - 9, 4, 5, iceLight);
    px(ctx, gx + 4, gy - 10, 3, 4, white);
    px(ctx, gx + 6, gy - 12, 2, 3, iceLight);
    // Curved secondary hook blade
    px(ctx, gx + 3, gy - 3, 3, 4, steelDark);
    px(ctx, gx + 4, gy - 4, 2, 4, iceBlue);
    // Travelling glint sparkle along glaive blade
    if (shimmerStep < 4) {
      px(ctx, gx + shimmerStep + 1, gy - 4 - shimmerStep * 2, 2, 2, white);
    }

    // 2. Heroic Planted Armored Legs & Sabatons
    // Left leg
    px(ctx, -7, 3, 5, 11, navy);
    px(ctx, -6, 3, 3, 9, silver);
    px(ctx, -6, 4, 2, 3, white);
    px(ctx, -8, 11, 5, 3, navy);
    px(ctx, -7, 12, 4, 2, silver);
    // Right leg
    px(ctx, 2, 3, 5, 11, navy);
    px(ctx, 3, 3, 3, 9, silver);
    px(ctx, 3, 4, 2, 3, white);
    px(ctx, 2, 11, 5, 3, navy);
    px(ctx, 3, 12, 4, 2, silver);
    // Knee-guards with subtle cyan highlight
    px(ctx, -6, 6, 3, 2, iceLight);
    px(ctx, 3, 6, 3, 2, iceLight);

    // 3. Armored Tassets (hip plates) & Dark Waist Core
    px(ctx, -7, -1 + breathe, 14, 6, navy);
    px(ctx, -6, 0 + breathe, 4, 4, silver);
    px(ctx, 2, 0 + breathe, 4, 4, silver);
    px(ctx, -2, 0 + breathe, 4, 4, steelDark);
    px(ctx, -1, 1 + breathe, 2, 2, iceBlue);

    // 4. Sculpted Silver-White Chestplate (V-chevron plates)
    px(ctx, -7, -11 + breathe, 14, 11, navy);
    px(ctx, -6, -10 + breathe, 12, 9, silver);
    px(ctx, -4, -9 + breathe, 8, 3, white);
    px(ctx, -5, -7 + breathe, 10, 2, iceLight);
    px(ctx, -3, -5 + breathe, 6, 3, steelMid);
    px(ctx, -1, -4 + breathe, 2, 3, navy);

    // 5. Layered Spiked Shoulder Pauldrons
    px(ctx, -11, -12 + breathe, 6, 6, navy);
    px(ctx, -10, -11 + breathe, 5, 4, white);
    px(ctx, -9, -13 + breathe, 2, 2, iceLight); // left shoulder spike
    px(ctx, 5, -12 + breathe, 6, 6, navy);
    px(ctx, 5, -11 + breathe, 5, 4, white);
    px(ctx, 7, -13 + breathe, 2, 2, iceLight); // right shoulder spike

    // 6. Arms + Iconic Cyan Triangular Forearm Wing-Fins
    // Left arm + fin
    px(ctx, -10, -6 + breathe + armShift, 4, 9, navy);
    px(ctx, -9, -5 + breathe + armShift, 3, 7, silver);
    px(ctx, -12, -4 + breathe + armShift, 3, 5, iceBlue);
    px(ctx, -11, -3 + breathe + armShift, 2, 3, white);
    // Right arm + fin
    px(ctx, 6, -6 + breathe + armShift, 4, 9, navy);
    px(ctx, 6, -5 + breathe + armShift, 3, 7, silver);
    px(ctx, 9, -4 + breathe + armShift, 3, 5, iceBlue);
    px(ctx, 9, -3 + breathe + armShift, 2, 3, white);

    // 7. Pointed Silver Knight Helm & Vertical T-Visor
    px(ctx, -4, -20 + breathe, 8, 9, navy);
    px(ctx, -3, -19 + breathe, 6, 7, silver);
    px(ctx, -2, -21 + breathe, 4, 3, white);
    px(ctx, 0, -23 + breathe, 2, 3, iceLight); // curved helm crest horn
    // Dark vertical T-visor
    px(ctx, -2, -16 + breathe, 4, 1, navy);
    px(ctx, -1, -16 + breathe, 2, 4, navy);
    px(ctx, -2, -15 + breathe, 1, 1, shimmerStep === 0 ? iceLight : steelDark);

    // Subtle heroic aura sparkles around armor
    if (mFrame === 1 || mFrame === 3) {
      px(ctx, mFrame === 1 ? -12 : 11, -14 + breathe, 2, 2, iceLight);
    }
  } else if (npc.id === 'npc_lumen' || npc.name.toLowerCase().includes('lumen')) {
    // 16-Bit Animated Tabernero Lumen — White Tavern Cap & Open Vest, Grey Sleeves, Crimson Sash & White Boots
    const lFrame = Math.floor(time / 270) % 4;
    const lBob = lFrame === 1 || lFrame === 3 ? -1 : 0;
    const gestureLift = lFrame === 1 ? -1 : lFrame === 2 ? -2 : 0;
    const sway = lFrame === 2 ? 1 : 0;

    const outline = '#0f0d12';
    const white = '#f8fafc';
    const silverLight = '#cbd5e1';
    const silverMid = '#94a3b8';
    const sleeveDark = '#3f3f46';
    const sleeveMid = '#52525b';
    const sleeveLight = '#71717a';
    const skin = '#e6be94';
    const skinMid = '#c69363';
    const skinDark = '#8d5b35';
    const sashRed = '#dc2626';
    const sashOrange = '#fb923c';
    const sashDark = '#7f1d1d';
    const goldCuff = '#eab308';

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-13, 12, 26, 5);

    // 1. Wide Planted Dark Trousers & Chunky White-Silver Cuffed Tavern Boots
    // Right leg (front-left)
    px(ctx, -9, 4, 6, 8, outline);
    px(ctx, -8, 4, 4, 4, sleeveDark);
    px(ctx, -11, 7, 7, 7, outline);
    px(ctx, -10, 8, 5, 4, silverLight);
    px(ctx, -10, 8, 3, 2, white);
    px(ctx, -10, 12, 5, 1, silverMid);
    // Left leg (back-right)
    px(ctx, 4, 4, 6, 8, outline);
    px(ctx, 5, 4, 4, 4, sleeveDark);
    px(ctx, 3, 7, 7, 7, outline);
    px(ctx, 4, 8, 5, 4, silverLight);
    px(ctx, 4, 8, 3, 2, white);
    px(ctx, 4, 12, 5, 1, silverMid);

    // 2. Torso: Crimson/Orange Inner Vest + Silver Belt + Open White Sleeveless Tavern Coat
    px(ctx, -7, -7 + lBob, 14, 13, outline);
    px(ctx, -3, -6 + lBob, 7, 7, sashDark);
    px(ctx, -2, -5 + lBob, 5, 4, sashRed);
    px(ctx, -1, -5 + lBob, 3, 2, sashOrange);
    // Dark waist & silver belt buckle
    px(ctx, -4, 0 + lBob, 8, 3, outline);
    px(ctx, -2, 0 + lBob, 4, 2, silverLight);
    // Open white tavern vest panels (left & right flaps draping down)
    px(ctx, -8, -8 + lBob, 5, 15, outline);
    px(ctx, -7, -7 + lBob, 4, 13, white);
    px(ctx, -7, 1 + lBob, 3, 5, silverLight);
    px(ctx, 3, -8 + lBob, 6, 15, outline);
    px(ctx, 4, -7 + lBob, 4, 13, white);
    px(ctx, 5, 1 + lBob, 3, 5, silverMid);

    // 3. Right Arm (grey sleeve down toward side/hip with gold cuff + welcoming gesture)
    px(ctx, -12, -7 + lBob, 5, 12, outline);
    px(ctx, -11, -6 + lBob, 4, 10, sleeveMid);
    px(ctx, -11, -6 + lBob, 2, 7, sleeveLight);
    px(ctx, -12, 2 + lBob, 5, 2, goldCuff); // gold wrist cuff
    px(ctx, -10, 4 + lBob + (lFrame === 1 ? -1 : 0), 4, 4, skinMid);

    // 4. Left Arm (bent forward welcoming/tending tavern with subtle animation)
    px(ctx, 7, -6 + lBob, 5, 7, outline);
    px(ctx, 7, -5 + lBob, 4, 5, sleeveMid);
    px(ctx, 9 + sway, -3 + lBob + gestureLift, 4, 5, outline);
    px(ctx, 9 + sway, -2 + lBob + gestureLift, 3, 4, skin);
    px(ctx, 10 + sway, 0 + lBob + gestureLift, 2, 2, skinMid);

    // Frothy Tavern Ale Mug held near left hand on frames 1-3 for lively tavern feel
    const mx = 11 + sway;
    const my = -6 + lBob + gestureLift;
    px(ctx, mx, my, 4, 5, outline);
    px(ctx, mx + 1, my + 1, 2, 3, '#b45309'); // wooden mug
    px(ctx, mx + 1, my, 2, 1, white); // foam cap
    if (lFrame === 2) {
      px(ctx, mx + 1, my - 2, 1, 1, '#fef08a'); // tiny foam sparkle
    }

    // 5. Tan Bearded Face, Dark Brow Shadow & Rounded White Tavern Cap
    px(ctx, -4, -15 + lBob, 8, 9, outline);
    px(ctx, -3, -14 + lBob, 6, 6, skin);
    px(ctx, -2, -10 + lBob, 4, 3, skinMid);
    px(ctx, -1, -8 + lBob, 2, 2, skinDark); // beard/chin shadow
    px(ctx, -3, -14 + lBob, 6, 2, outline); // shadowed brow/eyes under cap brim
    px(ctx, -1, -13 + lBob, 2, 1, skin); // nose bridge glint
    // Rounded White Tavern Cap
    px(ctx, -5, -20 + lBob, 9, 6, outline);
    px(ctx, -4, -19 + lBob, 7, 4, silverLight);
    px(ctx, -3, -20 + lBob, 5, 2, white);
    px(ctx, -4, -16 + lBob, 8, 1, silverMid); // cap brim
  } else if (
    npc.id === 'npc_sevin' ||
    npc.name.toLowerCase().includes('devin') ||
    npc.name.toLowerCase().includes('sacerdot')
  ) {
    // 16-Bit Animated Sacerdota Devin (Top-Left Image Pose):
    // Pointed Blue Hood w/ Gold Trim, Masked Face, Blue Pauldrons, Gold-Trimmed Blue Robe & Ornate Silver Sleigh
    const dFrame = Math.floor(time / 290) % 4;
    const dBob = dFrame === 1 || dFrame === 3 ? -1 : 0;
    const sashSway = dFrame === 1 ? 1 : dFrame === 3 ? -1 : 0;
    const glint = Math.floor(time / 200) % 5;

    const outline = '#090b14';
    const blueDark = '#172554';
    const blueMid = '#1d4ed8';
    const blueBright = '#3b82f6';
    const blueLight = '#60a5fa';
    const goldDark = '#b45309';
    const goldMid = '#eab308';
    const goldBright = '#fde047';
    const steelDark = '#334155';
    const steelMid = '#64748b';
    const steelLight = '#cbd5e1';
    const frostLight = '#e0f2fe';
    const skin = '#f1c6a5';

    // Ground shadow covering Sacerdota + ornate silver sleigh behind-right
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(-13, 12, 38, 6);

    // 1. Ornate Steel/Silver Relic Sleigh behind-right (from first frame)
    // Lower sled rails & supports
    px(ctx, 2, 7, 20, 2, outline);
    px(ctx, 3, 7, 18, 1, steelLight);
    px(ctx, 19, 3, 3, 5, steelMid);
    px(ctx, 21, 1, 2, 3, steelLight);
    px(ctx, 4, 3, 2, 5, steelDark);
    px(ctx, 13, 4, 2, 4, steelDark);
    // Sleigh carved hull & frosted ice-white interior altar
    px(ctx, 1, -8, 22, 12, outline);
    px(ctx, 2, -7, 14, 6, frostLight);
    px(ctx, 4, -5, 10, 3, '#bae6fd');
    // Carved backrest & side relief panel
    px(ctx, 2, -11, 11, 4, steelMid);
    px(ctx, 3, -10, 9, 2, steelLight);
    px(ctx, 7, -3, 14, 7, steelDark);
    px(ctx, 8, -2, 11, 5, steelMid);
    px(ctx, 10, -1, 7, 3, steelLight);
    px(ctx, 12, 0, 3, 2, steelDark); // relief swirl
    // Subtle shimmering frost/sanctuary sparkle over sleigh
    if (glint === 0 || glint === 2) {
      px(ctx, 8 + glint, -9, 2, 2, '#ffffff');
    }

    // 2. Sacerdota Devin Front-Left Standing Upright
    const pxOff = -6; // centered slightly left so Sacerdota + sleigh sit balanced on tile

    // Armored dark/silver boots below robe hem
    px(ctx, pxOff - 2, 10, 4, 4, outline);
    px(ctx, pxOff - 1, 11, 3, 2, steelLight);
    px(ctx, pxOff + 2, 9, 3, 3, outline);

    // Floor-length Royal-Blue Robe + Golden Greek-Key Hem Trim
    px(ctx, pxOff - 6, -1 + dBob, 13, 13, outline);
    px(ctx, pxOff - 5, 0 + dBob, 11, 11, blueMid);
    px(ctx, pxOff - 5, 0 + dBob, 3, 11, blueDark);
    px(ctx, pxOff - 1, 2 + dBob, 3, 8, blueBright); // center fold highlight
    px(ctx, pxOff + 3, 1 + dBob, 3, 9, blueDark);
    // Golden embroidered lower robe border (twinkles subtly)
    px(ctx, pxOff - 5, 9 + dBob, 11, 2, goldMid);
    px(ctx, pxOff - 4 + (glint % 3) * 3, 9 + dBob, 2, 1, goldBright);
    px(ctx, pxOff - 3, 10 + dBob, 2, 1, goldDark);
    px(ctx, pxOff + 1, 10 + dBob, 2, 1, goldDark);

    // Golden Waist Belt & Animated Swaying Ribbons
    px(ctx, pxOff - 5, -2 + dBob, 10, 2, goldMid);
    px(ctx, pxOff - 4 + sashSway, 0 + dBob, 2, 5, goldBright);
    px(ctx, pxOff + 1 + sashSway, 0 + dBob, 2, 6, goldMid);

    // Crossed Blue Vest Chest + Fair Skin Neckline
    px(ctx, pxOff - 5, -10 + dBob, 10, 9, outline);
    px(ctx, pxOff - 4, -9 + dBob, 8, 7, blueMid);
    px(ctx, pxOff - 2, -10 + dBob, 4, 4, skin); // open neckline
    px(ctx, pxOff - 3, -7 + dBob, 6, 2, goldMid); // chest trim

    // Round Layered Blue Shoulder Pauldrons
    px(ctx, pxOff - 8, -11 + dBob, 5, 6, outline);
    px(ctx, pxOff - 7, -10 + dBob, 4, 4, blueBright);
    px(ctx, pxOff - 7, -10 + dBob, 2, 2, blueLight);
    px(ctx, pxOff + 3, -11 + dBob, 5, 6, outline);
    px(ctx, pxOff + 3, -10 + dBob, 4, 4, blueBright);
    px(ctx, pxOff + 4, -10 + dBob, 2, 2, blueLight);

    // Arms w/ Gold Wrist Bands + Blue Gloves (subtle idle sway)
    const armY = dFrame === 2 ? -1 : 0;
    px(ctx, pxOff - 8, -5 + dBob + armY, 3, 6, outline);
    px(ctx, pxOff - 7, -4 + dBob + armY, 2, 3, goldMid);
    px(ctx, pxOff - 7, -1 + dBob + armY, 2, 2, blueBright);
    px(ctx, pxOff + 5, -5 + dBob - armY, 3, 6, outline);
    px(ctx, pxOff + 5, -4 + dBob - armY, 2, 3, goldMid);
    px(ctx, pxOff + 5, -1 + dBob - armY, 2, 2, blueDark);

    // Pointed Royal-Blue Hood w/ Golden Brow Trim & Masked Face
    px(ctx, pxOff - 5, -20 + dBob, 10, 10, outline);
    px(ctx, pxOff - 3, -23 + dBob, 6, 4, outline);
    px(ctx, pxOff - 1, -25 + dBob, 3, 3, outline); // pointed hood peak
    px(ctx, pxOff - 4, -19 + dBob, 8, 8, blueMid);
    px(ctx, pxOff - 2, -22 + dBob, 4, 4, blueBright);
    px(ctx, pxOff - 1, -24 + dBob, 2, 3, blueLight);
    // Golden arched trim across hood brow
    px(ctx, pxOff - 4, -17 + dBob, 8, 1, goldBright);
    // Shaded face + dark mask inside hood
    px(ctx, pxOff - 3, -16 + dBob, 6, 5, '#0f172a');
    px(ctx, pxOff - 2, -15 + dBob, 4, 2, '#475569');
    px(ctx, pxOff - 1, -13 + dBob, 2, 2, skin); // subtle nose/bridge under hood
  } else if (
    npc.action === 'elf_soldier' ||
    npc.id.startsWith('npc_elf') ||
    npc.name.toLowerCase().includes('soldado elfa')
  ) {
    const elfNpcSheet = getElfSoldierNpcSheet();
    const hover = Math.sin(time * 0.0045 + npc.x * 0.02) * 2.5;
    const auraPulse = 0.22 + Math.sin(time * 0.005) * 0.08;

    // Soft emerald buff aura & grounded hover shadow
    ctx.save();
    ctx.globalAlpha = auraPulse;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(0, 13, 16, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (elfNpcSheet.ready && elfNpcSheet.frames && elfNpcSheet.frames.length > 0) {
      // Pre-sliced 38x50 canvases cycling seamlessly through the 8 emerald-orb blessing frames
      const frame = elfNpcSheet.frames[Math.floor(time / 165) % elfNpcSheet.frames.length];
      ctx.drawImage(frame, Math.round(-frame.width * 0.5), Math.round(18 + hover - frame.height));
    } else {
      // Fallback while PNG decodes
      const hY = Math.round(hover);
      px(ctx, -8, -10 + hY, 16, 20, '#15803d');
      px(ctx, -5, -18 + hY, 10, 9, '#fbd3b6');
      px(ctx, -6, -20 + hY, 12, 4, '#eab308');
    }
  } else if (
    npc.id === 'npc_charlym3n' ||
    npc.action === 'troll_npc' ||
    npc.name.toLowerCase().includes('charlym3n')
  ) {
    // 16-Bit Animated charlym3n (Long Dark Hair, Glasses, Beard, Burgundy Hoodie w/ Rolled Striped Sleeves, Wallet Chain, Boots)
    const cFrame = Math.floor(time / 270) % 4;
    const cBob = cFrame === 1 || cFrame === 3 ? -1 : 0;
    const hairSway = cFrame === 1 ? 1 : cFrame === 3 ? -1 : 0;
    const chainSway = cFrame === 1 ? 1 : cFrame === 2 ? 1 : 0;
    const glint = Math.floor(time / 240) % 6;

    const outline = '#09090d';
    const hairBlack = '#141418';
    const hairMid = '#27272a';
    const hairSilver = '#71717a';
    const skin = '#e7bd99';
    const skinSh = '#c28c63';
    const hoodieDark = '#5c141b';
    const hoodieMid = '#881c24';
    const hoodieLight = '#b02a35';
    const hoodieTrim = '#d6cfc7';
    const teeDark = '#18181b';
    const pantsDark = '#18181b';
    const pantsMid = '#2e2e36';
    const silverLight = '#e2e8f0';
    const silverMid = '#94a3b8';

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-11, 12, 22, 5);

    // 1. Long Flowing Dark Hair Behind Shoulders (animated sway)
    px(ctx, -7 + hairSway, -19 + cBob, 14, 19, outline);
    px(ctx, -6 + hairSway, -18 + cBob, 12, 16, hairBlack);
    px(ctx, 2 + hairSway, -16 + cBob, 4, 11, hairMid);
    px(ctx, 3 + hairSway, -14 + cBob, 2, 5, hairSilver);

    // 2. Dark Trousers & Heavy Black Boots w/ Silver-White Toe Caps
    // Left leg
    px(ctx, -6, 2, 5, 11, outline);
    px(ctx, -5, 2, 4, 7, pantsDark);
    px(ctx, -5, 4, 2, 3, pantsMid);
    px(ctx, -7, 8, 6, 6, outline);
    px(ctx, -6, 9, 4, 3, '#1f1f24');
    px(ctx, -6, 9, 3, 1, silverMid); // ankle buckle
    px(ctx, -6, 12, 4, 2, silverLight); // silver toe cap
    // Right leg
    px(ctx, 1, 2, 5, 12, outline);
    px(ctx, 2, 2, 4, 7, pantsDark);
    px(ctx, 3, 4, 2, 3, pantsMid);
    px(ctx, 1, 9, 6, 6, outline);
    px(ctx, 2, 10, 4, 3, '#1f1f24');
    px(ctx, 2, 10, 3, 1, silverMid);
    px(ctx, 2, 13, 4, 2, silverLight);

    // 3. Silver Belt Buckle & Hanging Wallet Chain
    px(ctx, -5, 0 + cBob, 10, 3, outline);
    px(ctx, -2, 0 + cBob, 4, 2, silverLight);
    px(ctx, 2 + chainSway, 2 + cBob, 2, 4, silverMid);
    px(ctx, 3 + chainSway, 5 + cBob, 2, 3, silverLight);

    // 4. Charcoal T-Shirt & Open Burgundy Hoodie w/ Cream Trim & Drawstrings
    px(ctx, -6, -9 + cBob, 12, 11, outline);
    px(ctx, -2, -8 + cBob, 4, 9, teeDark); // inner dark shirt
    // Left & right hoodie panels
    px(ctx, -6, -8 + cBob, 4, 10, hoodieMid);
    px(ctx, -5, -7 + cBob, 2, 6, hoodieLight);
    px(ctx, 2, -8 + cBob, 4, 10, hoodieMid);
    px(ctx, 3, -7 + cBob, 2, 6, hoodieLight);
    px(ctx, -6, 1 + cBob, 4, 1, hoodieTrim); // hem trim
    px(ctx, 2, 1 + cBob, 4, 1, hoodieTrim);
    // Hoodie collar & hanging drawstrings
    px(ctx, -5, -10 + cBob, 10, 2, hoodieDark);
    px(ctx, -2, -8 + cBob, 1, 4, outline);
    px(ctx, 2, -8 + cBob, 1, 4, outline);

    // 5. Rolled-up Striped Hoodie Sleeves, Forearms & Fingerless Gloves
    const armBounce = cFrame === 2 ? -1 : 0;
    // Left arm
    px(ctx, -9, -8 + cBob, 4, 6, outline);
    px(ctx, -8, -7 + cBob, 3, 4, hoodieMid);
    px(ctx, -8, -5 + cBob, 3, 1, silverLight); // sleeve stripe
    px(ctx, -9, -3 + cBob + armBounce, 3, 6, outline);
    px(ctx, -8, -2 + cBob + armBounce, 2, 3, skin);
    px(ctx, -8, 1 + cBob + armBounce, 3, 3, outline); // fingerless glove
    px(ctx, -8, 1 + cBob + armBounce, 2, 1, silverMid);
    px(ctx, -8, 3 + cBob + armBounce, 2, 1, skinSh);
    // Right arm
    px(ctx, 5, -8 + cBob, 4, 6, outline);
    px(ctx, 5, -7 + cBob, 3, 4, hoodieMid);
    px(ctx, 5, -5 + cBob, 3, 1, silverLight);
    px(ctx, 6, -3 + cBob - armBounce, 3, 6, outline);
    px(ctx, 6, -2 + cBob - armBounce, 2, 3, skin);
    px(ctx, 5, 1 + cBob - armBounce, 3, 3, outline);
    px(ctx, 6, 1 + cBob - armBounce, 2, 1, silverMid);
    px(ctx, 6, 3 + cBob - armBounce, 2, 1, skinSh);

    // 6. Face, Rectangular Black Glasses, Goatee/Beard & Parted Long Hair
    px(ctx, -5, -18 + cBob, 10, 9, outline);
    px(ctx, -4, -17 + cBob, 8, 7, skin);
    // Beard & mustache/goatee
    px(ctx, -3, -12 + cBob, 6, 3, hairBlack);
    px(ctx, -2, -13 + cBob, 4, 1, hairMid);
    px(ctx, -1, -11 + cBob, 2, 1, skinSh);
    // Rectangular black glasses
    px(ctx, -4, -16 + cBob, 4, 3, outline);
    px(ctx, 0, -16 + cBob, 4, 3, outline);
    px(ctx, -3, -15 + cBob, 2, 1, glint === 0 ? '#ffffff' : '#64748b');
    px(ctx, 1, -15 + cBob, 2, 1, glint === 0 ? '#ffffff' : '#64748b');
    // Hair framing crown & cheeks with silver highlight
    px(ctx, -5, -20 + cBob, 10, 3, hairBlack);
    px(ctx, -2, -20 + cBob, 4, 2, hairMid);
    px(ctx, -1, -20 + cBob, 2, 1, hairSilver);
    px(ctx, -6, -18 + cBob, 2, 8, hairBlack);
    px(ctx, 4, -18 + cBob, 2, 8, hairBlack);
  } else if (npc.id === 'npc_archangel' || npc.action === 'blood_castle_npc') {
    const angelSheet = getArchangelSheet();
    // Soft divine aura halo & grounded shadow beneath the fallen Archangel
    const haloPulse = 0.22 + Math.sin(time * 0.004) * 0.08;
    ctx.save();
    ctx.globalAlpha = haloPulse;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(0, 12, 40, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (angelSheet.ready && angelSheet.frames.length > 0) {
      let frameIdx = 0;
      if (angelSheet.totalMs > 0) {
        let t = ((time % angelSheet.totalMs) + angelSheet.totalMs) % angelSheet.totalMs;
        for (let i = 0; i < angelSheet.delaysMs.length; i++) {
          if (t < angelSheet.delaysMs[i]) {
            frameIdx = i;
            break;
          }
          t -= angelSheet.delaysMs[i];
        }
      }
      const frame = angelSheet.frames[frameIdx];
      // Already pre-downscaled to exact rendered size (targetH = 92)
      ctx.drawImage(frame, Math.round(-frame.width * 0.5), 16 - frame.height);
    } else {
      // Fallback while GIF decodes
      px(ctx, -8, -6 + bob, 16, 18, npc.color);
      px(ctx, -5, -15 + bob, 10, 9, '#f1c6a5');
      px(ctx, -6, -18 + bob, 12, 4, '#fef08a');
    }
  } else if (
    npc.id === 'npc_devias_guard' ||
    npc.name.toLowerCase().includes('guardián de devias')
  ) {
    const guardSheet = getDeviasGuardSheet();
    const auraPulse = 0.22 + Math.sin(time * 0.0045) * 0.08;

    // Soft icy-sapphire frost aura & grounded shadow beneath the Guardian
    ctx.save();
    ctx.globalAlpha = auraPulse;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 16, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (guardSheet.ready && guardSheet.frames && guardSheet.frames.length > 0) {
      // Pre-sliced 68x91 canvases cycling smoothly through the 8 hovering spear-energy frames
      const frame = guardSheet.frames[Math.floor(time / 175) % guardSheet.frames.length];
      ctx.drawImage(frame, Math.round(-frame.width * 0.5), Math.round(23 - frame.height));
    } else {
      // Fallback while PNG decodes
      px(ctx, -8, -6 + bob, 16, 18, npc.color);
      px(ctx, -5, -15 + bob, 10, 9, '#f1c6a5');
      px(ctx, -6, -18 + bob, 12, 4, '#fef08a');
    }
  } else if (npc.action === 'auction' || npc.id === 'npc_auctioneer_lorencia') {
    // Crisp 1:1 Procedural Pixel-Art Royal Auctioneer ("Subastador Balthor") — sharp like Herrero Hanzo
    const sway = Math.round(Math.sin(time * 0.0028));
    const gavelLift = Math.round(Math.max(0, Math.sin(time * 0.0045)) * 2);
    const coinBob = Math.round(Math.sin(time * 0.006) * 2);

    // Subtle golden market carpet / aura under podium
    const aura = ctx.createRadialGradient(0, 12, 3, 0, 12, 22);
    aura.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, 13, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots & shadow anchor
    px(ctx, -6, 13, 4, 3, '#1e1b24');
    px(ctx, 2, 13, 4, 3, '#1e1b24');

    // Royal Indigo & Gold Merchant Coat
    px(ctx, -8, -4 + sway, 16, 17, '#1e2952');
    px(ctx, -7, -3 + sway, 14, 15, '#2b3a73');
    // Gold coat trim & sash
    px(ctx, -2, -3 + sway, 4, 14, '#f8fafc');
    px(ctx, -1, -3 + sway, 2, 13, '#eab308');
    px(ctx, -8, 1 + sway, 2, 12, '#d97706');
    px(ctx, 6, 1 + sway, 2, 12, '#d97706');
    px(ctx, -7, 8 + sway, 14, 2, '#f59e0b');
    px(ctx, -2, 8 + sway, 4, 2, '#fef08a');

    // Shoulder mantle
    px(ctx, -10, -5 + sway, 20, 4, '#7f1d1d');
    px(ctx, -9, -5 + sway, 18, 2, '#facc15');

    // Head, beard & golden monocle
    px(ctx, -5, -14 + sway, 10, 9, '#f1c6a5');
    px(ctx, -5, -7 + sway, 10, 3, '#e2e8f0'); // neat noble beard
    px(ctx, -3, -5 + sway, 6, 2, '#cbd5e1');
    px(ctx, -3, -11 + sway, 2, 2, '#0f172a'); // left eye
    px(ctx, 1, -11 + sway, 3, 3, '#facc15');  // golden monocle rim
    px(ctx, 2, -10 + sway, 1, 1, '#38bdf8');  // glass glint

    // Royal Auctioneer Top Hat
    px(ctx, -7, -16 + sway, 14, 2, '#0f172a');
    px(ctx, -5, -22 + sway, 10, 6, '#1e1b3a');
    px(ctx, -5, -18 + sway, 10, 2, '#eab308');
    px(ctx, 3, -23 + sway, 2, 4, '#fef08a'); // feather/crest highlight

    // Right arm raising golden auction gavel
    px(ctx, 8, -4 + sway - gavelLift, 3, 7, '#2b3a73');
    px(ctx, 10, -10 + sway - gavelLift, 2, 9, '#92400e'); // gavel handle
    px(ctx, 7, -13 + sway - gavelLift, 7, 4, '#facc15');  // gavel head
    px(ctx, 8, -12 + sway - gavelLift, 5, 1, '#fef9c3');  // gleam

    // Ornate Auction Podium in front-left
    px(ctx, -16, 4, 10, 12, '#451a03');
    px(ctx, -15, 5, 8, 10, '#78350f');
    px(ctx, -17, 2, 12, 3, '#b45309');
    px(ctx, -16, 2, 10, 1, '#facc15');
    // Tiny brass scale emblem on podium front
    px(ctx, -13, 8, 4, 1, '#facc15');
    px(ctx, -11, 7, 1, 5, '#facc15');
    px(ctx, -13, 12, 5, 1, '#eab308');

    // Floating rotating gold coin indicator above hat
    px(ctx, -3, -31 + coinBob, 6, 6, '#d97706');
    px(ctx, -2, -30 + coinBob, 4, 4, '#facc15');
    px(ctx, -1, -29 + coinBob, 1, 2, '#fef9c3');
  } else {
    px(ctx, -8, -6 + bob, 16, 18, npc.color);
    px(ctx, -5, -15 + bob, 10, 9, '#f1c6a5');
    px(ctx, -6, -18 + bob, 12, 4, '#fef08a');
  }

  const labelBob =
    npc.id === 'npc_hanzo' ||
    npc.action === 'vault' ||
    npc.action === 'auction' ||
    npc.id === 'npc_marlon' ||
    npc.id === 'npc_goblin' ||
    npc.id === 'npc_lumen' ||
    npc.id === 'npc_sevin' ||
    npc.action === 'elf_soldier' ||
    npc.id === 'npc_charlym3n' ||
    npc.id === 'npc_archangel' ||
    npc.action === 'blood_castle_npc' ||
    npc.id === 'npc_devias_guard'
      ? 0
      : bob;
  const labelOffset =
    npc.id === 'npc_archangel' || npc.action === 'blood_castle_npc'
      ? -58
      : npc.id === 'npc_devias_guard'
      ? -44
      : npc.action === 'auction'
      ? -18
      : npc.id === 'npc_marlon'
      ? -8
      : npc.id === 'npc_sevin'
      ? -4
      : npc.action === 'elf_soldier'
      ? -10
      : npc.id === 'npc_charlym3n'
      ? -2
      : 0;
  if (questMarker) {
    const qBob = Math.sin(time * 0.009) * 3;
    ctx.font = 'bold 16px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#09090d';
    ctx.fillText(questMarker, 1, -39 + labelOffset + qBob);
    ctx.fillStyle = questMarker === '?' ? '#34d399' : '#facc15';
    ctx.fillText(questMarker, 0, -40 + labelOffset + qBob);
  }

  if (speechBubble) {
    ctx.save();
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(speechBubble).width;
    const padX = 7;
    const boxW = Math.ceil(textW + padX * 2);
    const boxH = 18;
    const bx = Math.round(-boxW / 2);
    const by = (questMarker ? -68 : -50) + labelOffset + labelBob;
    ctx.fillStyle = 'rgba(12, 13, 22, 0.92)';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, by, boxW, boxH);
    // Tiny bubble tail
    ctx.fillStyle = 'rgba(12, 13, 22, 0.92)';
    ctx.fillRect(-3, by + boxH - 1, 6, 4);
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(speechBubble, 0, by + 12.5);
    ctx.restore();
  }

  ctx.font = 'bold 11px "Pixelify Sans", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#09090d';
  ctx.fillText(npc.name, 1, -24 + labelOffset + labelBob);
  ctx.fillStyle =
    npc.id === 'npc_charlym3n' ? '#f87171' : npc.action === 'auction' ? '#facc15' : '#38bdf8';
  ctx.fillText(npc.name, 0, -25 + labelOffset + labelBob);
  ctx.font = '10px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`[Click] ${npc.role}`, 0, 26);

  ctx.restore();
}

export function drawLootDrop(ctx: CanvasRenderingContext2D, drop: LootDrop, time: number) {
  const pulse = Math.sin(time * 0.008 + drop.x) * 2;
  ctx.save();
  ctx.translate(Math.round(drop.x), Math.round(drop.y + pulse));

  if (drop.kind === 'zen') {
    px(ctx, -5, -3, 10, 6, '#eab308');
    px(ctx, -3, -5, 6, 3, '#fef08a');
  } else if (drop.kind === 'jewel') {
    const col =
      drop.jewelType === 'bless'
        ? '#6366f1'
        : drop.jewelType === 'soul'
        ? '#ec4899'
        : drop.jewelType === 'chaos'
        ? '#facc15'
        : '#d4d4d8';
    // Vertical beam of light for Jewel drops!
    ctx.fillStyle = `${col}33`;
    ctx.fillRect(-3, -38, 6, 36);
    if (drop.jewelType === 'bless') {
      // Inverted kite blue-indigo diamond
      px(ctx, -2, -10, 4, 2, '#a5b4fc');
      px(ctx, -5, -8, 10, 3, '#6366f1');
      px(ctx, -6, -6, 12, 2, '#e0e7ff');
      px(ctx, -4, -4, 8, 3, '#4f46e5');
      px(ctx, -2, -1, 4, 3, '#818cf8');
    } else if (drop.jewelType === 'soul') {
      // Flat-top pink-ruby diamond
      px(ctx, -5, -8, 10, 2, '#fbcfe8');
      px(ctx, -6, -6, 12, 3, '#f43f5e');
      px(ctx, -5, -5, 10, 1, '#fdf2f8');
      px(ctx, -4, -3, 8, 3, '#e11d48');
      px(ctx, -2, 0, 4, 2, '#f472b6');
    } else if (drop.jewelType === 'chaos') {
      // Slender golden-amber crystal
      px(ctx, -3, -9, 6, 3, '#fef08a');
      px(ctx, -4, -6, 8, 4, '#facc15');
      px(ctx, -4, -2, 8, 3, '#f97316');
      px(ctx, -2, 1, 4, 2, '#b45309');
    } else {
      // Jewel of Life: octagonal dark charcoal/silver-grey faceted crystal
      px(ctx, -4, -10, 8, 2, '#a8a59b');
      px(ctx, -5, -8, 10, 8, '#232322');
      px(ctx, -5, -4, 2, 3, '#6f6e6a');
      px(ctx, 3, -4, 2, 3, '#6f6e6a');
      px(ctx, -3, 0, 6, 2, '#6b6a66');
    }
  } else if (drop.kind === 'potion_hp') {
    px(ctx, -4, -6, 8, 10, '#ef4444');
    px(ctx, -2, -9, 4, 3, '#e2e8f0');
  } else if (drop.kind === 'potion_mp') {
    px(ctx, -4, -6, 8, 10, '#3b82f6');
    px(ctx, -2, -9, 4, 3, '#e2e8f0');
  } else if (drop.kind === 'kundun_box') {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
    ctx.fillRect(-5, -44, 10, 42);
    px(ctx, -7, -7, 14, 11, '#eab308');
    px(ctx, -5, -5, 10, 7, '#78350f');
    px(ctx, -3, -4, 6, 4, '#fde047');
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-8, -8, 16, 13);
  } else if (drop.kind === 'blood_scroll') {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
    ctx.fillRect(-3, -34, 6, 32);
    px(ctx, -6, -5, 12, 8, '#fef3c7');
    px(ctx, -7, -6, 2, 10, '#dc2626');
    px(ctx, 5, -6, 2, 10, '#dc2626');
    px(ctx, -3, -2, 6, 2, '#f59e0b');
  } else if (drop.kind === 'blood_bone') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
    ctx.fillRect(-3, -34, 6, 32);
    px(ctx, -6, -3, 12, 4, '#f8fafc');
    px(ctx, -8, -5, 3, 3, '#fecaca');
    px(ctx, -8, 0, 3, 3, '#fecaca');
    px(ctx, 5, -5, 3, 3, '#fecaca');
    px(ctx, 5, 0, 3, 3, '#fecaca');
  } else if (drop.kind === 'devil_eye') {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.fillRect(-3, -34, 6, 32);
    px(ctx, -6, -4, 12, 7, '#fed7aa');
    px(ctx, -3, -3, 6, 5, '#dc2626');
    px(ctx, -1, -2, 2, 3, '#09090d');
  } else if (drop.kind === 'devil_key') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.fillRect(-3, -34, 6, 32);
    px(ctx, -7, -4, 5, 5, '#fbbf24');
    px(ctx, -2, -2, 8, 2, '#f59e0b');
    px(ctx, 3, 0, 2, 3, '#fbbf24');
  } else if (drop.kind === 'abyssal_bag') {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
    ctx.fillRect(-4, -42, 8, 40);
    px(ctx, -6, -6, 12, 10, '#7e22ce');
    px(ctx, -4, -9, 8, 3, '#c084fc');
    px(ctx, -2, -2, 4, 4, '#fde047');
  } else if (drop.kind === 'archangel_weapon') {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.42)';
    ctx.fillRect(-6, -52, 12, 50);
    px(ctx, -2, -16, 4, 20, '#ffffff');
    px(ctx, -6, -3, 12, 3, '#facc15');
    px(ctx, -2, 2, 4, 6, '#38bdf8');
  } else if (drop.kind === 'quest_item') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.fillRect(-5, -50, 10, 48);
    if (drop.questItemId === 'ring_of_honor') {
      // Radiant golden Ring of Honor with sapphire/cyan gem
      px(ctx, -5, -8, 10, 10, '#78350f');
      px(ctx, -4, -7, 8, 8, '#fbbf24');
      px(ctx, -2, -5, 4, 4, '#09090d');
      px(ctx, -2, -9, 4, 3, '#38bdf8');
      px(ctx, -1, -9, 2, 1, '#e0f2fe');
    } else if (drop.questItemId === 'flame_dbk') {
      // Fiery Flame of Death Beam Knight
      px(ctx, -4, -9, 8, 11, '#b91c1c');
      px(ctx, -3, -11, 6, 9, '#f97316');
      px(ctx, -1, -7, 3, 5, '#fef08a');
    } else if (drop.questItemId === 'horn_hell_maine') {
      // Curved Horn of Hell Maine
      px(ctx, -6, -3, 12, 5, '#44403c');
      px(ctx, -5, -6, 6, 5, '#d6d3d1');
      px(ctx, -2, -9, 4, 4, '#f59e0b');
      px(ctx, 2, -5, 4, 4, '#78716c');
    } else if (drop.questItemId === 'feather_phoenix') {
      // Radiant Feather of Dark Phoenix
      px(ctx, -2, -11, 4, 13, '#fef08a');
      px(ctx, -5, -9, 10, 6, '#f97316');
      px(ctx, -4, -7, 8, 4, '#ef4444');
      px(ctx, -1, -12, 2, 4, '#ffffff');
    } else {
      px(ctx, -5, -8, 10, 10, '#facc15');
      px(ctx, -3, -6, 6, 6, '#fef08a');
    }
  } else if (drop.item) {
    const isExc = drop.item.rarity === 'excellent';
    if (isExc) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
      ctx.fillRect(-4, -36, 8, 34);
    }
    px(ctx, -6, -6, 12, 10, drop.item.iconColor);
    ctx.strokeStyle = isExc ? '#34d399' : '#facc15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-7, -7, 14, 12);
  }

  ctx.font = 'bold 10px "Pixelify Sans", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#09090d';
  ctx.fillText(drop.label, 1, -13);
  ctx.fillStyle =
    drop.kind === 'archangel_weapon' || drop.kind === 'quest_item'
      ? '#fef08a'
      : drop.kind === 'blood_scroll' || drop.kind === 'blood_bone'
      ? '#fb7185'
      : drop.kind === 'devil_eye' || drop.kind === 'devil_key'
      ? '#fb923c'
      : drop.kind === 'abyssal_bag'
      ? '#d8b4fe'
      : drop.kind === 'kundun_box'
      ? '#fde047'
      : drop.kind === 'jewel'
      ? '#f472b6'
      : drop.item?.rarity === 'excellent'
      ? '#34d399'
      : drop.kind === 'zen'
      ? '#fde047'
      : '#e2e8f0';
  ctx.fillText(drop.label, 0, -14);

  ctx.restore();
}

export function drawProjectilePixel(
  ctx: CanvasRenderingContext2D,
  p: ActiveProjectile,
  now = typeof performance !== 'undefined' ? performance.now() : Date.now()
) {
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  const angle = Math.atan2(p.vy, p.vx);
  ctx.rotate(angle);

  if (p.skillId === 'fe_penetration') {
    const pen = getPenetrationSheet();
    if (pen.ready && pen.flight.length === 5) {
      const life = Math.max(0, Math.min(1, (now - p.createdAt) / Math.max(1, p.ttl)));
      // Evolving trajectory: P1 arrow -> P2 spiral -> P4 drill -> P3 blast -> P5 comet streak
      const fIdx =
        life < 0.14 ? 0 : life < 0.34 ? 1 : life < 0.62 ? 2 : life < 0.84 ? 3 : 4;
      const frame = pen.flight[fIdx];
      if (frame && frame.width > 0 && frame.height > 0) {
        const targetW = fIdx === 3 ? 66 : fIdx === 4 ? 54 : 52;
        const scale = targetW / frame.width;
        const dw = Math.round(frame.width * scale);
        const dh = Math.round(frame.height * scale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frame, Math.round(-dw * 0.56), Math.round(-dh / 2), dw, dh);
        ctx.restore();
        return;
      }
    }
  } else if (p.skillId === 'fe_ice_arrow') {
    const ice = getIceArrowSheet();
    if (ice.ready && ice.flight.length === 5) {
      const life = Math.max(0, Math.min(1, (now - p.createdAt) / Math.max(1, p.ttl)));
      // Evolving trajectory: P1 icy arrow -> P2 frost trail -> P4 speed burst -> P3 surging mist -> P5 ice comet
      const fIdx =
        life < 0.16 ? 0 : life < 0.36 ? 1 : life < 0.60 ? 2 : life < 0.84 ? 3 : 4;
      const frame = ice.flight[fIdx];
      if (frame && frame.width > 0 && frame.height > 0) {
        const targetW = fIdx === 3 ? 68 : fIdx === 2 ? 56 : fIdx === 4 ? 54 : 52;
        const scale = targetW / frame.width;
        const dw = Math.round(frame.width * scale);
        const dh = Math.round(frame.height * scale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frame, Math.round(-dw * 0.56), Math.round(-dh / 2), dw, dh);
        ctx.restore();
        return;
      }
    }
  } else if (p.skillId === 'fe_triple_shot') {
    const ts = getTripleShootSheet();
    if (ts.ready && ts.flightVolley.length === 5 && ts.flightSingle.length === 3) {
      const life = Math.max(0, Math.min(1, (now - p.createdAt) / Math.max(1, p.ttl)));
      if (p.isVolleyCenter) {
        // Center projectile carries the full 3-arrow golden burst formation: P1 -> P2 -> P4 -> P3 -> P5
        const fIdx =
          life < 0.16 ? 0 : life < 0.36 ? 1 : life < 0.60 ? 2 : life < 0.84 ? 3 : 4;
        const frame = ts.flightVolley[fIdx];
        if (frame && frame.width > 0 && frame.height > 0) {
          const targetW = fIdx === 3 ? 68 : fIdx === 2 ? 56 : fIdx === 4 ? 54 : 52;
          const scale = targetW / frame.width;
          const dw = Math.round(frame.width * scale);
          const dh = Math.round(frame.height * scale);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(frame, Math.round(-dw * 0.56), Math.round(-dh / 2), dw, dh);
          ctx.restore();
          return;
        }
      } else {
        // Flanking spread arrows evolve cleanly as single golden arrows: V1 -> V2 -> P5
        const fIdx = life < 0.25 ? 0 : life < 0.68 ? 1 : 2;
        const frame = ts.flightSingle[fIdx];
        if (frame && frame.width > 0 && frame.height > 0) {
          const targetW = fIdx === 2 ? 48 : 34;
          const scale = targetW / frame.width;
          const dw = Math.round(frame.width * scale);
          const dh = Math.round(frame.height * scale);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(frame, Math.round(-dw * 0.56), Math.round(-dh / 2), dw, dh);
          ctx.restore();
          return;
        }
      }
    }
  }

  if (p.kind === 'arrow') {
    px(ctx, -9, -1, 18, 3, p.color);
    px(ctx, 6, -3, 5, 7, p.secondaryColor);
  } else if (p.kind === 'wave') {
    px(ctx, -5, -10, 8, 20, p.color);
    px(ctx, -2, -7, 5, 14, p.secondaryColor);
  } else if (p.kind === 'fire') {
    // 16-bit golden comet fireball matching Ataque a Distancia (Proyectil)
    px(ctx, -14, -2, 8, 4, '#ea580c');
    px(ctx, -10, -4, 10, 8, '#f59e0b');
    px(ctx, -3, -5, 11, 10, '#facc15');
    px(ctx, 1, -3, 7, 6, '#fef9c3');
    px(ctx, 4, -2, 4, 4, '#ffffff');
  } else {
    px(ctx, -6, -6, 12, 12, p.color);
    px(ctx, -3, -3, 6, 6, p.secondaryColor);
  }
  ctx.restore();
}

export function drawVfxPixel(ctx: CanvasRenderingContext2D, vfx: ActiveVfx, now: number) {
  const progress = Math.min(1, (now - vfx.createdAt) / vfx.duration);
  const alpha = 1 - progress;
  ctx.save();
  ctx.translate(Math.round(vfx.x), Math.round(vfx.y));
  ctx.globalAlpha = alpha;

  if (vfx.kind === 'twisting') {
    // Iconic violet-white spinning Twisting Slash whirlwind!
    const spin = progress * Math.PI * 4.5;
    drawTwistingSlashArc(ctx, 0, 0, vfx.radius * 0.72, vfx.radius * 0.48, spin, spin + Math.PI * 1.45, 5, alpha);
    drawTwistingSlashArc(
      ctx,
      0,
      0,
      vfx.radius * (0.45 + 0.45 * progress),
      vfx.radius * (0.3 + 0.3 * progress),
      spin + Math.PI,
      spin + Math.PI * 2.35,
      4,
      alpha * 0.9
    );
  } else if (vfx.kind === 'evil_spirit') {
    // Iconic swarming dark spirits around the Dark Wizard!
    for (let i = 0; i < 10; i++) {
      const a = progress * 6 + i * ((Math.PI * 2) / 10);
      const dist = vfx.radius * (0.25 + 0.75 * Math.sin(progress * Math.PI));
      const sx = Math.cos(a) * dist;
      const sy = Math.sin(a) * dist;
      px(ctx, sx - 5, sy - 5, 10, 10, i % 2 === 0 ? '#312e81' : '#a855f7');
      px(ctx, sx - 2, sy - 2, 4, 4, '#e0e7ff');
    }
  } else if (vfx.kind === 'nova' || vfx.kind === 'horse_stomp') {
    const r = vfx.radius * (0.3 + 0.7 * progress);
    ctx.strokeStyle = vfx.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = vfx.secondaryColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  } else if (vfx.kind === 'slash_arc') {
    const a = vfx.angle || 0;
    ctx.strokeStyle = vfx.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, vfx.radius * 0.75, a - 0.9, a + 0.9);
    ctx.stroke();
  } else if (vfx.kind === 'hook_chain') {
    const dx = (vfx.targetX ?? vfx.x + Math.cos(vfx.angle || 0) * vfx.radius) - vfx.x;
    const dy = (vfx.targetY ?? vfx.y + Math.sin(vfx.angle || 0) * vfx.radius) - vfx.y;
    // Extends out quickly, then reels the hook back toward player
    const reach = progress < 0.3 ? progress / 0.3 : 1 - (progress - 0.3) / 0.7;
    const curDx = dx * reach;
    const curDy = dy * reach;
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const lx = curDx * t;
      const ly = curDy * t;
      px(ctx, lx - 2, ly - 2, 4, 4, i % 2 === 0 ? '#94a3b8' : '#e2e8f0');
    }
    // Iron/gold grappling claw at tip
    px(ctx, curDx - 5, curDy - 5, 10, 10, vfx.color || '#f59e0b');
    px(ctx, curDx - 2, curDy - 2, 4, 4, '#fef08a');
  } else if (vfx.kind === 'penetration_cast') {
    const pen = getPenetrationSheet();
    if (pen.ready && pen.castVortex) {
      const f = pen.castVortex;
      const sz = Math.round(30 + progress * 16);
      ctx.rotate((vfx.angle || 0) + progress * Math.PI * 2.2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f, -Math.round(sz / 2), -Math.round(sz / 2), sz, sz);
    } else {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + progress * 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (vfx.kind === 'penetration_impact') {
    const pen = getPenetrationSheet();
    if (pen.ready && pen.impact.length === 5) {
      const fIdx = Math.min(4, Math.floor(progress * 5));
      const frame = pen.impact[fIdx];
      // Rotate directional pierce frames (I2 ring+arrow, I3 blast cone) along arrow flight angle
      if (fIdx === 1 || fIdx === 2) {
        ctx.rotate(vfx.angle || 0);
      }
      ctx.globalAlpha = fIdx === 4 ? Math.max(0, 1 - (progress - 0.8) * 5) : 0.96;
      const sz = fIdx === 3 ? 54 : fIdx === 2 ? 52 : fIdx === 1 ? 50 : 44;
      const scale = sz / Math.max(frame.width, frame.height);
      const dw = Math.round(frame.width * scale);
      const dh = Math.round(frame.height * scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
    } else {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + progress * 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (vfx.kind === 'ice_arrow_cast') {
    const ice = getIceArrowSheet();
    if (ice.ready && ice.castRing) {
      const f = ice.castRing;
      const sz = Math.round(28 + progress * 16);
      const scale = sz / Math.max(f.width, f.height);
      const dw = Math.round(f.width * scale);
      const dh = Math.round(f.height * scale);
      ctx.rotate(vfx.angle || 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
    } else {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + progress * 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (vfx.kind === 'ice_arrow_impact') {
    const ice = getIceArrowSheet();
    if (ice.ready && ice.impact.length === 5) {
      const fIdx = Math.min(4, Math.floor(progress * 5));
      const frame = ice.impact[fIdx];
      // Rotate directional arrow impact frames (I1 tip spark, I2 shattering arrow) along flight angle;
      // keep I3 crystal burst, I4 snowflake freeze emblem, and I5 frost mist upright
      if (fIdx === 0 || fIdx === 1) {
        ctx.rotate(vfx.angle || 0);
      }
      ctx.globalAlpha = fIdx === 4 ? Math.max(0, 1 - (progress - 0.8) * 5) : 0.96;
      const sz = fIdx === 3 ? 58 : fIdx === 2 ? 54 : fIdx === 4 ? 56 : 48;
      const scale = sz / Math.max(frame.width, frame.height);
      const dw = Math.round(frame.width * scale);
      const dh = Math.round(frame.height * scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
    } else {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + progress * 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (vfx.kind === 'triple_shoot_cast') {
    const ts = getTripleShootSheet();
    if (ts.ready && ts.castRing) {
      const f = ts.castRing;
      const sz = Math.round(30 + progress * 18);
      const scale = sz / Math.max(f.width, f.height);
      const dw = Math.round(f.width * scale);
      const dh = Math.round(f.height * scale);
      ctx.rotate(vfx.angle || 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
    } else {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + progress * 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (vfx.kind === 'triple_shoot_impact') {
    const ts = getTripleShootSheet();
    if (ts.ready && ts.impact.length === 5) {
      const fIdx = Math.min(4, Math.floor(progress * 5));
      const frame = ts.impact[fIdx];
      // Rotate directional arrow impact frames (I1 tip spark, I2 shattering arrow) along flight angle;
      // keep I3 explosion burst, I4 starburst, and I5 golden smoke upright
      if (fIdx === 0 || fIdx === 1) {
        ctx.rotate(vfx.angle || 0);
      }
      ctx.globalAlpha = fIdx === 4 ? Math.max(0, 1 - (progress - 0.8) * 5) : 0.96;
      const sz = fIdx === 3 ? 60 : fIdx === 2 ? 54 : fIdx === 4 ? 56 : 48;
      const scale = sz / Math.max(frame.width, frame.height);
      const dw = Math.round(frame.width * scale);
      const dh = Math.round(frame.height * scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
    } else {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + progress * 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (vfx.kind === 'buff' || vfx.kind === 'levelup') {
    const r = 18 + progress * 30;
    ctx.strokeStyle = vfx.kind === 'levelup' ? '#facc15' : vfx.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(-r / 2, -r - progress * 20, r, r * 1.4);
  }

  ctx.restore();
}

export function drawOtherAdventurer(
  ctx: CanvasRenderingContext2D,
  p: OtherPlayerEntity,
  time: number,
  pvpEnabled = false
) {
  if (p.hp <= 0) return;

  const isHit = p.hitFlashUntil > time;
  const isBotMoving = Math.hypot(p.targetX - p.x, p.targetY - p.y) > 4;
  drawHeroPixelSprite(ctx, {
    x: p.x,
    y: p.y,
    classId: p.classId,
    armorTint: isHit
      ? '#ffffff'
      : p.classId === 'dk'
      ? '#991b1b'
      : p.classId === 'dw'
      ? '#1d4ed8'
      : p.classId === 'fe'
      ? '#047857'
      : p.classId === 'mg'
      ? '#6d28d9'
      : '#a16207',
    hairTint: isHit ? '#ffffff' : '#e2e8f0',
    hasWings: p.hasWings,
    wingTier: p.gearLevel >= 12 ? 3 : p.gearLevel >= 9 ? 2 : 1,
    gearLevel: p.gearLevel,
    walkPhase: p.walkPhase,
    attackAnim: 0,
    isMoving: isBotMoving,
    facing: p.facing,
    name: `${p.name} [Lv.${p.level}]`,
    isSelf: false,
    hasRaven: p.classId === 'dl',
    time,
  });

  if (pvpEnabled || p.hp < p.maxHp) {
    const barW = 36;
    const pct = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
    px(ctx, p.x - barW / 2, p.y - 42, barW, 5, '#09090d');
    px(ctx, p.x - barW / 2 + 1, p.y - 41, (barW - 2) * pct, 3, pvpEnabled ? '#ef4444' : '#38bdf8');
  }

  if (p.chatBubble && p.chatBubble.until > time) {
    ctx.save();
    ctx.font = '10px "Plus Jakarta Sans", sans-serif';
    const w = Math.min(180, ctx.measureText(p.chatBubble.text).width + 12);
    ctx.fillStyle = 'rgba(15, 15, 22, 0.9)';
    ctx.fillRect(p.x - w / 2, p.y - 60, w, 18);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(p.x - w / 2, p.y - 60, w, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(p.chatBubble.text, p.x, p.y - 48);
    ctx.restore();
  }
}
