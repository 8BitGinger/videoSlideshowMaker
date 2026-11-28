import { ImagePlus, Film, Volume2 } from 'lucide-react';
import { TRANSITION_LABELS } from '@shared/anim';
import { projectTheme } from '@shared/themes';
import { SFX_LABELS } from '@shared/sfx';
import type { Background, BgMotion, SfxName, Slide, TransitionType } from '@shared/types';
import { pickBackground } from '../../lib/media';
import { playSfx } from '../../lib/audio';
import { MOTION_LABELS } from '../../stage/Background';
import { useEditor } from '../../store';
import { LayoutGrid } from '../LayoutGrid';
import { NarrationSection } from './NarrationSection';
import { Chips, ColorInput, ms, Row, Section, Segmented, Select, Slider, Toggle } from '../ui/controls';

export function SlidePanel({ slide }: { slide: Slide }) {
  const project = useEditor((s) => s.project);
  const { commit, changeLayout } = useEditor.getState();
  const theme = projectTheme(project);
  const set = (fn: (s: Slide) => void, merge?: string) =>
    commit((d) => {
      const s = d.slides.find((x) => x.id === slide.id);
      if (s) fn(s as Slide);
    }, merge);
  const bg = slide.background;
  const setBg = (fn: (b: Background) => void, merge?: string) => set((s) => fn(s.background), merge);
  const themeTransition = TRANSITION_LABELS[theme.transition];

  return (
    <>
      <Section title="Layout">
        <LayoutGrid compact current={slide.layout} onPick={changeLayout} />
      </Section>

      <Section title="Timing">
        <Row label="Duration">
          <Slider value={slide.duration} min={1000} max={30000} step={250} format={ms} onChange={(v) => set((s) => void (s.duration = v), 'dur')} />
        </Row>
        <Row label="In video">
          <Toggle value={!slide.skip} onChange={(v) => set((s) => void (s.skip = !v))} label={slide.skip ? 'Skipped' : 'Included'} />
        </Row>
      </Section>

      <Section title="Transition in">
        <Chips<TransitionType>
          value={slide.transition.type}
          onChange={(v) => set((s) => void (s.transition.type = v))}
          options={[{ value: 'theme', label: `Theme (${themeTransition})` }, ...(Object.keys(TRANSITION_LABELS) as Exclude<TransitionType, 'theme'>[]).map((k) => ({ value: k, label: TRANSITION_LABELS[k] }))]}
        />
        <div style={{ height: 10 }} />
        <Row label="Length">
          <Slider value={slide.transition.duration} min={200} max={2000} step={50} format={ms} onChange={(v) => set((s) => void (s.transition.duration = v), 'tdur')} />
        </Row>
        <Row label="Sound">
          <div style={{ display: 'flex', gap: 6 }}>
            <Select<SfxName | 'auto'>
              value={slide.transition.sfx}
              onChange={(v) => {
                set((s) => void (s.transition.sfx = v));
                if (v !== 'auto' && v !== 'none') playSfx(v);
              }}
              options={[{ value: 'auto', label: 'Automatic' }, ...(Object.keys(SFX_LABELS) as SfxName[]).map((k) => ({ value: k, label: SFX_LABELS[k] }))]}
            />
            <button className="icon-btn" title="Play" onClick={() => slide.transition.sfx !== 'auto' && slide.transition.sfx !== 'none' && playSfx(slide.transition.sfx)}>
              <Volume2 size={15} />
            </button>
          </div>
        </Row>
      </Section>

      <Section title="Background">
        <Segmented<Background['kind']>
          full
          value={bg.kind}
          onChange={(k) => setBg((b) => void (b.kind = k))}
          options={[
            { value: 'theme', label: 'Theme' },
            { value: 'solid', label: 'Solid' },
            { value: 'gradient', label: 'Gradient' },
            { value: 'image', label: 'Image' },
            { value: 'video', label: 'Video' },
          ]}
        />
        <div style={{ height: 10 }} />
        {bg.kind === 'solid' && (
          <Row label="Color">
            <ColorInput theme={theme} value={bg.color} onChange={(v) => setBg((b) => void (b.color = v))} />
          </Row>
        )}
        {bg.kind === 'gradient' && (
          <>
            <Row label="From">
              <ColorInput theme={theme} value={bg.color} onChange={(v) => setBg((b) => void (b.color = v))} />
            </Row>
            <Row label="To">
              <ColorInput theme={theme} value={bg.color2} onChange={(v) => setBg((b) => void (b.color2 = v))} />
            </Row>
            <Row label="Angle">
              <Slider value={bg.angle} min={0} max={360} step={5} format={(v) => `${v}°`} onChange={(v) => setBg((b) => void (b.angle = v), 'angle')} />
            </Row>
          </>
        )}
        {(bg.kind === 'image' || bg.kind === 'video') && (
          <>
            <Row full>
              <button className="btn block" onClick={() => pickBackground(bg.kind as 'image' | 'video')}>
                {bg.kind === 'image' ? <ImagePlus size={14} /> : <Film size={14} />}
                {bg.assetId ? `Replace ${bg.kind}` : `Choose ${bg.kind}…`}
              </button>
            </Row>
            <Row label="Darken">
              <Slider value={bg.dim} min={0} max={0.9} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setBg((b) => void (b.dim = v), 'dim')} />
            </Row>
            <Row label="Blur">
              <Slider value={bg.blur} min={0} max={40} step={1} format={(v) => `${v}px`} onChange={(v) => setBg((b) => void (b.blur = v), 'blur')} />
            </Row>
          </>
        )}
        <Row label="Motion">
          <Select<BgMotion> value={bg.motion} onChange={(v) => setBg((b) => void (b.motion = v))} options={(Object.keys(MOTION_LABELS) as BgMotion[]).map((k) => ({ value: k, label: k === 'theme' ? `Theme (${MOTION_LABELS[theme.motion]})` : MOTION_LABELS[k] }))} />
        </Row>
        <Row full>
          <button
            className="btn small ghost"
            onClick={() =>
              commit((d) => {
                for (const s of d.slides) s.background = structuredClone(slide.background);
              })
            }
          >
            Apply this background to all slides
          </button>
        </Row>
      </Section>

      <NarrationSection slide={slide} onNotes={(v) => set((s) => void (s.notes = v), 'notes')} />
    </>
  );
}
