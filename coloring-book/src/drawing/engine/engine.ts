import { BRUSHES, ERASER, OUTLINE_SNAP_RADIUS, type BrushParams } from '../../config/brushes';
import type { InstrumentId, MaterialId } from '../../types';
import { MATERIALS } from '../brushes/materials';
import { Stamper, type Stamp } from '../brushes/stamper';
import { WORK_SCALE, WORK_SIZE } from '../constants';
import { History, type HistoryEntry } from '../history/history';
import { regionAt, regionMaskPixels, type RegionMap } from '../regions/detect';
import { getTextures, getTintedTip } from '../textures';
import type { TipKind } from '../textures/generate';
import { boxToRect, intersect, union, type IRect } from './geometry';

export interface Point {
  x: number;
  y: number;
}

interface Patch extends HistoryEntry, IRect {
  canvas: HTMLCanvasElement;
}

interface MaskEntry extends IRect {
  canvas: HTMLCanvasElement;
}

interface ActiveStroke {
  kind: 'paint' | 'erase';
  region: number;
  mask: MaskEntry;
  stamper: Stamper;
  dirty: IRect | null;
  tip: TipKind;
  color: string;
  flow: number;
  opacity: number;
  grain: CanvasPattern | null;
  glitter: boolean;
}

const MASK_CACHE_PX = 24_000_000;

/**
 * The drawing engine. Independent of React / the DOM tree: it is handed two
 * canvases (display layers) and does everything else offscreen.
 *
 *   Layer 0  white page            – CSS background behind the canvases
 *   Layer 1  region masks          – `regions` label map (never drawn)
 *   Layer 2+3 paint + material     – `paint` canvas (pigment, grain, glitter baked
 *                                     together so erase/undo remove them as one)
 *            live stroke           – `stroke` canvas, composited onto `paint` on release
 *   Layer 4  outlines              – separate canvas ABOVE everything; never touched here
 *
 * All input is in LOGICAL coordinates (1024 × 1024); rendering is WORK_SCALE× that.
 */
export class ColoringEngine {
  readonly history = new History<Patch>();

  private paintCtx: CanvasRenderingContext2D;
  private strokeCtx: CanvasRenderingContext2D;
  private seg: HTMLCanvasElement;
  private segCtx: CanvasRenderingContext2D;
  private checkpoint: HTMLCanvasElement | null = null;
  private chkCtx: CanvasRenderingContext2D | null = null;

  private regions: RegionMap | null = null;
  private masks = new Map<number, MaskEntry>();
  private active: ActiveStroke | null = null;
  private strokeCounter = 0;
  private touched = false;

  private tool: InstrumentId = 'crayon';
  private color = '#E53935';
  private material: MaterialId = 'regular';
  private patterns: { paper: CanvasPattern; wax: CanvasPattern; glitter: CanvasPattern } | null = null;

  constructor(
    private readonly paint: HTMLCanvasElement,
    private readonly stroke: HTMLCanvasElement,
  ) {
    paint.width = paint.height = stroke.width = stroke.height = WORK_SIZE;
    this.paintCtx = paint.getContext('2d')!;
    this.strokeCtx = stroke.getContext('2d')!;
    this.seg = document.createElement('canvas');
    this.seg.width = this.seg.height = WORK_SIZE;
    this.segCtx = this.seg.getContext('2d')!;
  }

  // ---- configuration -------------------------------------------------------
  setTool(t: InstrumentId) {
    this.tool = t;
  }
  setColor(hex: string) {
    this.color = hex;
  }
  setMaterial(m: MaterialId) {
    this.material = m;
  }
  get isDrawing() {
    return this.active !== null;
  }
  get hasContent() {
    return this.touched;
  }
  get paintCanvas() {
    return this.paint;
  }

