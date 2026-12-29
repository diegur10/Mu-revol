export interface DecodedGifFrame {
  width: number;
  height: number;
  /** RGBA pixel array of length width * height * 4 */
  rgba: Uint8ClampedArray;
  delayMs: number;
}

export interface DecodedGif {
  width: number;
  height: number;
  frames: DecodedGifFrame[];
}

function lzwDecode(minCodeSize: number, data: Uint8Array, expectedPixels: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let nextCode = eoiCode + 1;

  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4096);

  for (let i = 0; i < clearCode; i++) {
    prefix[i] = -1;
    suffix[i] = i;
  }

  const output = new Uint8Array(expectedPixels);
  let outPos = 0;

  let bitBuf = 0;
  let bitCount = 0;
  let bytePos = 0;

  let prevCode = -1;
  let firstChar = 0;

  const readCode = (): number => {
    while (bitCount < codeSize) {
      if (bytePos >= data.length) return -1;
      bitBuf |= data[bytePos++] << bitCount;
      bitCount += 8;
    }
    const code = bitBuf & codeMask;
    bitBuf >>= codeSize;
    bitCount -= codeSize;
    return code;
  };

  while (outPos < expectedPixels) {
    const code = readCode();
    if (code === -1 || code === eoiCode) break;

    if (code === clearCode) {
      codeSize = minCodeSize + 1;
      codeMask = (1 << codeSize) - 1;
      nextCode = eoiCode + 1;
      prevCode = -1;
      continue;
    }

    if (prevCode === -1) {
      if (code < clearCode) {
        output[outPos++] = code;
        firstChar = code;
        prevCode = code;
      }
      continue;
    }

    let inCode = code;
    let stackLen = 0;

    if (code >= nextCode) {
      if (code > nextCode) break;
      stack[stackLen++] = firstChar;
      inCode = prevCode;
    }

    while (inCode >= clearCode && stackLen < 4096) {
      stack[stackLen++] = suffix[inCode];
      inCode = prefix[inCode];
    }
    if (inCode < 0) break;

    firstChar = suffix[inCode];
    stack[stackLen++] = firstChar;

    for (let i = stackLen - 1; i >= 0 && outPos < expectedPixels; i--) {
      output[outPos++] = stack[i];
    }

    if (nextCode < 4096) {
      prefix[nextCode] = prevCode;
      suffix[nextCode] = firstChar;
      nextCode++;
      if (nextCode > codeMask && codeSize < 12) {
        codeSize++;
        codeMask = (1 << codeSize) - 1;
      }
    }

    prevCode = code;
  }

  return output;
}

function deinterlace(indices: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(indices.length);
  const passStart = [0, 4, 2, 1];
  const passStep = [8, 8, 4, 2];
  let srcRow = 0;
  for (let p = 0; p < 4; p++) {
    for (let y = passStart[p]; y < height; y += passStep[p]) {
      const dstOff = y * width;
      const srcOff = srcRow * width;
      out.set(indices.subarray(srcOff, srcOff + width), dstOff);
      srcRow++;
    }
  }
  return out;
}

/**
 * Pure binary decoder for GIF87a/GIF89a animated images.
 * Preserves exact pixel colors, alpha transparency, disposal methods, and frame delays.
 */
