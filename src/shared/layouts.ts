// Slide layouts. Each layout is a set of named slots with a rectangle for the
// landscape (16:9) and the vertical (9:16) stage. Elements remember their slot,
// so switching layouts or aspect ratios moves content instead of losing it.
import {
  anim,
  defaultBackground,
  defaultTransition,
  makeChart,
  makeCode,
  makeImage,
  makeList,
  makeShape,
  makeTable,
  makeText,
  makeVideo,
  textScale,
  textStyle,
  uid,
  type Rect,
} from './elements';
import type { Aspect, Slide, SlideElement, TextStyle } from './types';
import { STAGE } from './types';

type Frac = [number, number, number, number];
type Factory = (r: Rect, k: number) => SlideElement;

interface SlotDef {
  slot: string;
  land: Frac;
  port: Frac;
  create: Factory;
}

export interface LayoutDef {
  id: string;
  name: string;
  duration: number;
  slots: SlotDef[];
}

const S = (slot: string, land: Frac, port: Frac, create: Factory): SlotDef => ({ slot, land, port, create });

const align = (a: TextStyle['align'], v: TextStyle['vAlign'] = 'top') => ({ align: a, vAlign: v });

const title = (text: string, a: TextStyle['align'] = 'left', v: TextStyle['vAlign'] = 'bottom', size = 1): Factory => (r, k) =>
  makeText('title', text, r, k, { style: { ...textStyle('title', k * size), ...align(a, v) } });

const text = (role: 'kicker' | 'subtitle' | 'body' | 'caption' | 'stat' | 'quote', value: string, a: TextStyle['align'] = 'left', v: TextStyle['vAlign'] = 'top', size = 1, delay?: number): Factory => (r, k) =>
  makeText(role, value, r, k, {
    style: { ...textStyle(role, k * size), ...align(a, v) },
    ...(delay !== undefined ? { anim: anim(role === 'stat' ? 'pop' : 'rise', delay) } : {}),
  });

const image = (radius = 24, motion: 'zoomIn' | 'none' = 'zoomIn'): Factory => (r) => makeImage(r, { radius, motion, shadow: radius > 0 });

