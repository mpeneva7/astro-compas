import { useCallback, useEffect, useRef, useState } from 'react';
import { ColorSwatch } from '../../components/ColorSwatch';
import { BackIcon, InstrumentIcon, PaletteIcon, RedoIcon, SaveIcon, UndoIcon } from '../../components/icons';
import { Toast, type ToastState } from '../../components/Toast';
import { PALETTES, PALETTE_BY_ID } from '../../config/palettes';
import { findIllustration } from '../../config/illustrations';
import { ColoringEngine } from '../../drawing/engine/engine';
import { attachPointerInput } from '../../drawing/engine/input';
import { artworkFilename } from '../../drawing/export/filename';
import { canvasToPng, composeArtwork } from '../../drawing/export/export';
import { savePng } from '../../drawing/export/save';
import { loadArt } from '../../drawing/regions/loader';
import { session } from '../../drawing/session';
import type { InstrumentId, MaterialId } from '../../types';
import '../../styles/studio.css';

const INSTRUMENTS: { id: InstrumentId; label: string }[] = [
  { id: 'pencil', label: 'Молив' },
  { id: 'crayon', label: 'Пастел' },
  { id: 'marker', label: 'Маркер' },
  { id: 'bucket', label: 'Кофичка' },
  { id: 'eraser', label: 'Гума' },
];

interface Props {
  illustrationId: string;
  onBack: () => void;
}

export default function Coloring({ illustrationId, onBack }: Props) {
  const ill = findIllustration(illustrationId)!;
  const paintRef = useRef<HTMLCanvasElement>(null);
  const strokeRef = useRef<HTMLCanvasElement>(null);
  const outlineRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ColoringEngine | null>(null);

  const [tool, setTool] = useState<InstrumentId>('crayon');
  const [material, setMaterial] = useState<MaterialId>('regular');
  const [colorIndex, setColorIndex] = useState(0);
  const [hist, setHist] = useState({ undo: false, redo: false });
  const [toast, setToast] = useState<ToastState | null>(null);
  const [saving, setSaving] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);

  const palette = PALETTE_BY_ID[material];
  const color = palette.colors[colorIndex];

  // --- engine lifecycle (one per opened illustration) -----------------------
  useEffect(() => {
    const engine = new ColoringEngine(paintRef.current!, strokeRef.current!);
    engineRef.current = engine;
    let cancelled = false;
    let ready = false;

    loadArt(ill)
      .then(({ regions, outline }) => {
        if (cancelled) return;
        const o = outlineRef.current!;
        o.width = outline.width;
        o.height = outline.height;
        o.getContext('2d')!.drawImage(outline, 0, 0);
        engine.attach(regions, session.get(ill.id));
        ready = true;
        setHist({ undo: false, redo: false });
      })
      .catch(() => {
        if (!cancelled) flash({ kind: 'error', text: 'Не може да се зареди картинката' });
      });

    const unsub = engine.history.subscribe(() => setHist({ undo: engine.history.canUndo, redo: engine.history.canRedo }));
    const detachInput = attachPointerInput(surfaceRef.current!, engine);

    return () => {
      cancelled = true;
      detachInput();
      unsub();
      if (ready) {
        const saved = engine.detach();
        if (saved) session.set(ill.id, saved); // kept in memory for this session only
      }
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ill.id]);

  useEffect(() => engineRef.current?.setTool(tool), [tool, illustrationId]);
  useEffect(() => engineRef.current?.setMaterial(material), [material, illustrationId]);
  useEffect(() => engineRef.current?.setColor(color.hex), [color.hex, illustrationId]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const flash = useCallback((t: ToastState) => {
    setToast(t);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const choosePalette = (id: MaterialId) => {
    setMaterial(id); // instrument is untouched; colour keeps its position in the family
  };

  const save = async () => {
    const engine = engineRef.current;
    if (!engine || saving) return;
    setSaving(true);
    try {
      const canvas = composeArtwork(engine.paintCanvas, outlineRef.current!, 2048);
      const blob = await canvasToPng(canvas);
      const outcome = await savePng(blob, artworkFilename(ill.id));
      if (outcome !== 'cancelled') flash({ kind: 'ok', text: 'Запазено!' });
    } catch {
      flash({ kind: 'error', text: 'Не се получи' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="studio" aria-label={ill.name}>
      <header className="studio-top">
        <button type="button" className="btn back" onClick={onBack} aria-label="Към картинките">
          <BackIcon />
        </button>
        <div className="studio-title">
          <span>Сега оцветяваш</span>
          <strong>{ill.name}</strong>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="btn"
            aria-label="Върни последната промяна"
            disabled={!hist.undo}
            onClick={() => engineRef.current?.undo()}
          >
            <UndoIcon />
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Върни отменената промяна"
            disabled={!hist.redo}
            onClick={() => engineRef.current?.redo()}
          >
            <RedoIcon />
          </button>
          <button type="button" className="btn save" aria-label="Запази картинката" disabled={saving} onClick={save}>
            <SaveIcon />
          </button>
        </div>
      </header>

      <nav className="panel tools" aria-label="Инструменти">
        {INSTRUMENTS.map((i) => (
          <button
            key={i.id}
            type="button"
            className="tool"
            aria-pressed={tool === i.id}
            aria-label={i.label}
            onClick={() => setTool(i.id)}
          >
            <InstrumentIcon id={i.id} color={color.hex} />
            <span>{i.label}</span>
          </button>
        ))}
      </nav>

      <section className="stage">
        <div className="paper" ref={surfaceRef} data-testid="surface">
          <canvas ref={paintRef} data-layer="paint" />
          <canvas ref={strokeRef} data-layer="stroke" />
          <canvas ref={outlineRef} data-layer="outline" />
        </div>
      </section>

      <aside className="panel colors" aria-label="Цветове">
        <div className="palette-tabs" role="group" aria-label="Палитри">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              className="palette-tab"
              aria-pressed={material === p.id}
              aria-label={p.name}
              onClick={() => choosePalette(p.id)}
            >
              <PaletteIcon id={p.id} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <div className="swatches" role="group" aria-label={palette.name}>
          {palette.colors.map((c, i) => (
            <ColorSwatch key={c.hex} color={c} selected={i === colorIndex} onSelect={() => setColorIndex(i)} />
          ))}
        </div>
      </aside>

      <Toast toast={toast} />
    </main>
  );
}
