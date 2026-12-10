/**
 * Region detection for coloring illustrations.
 *
 * Input: a grayscale raster of the outline art (0 = black ink, 255 = paper).
 * Output: a label map where every closed fillable area has its own id and
 * outline pixels are 0.
 *
 * Gap repair: ink is dilated by `closeRadius` before connected-component
 * labelling, so tiny gaps (≤ 2·closeRadius px) in the outline can't make two
 * areas merge ("bucket leakage"). Pixels that were only lost to the dilation
 * are then handed back to the nearest region, so paint still reaches the ink.
 *
 * Deliberately free of DOM / canvas APIs: runs in a worker, in Node tests and
 * in the validation script.
 */

export interface RegionMap {
  width: number;
  height: number;
  /** 0 = outline / not fillable, 1..count = region id. */
  labels: Uint16Array;
  count: number;
  /** [minX, minY, maxX, maxY] per region id (index = id * 4). Inclusive. */
  bounds: Int32Array;
  /** Pixel area per region id. */
  areas: Uint32Array;
}

export interface DetectOptions {
  /** Gray values below this are ink. */
  lineThreshold?: number;
  /** Gap-closing radius in px (at the working resolution). */
  closeRadius?: number;
  /** Closed-zone components smaller than this are merged into neighbours. */
  minArea?: number;
}

export const DEFAULT_DETECT: Required<DetectOptions> = {
  lineThreshold: 140,
  closeRadius: 2,
  minArea: 36,
};

const MAX_LABELS = 65535;

function dilate(line: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return line;
  const horiz = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let last = -1e9;
    for (let x = 0; x < w; x++) {
      if (line[row + x]) last = x;
      if (x - last <= r) horiz[row + x] = 1;
    }
    last = 1e9;
    for (let x = w - 1; x >= 0; x--) {
      if (line[row + x]) last = x;
      if (last - x <= r) horiz[row + x] = 1;
    }
  }
  const out = new Uint8Array(w * h);
  const seen = new Int32Array(w).fill(-1e9);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (horiz[row + x]) seen[x] = y;
      if (y - seen[x] <= r) out[row + x] = 1;
    }
  }
  seen.fill(1e9);
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (horiz[row + x]) seen[x] = y;
      if (seen[x] - y <= r) out[row + x] = 1;
    }
  }
  return out;
}

