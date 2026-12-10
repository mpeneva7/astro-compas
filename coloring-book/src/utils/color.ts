/** Black or white – whichever reads better on top of `hex` (used for the check mark on swatches). */
export function contrastOn(hex: string): '#2f3040' | '#ffffff' {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#2f3040' : '#ffffff';
}
