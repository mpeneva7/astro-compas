import { describe, expect, it } from 'vitest';
import { Stamper } from '../src/drawing/brushes/stamper';
import { BRUSHES, ERASER } from '../src/config/brushes';

describe('Stamper', () => {
  const marker = BRUSHES.marker;

  it('a tap leaves one stamp', () => {
    expect(new Stamper(marker, 1).start(10, 10)).toHaveLength(1);
  });

  it('interpolates fast movement without gaps (spacing never exceeded)', () => {
    const s = new Stamper(marker, 1);
    s.start(0, 0);
    const stamps = s.advance(500, 0); // one huge jump
    const step = marker.diameter * marker.spacing;
    expect(stamps.length).toBeGreaterThanOrEqual(Math.floor(500 / step) - 1);
    let prev = 0;
    for (const st of stamps) {
      expect(st.x - prev).toBeLessThanOrEqual(step + 1e-6);
      prev = st.x;
    }
  });

  it('spacing carries across segments (same result as one long segment)', () => {
    const a = new Stamper(marker, 3);
    a.start(0, 0);
    const whole = a.advance(200, 0).length;
    const b = new Stamper(marker, 3);
    b.start(0, 0);
    let parts = 0;
    for (let x = 7; x <= 200; x += 7) parts += b.advance(x, 0).length;
    parts += b.advance(200, 0).length;
    expect(Math.abs(parts - whole)).toBeLessThanOrEqual(1);
  });

  it('is deterministic for the same seed and differs between seeds', () => {
    const run = (seed: number) => {
      const s = new Stamper(BRUSHES.crayon, seed);
      s.start(0, 0);
      return s.advance(100, 50).map((p) => [p.x, p.y, p.size, p.rot]);
    };
    expect(run(5)).toEqual(run(5));
    expect(run(5)).not.toEqual(run(6));
  });

  it('marker has no size variation or jitter', () => {
    const s = new Stamper(marker, 9);
    s.start(0, 0);
    for (const st of s.advance(100, 0)) {
      expect(st.size).toBe(marker.diameter);
      expect(st.y).toBe(0);
    }
  });
});

describe('brush configuration (spec values)', () => {
  it('matches the specified initial parameters', () => {
    expect(BRUSHES.pencil).toMatchObject({ diameter: 18, opacity: 0.75, grain: 0.4, edgeRoughness: 0.15, hardness: 0.7, spacing: 0.08, sizeVariation: 0.05, accumulation: true });
    expect(BRUSHES.crayon).toMatchObject({ diameter: 48, opacity: 0.9, grain: 0.55, edgeRoughness: 0.25, hardness: 0.85, spacing: 0.1, sizeVariation: 0.08, accumulation: true });
    expect(BRUSHES.marker).toMatchObject({ diameter: 36, opacity: 1, grain: 0, edgeRoughness: 0, hardness: 1, spacing: 0.05, sizeVariation: 0, accumulation: false });
    expect(ERASER.diameter).toBe(64);
  });
});
