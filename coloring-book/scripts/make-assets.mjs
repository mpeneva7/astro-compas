// Generates derived assets: illustration thumbnails (webp). Run: npm run make:assets
import sharp from 'sharp';
import { readdirSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

const root = new URL('../public/illustrations/', import.meta.url).pathname;
const SIZE = 480;
for (const cat of readdirSync(root)) {
  const dir = join(root, cat);
  if (!statSync(dir).isDirectory()) continue;
  for (const f of readdirSync(dir)) {
    const ext = extname(f).toLowerCase();
    if (!['.png', '.svg'].includes(ext) || f.endsWith('.thumb.webp')) continue;
    const out = join(dir, basename(f, ext) + '.thumb.webp');
    await sharp(join(dir, f), { density: 96 })
      .resize(SIZE, SIZE, { fit: 'contain', background: '#ffffff' })
      .flatten({ background: '#ffffff' })
      .webp({ quality: 88 })
      .toFile(out);
    console.log('thumb', out.replace(root, ''));
  }
}
