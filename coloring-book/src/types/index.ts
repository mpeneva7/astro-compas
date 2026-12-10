export type MaterialId = 'regular' | 'sparkling' | 'neon';
export type InstrumentId = 'pencil' | 'crayon' | 'marker' | 'bucket' | 'eraser';

export interface PaletteColor {
  /** Accessible name (UI language: Bulgarian, as in the design). */
  name: string;
  hex: string;
}

export interface Palette {
  id: MaterialId;
  name: string;
  colors: readonly PaletteColor[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CategoryDef {
  id: string;
  name: string;
  /** Header card background (design: yellow / purple / green category cards). */
  tone: string;
  /** Accent used behind thumbnails. */
  accent: string;
}

export interface IllustrationDef {
  id: string;
  category: string;
  name: string;
  /** Original black-and-white outline (PNG or SVG), square 1:1. */
  outline: string;
  /** Pre-rendered thumbnail used by the library. */
  thumbnail: string;
  /** Tint used behind the thumbnail (design: per-picture accent). */
  accent: string;
}
