import { describe, expect, it } from 'vitest';
import { detectRegions, regionAt, regionMaskPixels } from '../src/drawing/regions/detect';
import { validateOutline } from '../src/drawing/regions/validate';

/** Build a gray raster: white page with black rectangles-outlines. */
function page(w: number, h: number, draw: (set: (x: number, y: number) => void) => void) {
  const g = new Uint8Array(w * h).fill(255);
  draw((x, y) => {
    if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = 0;
  });
  return g;
}
function box(set: (x: number, y: number) => void, x0: number, y0: number, x1: number, y1: number, t = 3) {
  for (let x = x0; x <= x1; x++)
    for (let k = 0; k < t; k++) {
      set(x, y0 + k);
      set(x, y1 - k);
    }
  for (let y = y0; y <= y1; y++)
    for (let k = 0; k < t; k++) {
      set(x0 + k, y);
      set(x1 - k, y);
    }
}

describe('detectRegions', () => {
  it('finds the page background plus each closed room', () => {
    const g = page(100, 100, (s) => {
      box(s, 10, 10, 90, 90);
      for (let y = 10; y <= 90; y++) for (let k = 0; k < 3; k++) s(50 + k, y); // divider
    });
    const m = detectRegions(g, 100, 100);
    expect(m.count).toBe(3); // outside + left room + right room
    const left = regionAt(m, 30, 50);
    const right = regionAt(m, 70, 50);
    const outside = regionAt(m, 3, 3);
    expect(new Set([left, right, outside]).size).toBe(3);
    expect(left && right && outside).toBeTruthy();
  });

  it('outline pixels are label 0', () => {
    const g = page(60, 60, (s) => box(s, 10, 10, 50, 50));
    const m = detectRegions(g, 60, 60);
    expect(m.labels[10 * 60 + 30]).toBe(0);
    expect(m.labels[30 * 60 + 11]).toBe(0);
  });

  it('repairs a small gap in the outline (no leakage)', () => {
    const g = page(100, 100, (s) => box(s, 20, 20, 80, 80));
    // 3 px gap in the top edge
    for (let x = 49; x <= 51; x++) for (let y = 20; y < 23; y++) g[y * 100 + x] = 255;
    const m = detectRegions(g, 100, 100);
    expect(regionAt(m, 50, 50)).not.toBe(regionAt(m, 5, 5));
    // the gap pixels are shared out, nothing leaks:
    expect(m.areas[regionAt(m, 50, 50)]).toBeLessThan(65 * 65);
  });

  it('without repair the same gap would leak', () => {
    const g = page(100, 100, (s) => box(s, 20, 20, 80, 80));
    for (let x = 49; x <= 51; x++) for (let y = 20; y < 23; y++) g[y * 100 + x] = 255;
    const m = detectRegions(g, 100, 100, { closeRadius: 0 });
    expect(regionAt(m, 50, 50)).toBe(regionAt(m, 5, 5));
  });

  it('region reaches right up to the ink (anti-aliased edge pixels are painted)', () => {
    const g = page(60, 60, (s) => box(s, 10, 10, 50, 50));
    // anti-aliased pixel next to the ink
    g[30 * 60 + 13] = 200;
    const m = detectRegions(g, 60, 60);
    expect(m.labels[30 * 60 + 13]).toBe(regionAt(m, 30, 30));
    expect(m.labels[30 * 60 + 13]).not.toBe(0);
  });

  it('resolves a touch on an outline to a nearby region only within the snap radius', () => {
    const g = page(100, 100, (s) => box(s, 20, 20, 80, 80, 5));
    const m = detectRegions(g, 100, 100);
    expect(regionAt(m, 22, 50, 0)).toBe(0);
    expect(regionAt(m, 22, 50, 6)).not.toBe(0);
    expect(regionAt(m, 22, 50, 1)).toBe(0);
    expect(regionAt(m, -5, 50, 4)).toBe(0);
  });

  it('produces tight bounds, areas and mask pixels', () => {
    const g = page(100, 100, (s) => box(s, 20, 20, 80, 80));
    const m = detectRegions(g, 100, 100);
    const inner = regionAt(m, 50, 50);
    const b = inner * 4;
    expect(m.bounds[b]).toBeGreaterThanOrEqual(23 - 2);
    expect(m.bounds[b + 2]).toBeLessThanOrEqual(77 + 2);
    const mask = regionMaskPixels(m, inner);
    let on = 0;
    for (let i = 3; i < mask.data.length; i += 4) if (mask.data[i] === 255) on++;
    expect(on).toBe(m.areas[inner]);
  });

  it('drops specks instead of creating junk regions', () => {
    const g = page(100, 100, (s) => {
      box(s, 20, 20, 80, 80);
      s(50, 50);
    });
    const m = detectRegions(g, 100, 100);
    expect(m.count).toBe(2);
  });
});

describe('validateOutline', () => {
  it('flags wide gaps and passes sealed outlines', () => {
    const sealed = page(120, 120, (s) => box(s, 20, 20, 100, 100, 4));
    expect(validateOutline(sealed, 120, 120).wideGapSuspects).toBe(0);
    const leaky = page(120, 120, (s) => box(s, 20, 20, 100, 100, 4));
    for (let x = 56; x <= 63; x++) for (let y = 20; y < 24; y++) leaky[y * 120 + x] = 255; // 8px gap
    const r = validateOutline(leaky, 120, 120);
    expect(r.wideGapSuspects).toBeGreaterThan(0);
    expect(r.ok).toBe(false);
  });
});
