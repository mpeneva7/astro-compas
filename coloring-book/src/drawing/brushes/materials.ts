import type { MaterialId } from '../../types';

/**
 * Palette-driven material (independent from the instrument):
 *  - regular:   plain pigment
 *  - sparkling: pigment + static glitter (fine particles, highlights, gold/silver glints)
 *  - neon:      saturated pigment; slightly denser deposit so it stays vivid, NO glow/blur
 */
export interface Material {
  id: MaterialId;
  glitter: boolean;
  /** Added to the instrument opacity (clamped to 1). */
  opacityBoost: number;
  /** Multiplies the instrument's per-stamp flow (clamped). */
  flowBoost: number;
}

export const MATERIALS: Record<MaterialId, Material> = {
  regular: { id: 'regular', glitter: false, opacityBoost: 0, flowBoost: 1 },
  sparkling: { id: 'sparkling', glitter: true, opacityBoost: 0, flowBoost: 1 },
  neon: { id: 'neon', glitter: false, opacityBoost: 0.1, flowBoost: 1.25 },
};