export function decodeGifPixels(buffer: ArrayBuffer | Uint8Array): DecodedGif {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const len = bytes.length;
  if (len < 13) throw new Error('Invalid GIF: too short');

  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2]);
  if (sig !== 'GIF') throw new Error('Invalid GIF signature');

  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  const lsdPacked = bytes[10];
  const hasGct = (lsdPacked & 0x80) !== 0;
  const gctSize = 1 << ((lsdPacked & 0x07) + 1);

  let pos = 13;
  let gct: Uint8Array | null = null;
  if (hasGct) {
    gct = bytes.subarray(pos, pos + gctSize * 3);
    pos += gctSize * 3;
  }

  const readSubBlocks = (): Uint8Array => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (pos < len) {
      const size = bytes[pos++];
      if (size === 0) break;
      chunks.push(bytes.subarray(pos, pos + size));
      total += size;
      pos += size;
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return merged;
  };

  const composite = new Uint8ClampedArray(width * height * 4);
  const frames: DecodedGifFrame[] = [];

  let disposal = 0;
  let hasTrans = false;
  let transIndex = -1;
  let delayMs = 100;

  while (pos < len) {
    const intro = bytes[pos++];
    if (intro === 0x3b) break; // trailer

    if (intro === 0x21) {
      const label = bytes[pos++];
      if (label === 0xf9) {
        const blockSize = bytes[pos++];
        if (blockSize === 4 && pos + 4 <= len) {
          const gcePacked = bytes[pos];
          disposal = (gcePacked >> 2) & 0x07;
          hasTrans = (gcePacked & 0x01) !== 0;
          const delayCs = bytes[pos + 1] | (bytes[pos + 2] << 8);
          delayMs = delayCs > 0 ? delayCs * 10 : 100;
          transIndex = bytes[pos + 3];
        }
        pos += blockSize;
        if (pos < len && bytes[pos] === 0) pos++;
      } else {
        readSubBlocks();
      }
      continue;
    }

    if (intro === 0x2c) {
      if (pos + 9 > len) break;
      const left = bytes[pos] | (bytes[pos + 1] << 8);
      const top = bytes[pos + 2] | (bytes[pos + 3] << 8);
      const fw = bytes[pos + 4] | (bytes[pos + 5] << 8);
      const fh = bytes[pos + 6] | (bytes[pos + 7] << 8);
      const imgPacked = bytes[pos + 8];
      pos += 9;

      const hasLct = (imgPacked & 0x80) !== 0;
      const interlaced = (imgPacked & 0x40) !== 0;
      let colorTable = gct;
      if (hasLct) {
        const lctSize = 1 << ((imgPacked & 0x07) + 1);
        colorTable = bytes.subarray(pos, pos + lctSize * 3);
        pos += lctSize * 3;
      }

      const minCodeSize = bytes[pos++];
      const lzwData = readSubBlocks();
      const rawIndices = lzwDecode(minCodeSize, lzwData, fw * fh);
      const indices = interlaced ? deinterlace(rawIndices, fw, fh) : rawIndices;

      const prevState = disposal === 3 ? new Uint8ClampedArray(composite) : null;

      if (colorTable) {
        for (let y = 0; y < fh; y++) {
          const dstY = top + y;
          if (dstY < 0 || dstY >= height) continue;
          for (let x = 0; x < fw; x++) {
            const dstX = left + x;
            if (dstX < 0 || dstX >= width) continue;
            const idx = indices[y * fw + x];
            if (hasTrans && idx === transIndex) continue;
            const cOff = idx * 3;
            const pOff = (dstY * width + dstX) * 4;
            composite[pOff] = colorTable[cOff];
            composite[pOff + 1] = colorTable[cOff + 1];
            composite[pOff + 2] = colorTable[cOff + 2];
            composite[pOff + 3] = 255;
          }
        }
      }

      frames.push({
        width,
        height,
        rgba: new Uint8ClampedArray(composite),
        delayMs,
      });

      if (disposal === 2) {
        for (let y = 0; y < fh; y++) {
          const dstY = top + y;
          if (dstY < 0 || dstY >= height) continue;
          for (let x = 0; x < fw; x++) {
            const dstX = left + x;
            if (dstX < 0 || dstX >= width) continue;
            const pOff = (dstY * width + dstX) * 4;
            composite[pOff] = 0;
            composite[pOff + 1] = 0;
            composite[pOff + 2] = 0;
            composite[pOff + 3] = 0;
          }
        }
      } else if (disposal === 3 && prevState) {
        composite.set(prevState);
      }

      // Reset GCE state for next frame
      disposal = 0;
      hasTrans = false;
      transIndex = -1;
      delayMs = 100;
    }
  }

  return { width, height, frames };
}

export interface SpriteSequenceMeta {
  canvases: HTMLCanvasElement[];
  delaysMs: number[];
  /** Union non-transparent bounding box across all frames */
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
}

export async function loadGifFramesAsCanvases(url: string): Promise<SpriteSequenceMeta> {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`Failed to fetch GIF: ${url} (${res.status})`);
  const buf = await res.arrayBuffer();
  const decoded = decodeGifPixels(buf);

  let minX = decoded.width;
  let minY = decoded.height;
  let maxX = 0;
  let maxY = 0;

  const canvases: HTMLCanvasElement[] = [];
  const delaysMs: number[] = [];

  for (const frame of decoded.frames) {
    const c = document.createElement('canvas');
    c.width = frame.width;
    c.height = frame.height;
    const ctx = c.getContext('2d');
    if (ctx) {
      const imgData = new ImageData(
        new Uint8ClampedArray(frame.rgba),
        frame.width,
        frame.height
      );
      ctx.putImageData(imgData, 0, 0);
    }
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        if (frame.rgba[(y * frame.width + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    canvases.push(c);
    delaysMs.push(frame.delayMs);
  }

  if (maxX < minX || maxY < minY) {
    minX = 0;
    minY = 0;
    maxX = decoded.width - 1;
    maxY = decoded.height - 1;
  }

  return { canvases, delaysMs, bbox: { minX, minY, maxX, maxY } };
}
