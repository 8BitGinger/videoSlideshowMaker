import { anim, makeShape, uid } from './elements';
import { createSlide, reflowSlide } from './layouts';
import { DEFAULT_VOICE } from './voices';
import type { Aspect, Project, SlideElement, TextElement, VoiceSettings } from './types';
import { STAGE } from './types';

export function emptyProject(aspect: Aspect = '16:9', themeId = 'neon'): Project {
  return {
    format: 'slideforge',
    version: 1,
    id: uid('p'),
    name: 'Untitled deck',
    aspect,
    themeId,
    brand: {},
    slides: [createSlide('title', aspect)],
    assets: {},
    music: null,
    sfxVolume: 1,
    voice: defaultVoice(),
  };
}

export const defaultVoice = (): VoiceSettings => ({ voice: DEFAULT_VOICE, speed: 1, duck: 0.3, fitSlides: true });

function setText(els: SlideElement[], slot: string, text: string) {
  const el = els.find((e) => e.slot === slot) as TextElement | undefined;
  if (el && el.type === 'text') el.text = text;
}

/** A short showcase deck that uses no media files, shown on first launch. */
export function sampleProject(aspect: Aspect = '16:9'): Project {
  const p = emptyProject(aspect, 'neon');
  p.name = 'SlideForge tour';
  const { w: W, h: H } = STAGE[aspect];

  const title = createSlide('title', aspect);
  setText(title.elements, 'kicker', 'Welcome to SlideForge');
  setText(title.elements, 'title', 'Make slides that move');
  setText(title.elements, 'subtitle', 'Edit this deck, or start fresh from File ▸ New');
  title.elements.find((e) => e.slot === 'title')!.anim.sfx = 'boom';
  const orb = makeShape('ellipse', { x: W * 0.78, y: H * 0.08, w: 220, h: 220 }, { fill: 'theme.accent2', fill2: 'theme.accent', opacity: 0.85, anim: { ...anim('pop', 1100, 700), loop: 'float' } });
  const ring = makeShape('ring', { x: W * 0.06, y: H * 0.66, w: 160, h: 160 }, { stroke: 'theme.accent3', strokeWidth: 10, anim: { ...anim('zoomIn', 1300, 800), loop: 'spin' } });
  title.elements.push(orb, ring);

  const bullets = createSlide('bullets', aspect);
  setText(bullets.elements, 'title', 'Everything is animated');
  const list = bullets.elements.find((e) => e.type === 'list');
  if (list && list.type === 'list') {
    list.items = [
      { text: 'Pick a layout, then drag anything anywhere', level: 0 },
      { text: 'Give each element an entrance, exit and loop', level: 0 },
      { text: 'Tune timing on the timeline below the canvas', level: 0 },
      { text: 'Preview with sound, then export to MP4', level: 0 },
    ];
    list.anim.sfx = 'blip';
  }

  const stats = createSlide('stats3', aspect);
  setText(stats.elements, 'title', 'Built for speed');
  setText(stats.elements, 'stat1', '16');
  setText(stats.elements, 'label1', 'ready-made layouts');
  setText(stats.elements, 'stat2', '9');
  setText(stats.elements, 'label2', 'one-click themes');
  setText(stats.elements, 'stat3', '12');
  setText(stats.elements, 'label3', 'slide transitions');
  stats.transition = { type: 'pushLeft', duration: 800, sfx: 'auto' };

  const chart = createSlide('chart', aspect);
  setText(chart.elements, 'title', 'Charts draw themselves');
  chart.transition = { type: 'circle', duration: 900, sfx: 'auto' };

  const code = createSlide('code', aspect);
  setText(code.elements, 'title', 'Code that types itself');
  setText(code.elements, 'body', 'Turn on Typewriter for any code block to reveal it character by character.');
  const codeEl = code.elements.find((e) => e.type === 'code');
  if (codeEl && codeEl.type === 'code') {
    codeEl.typewriter = true;
    codeEl.anim.in.duration = 2600;
    codeEl.anim.sfx = 'tick';
  }

  const quote = createSlide('quote', aspect);
  quote.transition = { type: 'blur', duration: 900, sfx: 'auto' };

  const closing = createSlide('closing', aspect);
  setText(closing.elements, 'title', 'Now make it yours');
  setText(closing.elements, 'subtitle', 'Try a new theme from the toolbar, it changes everything at once.');
  setText(closing.elements, 'caption', 'Press F5 to preview this deck');
  closing.elements.find((e) => e.slot === 'title')!.anim.sfx = 'chime';
  closing.transition = { type: 'zoom', duration: 900, sfx: 'auto' };

  p.slides = [title, bullets, stats, chart, code, quote, closing];
  return p;
}

/** Change a project's aspect ratio, re-flowing every slide. */
export function withAspect(p: Project, aspect: Aspect): Project {
  if (p.aspect === aspect) return p;
  return { ...p, aspect, slides: p.slides.map((s) => reflowSlide(s, p.aspect, aspect)) };
}

/** Bring an older or partial project file up to the current shape. */
export function normalizeProject(raw: Partial<Project>): Project {
  const base = emptyProject(raw.aspect ?? '16:9', raw.themeId ?? 'neon');
  return {
    ...base,
    ...raw,
    format: 'slideforge',
    version: 1,
    brand: raw.brand ?? {},
    assets: raw.assets ?? {},
    music: raw.music ?? null,
    sfxVolume: raw.sfxVolume ?? 1,
    voice: { ...defaultVoice(), ...raw.voice },
    slides: raw.slides?.length ? raw.slides : base.slides,
  };
}
