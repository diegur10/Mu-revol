import seabedTileUrl from '../assets/images/atlans_seabed_tile_1798265501364.jpg';
import cobbleTileUrl from '../assets/images/atlans_cobble_tile_1798265501696.jpg';
import wallTileUrl from '../assets/images/atlans_wall_tile_1798265502540.jpg';
import coralPropUrl from '../assets/images/atlans_coral_prop_1798265503138.jpg';
import shrinePropUrl from '../assets/images/atlans_shrine_prop_1798265503122.jpg';
import chestPropUrl from '../assets/images/atlans_chest_prop_1798265503569.jpg';

export const ATLANS_ASSET_URLS: string[] = [
  seabedTileUrl,
  cobbleTileUrl,
  wallTileUrl,
  coralPropUrl,
  shrinePropUrl,
  chestPropUrl,
];

export interface AtlansTilePack {
  groundGrid: HTMLCanvasElement[]; // 3x3 = 9 seamless 36x36 seabed tiles
  cobbleGrid: HTMLCanvasElement[]; // 3x3 = 9 seamless 36x36 sunken temple plaza tiles
  wallTile: HTMLCanvasElement | null; // 36x36 barnacle-encrusted temple wall
  treeProp: HTMLCanvasElement | null; // transparent giant glowing coral reef (46x46)
  fountainProp: HTMLCanvasElement | null; // transparent iridescent pearl shrine (40x40)
  chestProp: HTMLCanvasElement | null; // transparent sunken pearl-clasp chest (30x30)
  ready: boolean;
}

const TILE_PX = 36;
const MACRO_SPAN = 3;

let cachedPack: AtlansTilePack | null = null;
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

function cutOutBlackBgProp(img: HTMLImageElement, targetSize: number): HTMLCanvasElement {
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

    const isBlack = (idx: number): boolean => {
      const o = idx * 4;
      return data[o] <= 24 && data[o + 1] <= 24 && data[o + 2] <= 24;
    };

    const tryPush = (x: number, y: number) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const idx = y * width + x;
      if (visited[idx] || !isBlack(idx)) return;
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

export function getAtlansTilePack(): AtlansTilePack {
  if (!cachedPack) {
    cachedPack = {
      groundGrid: [],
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
      loadImage(seabedTileUrl),
      loadImage(cobbleTileUrl),
      loadImage(wallTileUrl),
      loadImage(coralPropUrl),
      loadImage(shrinePropUrl),
      loadImage(chestPropUrl),
    ])
      .then(([seabed, cobble, wall, coral, shrine, chest]) => {
        if (!cachedPack) return;
        if (seabed) cachedPack.groundGrid = sliceSeamlessGrid(seabed);
        if (cobble) cachedPack.cobbleGrid = sliceSeamlessGrid(cobble);
        if (wall) cachedPack.wallTile = bakeSingleTile(wall, TILE_PX);
        if (coral) cachedPack.treeProp = cutOutBlackBgProp(coral, 46);
        if (shrine) cachedPack.fountainProp = cutOutBlackBgProp(shrine, 40);
        if (chest) cachedPack.chestProp = cutOutBlackBgProp(chest, 30);
        cachedPack.ready = Boolean(
          cachedPack.groundGrid.length === 9 && cachedPack.cobbleGrid.length === 9
        );
      })
      .catch(() => {
        // Fallback to procedural drawing on failure
      });
  }

  return cachedPack;
}

export function warmAtlansAssets(): Promise<void> {
  getAtlansTilePack();
  return Promise.all(ATLANS_ASSET_URLS.map((u) => loadImage(u))).then(() => undefined);
}
