import type { InstrumentId } from '../types';

/**
 * All brush parameters are internal – never exposed to children.
 * Diameters are in LOGICAL canvas pixels (1024 × 1024 reference space).
 * `spacing`, `sizeVariation`, `edgeRoughness` etc. are fractions (0–1).
 *
 * These are initial tuning values; `flow` / `tip` / `grain` entries are the
 * engine-specific knobs added while tuning against the intended appearance.
 */
export interface BrushParams {
  id: InstrumentId;
  /** Diameter in logical px. */
  diameter: number;
  /** Maximum opacity of one stroke (deposited layer opacity). */
  opacity: number;
  /** 0 = no paper/wax grain, 1 = very strong. */
  grain: number;
  /** Irregularity of stamp edge / position. */
  edgeRoughness: number;
  /** 0 = very soft tip, 1 = hard tip. */
  hardness: number;
  /** Distance between stamps as a fraction of diameter. */
  spacing: number;
  /** Random ± size variation as a fraction of diameter. */
  sizeVariation: number;
  /** Repeated passes build up pigment. */
  accumulation: boolean;
  /** Per-stamp alpha (flow). Controls how fast one pass builds up. */
  flow: number;
  /** Which procedural tip + grain textures this instrument uses. */
  tip: 'pencil' | 'crayon' | 'round';
  grainTexture: 'paper' | 'wax' | 'none';
}

export const BRUSHES: Record<'pencil' | 'crayon' | 'marker', BrushParams> = {
  pencil: {
    id: 'pencil',
    diameter: 18,
    opacity: 0.75,
    grain: 0.4,
    edgeRoughness: 0.15,
    hardness: 0.7,
    spacing: 0.08,
    sizeVariation: 0.05,
    accumulation: true,
    flow: 0.2,
    tip: 'pencil',
    grainTexture: 'paper',
  },
  crayon: {
    id: 'crayon',
    diameter: 48,
    opacity: 0.9,
    grain: 0.55,
    edgeRoughness: 0.25,
    hardness: 0.85,
    spacing: 0.1,
    sizeVariation: 0.08,
    accumulation: true,
    flow: 0.28,
    tip: 'crayon',
    grainTexture: 'wax',
  },
  marker: {
    id: 'marker',
    diameter: 36,
    opacity: 1,
    grain: 0,
    edgeRoughness: 0,
    hardness: 1,
    spacing: 0.05,
    sizeVariation: 0,
    accumulation: false,
    flow: 1,
    tip: 'round',
    grainTexture: 'none',
  },
};

/** Eraser: broad, hard, finger-friendly. Removes pigment AND material effects. */
export const ERASER = {
  diameter: 64,
  spacing: 0.1,
} as const;

/** Maximum distance (logical px) a touch on an outline may be snapped to a region. */
export const OUTLINE_SNAP_RADIUS = 14;
