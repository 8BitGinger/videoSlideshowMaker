import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { ENTER_LABELS } from '@shared/anim';
import { elementLabel } from '@shared/elements';
import { buildTimeline } from '@shared/timeline';
import type { SlideElement } from '@shared/types';
import { getSlide, useEditor, useSlide } from '../store';
import { TYPE_ICONS } from './inspector/Inspector';

const LABEL_W = 170;

/**
 * Per-slide timeline. Each element is a bar: drag it to change when it
 * enters, drag the bright section's edge to change entrance speed, and drag
 * the white marker on the ruler to change the slide's length.
 */
export function Timeline() {
  const slide = useSlide();
  const project = useEditor((s) => s.project);
  const selection = useEditor((s) => s.selection);
  const playhead = useEditor((s) => s.playhead);
  const playing = useEditor((s) => s.slidePlaying);
  const { select, setPlayhead, setSlidePlaying, begin, live, end, commit } = useEditor.getState();
  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width - LABEL_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Play the current slide on the canvas.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const st = useEditor.getState();
      const dur = getSlide().duration;
      const next = (st.playhead ?? 0) + (now - last);
      last = now;
      if (next >= dur) {
        st.setPlayhead(dur);
        st.setSlidePlaying(false);
        return;
      }
      st.setPlayhead(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const span = Math.max(slide.duration + 1000, 4000);
  const pxPerMs = Math.max(0.01, width / span);
  const X = (ms: number) => ms * pxPerMs;
  const entry = buildTimeline(project).slides.find((s) => s.slide.id === slide.id);
  const transIn = entry?.transIn ?? 0;

  const msFromEvent = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return Math.max(0, (clientX - r.left - LABEL_W) / pxPerMs);
  };

  const scrub = (e: React.PointerEvent) => {
    setSlidePlaying(false);
    const go = (cx: number) => setPlayhead(Math.min(slide.duration, msFromEvent(cx)));
    go(e.clientX);
    const move = (ev: PointerEvent) => go(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  /** Generic drag on the timeline; `apply` gets the ms delta. */
  const drag = (e: React.PointerEvent, apply: (dms: number, snap: boolean) => void) => {
    e.stopPropagation();
    const x0 = e.clientX;
    begin();
    const move = (ev: PointerEvent) => apply((ev.clientX - x0) / pxPerMs, !ev.shiftKey);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const snap50 = (v: number, on: boolean) => (on ? Math.round(v / 50) * 50 : Math.round(v));
  const editEl = (id: string, fn: (el: SlideElement) => void) =>
    live((d) => {
      const el = d.slides.find((s) => s.id === slide.id)?.elements.find((x) => x.id === id);
      if (el) fn(el as SlideElement);
    });

  const dragBar = (e: React.PointerEvent, el: SlideElement) => {
    if (!selection.includes(el.id)) select([el.id], e.shiftKey);
    const ids = selection.includes(el.id) ? selection : [el.id];
    const starts = getSlide().elements.filter((x) => ids.includes(x.id)).map((x) => ({ id: x.id, delay: x.anim.in.delay }));
    drag(e, (d, s) => starts.forEach((o) => editEl(o.id, (x) => void (x.anim.in.delay = Math.max(0, Math.min(slide.duration - 100, snap50(o.delay + d, s)))))));
  };
  const dragEnter = (e: React.PointerEvent, el: SlideElement) => {
    const d0 = el.anim.in.duration;
    drag(e, (d, s) => editEl(el.id, (x) => void (x.anim.in.duration = Math.max(100, snap50(d0 + d, s)))));
  };
  const dragExit = (e: React.PointerEvent, el: SlideElement) => {
    const lead0 = el.anim.out.lead;
    drag(e, (d, s) => editEl(el.id, (x) => void (x.anim.out.lead = Math.max(0, Math.min(slide.duration - x.anim.out.duration, snap50(lead0 - d, s))))));
  };
  const dragEnd = (e: React.PointerEvent) => {
    const d0 = slide.duration;
    drag(e, (d, s) =>
      live((dr) => {
        const sl = dr.slides.find((x) => x.id === slide.id);
        if (sl) sl.duration = Math.max(1000, Math.min(60000, s ? Math.round((d0 + d) / 100) * 100 : Math.round(d0 + d)));
      })
    );
  };

  const ticks: { t: number; major: boolean }[] = [];
  const stepMs = pxPerMs * 500 > 26 ? 500 : 1000;
  for (let t = 0; t <= span; t += stepMs) ticks.push({ t, major: t % 1000 === 0 });
  const rows = [...slide.elements].reverse();

  return (
    <section className="timeline">
      <div className="tl-head">
        <button
          className="icon-btn"
          title={playing ? 'Pause (Space)' : 'Play this slide (Space)'}
          onClick={() => {
            if (!playing && (playhead === null || playhead >= slide.duration)) setPlayhead(0);
            setSlidePlaying(!playing);
          }}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button className="icon-btn" title="Back to start" onClick={() => setPlayhead(0)}>
          <RotateCcw size={15} />
        </button>
        <button
          className="icon-btn"
          title="Stop and return to the editing view"
          onClick={() => {
            setSlidePlaying(false);
            setPlayhead(null);
          }}
        >
          <Square size={14} />
        </button>
        <span className="tl-time">
          {playhead === null ? '—' : (playhead / 1000).toFixed(2)}s / {(slide.duration / 1000).toFixed(1)}s
        </span>
        <span className="empty-note" style={{ marginLeft: 'auto' }}>
          Drag bars to change timing · <kbd>Shift</kbd> for fine control
        </span>
      </div>
      <div className="tl-body">
        <div className="tl-grid" ref={track}>
          <div className="tl-ruler" style={{ cursor: 'default' }} />
          <div className="tl-ruler" onPointerDown={scrub}>
            {ticks.map(({ t, major }) => (
              <div key={t} className={`tick${major ? ' major' : ''}`} style={{ left: X(t) }}>
                {major && <span>{t / 1000}s</span>}
              </div>
            ))}
            <div className="tl-end-grip" style={{ left: X(slide.duration) }} onPointerDown={dragEnd} title="Drag to change the slide's length" />
          </div>

          {rows.map((el) => {
            const sel = selection.includes(el.id);
            const a = el.anim;
            const start = a.in.delay;
            const endMs = slide.duration - (a.out.effect !== 'none' ? a.out.lead : 0);
            const enterW = a.in.effect === 'none' ? 0 : Math.min(a.in.duration, endMs - start);
            const exitW = a.out.effect !== 'none' ? a.out.duration : 0;
            return [
              <div key={`l-${el.id}`} className={`tl-label${sel ? ' sel' : ''}`} onClick={(e) => select([el.id], e.shiftKey)}>
                {TYPE_ICONS[el.type]}
                <span className="name">{elementLabel(el)}</span>
                <button
                  className={`icon-btn small${el.hidden ? ' active' : ''}`}
                  title={el.hidden ? 'Show' : 'Hide'}
                  onClick={(e) => {
                    e.stopPropagation();
                    commit((d) => {
                      const x = d.slides.find((s) => s.id === slide.id)?.elements.find((y) => y.id === el.id);
                      if (x) x.hidden = !x.hidden;
                    });
                  }}
                >
                  {el.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
              </div>,
              <div key={`t-${el.id}`} className={`tl-track${sel ? ' sel' : ''}`}>
                {!el.hidden && (
                  <div
                    className={`tl-bar${sel ? ' sel' : ''}`}
                    style={{ left: X(start), width: Math.max(6, X(endMs - start)) }}
                    onPointerDown={(e) => dragBar(e, el)}
                    title={`${ENTER_LABELS[a.in.effect]} at ${(start / 1000).toFixed(2)}s`}
                  >
                    {enterW > 0 && <div className="enter" style={{ width: X(enterW) }} />}
                    {exitW > 0 && <div className="exit" style={{ width: X(exitW) }} />}
                    <span className="lbl">{a.in.effect !== 'none' ? ENTER_LABELS[a.in.effect] : ''}</span>
                    {enterW > 0 && <div className="tl-grip" style={{ left: X(enterW) - 4 }} onPointerDown={(e) => dragEnter(e, el)} title="Drag to change entrance speed" />}
                    {exitW > 0 && <div className="tl-grip" style={{ right: X(exitW) - 4 }} onPointerDown={(e) => dragExit(e, el)} title="Drag to change when it exits" />}
                  </div>
                )}
              </div>,
            ];
          })}
          {!rows.length && (
            <>
              <div />
              <div className="tl-empty">This slide is empty. Add something from the toolbar above the canvas.</div>
            </>
          )}
          <div style={{ position: 'absolute', left: LABEL_W, top: 0, bottom: 0, right: 0, pointerEvents: 'none' }}>
            {transIn > 0 && <div className="tl-trans" style={{ left: 0, width: X(transIn) }} title="Transition from the previous slide" />}
            <div className="tl-end" style={{ left: X(slide.duration) }} />
            {playhead !== null && <div className="tl-playhead" style={{ left: X(playhead) }} />}
          </div>
        </div>
      </div>
    </section>
  );
}
