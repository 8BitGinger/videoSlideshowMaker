import type { Draft } from 'immer';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Lock,
  Trash2,
  Unlock,
  ImagePlus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Plus,
  X,
} from 'lucide-react';
import { FONTS, projectTheme, type Theme } from '@shared/themes';
import type { BulletKind, ChartElement, KenBurns, ShapeKind, SlideElement, TableElement, TextStyle } from '@shared/types';
import { STAGE } from '@shared/types';
import { replaceMedia } from '../../lib/media';
import { CODE_LANGUAGES } from '../../stage/elements/TextViews';
import { useEditor, useSlide } from '../../store';
import { ColorInput, NumberInput, Row, Section, Segmented, Select, Slider, Toggle } from '../ui/controls';

type Upd = (fn: (el: Draft<SlideElement>) => void, merge?: string) => void;

export function ElementPanel({ els }: { els: SlideElement[] }) {
  const project = useEditor((s) => s.project);
  const slide = useSlide();
  const st = useEditor.getState();
  const theme = projectTheme(project);
  const ids = els.map((e) => e.id);
  const upd: Upd = (fn, merge) =>
    st.commit((d) => {
      const s = d.slides.find((x) => x.id === slide.id);
      s?.elements.forEach((e) => ids.includes(e.id) && fn(e));
    }, merge && `${merge}:${ids.join()}`);
  const el = els[0];
  const single = els.length === 1;

  return (
    <>
      <AlignSection els={els} />
      {single && (
        <Section title="Position">
          <div className="grid2" style={{ marginBottom: 6 }}>
            <NumberInput label="X" value={el.x} onChange={(v) => upd((e) => void (e.x = v), 'x')} />
            <NumberInput label="Y" value={el.y} onChange={(v) => upd((e) => void (e.y = v), 'y')} />
            <NumberInput label="W" value={el.w} min={4} onChange={(v) => upd((e) => void (e.w = v), 'w')} />
            <NumberInput label="H" value={el.h} min={4} onChange={(v) => upd((e) => void (e.h = v), 'h')} />
          </div>
          <div className="grid2">
            <NumberInput label="↻" unit="°" value={el.rotation} step={1} precision={1} onChange={(v) => upd((e) => void (e.rotation = v), 'rot')} />
            <NumberInput label="α" unit="%" value={Math.round(el.opacity * 100)} min={0} max={100} onChange={(v) => upd((e) => void (e.opacity = v / 100), 'op')} />
          </div>
        </Section>
      )}
      {single && <TypeSection el={el} upd={upd} theme={theme} />}
      <Section title="Arrange">
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <button className="btn small" onClick={() => st.arrange('front')} title="Bring to front">
            <ArrowUpToLine size={13} /> Front
          </button>
          <button className="btn small" onClick={() => st.arrange('back')} title="Send to back">
            <ArrowDownToLine size={13} /> Back
          </button>
          <button className="btn small" onClick={() => st.duplicateSelection()} title="Duplicate (Ctrl+D)">
            <Copy size={13} />
          </button>
          <button className="btn small" onClick={() => upd((e) => void (e.locked = !el.locked))} title={el.locked ? 'Unlock' : 'Lock position'}>
            {el.locked ? <Unlock size={13} /> : <Lock size={13} />}
          </button>
          <button className="btn small danger" onClick={() => st.deleteSelection()} title="Delete (Del)">
            <Trash2 size={13} />
          </button>
        </div>
      </Section>
    </>
  );
}