  // ---- lifecycle -----------------------------------------------------------
  /** Load an illustration's regions; optionally restore this session's earlier coloring. */
  attach(regions: RegionMap, restore?: HTMLCanvasElement | null) {
    this.regions = regions;
    this.masks.clear();
    this.active = null;
    this.paintCtx.clearRect(0, 0, WORK_SIZE, WORK_SIZE);
    this.strokeCtx.clearRect(0, 0, WORK_SIZE, WORK_SIZE);
    if (restore) this.paintCtx.drawImage(restore, 0, 0);
    this.touched = !!restore;
    if (!this.checkpoint) {
      this.checkpoint = document.createElement('canvas');
      this.checkpoint.width = this.checkpoint.height = WORK_SIZE;
      this.chkCtx = this.checkpoint.getContext('2d')!;
    }
    this.chkCtx!.clearRect(0, 0, WORK_SIZE, WORK_SIZE);
    this.chkCtx!.drawImage(this.paint, 0, 0);
    this.history.clear();
  }

  /** Hand back this illustration's coloring so the session can keep it; frees engine memory. */
  detach(): HTMLCanvasElement | null {
    let saved: HTMLCanvasElement | null = null;
    if (this.touched) {
      saved = document.createElement('canvas');
      saved.width = saved.height = WORK_SIZE;
      saved.getContext('2d')!.drawImage(this.paint, 0, 0);
    }
    this.regions = null;
    this.masks.clear();
    this.history.clear();
    this.checkpoint = null;
    this.chkCtx = null;
    this.active = null;
    return saved;
  }

  // ---- helpers -------------------------------------------------------------
  private getPatterns() {
    if (!this.patterns) {
      const t = getTextures();
      const c = this.segCtx;
      this.patterns = {
        paper: c.createPattern(t.paperGrain, 'repeat')!,
        wax: c.createPattern(t.waxGrain, 'repeat')!,
        glitter: c.createPattern(t.glitter, 'repeat')!,
      };
    }
    return this.patterns;
  }

  private getMask(id: number): MaskEntry {
    const hit = this.masks.get(id);
    if (hit) {
      this.masks.delete(id);
      this.masks.set(id, hit);
      return hit;
    }
    const m = regionMaskPixels(this.regions!, id);
    const canvas = document.createElement('canvas');
    canvas.width = m.w;
    canvas.height = m.h;
    canvas.getContext('2d')!.putImageData(new ImageData(m.data, m.w, m.h), 0, 0);
    const entry: MaskEntry = { x: m.x, y: m.y, w: m.w, h: m.h, canvas };
    this.masks.set(id, entry);
    let px = 0;
    for (const e of this.masks.values()) px += e.w * e.h;
    for (const k of this.masks.keys()) {
      if (px <= MASK_CACHE_PX || this.masks.size <= 1) break;
      const e = this.masks.get(k)!;
      if (e === entry) continue;
      px -= e.w * e.h;
      this.masks.delete(k);
    }
    return entry;
  }

  private brushFor(tool: InstrumentId): BrushParams | null {
    return tool === 'pencil' || tool === 'crayon' || tool === 'marker' ? BRUSHES[tool] : null;
  }

  /** Region under a logical point; outline hits snap conservatively to a near region. */
  regionAtLogical(p: Point): number {
    if (!this.regions) return 0;
    return regionAt(this.regions, p.x * WORK_SCALE, p.y * WORK_SCALE, Math.round(OUTLINE_SNAP_RADIUS * WORK_SCALE));
  }

