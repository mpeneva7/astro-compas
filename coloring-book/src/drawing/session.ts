/**
 * Session store: keeps the user's coloring ONLY in memory while the app is
 * running. Nothing is written to localStorage / IndexedDB / disk, so every new
 * launch starts with clean pictures. Switching away to another app does not
 * reload the page, so the session survives temporary suspension.
 */
export class SessionStore {
  private paint = new Map<string, HTMLCanvasElement>();

  get(id: string): HTMLCanvasElement | undefined {
    return this.paint.get(id);
  }
  set(id: string, canvas: HTMLCanvasElement): void {
    this.paint.set(id, canvas);
  }
  delete(id: string): void {
    this.paint.delete(id);
  }
  clear(): void {
    this.paint.clear();
  }
  get size() {
    return this.paint.size;
  }
}

/** One store per page load = one per application session. */
export const session = new SessionStore();