export const LAYOUTS: LayoutDef[] = [
  {
    id: 'title',
    name: 'Title',
    duration: 4500,
    slots: [
      S('kicker', [0.1, 0.28, 0.8, 0.06], [0.08, 0.31, 0.84, 0.035], text('kicker', 'Introducing', 'center', 'bottom')),
      S('title', [0.08, 0.35, 0.84, 0.26], [0.08, 0.36, 0.84, 0.2], title('Your big idea, beautifully told', 'center', 'middle')),
      S('subtitle', [0.15, 0.63, 0.7, 0.12], [0.1, 0.58, 0.8, 0.09], text('subtitle', 'A short line that sets the scene', 'center')),
      S('bar', [0.46, 0.8, 0.08, 0.008], [0.42, 0.7, 0.16, 0.005], (r) => makeShape('rect', r, { radius: 8, fill: 'theme.accent', fill2: 'theme.accent2', anim: anim('wipe', 900, 700) })),
    ],
  },
  {
    id: 'section',
    name: 'Section',
    duration: 3500,
    slots: [
      S('number', [0.07, 0.16, 0.4, 0.34], [0.08, 0.24, 0.6, 0.16], text('stat', '01', 'left', 'bottom', 1.1, 200)),
      S('title', [0.07, 0.52, 0.8, 0.2], [0.08, 0.42, 0.84, 0.18], title('Section title', 'left', 'top')),
      S('subtitle', [0.07, 0.72, 0.6, 0.12], [0.08, 0.61, 0.84, 0.1], text('subtitle', 'What this part covers')),
    ],
  },
  {
    id: 'bullets',
    name: 'Title + bullets',
    duration: 6000,
    slots: [
      S('title', [0.07, 0.08, 0.86, 0.18], [0.08, 0.08, 0.84, 0.16], title('Key points')),
      S('list', [0.07, 0.32, 0.84, 0.6], [0.08, 0.28, 0.84, 0.62], (r, k) =>
        makeList(r, ['Lead with the most important point', 'Keep each bullet short and scannable', 'Back it up with one strong example', 'End with a clear next step'], k)),
    ],
  },
  {
    id: 'textBlock',
    name: 'Title + text',
    duration: 6000,
    slots: [
      S('title', [0.07, 0.1, 0.86, 0.18], [0.08, 0.1, 0.84, 0.16], title('Say it simply')),
      S('body', [0.07, 0.34, 0.74, 0.55], [0.08, 0.3, 0.84, 0.55], (r, k) =>
        makeText('body', 'A short paragraph works best: one idea, explained in two or three sentences.', r, k, {
          style: { ...textStyle('body', k * 1.25), lineHeight: 1.5 },
          anim: anim('fade', 600, 900),
        })),
    ],
  },
  {
    id: 'imageRight',
    name: 'Text + image',
    duration: 6000,
    slots: [
      S('title', [0.07, 0.14, 0.4, 0.3], [0.08, 0.52, 0.84, 0.15], title('A headline that earns attention')),
      S('body', [0.07, 0.47, 0.39, 0.4], [0.08, 0.69, 0.84, 0.22], text('body', 'Two or three sentences that explain the idea. Drop an image on the right to complete the slide.', 'left', 'top', 1, 600)),
      S('image', [0.52, 0.08, 0.41, 0.84], [0.08, 0.06, 0.84, 0.43], image()),
    ],
  },
  {
    id: 'imageLeft',
    name: 'Image + text',
    duration: 6000,
    slots: [
      S('image', [0.07, 0.08, 0.41, 0.84], [0.08, 0.06, 0.84, 0.43], image()),
      S('title', [0.53, 0.14, 0.4, 0.3], [0.08, 0.52, 0.84, 0.15], title('A headline that earns attention')),
      S('body', [0.53, 0.47, 0.4, 0.4], [0.08, 0.69, 0.84, 0.22], text('body', 'Two or three sentences that explain the idea. Drop an image on the left to complete the slide.', 'left', 'top', 1, 600)),
    ],
  },
  {
    id: 'fullImage',
    name: 'Full-bleed photo',
    duration: 5000,
    slots: [
      S('image', [0, 0, 1, 1], [0, 0, 1, 1], image(0)),
      S('scrim', [0, 0.4, 1, 0.6], [0, 0.45, 1, 0.55], (r) =>
        makeShape('rect', r, { radius: 0, fill: 'rgba(0,0,0,0)', fill2: 'rgba(0,0,0,0.78)', anim: anim('fade', 0, 900), name: 'Shade' })),
      S('title', [0.07, 0.62, 0.8, 0.2], [0.08, 0.68, 0.84, 0.14], (r, k) =>
        makeText('title', 'Moments worth sharing', r, k, { style: { ...textStyle('title', k), color: '#ffffff', vAlign: 'bottom', effect: 'shadow' }, anim: anim('rise', 500) })),
      S('caption', [0.07, 0.83, 0.7, 0.08], [0.08, 0.83, 0.84, 0.06], (r, k) =>
        makeText('caption', 'Add a caption', r, k, { style: { ...textStyle('caption', k), color: 'rgba(255,255,255,0.8)' }, anim: anim('rise', 800) })),
    ],
  },
  {
    id: 'twoColumn',
    name: 'Two columns',
    duration: 6500,
    slots: [
      S('title', [0.07, 0.08, 0.86, 0.17], [0.08, 0.07, 0.84, 0.14], title('Compare two ideas')),
      S('head1', [0.07, 0.32, 0.4, 0.08], [0.08, 0.26, 0.84, 0.05], (r, k) =>
        makeText('subtitle', 'Before', r, k, { style: { ...textStyle('subtitle', k), color: 'theme.accent', weight: 650 }, anim: anim('rise', 500) })),
      S('body1', [0.07, 0.41, 0.4, 0.48], [0.08, 0.32, 0.84, 0.22], text('body', 'Describe the first option, the old way, or the problem.', 'left', 'top', 1, 700)),
      S('head2', [0.53, 0.32, 0.4, 0.08], [0.08, 0.58, 0.84, 0.05], (r, k) =>
        makeText('subtitle', 'After', r, k, { style: { ...textStyle('subtitle', k), color: 'theme.accent2', weight: 650 }, anim: anim('rise', 900) })),
      S('body2', [0.53, 0.41, 0.4, 0.48], [0.08, 0.64, 0.84, 0.22], text('body', 'Describe the second option, the new way, or the solution.', 'left', 'top', 1, 1100)),
    ],
  },
  {
    id: 'quote',
    name: 'Quote',
    duration: 5500,
    slots: [
      S('mark', [0.08, 0.08, 0.2, 0.28], [0.08, 0.16, 0.3, 0.14], (r, k) =>
        makeText('stat', '“', r, k, { style: { ...textStyle('stat', k * 1.6), lineHeight: 1 }, anim: anim('pop', 100) })),
      S('quote', [0.1, 0.3, 0.8, 0.4], [0.08, 0.3, 0.84, 0.36], (r, k) =>
        makeText('quote', 'Design is not just what it looks like. Design is how it works.', r, k, { style: { ...textStyle('quote', k), vAlign: 'middle' }, anim: anim('blur', 300, 1000) })),
      S('author', [0.1, 0.74, 0.8, 0.08], [0.08, 0.68, 0.84, 0.06], text('caption', '— Steve Jobs', 'left', 'top', 1.2, 1200)),
    ],
  },
  {
    id: 'stat',
    name: 'Big number',
    duration: 4500,
    slots: [
      S('stat', [0.07, 0.16, 0.86, 0.4], [0.08, 0.26, 0.84, 0.22], text('stat', '87%', 'center', 'bottom', 1.3, 200)),
      S('label', [0.15, 0.58, 0.7, 0.1], [0.1, 0.5, 0.8, 0.08], (r, k) =>
        makeText('subtitle', 'of customers would recommend us', r, k, { style: { ...textStyle('subtitle', k * 1.15), color: 'theme.text', align: 'center' }, anim: anim('rise', 700) })),
      S('caption', [0.2, 0.7, 0.6, 0.08], [0.12, 0.6, 0.76, 0.06], text('caption', 'Survey of 2,400 customers, 2026', 'center', 'top', 1, 1000)),
    ],
  },
  {
    id: 'stats3',
    name: 'Three stats',
    duration: 6000,
    slots: [
      S('title', [0.07, 0.08, 0.86, 0.17], [0.08, 0.07, 0.84, 0.13], title('By the numbers')),
      ...[0, 1, 2].flatMap((i) => [
        S(`stat${i + 1}`, [0.07 + i * 0.3, 0.36, 0.26, 0.24], [0.08, 0.24 + i * 0.24, 0.84, 0.12], text('stat', ['3×', '42k', '24/7'][i], 'left', 'bottom', 0.6, 400 + i * 300)),
        S(`label${i + 1}`, [0.07 + i * 0.3, 0.61, 0.26, 0.2], [0.08, 0.36 + i * 0.24, 0.84, 0.08], text('body', ['faster than before', 'active users', 'always-on support'][i], 'left', 'top', 1, 600 + i * 300)),
      ]),
    ],
  },
  {
    id: 'chart',
    name: 'Chart',
    duration: 6500,
    slots: [
      S('title', [0.07, 0.07, 0.86, 0.16], [0.08, 0.08, 0.84, 0.14], title('Growth this year')),
      S('chart', [0.07, 0.27, 0.86, 0.66], [0.08, 0.26, 0.84, 0.5], (r, k) => makeChart(r, k)),
    ],
  },
  {
    id: 'code',
    name: 'Code',
    duration: 7000,
    slots: [
      S('title', [0.07, 0.1, 0.34, 0.32], [0.08, 0.07, 0.84, 0.13], title('How it works')),
      S('body', [0.07, 0.45, 0.32, 0.4], [0.08, 0.7, 0.84, 0.2], text('body', 'Walk through the important lines and why they matter.', 'left', 'top', 1, 600)),
      S('code', [0.43, 0.14, 0.5, 0.72], [0.08, 0.23, 0.84, 0.44], (r, k) => makeCode(r, k)),
    ],
  },
  {
    id: 'table',
    name: 'Table',
    duration: 6500,
    slots: [
      S('title', [0.07, 0.08, 0.86, 0.17], [0.08, 0.08, 0.84, 0.14], title('Compare the plans')),
      S('table', [0.07, 0.3, 0.86, 0.58], [0.08, 0.27, 0.84, 0.45], (r, k) => makeTable(r, k)),
    ],
  },
  {
    id: 'video',
    name: 'Video',
    duration: 8000,
    slots: [
      S('title', [0.07, 0.06, 0.86, 0.14], [0.08, 0.1, 0.84, 0.14], title('Watch it in action', 'center')),
      S('video', [0.14, 0.24, 0.72, 0.7], [0.08, 0.28, 0.84, 0.48], (r) => makeVideo(r, { radius: 24, shadow: true })),
    ],
  },
  {
    id: 'gallery',
    name: 'Gallery',
    duration: 6000,
    slots: [
      S('title', [0.07, 0.07, 0.86, 0.15], [0.08, 0.06, 0.84, 0.12], title('Highlights')),
      ...[0, 1, 2].map((i) =>
        S(`image${i + 1}`, [0.07 + i * 0.295, 0.27, 0.27, 0.64], [0.08, 0.2 + i * 0.26, 0.84, 0.24], (r) =>
          makeImage(r, { radius: 20, shadow: true, motion: 'zoomIn', anim: anim('rise', 300 + i * 250, 700) }))),
    ],
  },
  {
    id: 'closing',
    name: 'Closing',
    duration: 4500,
    slots: [
      S('title', [0.08, 0.3, 0.84, 0.26], [0.08, 0.34, 0.84, 0.18], title('Thank you', 'center', 'middle', 1.2)),
      S('subtitle', [0.15, 0.58, 0.7, 0.1], [0.1, 0.54, 0.8, 0.08], text('subtitle', 'Questions? Let’s talk.', 'center')),
      S('caption', [0.2, 0.72, 0.6, 0.07], [0.1, 0.64, 0.8, 0.05], text('caption', 'hello@example.com', 'center', 'top', 1.1, 1000)),
    ],
  },
  { id: 'blank', name: 'Blank canvas', duration: 5000, slots: [] },
];

