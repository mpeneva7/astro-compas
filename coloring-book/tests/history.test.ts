import { describe, expect, it } from 'vitest';
import { History } from '../src/drawing/history/history';

type E = { bytes: number; v: string };
const swapper = (log: string[]) => (e: E): E => {
  log.push(e.v);
  return { ...e, v: e.v + "'" };
};

describe('History', () => {
  it('starts empty', () => {
    const h = new History<E>();
    expect(h.canUndo).toBe(false);
    expect(h.canRedo).toBe(false);
  });

  it('undo/redo walk through actions in order and swap entries', () => {
    const h = new History<E>();
    const log: string[] = [];
    h.push({ bytes: 1, v: 'a' });
    h.push({ bytes: 1, v: 'b' });
    expect(h.undo(swapper(log))).toBe(true);
    expect(h.undo(swapper(log))).toBe(true);
    expect(h.undo(swapper(log))).toBe(false);
    expect(log).toEqual(['b', 'a']);
    expect(h.canRedo).toBe(true);
    h.redo(swapper(log));
    expect(log.at(-1)).toBe("a'");
    expect(h.undoCount).toBe(1);
  });

  it('a new action clears redo', () => {
    const h = new History<E>();
    h.push({ bytes: 1, v: 'a' });
    h.undo((e) => e);
    expect(h.canRedo).toBe(true);
    h.push({ bytes: 1, v: 'b' });
    expect(h.canRedo).toBe(false);
  });

  it('keeps at least 30 actions even over the memory budget', () => {
    const h = new History<E>({ minActions: 30, maxActions: 60, maxBytes: 10 });
    for (let i = 0; i < 100; i++) h.push({ bytes: 1000, v: String(i) });
    expect(h.undoCount).toBe(30);
  });

  it('drops oldest entries beyond the cap', () => {
    const h = new History<E>({ minActions: 30, maxActions: 40, maxBytes: 1e12 });
    for (let i = 0; i < 100; i++) h.push({ bytes: 1, v: String(i) });
    expect(h.undoCount).toBe(40);
    const seen: string[] = [];
    h.undo(swapper(seen));
    expect(seen[0]).toBe('99');
  });

  it('notifies subscribers', () => {
    const h = new History<E>();
    let n = 0;
    const off = h.subscribe(() => n++);
    h.push({ bytes: 1, v: 'a' });
    h.undo((e) => e);
    off();
    h.redo((e) => e);
    expect(n).toBe(2);
  });
});
