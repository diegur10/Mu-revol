import {
  BLOOD_CASTLE_BRIDGE_CENTER_ROW,
  BLOOD_CASTLE_BRIDGE_ROW_BOT,
  BLOOD_CASTLE_BRIDGE_ROW_TOP,
  BLOOD_CASTLE_BRIDGE_START_COL,
  BLOOD_CASTLE_GATE_COL,
  TILE_SIZE,
} from './dungeonGenerator';

// Native crisp 2px-world pixel art resolution (matches Elf/DK/Mage/Orc pixel density exactly)
const PX = 2;

export interface BloodCastleTorchPoint {
  x: number;
  y: number;
  radius: number;
  large?: boolean;
}

export const BLOOD_CASTLE_TORCHES: BloodCastleTorchPoint[] = [
  // Bridge start pair (flanking the 30s barrier)
  { x: 18 * TILE_SIZE, y: 19.3 * TILE_SIZE, radius: 74 },
  { x: 18 * TILE_SIZE, y: 27.6 * TILE_SIZE, radius: 74 },
  // Mid-bridge pair 1
  { x: 35 * TILE_SIZE, y: 19.3 * TILE_SIZE, radius: 74 },
  { x: 35 * TILE_SIZE, y: 27.6 * TILE_SIZE, radius: 74 },
  // Mid-bridge pair 2
  { x: 51 * TILE_SIZE, y: 19.3 * TILE_SIZE, radius: 74 },
  { x: 51 * TILE_SIZE, y: 27.6 * TILE_SIZE, radius: 74 },
  // Gate bastion north sconce
  { x: 69.6 * TILE_SIZE, y: 15.2 * TILE_SIZE, radius: 70 },
  // Inner sanctuary courtyard braziers (large roaring golden bowls)
  { x: 76.2 * TILE_SIZE, y: 17.2 * TILE_SIZE, radius: 102, large: true },
  { x: 76.2 * TILE_SIZE, y: 27.0 * TILE_SIZE, radius: 102, large: true },
  // Altar north brazier
  { x: 84.4 * TILE_SIZE, y: 16.6 * TILE_SIZE, radius: 96, large: true },
];

interface CachedBg {
  canvas: HTMLCanvasElement;
  worldW: number;
  worldH: number;
}

let CACHE: CachedBg | null = null;

function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function px(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  ww: number,
  wh: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(wx / PX), Math.floor(wy / PX), Math.max(1, Math.ceil(ww / PX)), Math.max(1, Math.ceil(wh / PX)));
}

function drawStoneBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  hi: string,
  sh: string,
  mortar = '#0d0e14'
) {
  px(ctx, x, y, w, h, mortar);
  px(ctx, x + 2, y + 2, w - 4, h - 4, base);
  px(ctx, x + 2, y + 2, w - 4, 2, hi);
  px(ctx, x + 2, y + 2, 2, h - 6, hi);
  px(ctx, x + 2, y + h - 4, w - 4, 2, sh);
  px(ctx, x + w - 4, y + 4, 2, h - 6, sh);
}

function drawFlagstoneField(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rng: () => number,
  palette: [string, string, string][],
  torchWarmth = true,
  tileW = 24,
  tileH = 18
) {
  let row = 0;
  for (let y = y0; y < y1; y += tileH) {
    const offset = (row % 2) * Math.floor(tileW / 2);
    for (let x = x0 - offset; x < x1; x += tileW) {
      const bx = Math.max(x0, x);
      const ex = Math.min(x1, x + tileW);
      const by = Math.max(y0, y);
      const ey = Math.min(y1, y + tileH);
      const bw = ex - bx;
      const bh = ey - by;
      if (bw < 6 || bh < 6) continue;

      const pick = palette[Math.floor(rng() * palette.length)];
      let base = pick[0];
      let hi = pick[1];
      let sh = pick[2];

      // Subtle warm burnt-ochre stone tint bouncing near torches
      if (torchWarmth) {
        const cx = bx + bw * 0.5;
        const cy = by + bh * 0.5;
        for (const t of BLOOD_CASTLE_TORCHES) {
          const d = Math.hypot(cx - t.x, cy - t.y);
          if (d < t.radius * 1.15) {
            if (d < t.radius * 0.65 && rng() < 0.72) {
              base = '#5a3d33';
              hi = '#7d5642';
              sh = '#36231d';
            } else if (rng() < 0.52) {
              base = '#473634';
              hi = '#654c43';
              sh = '#2b2020';
            }
            break;
          }
        }
      }

      drawStoneBlock(ctx, bx, by, bw, bh, base, hi, sh, '#0e1017');

      // Occasional weathered crack or chip
      if (rng() < 0.22 && bw >= 12 && bh >= 10) {
        const cx = bx + 4 + Math.floor(rng() * (bw - 8));
        const cy = by + 4 + Math.floor(rng() * (bh - 8));
        px(ctx, cx, cy, 2, 4, '#14151e');
        px(ctx, cx + 2, cy + 2, 4, 2, '#14151e');
      }
      // Subtle pebble / dust highlight
      if (rng() < 0.16 && bw >= 12 && bh >= 10) {
        px(ctx, bx + 4 + Math.floor(rng() * (bw - 6)), by + 4 + Math.floor(rng() * (bh - 6)), 2, 2, '#646b7d');
      }
    }
    row += 1;
  }
}

