import { LOGICAL_SIZE } from '../constants';
import type { ColoringEngine, Point } from './engine';

/**
 * Pointer Events → engine. Handles touch / mouse / trackpad / stylus uniformly:
 *  - pointer capture for continuous gestures
 *  - coalesced events + requestAnimationFrame batching
 *  - only ONE pointer draws; additional fingers are ignored
 *  - suppresses scrolling, context menu, image drag and Safari gestures
 */
export function attachPointerInput(el: HTMLElement, engine: ColoringEngine): () => void {
  let activeId: number | null = null;
  let rect = el.getBoundingClientRect();
  let queue: Point[] = [];
  let raf = 0;

  const toLogical = (e: PointerEvent): Point => ({
    x: ((e.clientX - rect.left) / rect.width) * LOGICAL_SIZE,
    y: ((e.clientY - rect.top) / rect.height) * LOGICAL_SIZE,
  });

  const flush = () => {
    raf = 0;
    if (queue.length === 0) return;
    const pts = queue;
    queue = [];
    engine.strokeMove(pts);
  };

  const end = (e: PointerEvent) => {
    if (e.pointerId !== activeId) return;
    if (raf) cancelAnimationFrame(raf);
    flush();
    activeId = null;
    engine.pointerUp();
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };

  const down = (e: PointerEvent) => {
    if (activeId !== null) return; // ignore secondary touches while drawing
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    rect = el.getBoundingClientRect();
    if (engine.pointerDown(toLogical(e))) {
      activeId = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
    }
  };

  const move = (e: PointerEvent) => {
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    const events = e.getCoalescedEvents?.();
    for (const ev of events && events.length ? events : [e]) queue.push(toLogical(ev));
    if (!raf) raf = requestAnimationFrame(flush);
  };

  const block = (e: Event) => e.preventDefault();

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  el.addEventListener('contextmenu', block);
  el.addEventListener('dragstart', block);
  el.addEventListener('gesturestart', block);
  el.addEventListener('selectstart', block);
  return () => {
    if (raf) cancelAnimationFrame(raf);
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    el.removeEventListener('lostpointercapture', end);
    el.removeEventListener('contextmenu', block);
    el.removeEventListener('dragstart', block);
    el.removeEventListener('gesturestart', block);
    el.removeEventListener('selectstart', block);
  };
}