export function detectRegions(
  gray: ArrayLike<number>,
  width: number,
  height: number,
  options: DetectOptions = {},
): RegionMap {
  const { lineThreshold, closeRadius, minArea } = { ...DEFAULT_DETECT, ...options };
  const n = width * height;

  const line = new Uint8Array(n);
  for (let i = 0; i < n; i++) line[i] = gray[i] < lineThreshold ? 1 : 0;
  const blocked = dilate(line, width, height, closeRadius);

  // --- connected components (4-connectivity) of the un-blocked area ---------
  const labels = new Uint16Array(n);
  const queue = new Int32Array(n);
  const areaList: number[] = [0];
  let next = 0;
  for (let start = 0; start < n; start++) {
    if (blocked[start] || labels[start]) continue;
    if (next >= MAX_LABELS) break;
    const id = ++next;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    labels[start] = id;
    while (head < tail) {
      const p = queue[head++];
      const x = p % width;
      if (x > 0 && !blocked[p - 1] && !labels[p - 1]) {
        labels[p - 1] = id;
        queue[tail++] = p - 1;
      }
      if (x < width - 1 && !blocked[p + 1] && !labels[p + 1]) {
        labels[p + 1] = id;
        queue[tail++] = p + 1;
      }
      if (p >= width && !blocked[p - width] && !labels[p - width]) {
        labels[p - width] = id;
        queue[tail++] = p - width;
      }
      if (p < n - width && !blocked[p + width] && !labels[p + width]) {
        labels[p + width] = id;
        queue[tail++] = p + width;
      }
    }
    areaList.push(tail);
  }

  // --- drop specks, compact ids --------------------------------------------
  const remap = new Uint16Array(next + 1);
  let count = 0;
  for (let id = 1; id <= next; id++) if (areaList[id] >= minArea) remap[id] = ++count;
  for (let i = 0; i < n; i++) {
    const l = labels[i];
    if (l) labels[i] = remap[l];
  }

  // --- hand dilated / speck pixels back to the nearest region ---------------
  // candidate = not ink, not yet labelled. Multi-source BFS from the labelled
  // pixels bordering candidates; each candidate joins the first region to reach it.
  let tail = 0;
  let head = 0;
  for (let p = 0; p < n; p++) {
    if (!labels[p]) continue;
    const x = p % width;
    if (
      (x > 0 && !labels[p - 1] && !line[p - 1]) ||
      (x < width - 1 && !labels[p + 1] && !line[p + 1]) ||
      (p >= width && !labels[p - width] && !line[p - width]) ||
      (p < n - width && !labels[p + width] && !line[p + width])
    ) {
      queue[tail++] = p;
    }
  }
  while (head < tail) {
    const p = queue[head++];
    const id = labels[p];
    const x = p % width;
    let q = p - 1;
    if (x > 0 && !labels[q] && !line[q]) {
      labels[q] = id;
      queue[tail++] = q;
    }
    q = p + 1;
    if (x < width - 1 && !labels[q] && !line[q]) {
      labels[q] = id;
      queue[tail++] = q;
    }
    q = p - width;
    if (p >= width && !labels[q] && !line[q]) {
      labels[q] = id;
      queue[tail++] = q;
    }
    q = p + width;
    if (p < n - width && !labels[q] && !line[q]) {
      labels[q] = id;
      queue[tail++] = q;
    }
  }

  // --- bounds + areas --------------------------------------------------------
  const bounds = new Int32Array((count + 1) * 4);
  for (let id = 1; id <= count; id++) {
    bounds[id * 4] = width;
    bounds[id * 4 + 1] = height;
    bounds[id * 4 + 2] = -1;
    bounds[id * 4 + 3] = -1;
  }
  const areas = new Uint32Array(count + 1);
  for (let y = 0, p = 0; y < height; y++) {
    for (let x = 0; x < width; x++, p++) {
      const id = labels[p];
      if (!id) continue;
      areas[id]++;
      const b = id * 4;
      if (x < bounds[b]) bounds[b] = x;
      if (y < bounds[b + 1]) bounds[b + 1] = y;
      if (x > bounds[b + 2]) bounds[b + 2] = x;
      if (y > bounds[b + 3]) bounds[b + 3] = y;
    }
  }
  return { width, height, labels, count, bounds, areas };
}

/**
 * Region under (x, y) in map pixels. A touch that lands on an outline is
 * resolved conservatively to the NEAREST region within `snapRadius`, else 0.
 */
export function regionAt(map: RegionMap, x: number, y: number, snapRadius = 0): number {
  const { width, height, labels } = map;
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= width || py >= height) return 0;
  const direct = labels[py * width + px];
  if (direct || snapRadius <= 0) return direct;
  for (let r = 1; r <= snapRadius; r++) {
    let best = 0;
    let bestD = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      const yy = py + dy;
      if (yy < 0 || yy >= height) continue;
      const edgeRow = dy === -r || dy === r;
      const step = edgeRow ? 1 : 2 * r;
      for (let dx = -r; dx <= r; dx += step) {
        const xx = px + dx;
        if (xx < 0 || xx >= width) continue;
        const l = labels[yy * width + xx];
        if (!l) continue;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = l;
        }
      }
    }
    if (best) return best;
  }
  return 0;
}

/** RGBA pixels (alpha 255 inside region) for the region's bounding box. */
export function regionMaskPixels(
  map: RegionMap,
  id: number,
): { x: number; y: number; w: number; h: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const b = id * 4;
  const x0 = map.bounds[b];
  const y0 = map.bounds[b + 1];
  const w = map.bounds[b + 2] - x0 + 1;
  const h = map.bounds[b + 3] - y0 + 1;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    let src = (y0 + y) * map.width + x0;
    let dst = y * w * 4;
    for (let x = 0; x < w; x++, src++, dst += 4) {
      if (map.labels[src] === id) data[dst + 3] = 255;
    }
  }
  return { x: x0, y: y0, w, h, data };
}