export const getLayout = (id: string) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[LAYOUTS.length - 1];

function slotRect(def: SlotDef, aspect: Aspect): Rect {
  const { w: W, h: H } = STAGE[aspect];
  const [x, y, w, h] = aspect === '16:9' ? def.land : def.port;
  return { x: x * W, y: y * H, w: w * W, h: h * H };
}

export function createSlide(layoutId: string, aspect: Aspect): Slide {
  const layout = getLayout(layoutId);
  const k = textScale(aspect);
  const elements = layout.slots.map((def) => ({ ...def.create(slotRect(def, aspect), k), slot: def.slot }));
  return {
    id: uid('s'),
    layout: layout.id,
    duration: layout.duration,
    background: defaultBackground(),
    transition: defaultTransition(),
    elements,
    notes: '',
  };
}

const isEmptyMedia = (el: SlideElement) => (el.type === 'image' || el.type === 'video') && !el.assetId;

/**
 * Switch a slide to another layout. Elements are matched to the new slots by
 * slot name, then by type; content is kept. Unmatched content becomes free
 * elements, and empty media placeholders are dropped.
 */
export function applyLayout(slide: Slide, layoutId: string, aspect: Aspect): Slide {
  const layout = getLayout(layoutId);
  const k = textScale(aspect);
  const pool = [...slide.elements];
  const placed: SlideElement[] = [];

  for (const def of layout.slots) {
    const fresh = def.create(slotRect(def, aspect), k);
    let idx = pool.findIndex((el) => el.slot === def.slot && el.type === fresh.type);
    if (idx < 0) idx = pool.findIndex((el) => el.slot && el.type === fresh.type && !layout.slots.some((s) => s.slot === el.slot));
    if (idx >= 0) {
      const [el] = pool.splice(idx, 1);
      const r = slotRect(def, aspect);
      placed.push({ ...el, slot: def.slot, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), rotation: 0 });
    } else {
      placed.push({ ...fresh, slot: def.slot });
    }
  }

  const leftovers = pool.filter((el) => !(el.slot && isEmptyMedia(el))).map((el) => ({ ...el, slot: undefined }));
  return { ...slide, layout: layout.id, elements: [...placed, ...leftovers] };
}

