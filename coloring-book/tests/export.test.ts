import { describe, expect, it } from 'vitest';
import { composeArtwork } from '../src/drawing/export/export';
import { artworkFilename } from '../src/drawing/export/filename';
import { chooseSaveStrategy } from '../src/drawing/export/save';

describe('composeArtwork', () => {
  it('renders white page, then paint, then outlines on top – nothing else', () => {
    const calls: string[] = [];
    const ctx = {
      fillStyle: '',
      fillRect: (...a: number[]) => calls.push(`fill ${ctx.fillStyle} ${a.join(',')}`),
      drawImage: (img: { name: string }, ...a: number[]) => calls.push(`draw ${img.name} ${a.join(',')}`),
    };
    const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    const out = composeArtwork({ name: 'paint' } as never, { name: 'outline' } as never, 2048, (w, h) => {
      Object.assign(canvas, { width: w, height: h });
      return canvas;
    });
    expect(out.width).toBe(2048);
    expect(out.height).toBe(2048);
    expect(calls).toEqual(['fill #ffffff 0,0,2048,2048', 'draw paint 0,0,2048,2048', 'draw outline 0,0,2048,2048']);
  });
});

describe('artworkFilename', () => {
  it('is an ASCII png name', () => {
    expect(artworkFilename('mermaid-long-hair')).toBe('tsveten-svyat-mermaid-long-hair.png');
    expect(artworkFilename('Русалка!')).toBe('tsveten-svyat-picture.png');
  });
});

describe('chooseSaveStrategy', () => {
  it('prefers the native photo library, then the share sheet, then download', () => {
    expect(chooseSaveStrategy({ nativeGallery: true, canShareFiles: true })).toBe('native-gallery');
    expect(chooseSaveStrategy({ nativeGallery: false, canShareFiles: true })).toBe('share-sheet');
    expect(chooseSaveStrategy({ nativeGallery: false, canShareFiles: false })).toBe('download');
  });
});
