import type {
  Aspect,
  Background,
  ChartElement,
  CodeElement,
  ElementAnim,
  EnterEffect,
  ImageElement,
  ListElement,
  ShapeElement,
  ShapeKind,
  SlideElement,
  TableElement,
  TextElement,
  TextRole,
  TextStyle,
  Transition,
  VideoElement,
} from './types';
import { STAGE } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function uid(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return prefix + rand + Date.now().toString(36).slice(-4);
}

/** Text gets a little smaller on a vertical stage, which is narrower. */
export const textScale = (aspect: Aspect) => (aspect === '16:9' ? 1 : 0.82);

export function anim(effect: EnterEffect = 'rise', delay = 300, duration = 700): ElementAnim {
  return {
    in: { effect, delay, duration, easing: 'smooth' },
    out: { effect: 'none', duration: 400, lead: 0 },
    loop: 'none',
    sfx: 'none',
  };
}

const ROLE_STYLES: Record<TextRole, Omit<TextStyle, 'align' | 'vAlign'>> = {
  kicker: { font: 'body', size: 30, weight: 650, color: 'theme.accent', lineHeight: 1.2, letterSpacing: 0.18, italic: false, uppercase: true, effect: 'none' },
  title: { font: 'heading', size: 112, weight: 0, color: 'theme.text', lineHeight: 1.04, letterSpacing: 0, italic: false, uppercase: false, effect: 'theme' },
  subtitle: { font: 'body', size: 44, weight: 400, color: 'theme.muted', lineHeight: 1.3, letterSpacing: 0, italic: false, uppercase: false, effect: 'none' },
  body: { font: 'body', size: 38, weight: 400, color: 'theme.text', lineHeight: 1.45, letterSpacing: 0, italic: false, uppercase: false, effect: 'none' },
  caption: { font: 'body', size: 28, weight: 500, color: 'theme.muted', lineHeight: 1.3, letterSpacing: 0.02, italic: false, uppercase: false, effect: 'none' },
  stat: { font: 'heading', size: 230, weight: 0, color: 'theme.accent', lineHeight: 1, letterSpacing: 0, italic: false, uppercase: false, effect: 'none' },
  quote: { font: 'heading', size: 76, weight: 0, color: 'theme.text', lineHeight: 1.2, letterSpacing: 0, italic: false, uppercase: false, effect: 'none' },
};

/** weight 0 means "use the theme's heading weight". */
export function textStyle(role: TextRole, k = 1, align: TextStyle['align'] = 'left', vAlign: TextStyle['vAlign'] = 'top'): TextStyle {
  const s = ROLE_STYLES[role];
  return { ...s, size: Math.round(s.size * k), align, vAlign };
}

const base = (r: Rect) => ({ id: uid('e'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), rotation: 0, opacity: 1 });

export function makeText(role: TextRole, text: string, r: Rect, k = 1, over: Partial<TextElement> = {}): TextElement {
  return { ...base(r), type: 'text', role, text, style: textStyle(role, k), anim: anim('rise', 300), ...over };
}

export function makeImage(r: Rect, over: Partial<ImageElement> = {}): ImageElement {
  return {
    ...base(r),
    type: 'image',
    assetId: null,
    fit: 'cover',
    motion: 'zoomIn',
    motionAmount: 0.12,
    radius: 0,
    shadow: false,
    border: false,
    anim: anim('fade', 0, 900),
    ...over,
  };
}

export function makeVideo(r: Rect, over: Partial<VideoElement> = {}): VideoElement {
  return {
    ...base(r),
    type: 'video',
    assetId: null,
    fit: 'cover',
    muted: true,
    volume: 1,
    trimStart: 0,
    loop: true,
    radius: 0,
    shadow: false,
    anim: anim('fade', 0, 600),
    ...over,
  };
}

export function makeShape(shape: ShapeKind, r: Rect, over: Partial<ShapeElement> = {}): ShapeElement {
  return {
    ...base(r),
    type: 'shape',
    shape,
    fill: shape === 'line' || shape === 'ring' ? 'transparent' : 'theme.accent',
    fill2: '',
    stroke: shape === 'line' || shape === 'arrow' || shape === 'ring' ? 'theme.accent' : 'transparent',
    strokeWidth: shape === 'line' || shape === 'arrow' || shape === 'ring' ? 8 : 0,
    radius: shape === 'rect' ? 24 : 0,
    shadow: false,
    anim: anim('pop', 200, 600),
    ...over,
  };
}