function AlignSection({ els }: { els: SlideElement[] }) {
  const aspect = useEditor((s) => s.project.aspect);
  const slide = useSlide();
  const { commit } = useEditor.getState();
  const { w: W, h: H } = STAGE[aspect];
  const multi = els.length > 1;
  const bounds = multi
    ? { x: Math.min(...els.map((e) => e.x)), y: Math.min(...els.map((e) => e.y)), r: Math.max(...els.map((e) => e.x + e.w)), b: Math.max(...els.map((e) => e.y + e.h)) }
    : { x: 0, y: 0, r: W, b: H };
  const apply = (fn: (e: Draft<SlideElement>) => void) =>
    commit((d) => {
      d.slides.find((s) => s.id === slide.id)?.elements.forEach((e) => els.some((x) => x.id === e.id) && fn(e));
    });
  const distribute = (axis: 'x' | 'y') =>
    commit((d) => {
      const list = d.slides.find((s) => s.id === slide.id)!.elements.filter((e) => els.some((x) => x.id === e.id));
      list.sort((a, b) => a[axis] - b[axis]);
      const size = axis === 'x' ? 'w' : 'h';
      const start = list[0][axis];
      const end = list[list.length - 1][axis] + list[list.length - 1][size];
      const gap = (end - start - list.reduce((a, e) => a + e[size], 0)) / (list.length - 1);
      let cur = start;
      for (const e of list) {
        e[axis] = Math.round(cur);
        cur += e[size] + gap;
      }
    });
  const B = ({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) => (
    <button className="icon-btn" title={title} onClick={onClick}>
      {children}
    </button>
  );
  return (
    <Section title={multi ? 'Align selection' : 'Align to slide'}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <B title="Align left" onClick={() => apply((e) => void (e.x = bounds.x))}>
          <AlignStartVertical size={16} />
        </B>
        <B title="Center horizontally" onClick={() => apply((e) => void (e.x = Math.round((bounds.x + bounds.r) / 2 - e.w / 2)))}>
          <AlignCenterVertical size={16} />
        </B>
        <B title="Align right" onClick={() => apply((e) => void (e.x = bounds.r - e.w))}>
          <AlignEndVertical size={16} />
        </B>
        <B title="Align top" onClick={() => apply((e) => void (e.y = bounds.y))}>
          <AlignStartHorizontal size={16} />
        </B>
        <B title="Center vertically" onClick={() => apply((e) => void (e.y = Math.round((bounds.y + bounds.b) / 2 - e.h / 2)))}>
          <AlignCenterHorizontal size={16} />
        </B>
        <B title="Align bottom" onClick={() => apply((e) => void (e.y = bounds.b - e.h))}>
          <AlignEndHorizontal size={16} />
        </B>
        {els.length > 2 && (
          <>
            <B title="Distribute horizontally" onClick={() => distribute('x')}>
              <AlignHorizontalSpaceAround size={16} />
            </B>
            <B title="Distribute vertically" onClick={() => distribute('y')}>
              <AlignVerticalSpaceAround size={16} />
            </B>
          </>
        )}
      </div>
    </Section>
  );
}

const FONT_OPTIONS = [{ value: 'heading', label: 'Theme heading' }, { value: 'body', label: 'Theme body' }, ...FONTS.map((f) => ({ value: f.family, label: f.label }))];
const WEIGHTS = [
  { value: 0, label: 'Theme' },
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra bold' },
  { value: 900, label: 'Black' },
];

function TextStyleFields({ style, set, theme, effects = true }: { style: TextStyle; set: (fn: (s: Draft<TextStyle>) => void, merge?: string) => void; theme: Theme; effects?: boolean }) {
  return (
    <>
      <Row label="Font">
        <Select value={style.font} options={FONT_OPTIONS} onChange={(v) => set((s) => void (s.font = v))} />
      </Row>
      <Row label="Size / weight">
        <div className="grid2">
          <NumberInput value={style.size} min={8} max={600} unit="px" onChange={(v) => set((s) => void (s.size = v), 'size')} />
          <Select value={style.weight} options={WEIGHTS} onChange={(v) => set((s) => void (s.weight = v))} />
        </div>
      </Row>
      <Row label="Color">
        <ColorInput theme={theme} value={style.color} onChange={(v) => set((s) => void (s.color = v))} />
      </Row>
      <Row label="Align">
        <div className="grid2">
          <Segmented
            value={style.align}
            onChange={(v) => set((s) => void (s.align = v))}
            options={[
              { value: 'left', label: <AlignLeft size={14} /> },
              { value: 'center', label: <AlignCenter size={14} /> },
              { value: 'right', label: <AlignRight size={14} /> },
            ]}
          />
          <Segmented
            value={style.vAlign}
            onChange={(v) => set((s) => void (s.vAlign = v))}
            options={[
              { value: 'top', label: '⤒', title: 'Top' },
              { value: 'middle', label: '↕', title: 'Middle' },
              { value: 'bottom', label: '⤓', title: 'Bottom' },
            ]}
          />
        </div>
      </Row>
      <Row label="Spacing">
        <div className="grid2">
          <NumberInput label="↕" value={style.lineHeight} step={0.05} precision={2} min={0.6} max={3} onChange={(v) => set((s) => void (s.lineHeight = v), 'lh')} />
          <NumberInput label="↔" value={style.letterSpacing} step={0.01} precision={2} min={-0.2} max={1} onChange={(v) => set((s) => void (s.letterSpacing = v), 'ls')} />
        </div>
      </Row>
      <Row label="Style">
        <div style={{ display: 'flex', gap: 14 }}>
          <Toggle value={style.italic} onChange={(v) => set((s) => void (s.italic = v))} label="Italic" />
          <Toggle value={style.uppercase} onChange={(v) => set((s) => void (s.uppercase = v))} label="CAPS" />
        </div>
      </Row>
      {effects && (
        <Row label="Effect">
          <Select<TextStyle['effect']>
            value={style.effect}
            onChange={(v) => set((s) => void (s.effect = v))}
            options={[
              { value: 'theme', label: `Theme default` },
              { value: 'none', label: 'None' },
              { value: 'gradient', label: 'Gradient fill' },
              { value: 'glow', label: 'Neon glow' },
              { value: 'shadow', label: 'Drop shadow' },
              { value: 'outline', label: 'Outline' },
            ]}
          />
        </Row>
      )}
    </>
  );
}

function TypeSection({ el, upd, theme }: { el: SlideElement; upd: Upd; theme: Theme }) {
  switch (el.type) {
    case 'text':
      return (
        <Section title="Text">
          <Row full>
            <textarea className="textarea" value={el.text} onChange={(e) => upd((x) => x.type === 'text' && void (x.text = e.target.value), 'text')} />
          </Row>
          <TextStyleFields style={el.style} theme={theme} set={(fn, m) => upd((x) => x.type === 'text' && fn(x.style), m)} />
        </Section>
      );
    case 'list':
      return (
        <>
          <Section title="List items">
            <Row full>
              <textarea
                className="textarea"
                style={{ minHeight: 110 }}
                value={el.items.map((i) => '  '.repeat(i.level) + i.text).join('\n')}
                onChange={(e) =>
                  upd(
                    (x) =>
                      x.type === 'list' &&
                      void (x.items = e.target.value.split('\n').map((line) => ({ text: line.trim(), level: Math.min(3, Math.floor(/^(\s*)/.exec(line)![1].length / 2)) }))),
                    'items'
                  )
                }
              />
            </Row>
            <div className="empty-note" style={{ marginBottom: 10 }}>
              One item per line. Indent with two spaces for a sub-point.
            </div>
            <Row label="Bullet">
              <Select<BulletKind>
                value={el.bullet}
                onChange={(v) => upd((x) => x.type === 'list' && void (x.bullet = v))}
                options={[
                  { value: 'disc', label: '● Dot' },
                  { value: 'number', label: '1. Numbers' },
                  { value: 'check', label: '✓ Checks' },
                  { value: 'arrow', label: '→ Arrows' },
                  { value: 'dash', label: '— Dashes' },
                  { value: 'none', label: 'None' },
                ]}
              />
            </Row>
            <Row label="Bullet color">
              <ColorInput theme={theme} value={el.bulletColor} onChange={(v) => upd((x) => x.type === 'list' && void (x.bulletColor = v))} />
            </Row>
            <Row label="Build-in gap">
              <Slider value={el.stagger} min={0} max={1500} step={50} format={(v) => (v ? `${v}ms` : 'All at once')} onChange={(v) => upd((x) => x.type === 'list' && void (x.stagger = v), 'stagger')} />
            </Row>
            <Row label="Item spacing">
              <Slider value={el.gap} min={0} max={2} step={0.05} format={(v) => `${v.toFixed(2)}em`} onChange={(v) => upd((x) => x.type === 'list' && void (x.gap = v), 'gap')} />
            </Row>
          </Section>
          <Section title="Text style">
            <TextStyleFields style={el.style} theme={theme} effects={false} set={(fn, m) => upd((x) => x.type === 'list' && fn(x.style), m)} />
          </Section>
        </>
      );
    case 'image':
      return (
        <Section title="Image">
          <Row full>
            <button className="btn block" onClick={() => replaceMedia(el.id, 'image')}>
              <ImagePlus size={14} /> {el.assetId ? 'Replace image…' : 'Choose image…'}
            </button>
          </Row>
          <Row label="Fit">
            <Segmented value={el.fit} onChange={(v) => upd((x) => x.type === 'image' && void (x.fit = v))} options={[{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Fit' }]} />
          </Row>
          <Row label="Ken Burns">
            <Select<KenBurns>
              value={el.motion}
              onChange={(v) => upd((x) => x.type === 'image' && void (x.motion = v))}
              options={[
                { value: 'none', label: 'Still' },
                { value: 'zoomIn', label: 'Slow zoom in' },
                { value: 'zoomOut', label: 'Slow zoom out' },
                { value: 'panLeft', label: 'Pan left' },
                { value: 'panRight', label: 'Pan right' },
                { value: 'panUp', label: 'Pan up' },
                { value: 'panDown', label: 'Pan down' },
              ]}
            />
          </Row>
          {el.motion !== 'none' && (
            <Row label="Amount">
              <Slider value={el.motionAmount} min={0.04} max={0.4} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => upd((x) => x.type === 'image' && void (x.motionAmount = v), 'kb')} />
            </Row>
          )}
          <Row label="Corners">
            <Slider value={el.radius} min={0} max={300} step={2} format={(v) => `${v}px`} onChange={(v) => upd((x) => x.type === 'image' && void (x.radius = v), 'radius')} />
          </Row>
          <Row label="Frame">
            <div style={{ display: 'flex', gap: 14 }}>
              <Toggle value={el.shadow} onChange={(v) => upd((x) => x.type === 'image' && void (x.shadow = v))} label="Shadow" />
              <Toggle value={el.border} onChange={(v) => upd((x) => x.type === 'image' && void (x.border = v))} label="Border" />
            </div>
          </Row>
        </Section>
      );
    case 'video':
      return (
        <Section title="Video">
          <Row full>
            <button className="btn block" onClick={() => replaceMedia(el.id, 'video')}>
              <ImagePlus size={14} /> {el.assetId ? 'Replace video…' : 'Choose video…'}
            </button>
          </Row>
          <Row label="Fit">
            <Segmented value={el.fit} onChange={(v) => upd((x) => x.type === 'video' && void (x.fit = v))} options={[{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Fit' }]} />
          </Row>
          <Row label="Start at">
            <NumberInput value={el.trimStart} min={0} step={0.1} precision={1} unit="s" onChange={(v) => upd((x) => x.type === 'video' && void (x.trimStart = v), 'trim')} />
          </Row>
          <Row label="Playback">
            <div style={{ display: 'flex', gap: 14 }}>
              <Toggle value={el.loop} onChange={(v) => upd((x) => x.type === 'video' && void (x.loop = v))} label="Loop" />
              <Toggle value={!el.muted} onChange={(v) => upd((x) => x.type === 'video' && void (x.muted = !v))} label="Sound" />
            </div>
          </Row>
          {!el.muted && (
            <Row label="Volume">
              <Slider value={el.volume} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => upd((x) => x.type === 'video' && void (x.volume = v), 'vol')} />
            </Row>
          )}
          <Row label="Corners">
            <Slider value={el.radius} min={0} max={300} step={2} format={(v) => `${v}px`} onChange={(v) => upd((x) => x.type === 'video' && void (x.radius = v), 'radius')} />
          </Row>
          <Row label="Shadow">
            <Toggle value={el.shadow} onChange={(v) => upd((x) => x.type === 'video' && void (x.shadow = v))} />
          </Row>
        </Section>
      );
    case 'shape':
      return (
        <Section title="Shape">
          <Row label="Shape">
            <Select<ShapeKind>
              value={el.shape}
              onChange={(v) => upd((x) => x.type === 'shape' && void (x.shape = v))}
              options={(['rect', 'ellipse', 'triangle', 'star', 'blob', 'ring', 'line', 'arrow'] as ShapeKind[]).map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) }))}
            />
          </Row>
          {el.shape !== 'line' && el.shape !== 'ring' && (
            <>
              <Row label="Fill">
                <ColorInput theme={theme} allowNone value={el.fill} onChange={(v) => upd((x) => x.type === 'shape' && void (x.fill = v))} />
              </Row>
              <Row label="Gradient">
                {el.fill2 ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <ColorInput theme={theme} allowNone value={el.fill2} onChange={(v) => upd((x) => x.type === 'shape' && void (x.fill2 = v))} />
                    <button className="icon-btn" title="Remove gradient" onClick={() => upd((x) => x.type === 'shape' && void (x.fill2 = ''))}>
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button className="btn small" onClick={() => upd((x) => x.type === 'shape' && void (x.fill2 = 'theme.accent2'))}>
                    <Plus size={13} /> Add gradient
                  </button>
                )}
              </Row>
            </>
          )}
          <Row label="Stroke">
            <ColorInput theme={theme} allowNone value={el.stroke} onChange={(v) => upd((x) => x.type === 'shape' && void (x.stroke = v))} />
          </Row>
          <Row label="Stroke width">
            <Slider value={el.strokeWidth} min={0} max={60} step={1} format={(v) => `${v}px`} onChange={(v) => upd((x) => x.type === 'shape' && void (x.strokeWidth = v), 'sw')} />
          </Row>
          {el.shape === 'rect' && (
            <Row label="Corners">
              <Slider value={el.radius} min={0} max={400} step={2} format={(v) => `${v}px`} onChange={(v) => upd((x) => x.type === 'shape' && void (x.radius = v), 'radius')} />
            </Row>
          )}
          <Row label="Shadow">
            <Toggle value={el.shadow} onChange={(v) => upd((x) => x.type === 'shape' && void (x.shadow = v))} />
          </Row>
        </Section>
      );
    case 'chart':
      return <ChartSection el={el} upd={upd} theme={theme} />;
    case 'table':
      return <TableSection el={el} upd={upd} theme={theme} />;
    case 'code':
      return (
        <Section title="Code">
          <Row full>
            <textarea className="textarea mono" style={{ minHeight: 140 }} spellCheck={false} value={el.code} onChange={(e) => upd((x) => x.type === 'code' && void (x.code = e.target.value), 'code')} />
          </Row>
          <Row label="Language">
            <Select value={el.language} options={CODE_LANGUAGES.map((l) => ({ value: l, label: l }))} onChange={(v) => upd((x) => x.type === 'code' && void (x.language = v))} />
          </Row>
          <Row label="Font size">
            <NumberInput value={el.fontSize} min={8} max={120} unit="px" onChange={(v) => upd((x) => x.type === 'code' && void (x.fontSize = v), 'fs')} />
          </Row>
          <Row label="Window title">
            <input className="input" value={el.title} onChange={(e) => upd((x) => x.type === 'code' && void (x.title = e.target.value), 'title')} />
          </Row>
          <Row label="Highlight">
            <input className="input" placeholder="e.g. 2, 4-5" value={el.highlightLines} onChange={(e) => upd((x) => x.type === 'code' && void (x.highlightLines = e.target.value), 'hl')} />
          </Row>
          <Row label="Options">
            <div style={{ display: 'grid', gap: 8 }}>
              <Toggle value={el.typewriter} onChange={(v) => upd((x) => x.type === 'code' && void (x.typewriter = v))} label="Typewriter (types during entrance)" />
              <Toggle value={el.lineNumbers} onChange={(v) => upd((x) => x.type === 'code' && void (x.lineNumbers = v))} label="Line numbers" />
              <Toggle value={el.chrome} onChange={(v) => upd((x) => x.type === 'code' && void (x.chrome = v))} label="Window frame" />
            </div>
          </Row>
        </Section>
      );
  }
}