function drawBrazierStand(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  large: boolean
) {
  if (large) {
    // Ground contact shadow
    px(ctx, tx - 24, ty + 6, 48, 20, 'rgba(0,0,0,0.45)');
    // Carved stone ring base
    px(ctx, tx - 20, ty + 2, 40, 18, '#1a1b24');
    px(ctx, tx - 18, ty + 4, 36, 14, '#393d4c');
    px(ctx, tx - 14, ty + 2, 28, 12, '#4d5266');
    // Iron bowl
    px(ctx, tx - 18, ty - 12, 36, 18, '#18141a');
    px(ctx, tx - 16, ty - 10, 32, 12, '#3d2a22');
    px(ctx, tx - 14, ty - 12, 28, 6, '#78462c');
    px(ctx, tx - 10, ty - 12, 20, 4, '#2a1612');
    // Rim rivets
    px(ctx, tx - 16, ty - 6, 4, 4, '#8b684d');
    px(ctx, tx + 12, ty - 6, 4, 4, '#8b684d');
    px(ctx, tx - 2, ty - 4, 4, 4, '#a67b56');
  } else {
    // Bridge iron brazier pedestal
    px(ctx, tx - 10, ty + 8, 20, 12, 'rgba(0,0,0,0.45)');
    px(ctx, tx - 8, ty + 4, 16, 14, '#1b1d26');
    px(ctx, tx - 6, ty + 6, 12, 10, '#44495a');
    px(ctx, tx - 10, ty - 8, 20, 14, '#17151c');
    px(ctx, tx - 8, ty - 6, 16, 8, '#3f302b');
    px(ctx, tx - 6, ty - 8, 12, 4, '#7a5238');
    px(ctx, tx - 4, ty - 6, 8, 2, '#b5743c');
  }
}

function drawPortcullisGrille(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  px(ctx, x, y, w, h, '#09090d');
  // Horizontal iron beams
  for (let by = y + 8; by < y + h - 4; by += 18) {
    px(ctx, x, by, w, 6, '#272933');
    px(ctx, x, by, w, 2, '#5e6478');
  }
  // Vertical iron spikes
  for (let bx = x + 6; bx < x + w - 4; bx += 10) {
    px(ctx, bx, y, 4, h, '#1f222b');
    px(ctx, bx, y, 2, h, '#4f5569');
    // Sharp tip at bottom
    px(ctx, bx, y + h - 6, 4, 6, '#71778f');
  }
}

