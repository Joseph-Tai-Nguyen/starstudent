export const WORK_W = 1200;
export const WORK_H = 900;

export type RegionMap = {
  width: number;
  height: number;
  /** 0 = dark line-art barrier; 1..regionCount = fillable connected region id */
  labels: Int32Array;
  regionCount: number;
};

export type FillSeed = {
  x: number;
  y: number;
  color: string;
};

export function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 255, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Build a connected-component region map from line-art RGBA pixels.
 * Uses a 1-px dilated barrier mask during connectivity so tiny line gaps
 * don't leak, then expands region labels back into non-wall halo pixels so
 * filled colors meet the crisp dark outlines with zero white fringe.
 */
export function buildRegionMap(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: { darkThreshold?: number; dilateRadius?: number } = {},
): RegionMap {
  const darkThreshold = options.darkThreshold ?? 185;
  const dilateRadius = options.dilateRadius ?? 1;
  const total = width * height;

  // 1. Raw dark-pixel wall mask
  const rawWall = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const a = rgba[o + 3];
    if (a < 80) continue;
    const lum = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    if (lum <= darkThreshold) {
      rawWall[i] = 1;
    }
  }

  // 2. Dilate barrier mask to seal tiny 1–2 px gaps in scanned/anti-aliased line art
  const wall = dilateRadius > 0 ? new Uint8Array(rawWall) : rawWall;
  if (dilateRadius > 0) {
    for (let y = 0; y < height; y++) {
      const yMin = Math.max(0, y - dilateRadius);
      const yMax = Math.min(height - 1, y + dilateRadius);
      for (let x = 0; x < width; x++) {
        if (!rawWall[y * width + x]) continue;
        const xMin = Math.max(0, x - dilateRadius);
        const xMax = Math.min(width - 1, x + dilateRadius);
        for (let ny = yMin; ny <= yMax; ny++) {
          const row = ny * width;
          for (let nx = xMin; nx <= xMax; nx++) {
            wall[row + nx] = 1;
          }
        }
      }
    }
  }

  // 3. Iterative BFS connected-component labeling (zero recursion)
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  let regionCount = 0;

  for (let start = 0; start < total; start++) {
    if (wall[start] || labels[start] !== 0) continue;
    regionCount++;
    let head = 0;
    let tail = 0;
    labels[start] = regionCount;
    queue[tail++] = start;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) {
        const n = idx - 1;
        if (!wall[n] && labels[n] === 0) {
          labels[n] = regionCount;
          queue[tail++] = n;
        }
      }
      if (x + 1 < width) {
        const n = idx + 1;
        if (!wall[n] && labels[n] === 0) {
          labels[n] = regionCount;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (!wall[n] && labels[n] === 0) {
          labels[n] = regionCount;
          queue[tail++] = n;
        }
      }
      if (y + 1 < height) {
        const n = idx + width;
        if (!wall[n] && labels[n] === 0) {
          labels[n] = regionCount;
          queue[tail++] = n;
        }
      }
    }
  }

  // 4. Expand region labels back into dilated halo pixels (that aren't actual dark lines)
  if (dilateRadius > 0) {
    const expanded = new Int32Array(labels);
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const i = row + x;
        if (labels[i] !== 0 || rawWall[i]) continue;
        // Borrow nearest labeled 4-neighbor
        if (x > 0 && labels[i - 1] !== 0) expanded[i] = labels[i - 1];
        else if (x + 1 < width && labels[i + 1] !== 0) expanded[i] = labels[i + 1];
        else if (y > 0 && labels[i - width] !== 0) expanded[i] = labels[i - width];
        else if (y + 1 < height && labels[i + width] !== 0) expanded[i] = labels[i + width];
      }
    }
    return { width, height, labels: expanded, regionCount };
  }

  return { width, height, labels, regionCount };
}

/** Look up the fillable region id at working coordinate (x, y), or 0 if on a wall. */
export function regionAt(map: RegionMap, x: number, y: number): number {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= map.width || iy < 0 || iy >= map.height) return 0;
  return map.labels[iy * map.width + ix];
}

/**
 * Render all fill seeds into a fresh white RGBA pixel buffer in one linear pass.
 * Deterministic and O(width * height) regardless of fill history length.
 */
export function renderFillsToBuffer(map: RegionMap, fills: readonly FillSeed[]): Uint8ClampedArray {
  const total = map.width * map.height;
  const out = new Uint8ClampedArray(total * 4);
  // White opaque background
  out.fill(255);

  if (fills.length === 0) return out;

  const regionColors = new Map<number, [number, number, number]>();
  for (const f of fills) {
    const rid = regionAt(map, f.x, f.y);
    if (rid === 0) continue;
    regionColors.set(rid, parseHexColor(f.color));
  }

  if (regionColors.size === 0) return out;

  const labels = map.labels;
  for (let i = 0; i < total; i++) {
    const rid = labels[i];
    if (rid === 0) continue;
    const rgb = regionColors.get(rid);
    if (!rgb) continue;
    const o = i * 4;
    out[o] = rgb[0];
    out[o + 1] = rgb[1];
    out[o + 2] = rgb[2];
    out[o + 3] = 255;
  }

  return out;
}