function ChartSection({ el, upd, theme }: { el: ChartElement; upd: Upd; theme: Theme }) {
  const set = (fn: (c: Draft<ChartElement>) => void, merge?: string) => upd((x) => x.type === 'chart' && fn(x), merge);
  const pie = el.chart === 'pie' || el.chart === 'donut';
  const series = pie ? el.series.slice(0, 1) : el.series;
  return (
    <Section title="Chart">
      <Row label="Type">
        <Select<ChartElement['chart']>
          value={el.chart}
          onChange={(v) => set((c) => void (c.chart = v))}
          options={[
            { value: 'column', label: 'Columns' },
            { value: 'bar', label: 'Bars' },
            { value: 'line', label: 'Line' },
            { value: 'area', label: 'Area' },
            { value: 'pie', label: 'Pie' },
            { value: 'donut', label: 'Donut' },
          ]}
        />
      </Row>
      <table className="data-grid">
        <tbody>
          <tr>
            <td>
              <input value="Label" readOnly tabIndex={-1} />
            </td>
            {series.map((s, si) => (
              <td key={si}>
                <input value={s.name} onChange={(e) => set((c) => void (c.series[si].name = e.target.value), 'sname')} />
              </td>
            ))}
            <td className="del">
              {!pie && el.series.length < 5 && (
                <button className="icon-btn small" title="Add series" onClick={() => set((c) => void c.series.push({ name: `Series ${c.series.length + 1}`, values: c.labels.map(() => 10) }))}>
                  <Plus size={12} />
                </button>
              )}
            </td>
          </tr>
          {el.labels.map((label, li) => (
            <tr key={li}>
              <td>
                <input value={label} onChange={(e) => set((c) => void (c.labels[li] = e.target.value), 'label')} />
              </td>
              {series.map((s, si) => (
                <td key={si}>
                  <input
                    value={s.values[li] ?? ''}
                    inputMode="decimal"
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) set((c) => void (c.series[si].values[li] = v), 'value');
                    }}
                  />
                </td>
              ))}
              <td className="del">
                <button
                  className="icon-btn small"
                  title="Remove row"
                  onClick={() =>
                    set((c) => {
                      c.labels.splice(li, 1);
                      c.series.forEach((s) => s.values.splice(li, 1));
                    })
                  }
                >
                  <X size={12} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: 'flex', gap: 6, margin: '8px 0 12px' }}>
        <button
          className="btn small"
          onClick={() =>
            set((c) => {
              c.labels.push(`Item ${c.labels.length + 1}`);
              c.series.forEach((s) => s.values.push(Math.round(20 + Math.random() * 60)));
            })
          }
        >
          <Plus size={13} /> Row
        </button>
        {!pie && el.series.length > 1 && (
          <button className="btn small" onClick={() => set((c) => void c.series.pop())}>
            Remove last series
          </button>
        )}
      </div>
      <Row label="Show">
        <div style={{ display: 'grid', gap: 8 }}>
          <Toggle value={el.showLegend} onChange={(v) => set((c) => void (c.showLegend = v))} label="Legend" />
          <Toggle value={el.showValues} onChange={(v) => set((c) => void (c.showValues = v))} label="Values" />
          {!pie && <Toggle value={el.showGrid} onChange={(v) => set((c) => void (c.showGrid = v))} label="Grid lines" />}
        </div>
      </Row>
      <Row label="Value suffix">
        <input className="input" placeholder="e.g. % or k" value={el.valueSuffix} onChange={(e) => set((c) => void (c.valueSuffix = e.target.value), 'suffix')} />
      </Row>
      <Row label="Text size">
        <NumberInput value={el.fontSize} min={8} max={80} unit="px" onChange={(v) => set((c) => void (c.fontSize = v), 'fs')} />
      </Row>
      <Row label="Text color">
        <ColorInput theme={theme} value={el.textColor} onChange={(v) => set((c) => void (c.textColor = v))} />
      </Row>
      <div className="empty-note">Colors come from the theme. The chart draws itself during its entrance; set the speed on the Animate tab.</div>
    </Section>
  );
}

