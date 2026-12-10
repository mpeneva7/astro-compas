import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { ILLUSTRATIONS, CATEGORIES } from '../src/config/illustrations';
import { detectRegions } from '../src/drawing/regions/detect';
import { validateOutline } from '../src/drawing/regions/validate';

const SIZE = 2048; // engine working resolution

async function gray(file: string) {
  const { data } = await sharp('public/' + file, { density: 96 })
    .resize(SIZE, SIZE, { fit: 'contain', background: '#fff' })
    .flatten({ background: '#fff' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

describe('illustration registry', () => {
  it('has unique ids and known categories', () => {
    const ids = ILLUSTRATIONS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(CATEGORIES.map((c) => c.id));
    for (const i of ILLUSTRATIONS) expect(cats.has(i.category)).toBe(true);
  });

  for (const ill of ILLUSTRATIONS) {
    describe(ill.id, () => {
      it('has outline + thumbnail files and is square', async () => {
        expect(existsSync('public/' + ill.outline)).toBe(true);
        expect(existsSync('public/' + ill.thumbnail)).toBe(true);
        const meta = await sharp('public/' + ill.outline).metadata();
        expect(meta.width).toBe(meta.height);
      });

      it('yields many fillable regions without outline leaks', async () => {
        const g = await gray(ill.outline);
        const m = detectRegions(g, SIZE, SIZE);
        expect(m.count).toBeGreaterThan(15);
        const report = validateOutline(g, SIZE, SIZE);
        console.log(ill.id, JSON.stringify({ ...report, warnings: report.warnings }));
        expect(report.largestRegionShare).toBeLessThan(0.9);
        // The page background must stay one separate region from the figure
        expect(m.labels[5 * SIZE + 5]).not.toBe(0);
      }, 120000);
    });
  }
});