  // ---- pointer gesture -----------------------------------------------------
  /**
   * Start a gesture. Returns true if a stroke is now active (caller should keep
   * feeding `strokeMove`), false for ignored touches and for one-tap actions
   * (bucket) which are complete immediately.
   */
  pointerDown(p: Point): boolean {
    if (!this.regions || this.active) return false;
    const region = this.regionAtLogical(p); // Region lock: decided ONCE, at touch-down.
    if (!region) return false;

    if (this.tool === 'bucket') {
      this.fillRegion(region);
      return false;
    }

    const mask = this.getMask(region);
    const seed = (++this.strokeCounter * 2654435761) >>> 0;
    if (this.tool === 'eraser') {
      this.active = {
        kind: 'erase',
        region,
        mask,
        stamper: new Stamper(
          { diameter: ERASER.diameter, spacing: ERASER.spacing, sizeVariation: 0, edgeRoughness: 0 },
          seed,
        ),
        dirty: null,
        tip: 'round',
        color: '#000000',
        flow: 1,
        opacity: 1,
        grain: null,
        glitter: false,
      };
    } else {
      const brush = this.brushFor(this.tool)!;
      const mat = MATERIALS[this.material];
      const patterns = this.getPatterns();
      this.active = {
        kind: 'paint',
        region,
        mask,
        stamper: new Stamper(brush, seed),
        dirty: null,
        tip: brush.tip,
        color: this.color,
        flow: Math.min(1, brush.flow * (brush.accumulation ? mat.flowBoost : 1)),
        opacity: Math.min(1, brush.opacity + mat.opacityBoost * (brush.accumulation ? 1 : 0)),
        grain: brush.grainTexture === 'paper' ? patterns.paper : brush.grainTexture === 'wax' ? patterns.wax : null,
        glitter: mat.glitter,
      };
      this.stroke.style.opacity = String(this.active.opacity);
    }
    this.deposit(this.active, this.active.stamper.start(p.x, p.y));
    return true;
  }

  /** Feed (already coalesced) pointer positions. Inactive → ignored. */
  strokeMove(points: readonly Point[]) {
    const a = this.active;
    if (!a || points.length === 0) return;
    const stamps: Stamp[] = [];
    for (const p of points) stamps.push(...a.stamper.advance(p.x, p.y));
    if (stamps.length) this.deposit(a, stamps);
  }

  /** End of gesture (finger lifted / cancelled): release the region lock and commit one history action. */
  pointerUp() {
    const a = this.active;
    if (!a) return;
    this.active = null; // release region lock
    const d = a.dirty;
    if (!d) return;
    if (a.kind === 'paint') {
      const c = this.paintCtx;
      c.save();
      c.globalAlpha = a.opacity;
      c.globalCompositeOperation = 'source-over';
      c.drawImage(this.stroke, d.x, d.y, d.w, d.h, d.x, d.y, d.w, d.h);
      c.restore();
      this.strokeCtx.clearRect(d.x, d.y, d.w, d.h);
    }
    this.commit(d);
  }

