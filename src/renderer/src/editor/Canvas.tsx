import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  BarChart3,
  Circle,
  Code2,
  Copy,
  Film,
  Image as ImageIcon,
  LayoutTemplate,
  List,
  Lock,
  Magnet,
  Shapes,
  Square,
  Table2,
  Trash2,
  Type,
  Unlock,
  ArrowUpToLine,
  ArrowDownToLine,
  Star,
  Triangle,
  Minus,
  ArrowRight,
  Blend,
  CircleDashed,
} from 'lucide-react';
import { makeFreeElement } from '@shared/elements';
import { projectTheme } from '@shared/themes';
import { STAGE, type ShapeKind, type SlideElement } from '@shared/types';
import { fillElement, placeAssets, pickAndPlace, replaceMedia } from '../lib/media';
import { StageProvider } from '../stage/StageContext';
import { SlideView } from '../stage/SlideView';
import { textCss, vAlignFlex } from '../stage/textCss';
import { getSlide, useEditor, useSlide } from '../store';
import { LayoutGrid } from './LayoutGrid';
import { ContextMenu, Popover, type MenuItem } from './ui/controls';

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
const HANDLES: { h: Handle; left: string; top: string; cursor: string }[] = [
  { h: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
  { h: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
  { h: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
  { h: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
  { h: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
  { h: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
  { h: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
  { h: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
];

const SHAPES: { kind: ShapeKind; label: string; icon: React.ReactNode }[] = [
  { kind: 'rect', label: 'Rectangle', icon: <Square size={16} /> },
  { kind: 'ellipse', label: 'Circle', icon: <Circle size={16} /> },
  { kind: 'triangle', label: 'Triangle', icon: <Triangle size={16} /> },
  { kind: 'star', label: 'Star', icon: <Star size={16} /> },
  { kind: 'blob', label: 'Blob', icon: <Blend size={16} /> },
  { kind: 'ring', label: 'Ring', icon: <CircleDashed size={16} /> },
  { kind: 'line', label: 'Line', icon: <Minus size={16} /> },
  { kind: 'arrow', label: 'Arrow', icon: <ArrowRight size={16} /> },
];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SNAP_PX = 7;

/** Snap any of `edges` to the nearest candidate line; returns the offset and the line. */
function snapAxis(edges: number[], lines: number[], tol: number): { delta: number; line: number | null } {
  let best = { delta: 0, line: null as number | null, dist: tol + 1 };
  for (const e of edges) {
    for (const l of lines) {
      const d = Math.abs(l - e);
      if (d < best.dist) best = { delta: l - e, line: l, dist: d };
    }
  }
  return best.line === null || best.dist > tol ? { delta: 0, line: null } : { delta: best.delta, line: best.line };
}

function snapLines(els: SlideElement[], skip: Set<string>, W: number, H: number) {
  const xs = [0, W / 2, W];
  const ys = [0, H / 2, H];
  for (const el of els) {
    if (skip.has(el.id) || el.hidden || el.rotation) continue;
    xs.push(el.x, el.x + el.w / 2, el.x + el.w);
    ys.push(el.y, el.y + el.h / 2, el.y + el.h);
  }
  return { xs, ys };
}

export function Canvas() {
  const project = useEditor((s) => s.project);
  const slide = useSlide();
  const selection = useEditor((s) => s.selection);
  const editingId = useEditor((s) => s.editingId);
  const playhead = useEditor((s) => s.playhead);
  const snap = useEditor((s) => s.snap);
  const slidePlaying = useEditor((s) => s.slidePlaying);
  const { select, begin, live, end, setEditing, setPlayhead, commit, addElements, setSnap, changeLayout } = useEditor.getState();
  const wrap = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: (MenuItem | '-')[] } | null>(null);
  const [dropping, setDropping] = useState(false);
  const [pop, setPop] = useState<null | 'shape' | 'layout'>(null);
  const shapeBtn = useRef<HTMLButtonElement>(null);
  const layoutBtn = useRef<HTMLButtonElement>(null);

  const { w: W, h: H } = STAGE[project.aspect];
  const scale = Math.max(0.05, Math.min((size.w - 48) / W, (size.h - 36) / H));
  const theme = projectTheme(project);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toStage = (cx: number, cy: number) => {
    const r = frame.current!.getBoundingClientRect();
    return { x: (cx - r.left) / scale, y: (cy - r.top) / scale };
  };

  const updateEls = (ids: string[], fn: (el: SlideElement, i: number) => void) =>
    live((d) => {
      const s = d.slides.find((x) => x.id === slide.id);
      if (!s) return;
      ids.forEach((id, i) => {
        const el = s.elements.find((e) => e.id === id);
        if (el) fn(el as SlideElement, i);
      });
    });

  // ── Move ────────────────────────────────────────────────────
  const startMove = (e: React.PointerEvent, ids: string[]) => {
    const p0 = toStage(e.clientX, e.clientY);
    const els = getSlide().elements.filter((el) => ids.includes(el.id) && !el.locked);
    if (!els.length) return;
    const origins = els.map((el) => ({ id: el.id, x: el.x, y: el.y }));
    const bx = Math.min(...els.map((el) => el.x));
    const by = Math.min(...els.map((el) => el.y));
    const bw = Math.max(...els.map((el) => el.x + el.w)) - bx;
    const bh = Math.max(...els.map((el) => el.y + el.h)) - by;
    const lines = snapLines(getSlide().elements, new Set(ids), W, H);
    let moved = false;
    begin();
    const move = (ev: PointerEvent) => {
      const p = toStage(ev.clientX, ev.clientY);
      let dx = p.x - p0.x;
      let dy = p.y - p0.y;
      if (!moved && Math.hypot(dx, dy) * scale < 3) return;
      moved = true;
      if (ev.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      let gx: number | null = null;
      let gy: number | null = null;
      if (snap && !ev.altKey) {
        const sx = snapAxis([bx + dx, bx + dx + bw / 2, bx + dx + bw], lines.xs, SNAP_PX / scale);
        const sy = snapAxis([by + dy, by + dy + bh / 2, by + dy + bh], lines.ys, SNAP_PX / scale);
        dx += sx.delta;
        dy += sy.delta;
        gx = sx.line;
        gy = sy.line;
      }
      setGuides({ x: gx, y: gy });
      updateEls(
        origins.map((o) => o.id),
        (el, i) => {
          el.x = Math.round(origins[i].x + dx);
          el.y = Math.round(origins[i].y + dy);
        }
      );
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setGuides({ x: null, y: null });
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ── Resize ──────────────────────────────────────────────────
  const startResize = (e: React.PointerEvent, el: SlideElement, handle: Handle) => {
    e.stopPropagation();
    const p0 = toStage(e.clientX, e.clientY);
    const o = { x: el.x, y: el.y, w: el.w, h: el.h };
    const rad = (el.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const ratio = o.w / Math.max(1, o.h);
    const lines = snapLines(getSlide().elements, new Set([el.id]), W, H);
    const corner = handle.length === 2;
    const keepDefault = corner && (el.type === 'image' || el.type === 'video');
    begin();
    const move = (ev: PointerEvent) => {
      const p = toStage(ev.clientX, ev.clientY);
      const wdx = p.x - p0.x;
      const wdy = p.y - p0.y;
      // Pointer delta in the element's own (unrotated) frame.
      const dx = wdx * cos + wdy * sin;
      const dy = -wdx * sin + wdy * cos;
      let left = 0;
      let top = 0;
      let right = o.w;
      let bottom = o.h;
      if (handle.includes('w')) left += dx;
      if (handle.includes('e')) right += dx;
      if (handle.includes('n')) top += dy;
      if (handle.includes('s')) bottom += dy;
      let gx: number | null = null;
      let gy: number | null = null;
      if (snap && !ev.altKey && !el.rotation) {
        if (handle.includes('w')) {
          const s = snapAxis([o.x + left], lines.xs, SNAP_PX / scale);
          left += s.delta;
          gx = s.line;
        }
        if (handle.includes('e')) {
          const s = snapAxis([o.x + right], lines.xs, SNAP_PX / scale);
          right += s.delta;
          gx = s.line;
        }
        if (handle.includes('n')) {
          const s = snapAxis([o.y + top], lines.ys, SNAP_PX / scale);
          top += s.delta;
          gy = s.line;
        }
        if (handle.includes('s')) {
          const s = snapAxis([o.y + bottom], lines.ys, SNAP_PX / scale);
          bottom += s.delta;
          gy = s.line;
        }
      }
      let w = Math.max(12, right - left);
      let h = Math.max(12, bottom - top);
      if (corner && ev.shiftKey !== keepDefault) {
        if (w / h > ratio) h = w / ratio;
        else w = h * ratio;
        if (handle.includes('w')) left = right - w;
        if (handle.includes('n')) top = bottom - h;
        gx = gy = null;
      }
      if (handle.includes('w')) left = right - w;
      if (handle.includes('n')) top = bottom - h;
      // Keep the opposite edge fixed, accounting for rotation.
      const lcx = left + w / 2 - o.w / 2;
      const lcy = top + h / 2 - o.h / 2;
      const cx = o.x + o.w / 2 + lcx * cos - lcy * sin;
      const cy = o.y + o.h / 2 + lcx * sin + lcy * cos;
      setGuides({ x: gx, y: gy });
      updateEls([el.id], (t) => {
        t.x = Math.round(cx - w / 2);
        t.y = Math.round(cy - h / 2);
        t.w = Math.round(w);
        t.h = Math.round(h);
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setGuides({ x: null, y: null });
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ── Rotate ──────────────────────────────────────────────────
  const startRotate = (e: React.PointerEvent, el: SlideElement) => {
    e.stopPropagation();
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    begin();
    const move = (ev: PointerEvent) => {
      const p = toStage(ev.clientX, ev.clientY);
      let deg = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      if (deg > 180) deg -= 360;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      else {
        const near = Math.round(deg / 90) * 90;
        if (Math.abs(deg - near) < 4) deg = near;
      }
      updateEls([el.id], (t) => void (t.rotation = Math.round(deg * 10) / 10));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ── Marquee ─────────────────────────────────────────────────
  const startMarquee = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (editingId) setEditing(null);
    if (!e.shiftKey) select([]);
    const p0 = toStage(e.clientX, e.clientY);
    const base = e.shiftKey ? useEditor.getState().selection : [];
    const move = (ev: PointerEvent) => {
      const p = toStage(ev.clientX, ev.clientY);
      const box = { x: Math.min(p0.x, p.x), y: Math.min(p0.y, p.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) };
      if (box.w * scale < 4 && box.h * scale < 4) return;
      setMarquee(box);
      const hit = getSlide()
        .elements.filter((el) => !el.hidden && !el.locked && el.x < box.x + box.w && el.x + el.w > box.x && el.y < box.y + box.h && el.y + el.h > box.y)
        .map((el) => el.id);
      useEditor.setState({ selection: [...new Set([...base, ...hit])] });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setMarquee(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const onElementDown = (e: React.PointerEvent, el: SlideElement) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (editingId && editingId !== el.id) setEditing(null);
    if (e.shiftKey) return select([el.id], true);
    let ids = useEditor.getState().selection;
    if (!ids.includes(el.id)) {
      select([el.id]);
      ids = [el.id];
    }
    startMove(e, ids);
  };

  const onElementDouble = (el: SlideElement) => {
    if (el.locked) return;
    if (el.type === 'text' || el.type === 'list' || el.type === 'code') setEditing(el.id);
    else if ((el.type === 'image' || el.type === 'video') && !el.assetId) replaceMedia(el.id, el.type);
  };

  const elementMenu = (e: React.MouseEvent, el: SlideElement) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selection.includes(el.id)) select([el.id]);
    const st = useEditor.getState();
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        ...(el.type === 'image' || el.type === 'video' ? [{ label: el.assetId ? `Replace ${el.type}…` : `Choose ${el.type}…`, icon: <ImageIcon size={14} />, onClick: () => replaceMedia(el.id, el.type as 'image' | 'video') }, '-' as const] : []),
        { label: 'Duplicate', icon: <Copy size={14} />, kbd: 'Ctrl+D', onClick: () => st.duplicateSelection() },
        { label: 'Bring to front', icon: <ArrowUpToLine size={14} />, kbd: 'Ctrl+]', onClick: () => st.arrange('front') },
        { label: 'Send to back', icon: <ArrowDownToLine size={14} />, kbd: 'Ctrl+[', onClick: () => st.arrange('back') },
        { label: el.locked ? 'Unlock' : 'Lock position', icon: el.locked ? <Unlock size={14} /> : <Lock size={14} />, onClick: () => st.updateElement(el.id, (x) => void (x.locked = !x.locked)) },
        '-',
        { label: 'Delete', icon: <Trash2 size={14} />, kbd: 'Del', danger: true, onClick: () => st.deleteSelection() },
      ],
    });
  };

  // ── Drag & drop files ───────────────────────────────────────
  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const paths = [...e.dataTransfer.files].map((f) => window.sf.pathForFile(f)).filter(Boolean);
    if (!paths.length) return;
    const assets = await window.sf.importPaths(paths);
    if (!assets.length) return useEditor.getState().toast('Those files are not a supported image, video or audio type.', 'error');
    const p = toStage(e.clientX, e.clientY);
    const target = [...getSlide().elements].reverse().find((el) => (el.type === 'image' || el.type === 'video') && p.x >= el.x && p.x <= el.x + el.w && p.y >= el.y && p.y <= el.y + el.h);
    if (target && assets.length === 1 && assets[0].kind !== 'audio') {
      await fillElement(target.id, assets[0]);
      select([target.id]);
    } else {
      placeAssets(assets, p);
    }
  };

  const insert = (type: SlideElement['type'], shape?: ShapeKind) => {
    const el = makeFreeElement(type, project.aspect, { shape });
    addElements([el]);
  };

  const selected = slide.elements.filter((el) => selection.includes(el.id) && !el.hidden);
  const single = selected.length === 1 ? selected[0] : null;
  const editing = editingId ? slide.elements.find((el) => el.id === editingId) : undefined;
  const vars = { '--hs': `${11 / scale}px`, '--hair': `${1 / scale}px`, '--hair2': `${2 / scale}px` } as CSSProperties;

  return (
    <section className="canvas-area">
      <div className="toolbar">
        <div className="toolbar-pill">
          <button className="tool" onClick={() => insert('text')} title="Add text (T)">
            <Type size={18} /> Text
          </button>
          <button className="tool" onClick={() => pickAndPlace(['image'])} title="Add images (Ctrl+I)">
            <ImageIcon size={18} /> Image
          </button>
          <button className="tool" onClick={() => pickAndPlace(['video'])} title="Add a video clip">
            <Film size={18} /> Video
          </button>
          <button ref={shapeBtn} className={`tool${pop === 'shape' ? ' active' : ''}`} onClick={() => setPop(pop === 'shape' ? null : 'shape')} title="Add a shape">
            <Shapes size={18} /> Shape
          </button>
          <button className="tool" onClick={() => insert('list')} title="Add a bullet list">
            <List size={18} /> List
          </button>
          <button className="tool" onClick={() => insert('chart')} title="Add an animated chart">
            <BarChart3 size={18} /> Chart
          </button>
          <button className="tool" onClick={() => insert('table')} title="Add a table">
            <Table2 size={18} /> Table
          </button>
          <button className="tool" onClick={() => insert('code')} title="Add a code block">
            <Code2 size={18} /> Code
          </button>
        </div>
        <div className="toolbar-pill">
          <button ref={layoutBtn} className={`tool${pop === 'layout' ? ' active' : ''}`} onClick={() => setPop(pop === 'layout' ? null : 'layout')} title="Change this slide's layout">
            <LayoutTemplate size={18} /> Layout
          </button>
          <button className={`tool${snap ? ' active' : ''}`} onClick={() => setSnap(!snap)} title="Snap to guides (hold Alt to skip)">
            <Magnet size={18} /> Snap
          </button>
        </div>
      </div>
      {pop === 'shape' && (
        <Popover anchor={shapeBtn.current} onClose={() => setPop(null)}>
          <div className="chips four" style={{ width: 300, padding: 4 }}>
            {SHAPES.map((s) => (
              <button
                key={s.kind}
                className="chip"
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 4px' }}
                onClick={() => {
                  setPop(null);
                  insert('shape', s.kind);
                }}
              >
                {s.icon}
                {s.label}
              </button>
            ))}
          </div>
        </Popover>
      )}
      {pop === 'layout' && (
        <Popover anchor={layoutBtn.current} onClose={() => setPop(null)}>
          <div style={{ width: 430, padding: 6 }}>
            <div className="section-title" style={{ padding: '2px 2px 8px' }}>
              Layout for this slide · content is kept
            </div>
            <LayoutGrid
              current={slide.layout}
              onPick={(id) => {
                setPop(null);
                changeLayout(id);
              }}
            />
          </div>
        </Popover>
      )}

      <div
        className="stage-wrap"
        ref={wrap}
        onPointerDown={(e) => e.target === e.currentTarget && startMarquee(e)}
        onDragOver={(e) => {
          e.preventDefault();
          if (!dropping) setDropping(true);
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
        onDrop={onDrop}
      >
        <div ref={frame} className={`stage-frame${dropping ? ' drop-target' : ''}`} style={{ width: W * scale, height: H * scale }}>
          <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0', position: 'absolute', ...vars }}>
            <StageProvider project={project} mode="edit" playing={slidePlaying}>
              <SlideView slide={slide} time={playhead} hideId={editingId} />
            </StageProvider>
            <div className="overlay" onPointerDown={startMarquee} onContextMenu={(e) => e.preventDefault()}>
              {slide.elements.map((el) =>
                el.hidden || el.id === editingId ? null : (
                  <div
                    key={el.id}
                    className={`hitbox${el.locked ? ' locked' : ''}${selection.includes(el.id) ? ' selected' : ''}`}
                    style={{ left: el.x, top: el.y, width: el.w, height: el.h, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined }}
                    onPointerDown={(e) => onElementDown(e, el)}
                    onDoubleClick={() => onElementDouble(el)}
                    onContextMenu={(e) => elementMenu(e, el)}
                  />
                )
              )}
              {selected.map((el) => (
                <div
                  key={el.id}
                  className={`selbox${selected.length > 1 ? ' multi' : ''}`}
                  style={{ left: el.x, top: el.y, width: el.w, height: el.h, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined }}
                >
                  {single && !single.locked && !editingId && (
                    <>
                      {HANDLES.filter((hd) => !(single.type === 'shape' && (single.shape === 'line' || single.shape === 'arrow') && (hd.h === 'n' || hd.h === 's'))).map((hd) => (
                        <span key={hd.h} className="handle" style={{ left: hd.left, top: hd.top, cursor: hd.cursor }} onPointerDown={(e) => startResize(e, single, hd.h)} />
                      ))}
                      <span className="handle rot" style={{ left: '50%', top: `calc(-28px / ${scale})` }} onPointerDown={(e) => startRotate(e, single)} title="Rotate (Shift snaps to 15°)" />
                    </>
                  )}
                </div>
              ))}
              {guides.x !== null && <div className="guide" style={{ left: guides.x, top: 0, width: 'var(--hair)', height: H }} />}
              {guides.y !== null && <div className="guide" style={{ top: guides.y, left: 0, height: 'var(--hair)', width: W }} />}
              {marquee && <div className="marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />}
              {editing && <InlineEditor key={editing.id} el={editing} theme={theme} onDone={() => setEditing(null)} commit={commit} slideId={slide.id} />}
            </div>
          </div>
        </div>
        {playhead !== null && (
          <span className="scrub-badge" onClick={() => setPlayhead(null)} title="Return to the editing view">
            Previewing {(playhead / 1000).toFixed(2)}s · click to edit
          </span>
        )}
        <div className="canvas-hint">
          Double-click to edit · drop images and video anywhere · <kbd>F5</kbd> preview · <kbd>?</kbd> shortcuts
        </div>
      </div>
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </section>
  );
}

/** In-place editing for text, lists and code. */
function InlineEditor({ el, theme, onDone, commit, slideId }: { el: SlideElement; theme: ReturnType<typeof projectTheme>; onDone: () => void; commit: ReturnType<typeof useEditor.getState>['commit']; slideId: string }) {
  const ref = useRef<HTMLDivElement & HTMLTextAreaElement>(null);
  // Track the text as it is typed, so it is saved even if the editor closes
  // without a blur (e.g. the user clicks another element).
  const saved = useRef(false);
  const initial =el.type === 'text' ? el.text : el.type === 'list' ? el.items.map((i) => '  '.repeat(i.level) + i.text).join('\n') : el.type === 'code' ? el.code : '';

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    if (el.type === 'text') {
      const range = document.createRange();
      range.selectNodeContents(node);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    } else {
      node.select();
    }
  }, [el.type]);

  const save = (text: string, close = true) => {
    if (saved.current) return;
    saved.current = true;
    if (text === initial) return close ? onDone() : undefined;
    commit((d) => {
      const t = d.slides.find((s) => s.id === slideId)?.elements.find((x) => x.id === el.id);
      if (!t) return;
      if (t.type === 'text') t.text = text;
      if (t.type === 'code') t.code = text;
      if (t.type === 'list') {
        t.items = text
          .split('\n')
          .filter((line) => line.trim())
          .map((line) => {
            const indent = /^(\s*)/.exec(line.replace(/\t/g, '  '))![1].length;
            return { text: line.trim().replace(/^[-*•]\s+/, ''), level: Math.min(3, Math.floor(indent / 2)) };
          });
      }
    });
    if (close) onDone();
  };

  const latest = useRef(initial);
  // Save on unmount (runs once).
  useEffect(() => () => save(latest.current, false), []);

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      (e.currentTarget as HTMLElement).blur();
    }
    if (e.key === 'Tab' && el.type !== 'text') {
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
    }
  };

  const box: CSSProperties = { left: el.x, top: el.y, width: el.w, minHeight: el.h, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined };

  if (el.type === 'text') {
    const css = textCss(el.style, theme, el.role === 'title');
    const plain: CSSProperties = { ...css, color: css.color === 'transparent' ? theme.colors.text : css.color, backgroundImage: 'none', WebkitTextStroke: undefined, outline: 'none', minHeight: '1em' };
    return (
      <div className="inline-editor" onPointerDown={(e) => e.stopPropagation()} style={{ ...box, height: el.h, display: 'flex', flexDirection: 'column', justifyContent: vAlignFlex(el.style.vAlign) }}>
        <div
          ref={ref}
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          style={plain}
          onInput={(e) => (latest.current = e.currentTarget.innerText.replace(/\n$/, ''))}
          onBlur={() => save(latest.current)}
          onKeyDown={onKey}
        >
          {initial}
        </div>
      </div>
    );
  }
  const fontSize = el.type === 'code' ? el.fontSize : el.type === 'list' ? el.style.size * 0.8 : 32;
  return (
    <textarea
      ref={ref}
      className="inline-editor boxed"
      style={{ ...box, height: el.h, fontSize, fontFamily: el.type === 'code' ? '"JetBrains Mono Variable", monospace' : undefined, whiteSpace: el.type === 'code' ? 'pre' : 'pre-wrap' }}
      defaultValue={initial}
      spellCheck={el.type !== 'code'}
      onInput={(e) => (latest.current = e.currentTarget.value)}
      onBlur={() => save(latest.current)}
      onKeyDown={onKey}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}