export function getBloodCastlePixelBg(worldW: number, worldH: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (CACHE && CACHE.worldW === worldW && CACHE.worldH === worldH) {
    return CACHE.canvas;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(worldW / PX);
  canvas.height = Math.ceil(worldH / PX);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  const rng = createRng(133709);

  // 1. Deep void abyss background (#020204)
  ctx.fillStyle = '#020204';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Faint radial crimson-ember haze hugging the bridge & castle
  const haze = ctx.createRadialGradient(
    (worldW * 0.52) / PX,
    (worldH * 0.50) / PX,
    60,
    (worldW * 0.52) / PX,
    (worldH * 0.50) / PX,
    (worldW * 0.52) / PX
  );
  haze.addColorStop(0, 'rgba(38, 22, 18, 0.35)');
  haze.addColorStop(0.6, 'rgba(18, 12, 16, 0.2)');
  haze.addColorStop(1, 'rgba(2, 2, 4, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const bridgeStartX = BLOOD_CASTLE_BRIDGE_START_COL * TILE_SIZE; // 648
  const bridgeEndX = BLOOD_CASTLE_GATE_COL * TILE_SIZE; // 2520
  const bridgeTopY = BLOOD_CASTLE_BRIDGE_ROW_TOP * TILE_SIZE; // 720
  const bridgeBotY = (BLOOD_CASTLE_BRIDGE_ROW_BOT + 1) * TILE_SIZE; // 972
  const centerY = BLOOD_CASTLE_BRIDGE_CENTER_ROW * TILE_SIZE;

  // 2. Starting Floating Rocky Island (cols 3.5..18, rows 16.5..30)
  const islandLeft = 3.5 * TILE_SIZE;
  const islandRight = bridgeStartX + 12;
  const islandTop = 16.8 * TILE_SIZE;
  const islandBot = 29.5 * TILE_SIZE;

  // Dramatic sheer cliff face dropping beneath the south edge of the floating rock
  const cliffCols = 22;
  const cliffStep = (islandRight - islandLeft) / cliffCols;
  for (let i = 0; i < cliffCols; i++) {
    const cx = islandLeft + i * cliffStep;
    const edgeFade = Math.sin(((i + 0.5) / cliffCols) * Math.PI);
    const drop = Math.round(90 + edgeFade * 155 + (rng() - 0.5) * 44);
    // Dark outline rock column
    px(ctx, cx - 2, islandBot - 10, cliffStep + 4, drop + 4, '#08070a');
    px(ctx, cx, islandBot - 10, cliffStep, drop, i % 3 === 0 ? '#2b241e' : i % 3 === 1 ? '#3a3027' : '#231d19');
    // Vertical cliff highlight ridge
    px(ctx, cx + 2, islandBot - 8, 4, drop - 18, '#534538');
    // Deep fissure line
    if (rng() < 0.7) {
      px(ctx, cx + cliffStep - 6, islandBot, 4, drop - 26, '#141112');
    }
    // Horizontal rock strata cracks
    for (let sy = islandBot + 16; sy < islandBot + drop - 24; sy += 26 + Math.floor(rng() * 18)) {
      px(ctx, cx, sy, cliffStep, 4, '#181415');
      px(ctx, cx + 2, sy + 4, cliffStep - 4, 2, '#5a4a3c');
    }
    // Pointed bottom stalactite teeth
    px(ctx, cx + 4, islandBot - 10 + drop, cliffStep - 8, 12, '#1c1816');
    px(ctx, cx + 8, islandBot + 2 + drop, Math.max(4, cliffStep - 16), 10, '#100d0e');
  }

  // Craggy irregular rock platform silhouette (earth/slate tones)
  const rockBands: [number, number, number, number][] = [
    [islandLeft + 44, islandTop - 16, islandRight - islandLeft - 68, islandBot - islandTop + 18],
    [islandLeft + 18, islandTop + 8, islandRight - islandLeft - 24, islandBot - islandTop - 12],
    [islandLeft, islandTop + 34, islandRight - islandLeft + 6, islandBot - islandTop - 52],
    [islandLeft + 12, islandBot - 28, islandRight - islandLeft - 22, 34],
  ];
  for (const [rx, ry, rw, rh] of rockBands) {
    px(ctx, rx - 6, ry - 6, rw + 12, rh + 12, '#0b0a0c');
    px(ctx, rx, ry, rw, rh, '#3c342c');
  }

  // Layered rocky soil & ancient cracked stone floor across the island
  const rockPalette: [string, string, string][] = [
    ['#52463a', '#6b5c4c', '#332b24'],
    ['#483d33', '#5f5143', '#2d251f'],
    ['#5b4e40', '#766552', '#393028'],
    ['#3f362e', '#56493e', '#26201b'],
  ];
  drawFlagstoneField(
    ctx,
    islandLeft + 14,
    islandTop + 14,
    islandRight - 14,
    islandBot - 16,
    rng,
    rockPalette,
    true,
    28,
    22
  );

  // Subtle carved rock rim cracks & beveled north ledge
  for (let x = islandLeft + 24; x < islandRight - 28; x += 22) {
    const j = Math.floor((rng() - 0.5) * 6);
    px(ctx, x, islandTop + 6 + j, 18, 8, '#6a5b4a');
    px(ctx, x, islandTop + 14 + j, 18, 4, '#25201b');
    px(ctx, x, islandBot - 18 + j, 18, 10, '#625444');
    px(ctx, x, islandBot - 8 + j, 18, 8, '#231d19');
  }
  // Dramatic weathered stone crack fissures across the left rock altar
  for (let k = 0; k < 18; k++) {
    let fx = islandLeft + 36 + rng() * (islandRight - islandLeft - 90);
    let fy = islandTop + 42 + rng() * (islandBot - islandTop - 90);
    for (let step = 0; step < 5; step++) {
      px(ctx, fx, fy, 8, 4, '#1b1614');
      px(ctx, fx + 2, fy + 4, 6, 2, '#695b4a');
      fx += 6 + Math.floor(rng() * 8);
      fy += Math.floor((rng() - 0.5) * 10);
    }
  }

  // Subtle glowing golden summon rune ring around the Archangel Messenger NPC (x=8.5, y=23.5)
  const npcX = 8.5 * TILE_SIZE;
  px(ctx, npcX - 38, centerY - 22, 76, 44, 'rgba(250, 204, 21, 0.08)');
  ctx.save();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(npcX / PX, centerY / PX, 36 / PX, 20 / PX, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 3. Long Weathered Cobblestone Bridge (cols 18..70, rows 20..26)
  // Underside masonry wall + parapet thickness
  px(ctx, bridgeStartX - 2, bridgeTopY - 38, bridgeEndX - bridgeStartX + 4, 38, '#090a0e');
  px(ctx, bridgeStartX - 2, bridgeBotY, bridgeEndX - bridgeStartX + 4, 42, '#090a0e');

  // Bridge outer stone curb blocks (top & bottom parapets)
  const parapetPal: [string, string, string][] = [
    ['#4a4f5e', '#6c7387', '#2b2e38'],
    ['#434857', '#61687b', '#262932'],
    ['#525664', '#747a8c', '#30333d'],
  ];
  drawFlagstoneField(ctx, bridgeStartX, bridgeTopY - 34, bridgeEndX, bridgeTopY, rng, parapetPal, true, 26, 16);
  drawFlagstoneField(ctx, bridgeStartX, bridgeBotY, bridgeEndX, bridgeBotY + 34, rng, parapetPal, true, 26, 16);

  // Beveled parapet cap highlights & cast shadows onto the walkway
  px(ctx, bridgeStartX, bridgeTopY - 36, bridgeEndX - bridgeStartX, 4, '#7e869c');
  px(ctx, bridgeStartX, bridgeTopY - 6, bridgeEndX - bridgeStartX, 6, '#1e2029');
  px(ctx, bridgeStartX, bridgeBotY, bridgeEndX - bridgeStartX, 4, '#858ca3');
  px(ctx, bridgeStartX, bridgeBotY + 26, bridgeEndX - bridgeStartX, 12, '#22242e');

  // Main walkable bridge cobblestones
  const bridgeFloorPal: [string, string, string][] = [
    ['#3c414f', '#51586b', '#22252f'],
    ['#353a47', '#4a5062', '#1d2029'],
    ['#434856', '#5a6275', '#272b35'],
    ['#323643', '#454a5a', '#1b1d25'],
    ['#474b58', '#606678', '#2a2d36'],
  ];
  drawFlagstoneField(ctx, bridgeStartX, bridgeTopY, bridgeEndX, bridgeBotY, rng, bridgeFloorPal, true, 24, 18);

  // Inner curb ambient occlusion strips
  px(ctx, bridgeStartX, bridgeTopY, bridgeEndX - bridgeStartX, 8, 'rgba(0,0,0,0.34)');
  px(ctx, bridgeStartX, bridgeBotY - 8, bridgeEndX - bridgeStartX, 8, 'rgba(0,0,0,0.28)');

  // Subtle worn stone transition blending the rocky island seamlessly into the bridge start
  for (let i = 0; i < 14; i++) {
    const wy = bridgeTopY + 8 + i * 16;
    const ww = 18 + Math.floor(rng() * 34);
    px(ctx, bridgeStartX - ww * 0.5, wy, ww, 14, i % 2 === 0 ? '#4e4238' : '#433931');
    px(ctx, bridgeStartX - ww * 0.5 + 2, wy + 2, ww - 4, 2, '#6d5c4c');
  }

  // Faint crimson/rusted center carpet runner stones down the bridge
  for (let x = bridgeStartX + 32; x < bridgeEndX - 32; x += 48) {
    px(ctx, x, centerY - 22, 42, 44, 'rgba(92, 42, 34, 0.14)');
    px(ctx, x + 4, centerY - 18, 34, 36, 'rgba(130, 56, 42, 0.1)');
  }

  // 4. Imposing Gothic Castle Fortress, Walls, Gatehouse & Inner Sanctuary (cols 68..86)
  const wallX = 71.2 * TILE_SIZE;
  const castleTopY = 8.5 * TILE_SIZE;
  const castleBotY = 39.2 * TILE_SIZE;
  const courtLeft = 72.6 * TILE_SIZE;
  const courtRight = 85.8 * TILE_SIZE;
  const courtTop = 14.2 * TILE_SIZE;
  const courtBot = 33.0 * TILE_SIZE;

  // Massive outer fortress silhouette backing
  px(ctx, wallX - 8, castleTopY - 8, worldW - wallX + 16, castleBotY - castleTopY + 16, '#07070b');

  // Gatehouse projecting bastions framing north & south of the bridge entrance
  const bastLeft = 68.0 * TILE_SIZE;
  const bastW = 3.8 * TILE_SIZE;
  // North bastion
  px(ctx, bastLeft - 6, bridgeTopY - 144, bastW + 12, 144, '#08090d');
  drawFlagstoneField(ctx, bastLeft, bridgeTopY - 138, bastLeft + bastW, bridgeTopY - 18, rng, parapetPal, true, 24, 18);
  // North side iron portcullis decorative gate
  drawPortcullisGrille(ctx, bastLeft + 14, bridgeTopY - 102, bastW - 28, 72);
  // South bastion
  px(ctx, bastLeft - 6, bridgeBotY, bastW + 12, 156, '#08090d');
  drawFlagstoneField(ctx, bastLeft, bridgeBotY + 18, bastLeft + bastW, bridgeBotY + 150, rng, parapetPal, true, 24, 18);
  // South side iron portcullis decorative gate
  drawPortcullisGrille(ctx, bastLeft + 14, bridgeBotY + 26, bastW - 28, 72);

  // Inner Sanctuary Courtyard stone floor (cool slate cathedral flagstones)
  const courtPal: [string, string, string][] = [
    ['#3c404e', '#525768', '#22252f'],
    ['#363a47', '#4b5060', '#1e212a'],
    ['#434756', '#5b6173', '#272a34'],
    ['#313440', '#444959', '#1b1d25'],
  ];
  drawFlagstoneField(ctx, bridgeEndX, bridgeTopY, courtLeft + 4, bridgeBotY, rng, bridgeFloorPal, true, 24, 18);
  drawFlagstoneField(ctx, courtLeft, courtTop, courtRight, courtBot, rng, courtPal, true, 28, 22);

  // Vertical fortress gate wall dividing bridge & courtyard (open through bridgeTopY..bridgeBotY!)
  drawFlagstoneField(ctx, wallX, castleTopY, courtLeft, bridgeTopY, rng, parapetPal, false, 22, 18);
  drawFlagstoneField(ctx, wallX, bridgeBotY, courtLeft, castleBotY, rng, parapetPal, false, 22, 18);
  // Gate wall archway bevel caps
  px(ctx, wallX - 4, bridgeTopY - 18, courtLeft - wallX + 8, 18, '#656c82');
  px(ctx, wallX - 4, bridgeBotY, courtLeft - wallX + 8, 18, '#656c82');
  px(ctx, wallX - 4, bridgeTopY - 6, courtLeft - wallX + 8, 6, '#151720');

  // North battlement wall & crenellations
  drawFlagstoneField(ctx, wallX, castleTopY, courtRight, courtTop, rng, parapetPal, true, 28, 20);
  for (let cx = wallX + 14; cx < courtRight - 14; cx += 48) {
    px(ctx, cx, castleTopY - 14, 28, 16, '#090a0e');
    drawStoneBlock(ctx, cx + 2, castleTopY - 12, 24, 14, '#4e5466', '#7c8399', '#2b2f3b');
  }
  // Shadow below north wall onto courtyard floor
  px(ctx, courtLeft, courtTop, courtRight - courtLeft, 18, 'rgba(0,0,0,0.42)');

  // Weathered ruined stone pillars along the north courtyard wall
  const pillars = [74.2 * TILE_SIZE, 78.6 * TILE_SIZE];
  for (const pilX of pillars) {
    px(ctx, pilX - 18, courtTop - 52, 36, 74, '#0c0d12');
    drawStoneBlock(ctx, pilX - 14, courtTop - 48, 28, 64, '#505669', '#7f879e', '#2a2d38');
    px(ctx, pilX - 18, courtTop + 10, 36, 12, '#62697f');
    // Rubble chips
    px(ctx, pilX + 20, courtTop + 8, 12, 10, '#44495a');
    px(ctx, pilX + 34, courtTop + 12, 8, 8, '#363a47');
  }

  // South battlement wall & crenellations
  drawFlagstoneField(ctx, wallX, courtBot, courtRight, castleBotY, rng, parapetPal, false, 28, 20);
  px(ctx, courtLeft, courtBot - 8, courtRight - courtLeft, 8, 'rgba(0,0,0,0.32)');
  for (let cx = wallX + 14; cx < courtRight - 14; cx += 48) {
    px(ctx, cx, castleBotY - 10, 28, 16, '#090a0e');
    drawStoneBlock(ctx, cx + 2, castleBotY - 8, 24, 12, '#404554', '#676e82', '#232630');
  }

  // Subtle dark crimson blood-pool stain near the south courtyard floor (authentic Blood Castle detail)
  px(ctx, 78.5 * TILE_SIZE, 29.8 * TILE_SIZE, 86, 36, 'rgba(72, 22, 32, 0.36)');
  px(ctx, 79.4 * TILE_SIZE, 30.2 * TILE_SIZE, 54, 24, 'rgba(110, 32, 42, 0.28)');

  // Sculpted Round Corner Turret Tower on the south-east battlement
  const twX = 81.4 * TILE_SIZE;
  const twY = 34.4 * TILE_SIZE;
  px(ctx, twX - 42, twY - 34, 84, 118, '#08090d');
  drawFlagstoneField(ctx, twX - 36, twY - 28, twX + 36, twY + 76, rng, parapetPal, false, 18, 16);
  // Battlement crown ring
  for (let ang = 0; ang < 8; ang++) {
    const a = (ang / 8) * Math.PI * 2;
    const bx = twX + Math.cos(a) * 32 - 8;
    const by = twY - 18 + Math.sin(a) * 18 - 6;
    drawStoneBlock(ctx, bx, by, 16, 12, '#5a6073', '#878fa6', '#2b2f3b');
  }
  // Tower dark rooftop interior circle
  px(ctx, twX - 24, twY - 24, 48, 28, '#1a1c26');

  // 5. Raised Sanctuary Altar Dais on the far right (centered at statue x=83.2, y=23.5)
  const daisX = 81.6 * TILE_SIZE;
  const daisTop = 19.2 * TILE_SIZE;
  const daisBot = 27.8 * TILE_SIZE;
  const daisW = worldW - daisX;
  // Wide stepped approach
  for (let s = 0; s < 3; s++) {
    const sx = daisX + s * 12;
    const sy = daisTop + s * 8;
    const sh = daisBot - daisTop - s * 16;
    px(ctx, sx - 2, sy - 2, daisW - s * 12 + 2, sh + 4, '#0c0d14');
    drawFlagstoneField(ctx, sx, sy, worldW, sy + sh, rng, [
      ['#4b5061', '#70778f', '#272a35'],
      ['#434857', '#636a80', '#232630'],
    ], true, 24, 18);
  }
  // Glowing sacred blue-gold crystal aura ring under the Crystal Statue altar position
  const statueX = 83.2 * TILE_SIZE;
  ctx.save();
  const sGlow = ctx.createRadialGradient(statueX / PX, centerY / PX, 8, statueX / PX, centerY / PX, 72 / PX);
  sGlow.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
  sGlow.addColorStop(0.6, 'rgba(14, 165, 233, 0.10)');
  sGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = sGlow;
  ctx.beginPath();
  ctx.arc(statueX / PX, centerY / PX, 72 / PX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Iron torch stands & large courtyard brazier bowls (flames are animated live at 60 FPS!)
  for (const t of BLOOD_CASTLE_TORCHES) {
    drawBrazierStand(ctx, t.x, t.y, Boolean(t.large));
  }

  CACHE = { canvas, worldW, worldH };
  return canvas;
}

// Sparse floating glowing ember positions in the surrounding dark abyss
const EMBER_SEEDS = Array.from({ length: 44 }, (_, i) => {
  const r = createRng(9001 + i * 173);
  return {
    nx: 0.08 + r() * 0.72,
    ny: r() < 0.5 ? 0.12 + r() * 0.24 : 0.64 + r() * 0.25,
    speed: 0.00055 + r() * 0.0008,
    phase: r() * Math.PI * 2,
    size: r() < 0.35 ? 4 : 2,
  };
});

export function drawBloodCastleAnimatedLights(
  ctx: CanvasRenderingContext2D,
  worldW: number,
  worldH: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  now: number
) {
  // 1. Live flickering pixel-art flames & warm radial bounce light on every torch/brazier
  for (let i = 0; i < BLOOD_CASTLE_TORCHES.length; i++) {
    const t = BLOOD_CASTLE_TORCHES[i];
    if (
      t.x + t.radius < camX ||
      t.x - t.radius > camX + viewW ||
      t.y + t.radius < camY ||
      t.y - t.radius > camY + viewH
    ) {
      continue;
    }
    const flick = 0.78 + Math.sin(now * 0.012 + i * 1.9) * 0.22;
    const flick2 = Math.cos(now * 0.019 + i * 2.7);
    const large = Boolean(t.large);

    // Warm radial bounce light
    ctx.save();
    ctx.globalAlpha = (large ? 0.24 : 0.18) * flick;
    const g = ctx.createRadialGradient(t.x, t.y - 6, 4, t.x, t.y - 6, t.radius * (0.92 + 0.08 * flick));
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.35, '#fb923c');
    g.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 6, t.radius * (0.92 + 0.08 * flick), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp pixel-art flame tongue layers
    const h = large ? 22 + Math.round(flick * 8) : 14 + Math.round(flick * 5);
    const w = large ? 22 : 12;
    const sway = Math.round(flick2 * (large ? 2 : 1));
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(Math.round(t.x - w / 2), Math.round(t.y - 10 - h * 0.6), w, Math.round(h * 0.65));
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(Math.round(t.x - w * 0.36 + sway), Math.round(t.y - 10 - h * 0.85), Math.round(w * 0.72), Math.round(h * 0.7));
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round(t.x - w * 0.22 + sway), Math.round(t.y - 10 - h * 0.6), Math.round(w * 0.44), Math.round(h * 0.5));
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(Math.round(t.x - 2), Math.round(t.y - 14), 4, Math.round(h * 0.32));
  }

  // 2. Drifting crisp pixel embers floating in the pitch-black abyss
  for (let i = 0; i < EMBER_SEEDS.length; i++) {
    const e = EMBER_SEEDS[i];
    const ex = e.nx * worldW + Math.sin(now * e.speed + e.phase) * 14;
    const ey = e.ny * worldH - ((now * 0.012 + i * 23) % 48);
    if (ex < camX - 8 || ex > camX + viewW + 8 || ey < camY - 8 || ey > camY + viewH + 8) continue;
    const alpha = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.004 + e.phase));
    ctx.fillStyle = `rgba(251, 146, 60, ${alpha})`;
    ctx.fillRect(Math.round(ex), Math.round(ey), e.size, e.size);
    if (e.size >= 4) {
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.8})`;
      ctx.fillRect(Math.round(ex + 1), Math.round(ey + 1), 2, 2);
    }
  }
}