/** Re-flow a slide for a different aspect ratio. */
export function reflowSlide(slide: Slide, from: Aspect, to: Aspect): Slide {
  if (from === to) return slide;
  const a = STAGE[from];
  const b = STAGE[to];
  const sx = b.w / a.w;
  const sy = b.h / a.h;
  const fontK = textScale(to) / textScale(from);
  const layout = getLayout(slide.layout);
  const scaled = slide.elements.map((el): SlideElement => {
    const def = el.slot ? layout.slots.find((s) => s.slot === el.slot) : undefined;
    const r = def ? slotRect(def, to) : null;
    let next: SlideElement;
    if (r) {
      next = { ...el, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
    } else {
      // Free element: keep its relative center, fit its size inside the new stage.
      const s = Math.min(sx, sy) * 1.0;
      const w = Math.min(el.w * s, b.w);
      const h = Math.min(el.h * s, b.h);
      const cx = (el.x + el.w / 2) * sx;
      const cy = (el.y + el.h / 2) * sy;
      next = { ...el, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w: Math.round(w), h: Math.round(h) };
    }
    if (next.type === 'text') next = { ...next, style: { ...next.style, size: Math.round(next.style.size * fontK) } };
    if (next.type === 'list') next = { ...next, style: { ...next.style, size: Math.round(next.style.size * fontK) } };
    if (next.type === 'code' || next.type === 'table' || next.type === 'chart') next = { ...next, fontSize: Math.round(next.fontSize * fontK) };
    return next;
  });
  return { ...slide, elements: scaled };
}
