/**
 * Memory-efficient undo/redo.
 *
 * The history stores *patches* (dirty-rect pixel copies), never full-canvas
 * snapshots. Undoing swaps a patch with the current pixels, so one entry is
 * only ever stored once (as "before" while undoable, as "after" while redoable).
 *
 * Generic + DOM-free: the engine supplies `apply`.
 */
export interface HistoryEntry {
  /** Approximate size in bytes – used for the memory budget. */
  bytes: number;
}

export interface HistoryOptions {
  /** Always keep at least this many undoable actions. */
  minActions: number;
  /** Hard cap on number of entries. */
  maxActions: number;
  /** Oldest entries beyond `minActions` are dropped when over this budget. */
  maxBytes: number;
}

export const DEFAULT_HISTORY: HistoryOptions = {
  minActions: 30,
  maxActions: 60,
  maxBytes: 320 * 1024 * 1024,
};

export class History<E extends HistoryEntry> {
  private undoStack: E[] = [];
  private redoStack: E[] = [];
  private listeners = new Set<() => void>();
  private opts: HistoryOptions;

  constructor(opts: Partial<HistoryOptions> = {}) {
    this.opts = { ...DEFAULT_HISTORY, ...opts };
  }

  get canUndo() {
    return this.undoStack.length > 0;
  }
  get canRedo() {
    return this.redoStack.length > 0;
  }
  get undoCount() {
    return this.undoStack.length;
  }
  get redoCount() {
    return this.redoStack.length;
  }
  get bytes() {
    let b = 0;
    for (const e of this.undoStack) b += e.bytes;
    for (const e of this.redoStack) b += e.bytes;
    return b;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((l) => l());
  }

  /** Record a new action. Clears the redo history. */
  push(entry: E): void {
    this.redoStack = [];
    this.undoStack.push(entry);
    this.trim();
    this.emit();
  }

  private trim() {
    const { minActions, maxActions, maxBytes } = this.opts;
    while (this.undoStack.length > maxActions) this.undoStack.shift();
    let bytes = this.bytes;
    while (this.undoStack.length > minActions && bytes > maxBytes) {
      bytes -= this.undoStack.shift()!.bytes;
    }
  }

  /** `swap` applies the entry to the canvas and returns the replacement (inverse) entry. */
  undo(swap: (entry: E) => E): boolean {
    const e = this.undoStack.pop();
    if (!e) return false;
    this.redoStack.push(swap(e));
    this.emit();
    return true;
  }

  redo(swap: (entry: E) => E): boolean {
    const e = this.redoStack.pop();
    if (!e) return false;
    this.undoStack.push(swap(e));
    this.emit();
    return true;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this.emit();
  }
}
