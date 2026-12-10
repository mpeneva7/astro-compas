import { detectRegions } from './detect';

export interface IllustrationReport {
  regionCount: number;
  /** Gaps (≤ 4 px) that the repair step closes automatically. */
  gapsRepaired: number;
  /**
   * Regions that fall apart into ≥2 LARGE pieces (each ≥ 2% of the page) when the
   * gap-closing radius is raised to 7 px: they are connected by an opening of
   * ≤ 14 px – the signature of a real outline gap (small necks in the art, such
   * as hair curls, are ignored).
   */
  wideGapSuspects: number;
  /** Share of the page covered by the biggest region (the paper background). */
  largestRegionShare: number;
  ok: boolean;
  warnings: string[];
}

function countLargeSplits(repaired: Uint16Array, strict: Uint16Array, total: number): number {
  const area = new Map<number, number>();
  for (let i = 0; i < repaired.length; i++) {
    const r = repaired[i];
    const s = strict[i];
    if (r && s) {
      const key = r * 65536 + s;
      area.set(key, (area.get(key) ?? 0) + 1);
    }
  }
  const big = new Map<number, number>();
  const threshold = total * 0.02;
  for (const [key, a] of area) {
    if (a >= threshold) {
      const r = Math.floor(key / 65536);
      big.set(r, (big.get(r) ?? 0) + 1);
    }
  }
  let splits = 0;
  for (const n of big.values()) if (n >= 2) splits += n - 1;
  return splits;
}

/**
 * Outline QA: reports gaps that could cause bucket-fill leakage.
 * Compares region counts at closing radius 0 / 2 (the shipped repair) / 7.
 */
export function validateOutline(gray: ArrayLike<number>, w: number, h: number): IllustrationReport {
  const raw = detectRegions(gray, w, h, { closeRadius: 0 });
  const repaired = detectRegions(gray, w, h, { closeRadius: 2 });
  const strict = detectRegions(gray, w, h, { closeRadius: 7 });
  const warnings: string[] = [];
  const gapsRepaired = Math.max(0, repaired.count - raw.count);
  const wideGapSuspects = countLargeSplits(repaired.labels, strict.labels, w * h);
  let largest = 0;
  for (let i = 1; i <= repaired.count; i++) largest = Math.max(largest, repaired.areas[i]);
  const largestRegionShare = largest / (w * h);
  if (repaired.count < 3) warnings.push('very few closed regions – is this really line art?');
  if (wideGapSuspects > 0)
    warnings.push(
      `${wideGapSuspects} region(s) are joined to a large neighbour through a ≤14 px opening – possible outline gap that may leak when filling`,
    );
  if (largestRegionShare > 0.9) warnings.push('one region covers >90% of the page');
  return {
    regionCount: repaired.count,
    gapsRepaired,
    wideGapSuspects,
    largestRegionShare,
    ok: warnings.length === 0,
    warnings,
  };
}