export function makeChart(r: Rect, k = 1, over: Partial<ChartElement> = {}): ChartElement {
  return {
    ...base(r),
    type: 'chart',
    chart: 'column',
    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
    series: [
      { name: '2025', values: [32, 45, 51, 64] },
      { name: '2026', values: [41, 58, 72, 93] },
    ],
    showLegend: true,
    showValues: true,
    showGrid: true,
    textColor: 'theme.muted',
    fontSize: Math.round(26 * k),
    valueSuffix: '',
    anim: anim('fade', 400, 1400),
    ...over,
  };
}

export function makeTable(r: Rect, k = 1, over: Partial<TableElement> = {}): TableElement {
  return {
    ...base(r),
    type: 'table',
    rows: [
      ['Plan', 'Users', 'Price', 'Support'],
      ['Starter', '1', '$9', 'Email'],
      ['Team', '10', '$49', 'Priority'],
      ['Business', 'Unlimited', '$199', '24/7 phone'],
    ],
    header: true,
    striped: true,
    fontSize: Math.round(32 * k),
    textColor: 'theme.text',
    accent: 'theme.accent',
    buildRows: true,
    anim: anim('rise', 400, 500),
    ...over,
  };
}

export function makeCode(r: Rect, k = 1, over: Partial<CodeElement> = {}): CodeElement {
  return {
    ...base(r),
    type: 'code',
    code: `// Fetch a user and greet them
async function greet(id: string) {
  const user = await api.users.get(id);
  return \`Hello, \${user.name}!\`;
}`,
    language: 'typescript',
    fontSize: Math.round(30 * k),
    lineNumbers: true,
    typewriter: false,
    title: 'greet.ts',
    chrome: true,
    highlightLines: '',
    anim: anim('rise', 300, 700),
    ...over,
  };
}

export function makeList(r: Rect, items: string[], k = 1, over: Partial<ListElement> = {}): ListElement {
  return {
    ...base(r),
    type: 'list',
    items: items.map((text) => ({ text, level: 0 })),
    bullet: 'disc',
    style: textStyle('body', k),
    bulletColor: 'theme.accent',
    stagger: 250,
    gap: 0.6,
    anim: anim('slideRight', 600, 600),
    ...over,
  };
}

export function defaultBackground(): Background {
  return { kind: 'theme', color: 'theme.bg', color2: 'theme.bg2', angle: 135, assetId: null, dim: 0.4, motion: 'theme', blur: 0 };
}

export function defaultTransition(): Transition {
  return { type: 'theme', duration: 800, sfx: 'auto' };
}

/** A new element dropped onto the canvas from the toolbar, centered on the stage. */
export function makeFreeElement(type: SlideElement['type'], aspect: Aspect, extra?: { shape?: ShapeKind }): SlideElement {
  const { w: W, h: H } = STAGE[aspect];
  const k = textScale(aspect);
  const center = (w: number, h: number): Rect => ({ x: (W - w) / 2, y: (H - h) / 2, w, h });
  switch (type) {
    case 'text':
      return makeText('body', 'Double-click to edit text', center(W * 0.6, 120), k, { style: textStyle('body', k, 'center', 'middle') });
    case 'image':
      return makeImage(center(W * 0.45, H * 0.45), { motion: 'none' });
    case 'video':
      return makeVideo(center(W * 0.5, (W * 0.5 * 9) / 16));
    case 'shape': {
      const shape = extra?.shape ?? 'rect';
      const s = Math.min(W, H) * 0.3;
      if (shape === 'line' || shape === 'arrow') return makeShape(shape, center(W * 0.35, 40));
      return makeShape(shape, center(shape === 'rect' ? s * 1.4 : s, s));
    }
    case 'chart':
      return makeChart(center(W * 0.6, H * 0.55), k);
    case 'table':
      return makeTable(center(W * 0.7, H * 0.45), k);
    case 'code':
      return makeCode(center(W * 0.62, H * 0.42), k);
    case 'list':
      return makeList(center(W * 0.5, H * 0.4), ['First point', 'Second point', 'Third point'], k);
  }
}

export const ELEMENT_LABELS: Record<SlideElement['type'], string> = {
  text: 'Text',
  image: 'Image',
  video: 'Video',
  shape: 'Shape',
  chart: 'Chart',
  table: 'Table',
  code: 'Code',
  list: 'List',
};

export function elementLabel(el: SlideElement): string {
  if (el.name) return el.name;
  if (el.type === 'text') return el.text.split('\n')[0].slice(0, 28) || 'Text';
  if (el.type === 'shape') return el.shape[0].toUpperCase() + el.shape.slice(1);
  if (el.type === 'list') return el.items[0]?.text.slice(0, 24) || 'List';
  return ELEMENT_LABELS[el.type];
}
