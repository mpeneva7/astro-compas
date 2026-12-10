export type CanvasFactory = (w: number, h: number) => HTMLCanvasElement;

const domCanvas: CanvasFactory = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/**
 * Compose the finished artwork from the raster layers ONLY (no UI):
 *   white page → paint (colors, textures, glitter, fills) → black outlines.
 * Rendered from the full-resolution layers, so it is a true high-res render,
 * not a screenshot. Default 2048 × 2048.
 */
export function composeArtwork(
  paint: CanvasImageSource,
  outline: CanvasImageSource,
  size = 2048,
  make: CanvasFactory = domCanvas,
): HTMLCanvasElement {
  const out = make(size, size);
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(paint, 0, 0, size, size);
  ctx.drawImage(outline, 0, 0, size, size);
  return out;
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png');
  });
}
