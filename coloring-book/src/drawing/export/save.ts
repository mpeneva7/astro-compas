export type SaveOutcome = 'saved' | 'shared' | 'cancelled';

export interface SaveEnv {
  /** Capacitor native shell with a photo-library plugin available. */
  nativeGallery: boolean;
  /** Touch-first device whose browser can share files (mobile/tablet share sheet). */
  canShareFiles: boolean;
}

export type SaveStrategy = 'native-gallery' | 'share-sheet' | 'download';

/** Pure decision logic (unit-tested). */
export function chooseSaveStrategy(env: SaveEnv): SaveStrategy {
  if (env.nativeGallery) return 'native-gallery';
  if (env.canShareFiles) return 'share-sheet';
  return 'download';
}

interface CapacitorLike {
  isNativePlatform?: () => boolean;
  Plugins?: { Media?: { savePhoto: (o: { path: string; albumIdentifier?: string }) => Promise<unknown> } };
}

function capacitor(): CapacitorLike | undefined {
  return (globalThis as unknown as { Capacitor?: CapacitorLike }).Capacitor;
}

export function detectSaveEnv(file: File): SaveEnv {
  const cap = capacitor();
  const nativeGallery = !!(cap?.isNativePlatform?.() && cap.Plugins?.Media);
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const canShareFiles =
    coarse && typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [file] });
  return { nativeGallery, canShareFiles };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/**
 * Save the PNG. Resolves 'saved' / 'shared' only when the platform did not
 * report an error; 'cancelled' if the user dismissed the share sheet.
 * Rejects on real errors – the UI must not claim success then.
 *
 * Native photo-library saving expects the community `@capacitor-community/media`
 * plugin to be installed in the Capacitor shell (see README – untested here).
 */
export async function savePng(blob: Blob, filename: string): Promise<SaveOutcome> {
  const file = new File([blob], filename, { type: 'image/png' });
  const strategy = chooseSaveStrategy(detectSaveEnv(file));

  if (strategy === 'native-gallery') {
    await capacitor()!.Plugins!.Media!.savePhoto({ path: await blobToDataUrl(blob) });
    return 'saved';
  }
  if (strategy === 'share-sheet') {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
      throw e;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
