import { hash01 } from '../textures/prng';

export interface StampSpec {
  diameter: number;
  spacing: number; // fraction of diameter
  sizeVariation: number; // fraction of diameter (±)
  edgeRoughness: number;
}

export interface Stamp {
  x: number;
  y: number;
  size: number;
  rot: number;
  variant: number;
  /** Per-stamp alpha multiplier (tiny deterministic variation). */
  alpha: number;
}

/**
 * Walks a pointer path and emits evenly spaced stamps. Fast finger movement is
 * interpolated linearly between samples, so strokes never have gaps.
 * All variation is a pure function of (seed, stamp index) ⇒ deterministic.
 */
export class Stamper {
  private index = 0;
  private since = 0;
  private lx = 0;
  private ly = 0;
  private readonly step: number;

  constructor(
    private readonly spec: StampSpec,
    private readonly seed: number,
  ) {
    this.step = Math.max(0.25, spec.diameter * spec.spacing);
  }

  private make(x: number, y: number): Stamp {
    const i = this.index++;
    const { diameter, sizeVariation, edgeRoughness } = this.spec;
    const sv = (hash01(this.seed, i, 1) * 2 - 1) * sizeVariation;
    const jit = edgeRoughness * diameter * 0.04;
    return {
      x: x + (hash01(this.seed, i, 2) * 2 - 1) * jit,
      y: y + (hash01(this.seed, i, 3) * 2 - 1) * jit,
      size: diameter * (1 + sv),
      rot: hash01(this.seed, i, 4) * Math.PI * 2,
      variant: Math.floor(hash01(this.seed, i, 5) * 1024),
      alpha: 1 - edgeRoughness * 0.25 * hash01(this.seed, i, 6),
    };
  }

  /** First contact: a single dab (so a tap leaves a mark). */
  start(x: number, y: number): Stamp[] {
    this.lx = x;
    this.ly = y;
    this.since = 0;
    return [this.make(x, y)];
  }

  /** Continue to (x, y); returns the stamps laid down on the way. */
  advance(x: number, y: number): Stamp[] {
    const dx = x - this.lx;
    const dy = y - this.ly;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return [];
    const out: Stamp[] = [];
    let d = this.step - this.since;
    while (d <= dist) {
      const t = d / dist;
      out.push(this.make(this.lx + dx * t, this.ly + dy * t));
      d += this.step;
    }
    this.since = dist - (d - this.step);
    this.lx = x;
    this.ly = y;
    return out;
  }
}