function TableSection({ el, upd, theme }: { el: TableElement; upd: Upd; theme: Theme }) {
  const set = (fn: (c: Draft<TableElement>) => void, merge?: string) => upd((x) => x.type === 'table' && fn(x), merge);
  const cols = Math.max(1, ...el.rows.map((r) => r.length));
  return (
    <Section title="Table">
      <div style={{ overflowX: 'auto' }}>
        <table className="data-grid" style={{ minWidth: cols * 70 }}>
          <tbody>
            {el.rows.map((row, ri) => (
              <tr key={ri}>
                {Array.from({ length: cols }, (_, ci) => (
                  <td key={ci}>
                    <input value={row[ci] ?? ''} onChange={(e) => set((t) => void (t.rows[ri][ci] = e.target.value), 'cell')} />
                  </td>
                ))}
                <td className="del">
                  <button className="icon-btn small" title="Remove row" onClick={() => set((t) => void t.rows.splice(ri, 1))}>
                    <X size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', gap: 6, margin: '8px 0 12px', flexWrap: 'wrap' }}>
        <button className="btn small" onClick={() => set((t) => void t.rows.push(Array.from({ length: cols }, () => '')))}>
          <Plus size={13} /> Row
        </button>
        <button className="btn small" onClick={() => set((t) => t.rows.forEach((r, i) => r.push(i === 0 ? 'New' : '')))}>
          <Plus size={13} /> Column
        </button>
        {cols > 1 && (
          <button className="btn small" onClick={() => set((t) => t.rows.forEach((r) => r.length >= cols && r.pop()))}>
            Remove last column
          </button>
        )}
      </div>
      <Row label="Options">
        <div style={{ display: 'grid', gap: 8 }}>
          <Toggle value={el.header} onChange={(v) => set((t) => void (t.header = v))} label="Header row" />
          <Toggle value={el.striped} onChange={(v) => set((t) => void (t.striped = v))} label="Striped rows" />
          <Toggle value={el.buildRows} onChange={(v) => set((t) => void (t.buildRows = v))} label="Rows build in one by one" />
        </div>
      </Row>
      <Row label="Text size">
        <NumberInput value={el.fontSize} min={8} max={80} unit="px" onChange={(v) => set((t) => void (t.fontSize = v), 'fs')} />
      </Row>
      <Row label="Text color">
        <ColorInput theme={theme} value={el.textColor} onChange={(v) => set((t) => void (t.textColor = v))} />
      </Row>
      <Row label="Header color">
        <ColorInput theme={theme} value={el.accent} onChange={(v) => set((t) => void (t.accent = v))} />
      </Row>
    </Section>
  );
}