  // ---- rendering -----------------------------------------------------------
  private deposit(a: ActiveStroke, stamps: Stamp[]) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const s of stamps) {
      const r = (s.size / 2) * 1.05;
      x0 = Math.min(x0, (s.x - r) * WORK_SCALE);
      y0 = Math.min(y0, (s.y - r) * WORK_SCALE);
      x1 = Math.max(x1, (s.x + r) * WORK_SCALE);
      y1 = Math.max(y1, (s.y + r) * WORK_SCALE);
    }
    const D = intersect(boxToRect(x0, y0, x1, y1, 2), a.mask);
    if (!D) return;

    const g = this.segCtx;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(D.x, D.y, D.w, D.h);
    g.beginPath();
    g.rect(D.x, D.y, D.w, D.h);
    g.clip();

    g.globalAlpha = a.flow;
    for (const s of stamps) {
      const tip = getTintedTip(a.tip, s.variant, a.color);
      const cos = Math.cos(s.rot) * WORK_SCALE;
      const sin = Math.sin(s.rot) * WORK_SCALE;
      g.globalAlpha = a.flow * s.alpha;
      g.setTransform(cos, sin, -sin, cos, s.x * WORK_SCALE, s.y * WORK_SCALE);
      g.drawImage(tip, -s.size / 2, -s.size / 2, s.size, s.size);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    if (a.grain) {
      // Stationary grain (canvas coordinates): each stamp is filtered once, so repeated
      // passes fill the paper valleys in progressively.
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = a.grain;
      g.fillRect(D.x, D.y, D.w, D.h);
    }
    if (a.glitter) {
      g.globalCompositeOperation = 'source-atop'; // glitter only where pigment exists
      g.fillStyle = this.getPatterns().glitter;
      g.fillRect(D.x, D.y, D.w, D.h);
    }
    g.restore();

    // Clip everything to the locked region (mask covers D entirely).
    const clipTo = (ctx: CanvasRenderingContext2D, op: GlobalCompositeOperation, src: CanvasImageSource, sx: number, sy: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(D.x, D.y, D.w, D.h);
      ctx.clip();
      ctx.globalCompositeOperation = op;
      ctx.drawImage(src, sx, sy);
      ctx.restore();
    };
    if (a.kind === 'paint') {
      const s = this.strokeCtx;
      s.save();
      s.globalCompositeOperation = 'source-over';
      s.drawImage(this.seg, D.x, D.y, D.w, D.h, D.x, D.y, D.w, D.h);
      s.restore();
      clipTo(s, 'destination-in', a.mask.canvas, a.mask.x, a.mask.y);
    } else {
      clipTo(g, 'destination-in', a.mask.canvas, a.mask.x, a.mask.y);
      const p = this.paintCtx;
      p.save();
      p.globalCompositeOperation = 'destination-out';
      p.drawImage(this.seg, D.x, D.y, D.w, D.h, D.x, D.y, D.w, D.h);
      p.restore();
    }
    a.dirty = union(a.dirty, D);
  }

  /** Paint bucket: replace everything inside the region with a solid fill (one history action). */
  private fillRegion(id: number) {
    const m = this.getMask(id);
    const mat = MATERIALS[this.material];
    const g = this.segCtx;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(m.x, m.y, m.w, m.h);
    g.fillStyle = this.color;
    g.fillRect(m.x, m.y, m.w, m.h);
    if (mat.glitter) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = this.getPatterns().glitter;
      g.fillRect(m.x, m.y, m.w, m.h);
    }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(m.canvas, m.x, m.y);
    g.restore();

    const p = this.paintCtx;
    p.save();
    p.globalCompositeOperation = 'destination-out'; // replace existing coloring
    p.drawImage(m.canvas, m.x, m.y);
    p.globalCompositeOperation = 'source-over';
    p.drawImage(this.seg, m.x, m.y, m.w, m.h, m.x, m.y, m.w, m.h);
    p.restore();
    g.clearRect(m.x, m.y, m.w, m.h);
    this.commit({ x: m.x, y: m.y, w: m.w, h: m.h });
  }

  // ---- history -------------------------------------------------------------
  private copyRect(src: HTMLCanvasElement, r: IRect): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    c.getContext('2d')!.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return c;
  }

  private syncCheckpoint(r: IRect) {
    const c = this.chkCtx!;
    c.clearRect(r.x, r.y, r.w, r.h);
    c.drawImage(this.paint, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
  }

  /** Record the action that just changed `rect`: store the *before* pixels as a patch. */
  private commit(rect: IRect) {
    const r = intersect(rect, { x: 0, y: 0, w: WORK_SIZE, h: WORK_SIZE });
    if (!r || !this.checkpoint) return;
    this.history.push({ ...r, canvas: this.copyRect(this.checkpoint, r), bytes: r.w * r.h * 4 });
    this.syncCheckpoint(r);
    this.touched = true;
  }

  private swap = (e: Patch): Patch => {
    const current = this.copyRect(this.paint, e);
    this.paintCtx.clearRect(e.x, e.y, e.w, e.h);
    this.paintCtx.drawImage(e.canvas, e.x, e.y);
    this.syncCheckpoint(e);
    return { ...e, canvas: current };
  };

  undo(): boolean {
    return this.active ? false : this.history.undo(this.swap);
  }
  redo(): boolean {
    return this.active ? false : this.history.redo(this.swap);
  }
}
