import { BRUSHES } from '../../config/brushes';
import { createGlitterTile, createGrainTile, createTip, TIP_VARIANTS, type TipKind } from './generate';

export interface TextureSet {
  tips: Record<TipKind, HTMLCanvasElement[]>;
  paperGrain: HTMLCanvasElement;
  waxGrain: HTMLCanvasElement;
  glitter: HTMLCanvasElement;
}

let cached: TextureSet | null = null;

/** Generated once, then reused for every stroke ("preload / cache brush textures"). */
export function getTextures(): TextureSet {
  if (cached) return cached;
  const variants = (kind: TipKind, hardness: number, rough: number) =>
    Array.from({ length: TIP_VARIANTS }, (_, v) => createTip(kind, hardness, rough, v));
  cached = {
    tips: {
      pencil: variants('pencil', BRUSHES.pencil.hardness, BRUSHES.pencil.edgeRoughness),
      crayon: variants('crayon', BRUSHES.crayon.hardness, BRUSHES.crayon.edgeRoughness),
      round: variants('round', 1, 0).slice(0, 1),
    },
    paperGrain: createGrainTile('paper', BRUSHES.pencil.grain),
    waxGrain: createGrainTile('wax', BRUSHES.crayon.grain),
    glitter: createGlitterTile(),
  };
  return cached;
}

const tinted = new Map<string, HTMLCanvasElement>();

/** Grayscale alpha-mask tip, dynamically tinted with the selected colour (cached). */
export function getTintedTip(kind: TipKind, variant: number, hex: string): HTMLCanvasElement {
  const tex = getTextures().tips[kind];
  const idx = variant % tex.length;
  const key = `${kind}|${idx}|${hex}`;
  let c = tinted.get(key);
  if (c) return c;
  const src = tex[idx];
  c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(src, 0, 0);
  tinted.set(key, c);
  return c;
}
