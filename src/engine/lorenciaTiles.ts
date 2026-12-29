import grassTileUrl from '../assets/images/lorencia_grass_tile_1798263863982.jpg';
import cobbleTileUrl from '../assets/images/lorencia_cobble_tile_1798263864882.jpg';
import wallTileUrl from '../assets/images/lorencia_wall_tile_1798263865106.jpg';
import treePropUrl from '../assets/images/lorencia_tree_prop_1798263865720.jpg';
import fountainPropUrl from '../assets/images/lorencia_fountain_prop_1798263865622.jpg';
import chestPropUrl from '../assets/images/lorencia_chest_prop_1798263865756.jpg';

export const LORENCIA_ASSET_URLS: string[] = [
  grassTileUrl,
  cobbleTileUrl,
  wallTileUrl,
  treePropUrl,
  fountainPropUrl,
  chestPropUrl,
];

export interface LorenciaTilePack {
  grassGrid: HTMLCanvasElement[]; // 3x3 = 9 seamless 36x36 tiles
  cobbleGrid: HTMLCanvasElement[]; // 3x3 = 9 seamless 36x36 tiles
  wallTile: HTMLCanvasElement | null; // 36x36 stone fortress wall
  treeProp: HTMLCanvasElement | null; // transparent oak tree canopy (46x46)
  fountainProp: HTMLCanvasElement | null; // transparent octagonal healing fountain (40x40)
  chestProp: HTMLCanvasElement | null; // transparent mahogany/gold chest (30x30)
  ready: boolean;
}

const TILE_PX = 36;
const MACRO_SPAN = 3; // 3x3 tiles (108x108 px) per seamless texture repeat

let cachedPack: LorenciaTilePack | null = null;
let loadStarted = false;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sliceSeamlessGrid(img: HTMLImageElement, span = MACRO_SPAN, tilePx = TILE_PX): HTMLCanvasElement[] {
  const fullSize = span * tilePx;
  const full = document.createElement('canvas');
  full.width = fullSize;
  full.height = fullSize;
  const fctx = full.getContext('2d');
  if (!fctx) return [];
  fctx.imageSmoothingEnabled = true;
  fctx.imageSmoothingQuality = 'high';
  fctx.drawImage(img, 0, 0, fullSize, fullSize);

  const tiles: HTMLCanvasElement[] = [];
  for (let r = 0; r < span; r++) {
    for (let c = 0; c < span; c++) {
      const tile = document.createElement('canvas');
      tile.width = tilePx;
      tile.height = tilePx;
      const tctx = tile.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(full, c * tilePx, r * tilePx, tilePx, tilePx, 0, 0, tilePx, tilePx);
      }
      tiles.push(tile);
    }
  }
  return tiles;
}

function bakeSingleTile(img: HTMLImageElement, size = TILE_PX): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, size, size);
  }
  return c;
}

/**
 * Flood-fills solid outer background pixels starting strictly from the 4 edges
 * so interior dark wood/bark shadows or bright inner water ripples stay intact.
 */
function cutOutProp(
  img: HTMLImageElement,
  bgMode: 'black' | 'white',
  targetSize: number
): HTMLCanvasElement {
  const workSize = 192;
  const work = document.createElement('canvas');
  work.width = workSize;
  work.height = workSize;
  const wctx = work.getContext('2d');
  if (!wctx) return work;

  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, workSize, workSize);

  try {
    const imgData = wctx.getImageData(0, 0, workSize, workSize);
    const { data, width, height } = imgData;
    const total = width * height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isBg = (idx: number): boolean => {
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      if (bgMode === 'black') {
        return r <= 24 && g <= 24 && b <= 24;
      }
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return r >= 232 && g >= 232 && b >= 232 && sat <= 18;
    };

    const tryPush = (x: number, y: number) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const idx = y * width + x;
      if (visited[idx] || !isBg(idx)) return;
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
      const y = (idx - x) / width;
      data[idx * 4 + 3] = 0;
      tryPush(x - 1, y);
      tryPush(x + 1, y);
      tryPush(x, y - 1);
      tryPush(x, y + 1);
    }

    wctx.putImageData(imgData, 0, 0);

    // Find tight non-transparent bounding box so every prop renders cleanly centered
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const out = document.createElement('canvas');
    out.width = targetSize;
    out.height = targetSize;
    const octx = out.getContext('2d');
    if (octx && maxX > minX && maxY > minY) {
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const scale = Math.min(targetSize / cw, targetSize / ch);
      const dw = Math.round(cw * scale);
      const dh = Math.round(ch * scale);
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(
        work,
        minX,
        minY,
        cw,
        ch,
        Math.round((targetSize - dw) / 2),
        Math.round((targetSize - dh) / 2),
        dw,
        dh
      );
    }
    return out;
  } catch {
    return bakeSingleTile(img, targetSize);
  }
}

export function getLorenciaTilePack(): LorenciaTilePack {
  if (!cachedPack) {
    cachedPack = {
      grassGrid: [],
      cobbleGrid: [],
      wallTile: null,
      treeProp: null,
      fountainProp: null,
      chestProp: null,
      ready: false,
    };
  }

  if (!loadStarted && typeof window !== 'undefined' && typeof document !== 'undefined') {
    loadStarted = true;
    Promise.all([
      loadImage(grassTileUrl),
      loadImage(cobbleTileUrl),
      loadImage(wallTileUrl),
      loadImage(treePropUrl),
      loadImage(fountainPropUrl),
      loadImage(chestPropUrl),
    ])
      .then(([grass, cobble, wall, tree, fountain, chest]) => {
        if (!cachedPack) return;
        if (grass) cachedPack.grassGrid = sliceSeamlessGrid(grass);
        if (cobble) cachedPack.cobbleGrid = sliceSeamlessGrid(cobble);
        if (wall) cachedPack.wallTile = bakeSingleTile(wall, TILE_PX);
        if (tree) cachedPack.treeProp = cutOutProp(tree, 'black', 46);
        if (fountain) cachedPack.fountainProp = cutOutProp(fountain, 'white', 40);
        if (chest) cachedPack.chestProp = cutOutProp(chest, 'black', 30);
        cachedPack.ready = Boolean(
          cachedPack.grassGrid.length === 9 && cachedPack.cobbleGrid.length === 9
        );
      })
      .catch(() => {
        // Fallback to procedural drawing on failure
      });
  }

  return cachedPack;
}

export function warmLorenciaAssets(): Promise<void> {
  getLorenciaTilePack();
  return Promise.all(LORENCIA_ASSET_URLS.map((u) => loadImage(u))).then(() => undefined);
}
