import { mulberry32 } from './prng';

/**
 * Procedural, grayscale/alpha-mask textures. Everything is generated locally at
 * start-up from fixed seeds (no network, no binary assets), so it is
 * deterministic across sessions and devices.
 */

function makeCanvas(w: number, h = w): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a: number, b: number, v: number) => smooth(clamp01((v - a) / (b - a)));

/** Seamlessly tiling value noise on a `size` × `size` grid, lattice every `cell` px. */
function periodicNoise(size: number, cell: number, rnd: () => number): Float32Array {
  const n = Math.max(1, Math.round(size / cell));
  const lat = new Float32Array(n * n);
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const out = new Float32Array(size * size);
  const step = n / size;
  for (let y = 0; y < size; y++) {
    const fy = y * step;
    const y0 = Math.floor(fy);
    const ty = smooth(fy - y0);
    const y1 = (y0 + 1) % n;
    for (let x = 0; x < size; x++) {
      const fx = x * step;
      const x0 = Math.floor(fx);
      const tx = smooth(fx - x0);
      const x1 = (x0 + 1) % n;
      const a = lat[y0 * n + x0] * (1 - tx) + lat[y0 * n + x1] * tx;
      const b = lat[y1 * n + x0] * (1 - tx) + lat[y1 * n + x1] * tx;
      out[y * size + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

export type TipKind = 'pencil' | 'crayon' | 'round';
export const TIP_VARIANTS = 4;
const TIP_SIZE = 128;

/**
 * Brush-tip alpha mask (white with alpha). `hardness` softens the falloff,
 * `roughness` perturbs the silhouette, crayon tips additionally get wax gaps.
 */
export function createTip(kind: TipKind, hardness: number, roughness: number, variant: number): HTMLCanvasElement {
  const c = makeCanvas(TIP_SIZE);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(TIP_SIZE, TIP_SIZE);
  const rnd = mulberry32(0x7195 + variant * 7919 + (kind === 'crayon' ? 101 : kind === 'pencil' ? 11 : 1));
  const half = TIP_SIZE / 2;
  // Angular noise (silhouette) – a few random harmonics.
  const harmonics = Array.from({ length: 5 }, (_, i) => ({
    f: 2 + i * 2 + Math.floor(rnd() * 2),
    p: rnd() * Math.PI * 2,
    a: 1 / (1 + i * 0.8),
  }));
  const fine = periodicNoise(TIP_SIZE, 2, rnd);
  const blotch = periodicNoise(TIP_SIZE, 9, rnd);
  const soft = kind === 'round' ? 0 : (1 - hardness) * 0.55 + 0.05;
  for (let y = 0; y < TIP_SIZE; y++) {
    for (let x = 0; x < TIP_SIZE; x++) {
      const dx = (x + 0.5 - half) / half;
      const dy = (y + 0.5 - half) / half;
      const r = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx);
      let wob = 0;
      for (const h of harmonics) wob += Math.sin(th * h.f + h.p) * h.a;
      const edge = 0.94 - roughness * 0.2 * (wob * 0.45 + 0.5) - roughness * 0.12 * fine[y * TIP_SIZE + x];
      let a: number;
      if (kind === 'round') a = clamp01((edge - r) * half + 0.5);
      else a = smoothstep(edge, Math.max(0, edge - soft - 0.02), r);
      if (kind === 'crayon') {
        // waxy gaps: blotchy holes + fine speckle
        const hole = smoothstep(0.62, 0.8, blotch[y * TIP_SIZE + x]);
        a *= 1 - 0.55 * hole;
        a *= 0.82 + 0.18 * fine[y * TIP_SIZE + x];
      } else if (kind === 'pencil') {
        a *= 0.88 + 0.12 * fine[y * TIP_SIZE + x];
      }
      const i = (y * TIP_SIZE + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(clamp01(a) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export const GRAIN_TILE = 512;

/**
 * Stationary grain tile: alpha multiplier applied to freshly deposited pigment.
 * 'paper' = fine tooth, 'wax' = coarser blotches with small gaps.
 * `intensity` 0 → no effect, 1 → heavy.
 */
export function createGrainTile(kind: 'paper' | 'wax', intensity: number): HTMLCanvasElement {
  const c = makeCanvas(GRAIN_TILE);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(GRAIN_TILE, GRAIN_TILE);
  const rnd = mulberry32(kind === 'paper' ? 0xa11ce : 0xc4a7);
  const N = GRAIN_TILE * GRAIN_TILE;
  let height: Float32Array;
  if (kind === 'paper') {
    const a = periodicNoise(GRAIN_TILE, 2, rnd);
    const b = periodicNoise(GRAIN_TILE, 4, rnd);
    const d = periodicNoise(GRAIN_TILE, 14, rnd);
    height = new Float32Array(N);
    for (let i = 0; i < N; i++) height[i] = a[i] * 0.5 + b[i] * 0.35 + d[i] * 0.15;
  } else {
    const a = periodicNoise(GRAIN_TILE, 3, rnd);
    const b = periodicNoise(GRAIN_TILE, 8, rnd);
    const d = periodicNoise(GRAIN_TILE, 22, rnd);
    height = new Float32Array(N);
    for (let i = 0; i < N; i++) height[i] = a[i] * 0.3 + b[i] * 0.4 + d[i] * 0.3;
  }
  for (let i = 0; i < N; i++) {
    const h = height[i];
    // "valley" amount: 0 on peaks (pigment lands), →1 in deep paper valleys
    const valley = kind === 'paper' ? smoothstep(0.4, 0.78, h) : smoothstep(0.36, 0.72, h);
    const cut = kind === 'paper' ? 1.25 : 1.35;
    const a = 1 - Math.min(0.96, intensity * cut * valley + (kind === 'wax' && h > 0.7 ? intensity * 0.35 : 0));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.round(clamp01(a) * 255);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export const GLITTER_TILE = 1024;

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const inner = r * 0.28;
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : inner;
    ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Static glitter: soft white highlights, fine reflective particles and a few
 * light-gold / silver sparkles, spread organically (clustered, not on a grid).
 * Wrapped drawing keeps the tile seamless.
 */
export function createGlitterTile(): HTMLCanvasElement {
  const c = makeCanvas(GLITTER_TILE);
  const ctx = c.getContext('2d')!;
  const rnd = mulberry32(0x61177e12);
  const density = periodicNoise(GLITTER_TILE, 160, rnd);
  const at = (accept: number) => {
    // rejection sampling against the low-frequency density → natural clusters
    for (let t = 0; t < 40; t++) {
      const x = rnd() * GLITTER_TILE;
      const y = rnd() * GLITTER_TILE;
      const d = density[Math.floor(y) * GLITTER_TILE + Math.floor(x)];
      if (rnd() < accept + (1 - accept) * d) return [x, y] as const;
    }
    return [rnd() * GLITTER_TILE, rnd() * GLITTER_TILE] as const;
  };
  const wrap = (draw: (x: number, y: number) => void, x: number, y: number, r: number) => {
    for (const ox of [0, x < r ? GLITTER_TILE : x > GLITTER_TILE - r ? -GLITTER_TILE : 0])
      for (const oy of [0, y < r ? GLITTER_TILE : y > GLITTER_TILE - r ? -GLITTER_TILE : 0]) draw(x + ox, y + oy);
  };

  // 1. soft white highlights
  for (let i = 0; i < 520; i++) {
    const [x, y] = at(0.35);
    const r = 3 + rnd() * 5;
    wrap(
      (px, py) => {
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgba(255,255,255,${0.28 + rnd() * 0.2})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      },
      x,
      y,
      r,
    );
  }
  // 2. fine reflective particles
  for (let i = 0; i < 4200; i++) {
    const [x, y] = at(0.3);
    const r = 0.6 + rnd() * 1.1;
    const roll = rnd();
    const color = roll < 0.72 ? '#ffffff' : roll < 0.86 ? '#e9eef7' : '#fff0b8';
    wrap(
      (px, py) => {
        ctx.globalAlpha = 0.5 + rnd() * 0.45;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      },
      x,
      y,
      r,
    );
  }
  // 3. occasional glints: white, light gold, silver 4-point sparkles
  for (let i = 0; i < 230; i++) {
    const [x, y] = at(0.2);
    const r = 3.5 + rnd() * 5;
    const roll = rnd();
    const color = roll < 0.45 ? '#ffffff' : roll < 0.75 ? '#ffd86b' : '#cfd8e8';
    const rot = rnd() * Math.PI;
    wrap((px, py) => star(ctx, px, py, r, rot, color, 0.9), x, y, r);
  }
  ctx.globalAlpha = 1;
  return c;
}
