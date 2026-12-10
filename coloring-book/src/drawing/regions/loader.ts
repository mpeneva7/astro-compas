import type { IllustrationDef } from '../../types';
import { WORK_SIZE } from '../constants';
import { detectRegions, type RegionMap } from './detect';

export interface LoadedArt {
  regions: RegionMap;
  /** Layer 4: black outlines (alpha = ink density) at working resolution. */
  outline: HTMLCanvasElement;
}

const resolveUrl = (path: string) => new URL(path, document.baseURI).href;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Cannot load ${url}`));
    img.src = url;
  });
}

/** Rasterise the outline source (PNG or SVG) to the working resolution. */
export async function rasterizeOutline(url: string): Promise<{ gray: Uint8Array; outline: HTMLCanvasElement }> {
  const img = await loadImage(resolveUrl(url));
  const work = document.createElement('canvas');
  work.width = work.height = WORK_SIZE;
  const wctx = work.getContext('2d', { willReadFrequently: true })!;
  wctx.fillStyle = '#fff';
  wctx.fillRect(0, 0, WORK_SIZE, WORK_SIZE);
  wctx.imageSmoothingQuality = 'high';
  // Illustrations are square; "contain" keeps the aspect ratio if one is not.
  const iw = img.naturalWidth || WORK_SIZE;
  const ih = img.naturalHeight || WORK_SIZE;
  const s = Math.min(WORK_SIZE / iw, WORK_SIZE / ih);
  wctx.drawImage(img, (WORK_SIZE - iw * s) / 2, (WORK_SIZE - ih * s) / 2, iw * s, ih * s);
  const src = wctx.getImageData(0, 0, WORK_SIZE, WORK_SIZE);
  const n = WORK_SIZE * WORK_SIZE;
  const gray = new Uint8Array(n);
  const out = new ImageData(WORK_SIZE, WORK_SIZE);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const g = (src.data[p] + src.data[p + 1] + src.data[p + 2]) / 3;
    gray[i] = g;
    // black ink, alpha = ink density (paper → transparent so colour shows through)
    out.data[p + 3] = Math.min(255, ((255 - g) * 255) / 215);
  }
  const outline = document.createElement('canvas');
  outline.width = outline.height = WORK_SIZE;
  outline.getContext('2d')!.putImageData(out, 0, 0);
  return { gray, outline };
}

function detectInWorker(gray: Uint8Array): Promise<RegionMap> {
  if (typeof Worker === 'undefined') return Promise.resolve(detectRegions(gray, WORK_SIZE, WORK_SIZE));
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./regions.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(detectRegions(gray, WORK_SIZE, WORK_SIZE));
      return;
    }
    worker.onmessage = (ev: MessageEvent<RegionMap>) => {
      worker.terminate();
      resolve(ev.data);
    };
    worker.onerror = () => {
      worker.terminate();
      resolve(detectRegions(gray, WORK_SIZE, WORK_SIZE)); // graceful fallback
    };
    const copy = gray.slice(); // keep `gray` valid for the fallback
    worker.postMessage({ gray: copy, width: WORK_SIZE, height: WORK_SIZE }, [copy.buffer]);
  });
}

/** Region maps are generated once per illustration and reused (small LRU: they are 8 MB each). */
const mapCache = new Map<string, RegionMap>();
const MAP_CACHE_SIZE = 4;

export async function loadArt(def: IllustrationDef): Promise<LoadedArt> {
  const { gray, outline } = await rasterizeOutline(def.outline);
  let regions = mapCache.get(def.id);
  if (regions) {
    mapCache.delete(def.id);
  } else {
    regions = await detectInWorker(gray);
  }
  mapCache.set(def.id, regions);
  while (mapCache.size > MAP_CACHE_SIZE) mapCache.delete(mapCache.keys().next().value!);
  return { regions, outline };
}
