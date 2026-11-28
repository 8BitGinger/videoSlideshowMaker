import type { Draft } from 'immer';
import { Play, Volume2, Wand2 } from 'lucide-react';
import { ENTER_LABELS, EXIT_LABELS } from '@shared/anim';
import { SFX_LABELS } from '@shared/sfx';
import type { Easing, EnterEffect, ExitEffect, LoopEffect, SfxName, SlideElement } from '@shared/types';
import { playSfx } from '../../lib/audio';
import { useEditor, useSlide } from '../../store';
import { Chips, ms, Row, Section, Select, Slider } from '../ui/controls';

const ENTERS = Object.keys(ENTER_LABELS) as EnterEffect[];
const EXITS = Object.keys(EXIT_LABELS) as ExitEffect[];

export function AnimatePanel({ els }: { els: SlideElement[] }) {
  const slide = useSlide();
  const st = useEditor.getState();
  const ids = els.map((e) => e.id);
  const el = els[0];
  const a = el.anim;
  const upd = (fn: (e: Draft<SlideElement>) => void, merge?: string) =>
    st.commit((d) => {
      d.slides.find((s) => s.id === slide.id)?.elements.forEach((e) => ids.includes(e.id) && fn(e));
    }, merge && `${merge}:${ids.join()}`);
  const preview = () => {
    st.setPlayhead(Math.max(0, a.in.delay - 150));
    st.setSlidePlaying(true);
  };
  const enterOptions = ENTERS.filter((e) => e !== 'typewriter' || el.type === 'text').map((v) => ({ value: v, label: ENTER_LABELS[v] }));

  /** Stagger the selected elements' entrances, top-to-bottom then left-to-right. */
  const cascade = () =>
    st.commit((d) => {
      const s = d.slides.find((x) => x.id === slide.id);
      if (!s) return;
      const picked = s.elements.filter((e) => ids.includes(e.id)).sort((p, q) => p.y - q.y || p.x - q.x);
      const start = Math.min(...picked.map((e) => e.anim.in.delay));
      picked.forEach((e, i) => (e.anim.in.delay = start + i * 250));
    });

  return (
    <>
      <Section
        title="Entrance"
        right={
          <button className="btn small ghost" onClick={preview} title="Play this slide from just before the entrance">
            <Play size={12} /> Preview
          </button>
        }
      >
        <Chips<EnterEffect> value={a.in.effect} options={enterOptions} onChange={(v) => upd((e) => void (e.anim.in.effect = v))} />
        <div style={{ height: 12 }} />
        <Row label="Delay">
          <Slider value={a.in.delay} min={0} max={Math.max(0, slide.duration - 200)} step={50} format={ms} onChange={(v) => upd((e) => void (e.anim.in.delay = v), 'delay')} />
        </Row>
        <Row label="Speed">
          <Slider value={a.in.duration} min={100} max={4000} step={50} format={ms} onChange={(v) => upd((e) => void (e.anim.in.duration = v), 'indur')} />
        </Row>
        <Row label="Easing">
          <Select<Easing>
            value={a.in.easing}
            onChange={(v) => upd((e) => void (e.anim.in.easing = v))}
            options={[
              { value: 'smooth', label: 'Smooth' },
              { value: 'snappy', label: 'Snappy' },
              { value: 'bounce', label: 'Overshoot' },
              { value: 'elastic', label: 'Elastic' },
              { value: 'linear', label: 'Linear' },
            ]}
          />
        </Row>
        {els.length > 1 && (
          <Row full>
            <button className="btn small block" onClick={cascade}>
              <Wand2 size={13} /> Cascade: enter one after another
            </button>
          </Row>
        )}
      </Section>

      <Section title="While on screen">
        <Chips<LoopEffect>
          cols={4}
          value={a.loop}
          onChange={(v) => upd((e) => void (e.anim.loop = v))}
          options={[
            { value: 'none', label: 'Still' },
            { value: 'float', label: 'Float' },
            { value: 'pulse', label: 'Pulse' },
            { value: 'wiggle', label: 'Wiggle' },
            { value: 'spin', label: 'Spin' },
          ]}
        />
      </Section>

      <Section title="Exit">
        <Chips<ExitEffect> value={a.out.effect} options={EXITS.map((v) => ({ value: v, label: EXIT_LABELS[v] }))} onChange={(v) => upd((e) => void (e.anim.out.effect = v))} />
        {a.out.effect !== 'none' && (
          <>
            <div style={{ height: 12 }} />
            <Row label="Speed">
              <Slider value={a.out.duration} min={100} max={3000} step={50} format={ms} onChange={(v) => upd((e) => void (e.anim.out.duration = v), 'outdur')} />
            </Row>
            <Row label="Before end">
              <Slider value={a.out.lead} min={0} max={Math.max(0, slide.duration - a.out.duration)} step={50} format={ms} onChange={(v) => upd((e) => void (e.anim.out.lead = v), 'lead')} />
            </Row>
          </>
        )}
      </Section>

      <Section title="Sound effect">
        <Row label="On entrance">
          <div style={{ display: 'flex', gap: 6 }}>
            <Select<SfxName>
              value={a.sfx}
              onChange={(v) => {
                upd((e) => void (e.anim.sfx = v));
                playSfx(v);
              }}
              options={(Object.keys(SFX_LABELS) as SfxName[]).map((k) => ({ value: k, label: SFX_LABELS[k] }))}
            />
            <button className="icon-btn" title="Play" onClick={() => playSfx(a.sfx)}>
              <Volume2 size={15} />
            </button>
          </div>
        </Row>
        <div className="empty-note">Sounds are generated by SlideForge, so they need no audio files and are mixed into the exported video.</div>
      </Section>
    </>
  );
}
