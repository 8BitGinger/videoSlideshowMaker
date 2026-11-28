// Ready-made decks shown on the Welcome screen.
import { anim, makeShape, makeText, textScale, textStyle, type Rect } from './elements';
import { createSlide } from './layouts';
import { emptyProject, sampleProject } from './project';
import type { Aspect, ListElement, Project, ShapeElement, Slide, SlideElement, TextElement } from './types';
import { STAGE } from './types';

export interface TemplateInfo {
  id: string;
  name: string;
  description: string;
  aspect: Aspect;
  build: () => Project;
}

// ── helpers ────────────────────────────────────────────────────────────────

function text(slide: Slide, slot: string, value: string) {
  const el = slide.elements.find((e) => e.slot === slot) as TextElement | undefined;
  if (el?.type === 'text') el.text = value;
}

function bullets(slide: Slide, items: string[]) {
  const list = slide.elements.find((e) => e.type === 'list') as ListElement | undefined;
  if (list) list.items = items.map((t) => ({ text: t, level: 0 }));
}

function drop(slide: Slide, ...slots: string[]) {
  slide.elements = slide.elements.filter((e) => !e.slot || !slots.includes(e.slot));
}

type Region = 'topbar' | 'toolbar' | 'strip' | 'canvas' | 'inspector' | 'timeline';

/**
 * A miniature of the SlideForge window with one area glowing, so people can
 * see where to click. Built from shapes, so it follows the theme.
 */
function appMap(r: Rect, highlight: Region | Region[] | null, startDelay = 400, labels = false): SlideElement[] {
  const on = new Set(Array.isArray(highlight) ? highlight : highlight ? [highlight] : []);
  const { x, y, w, h } = r;
  const top = h * 0.08;
  const timeline = h * 0.22;
  const left = w * 0.15;
  const right = w * 0.2;
  const gap = Math.max(4, w * 0.008);
  const regions: { id: Region; rect: Rect; label: string }[] = [
    { id: 'topbar', rect: { x, y, w, h: top }, label: 'Top bar' },
    { id: 'strip', rect: { x, y: y + top + gap, w: left, h: h - top - gap }, label: 'Slides' },
    { id: 'inspector', rect: { x: x + w - right, y: y + top + gap, w: right, h: h - top - gap }, label: 'Settings' },
    { id: 'timeline', rect: { x: x + left + gap, y: y + h - timeline, w: w - left - right - gap * 2, h: timeline }, label: 'Timeline' },
    {
      id: 'canvas',
      rect: { x: x + left + gap, y: y + top + gap, w: w - left - right - gap * 2, h: h - top - timeline - gap * 2 },
      label: 'Canvas',
    },
  ];
  const els: SlideElement[] = [];
  const base = anim('fade', startDelay, 500);
  els.push(makeShape('rect', { x: x - gap, y: y - gap, w: w + gap * 2, h: h + gap * 2 }, { radius: 18, fill: 'theme.surface', stroke: 'theme.muted', strokeWidth: 2, opacity: 1, anim: base, name: 'Window' }));
  regions.forEach((reg, i) => {
    const lit = on.has(reg.id);
    els.push(
      makeShape('rect', reg.rect, {
        radius: 10,
        fill: lit ? 'theme.accent' : 'theme.muted',
        opacity: lit ? 1 : 0.18,
        anim: lit ? { ...anim('pop', startDelay + 500, 600), loop: 'pulse' } : anim('fade', startDelay + 100 + i * 60, 400),
        name: reg.label,
      })
    );
    if (labels || lit) {
      els.push(
        makeText('caption', reg.label, { x: reg.rect.x, y: reg.rect.y + reg.rect.h / 2 - 20, w: reg.rect.w, h: 40 }, 1, {
          style: { ...textStyle('caption', 0.8, 'center', 'middle'), color: lit ? '#ffffff' : 'theme.text', weight: 700 },
          anim: anim('fade', startDelay + 700, 400),
        })
      );
    }
  });
  // A little slide inside the canvas.
  const c = regions.find((q) => q.id === 'canvas')!.rect;
  const sw = c.w * 0.62;
  const sh = sw * 0.5625;
  if (!on.has('canvas'))
    els.push(makeShape('rect', { x: c.x + (c.w - sw) / 2, y: c.y + (c.h - sh) / 2, w: sw, h: sh }, { radius: 6, fill: 'theme.accent2', opacity: 0.45, anim: anim('fade', startDelay + 300, 400), name: 'Mini slide' }));
  // The toolbar pill sits at the top of the canvas.
  if (on.has('toolbar'))
    els.push(makeShape('rect', { x: c.x + c.w * 0.2, y: c.y + gap, w: c.w * 0.6, h: c.h * 0.14 }, { radius: 8, fill: 'theme.accent3', anim: { ...anim('pop', startDelay + 600, 600), loop: 'pulse' }, name: 'Toolbar' }));
  return els;
}

/**
 * "Step" slide: title + numbered steps, with the app map beside them.
 * region: the area to light up; null shows the map unlit; undefined shows no map.
 */
function stepSlide(aspect: Aspect, kicker: string, title: string, steps: string[], region: Region | Region[] | null | undefined, script: string): Slide {
  const { w: W, h: H } = STAGE[aspect];
  const k = textScale(aspect);
  const s = createSlide('bullets', aspect);
  text(s, 'title', title);
  bullets(s, steps);
  const titleEl = s.elements.find((e) => e.slot === 'title')!;
  const list = s.elements.find((e) => e.type === 'list') as ListElement;
  list.bullet = 'number';
  list.stagger = 450;
  list.style.size = Math.round(36 * k);
  list.anim.in.delay = 900;
  const kick = makeText('kicker', kicker, { x: titleEl.x, y: titleEl.y - 10, w: titleEl.w, h: 50 }, k, { anim: anim('fade', 100, 500) });
  if (titleEl.type === 'text') titleEl.style.size = Math.round(92 * k);
  if (aspect === '16:9') {
    titleEl.w = W * 0.46;
    titleEl.h = H * 0.22;
    titleEl.y = H * 0.12;
    kick.y = H * 0.06;
    list.x = W * 0.07;
    list.y = H * 0.37;
    list.w = W * 0.42;
    list.h = H * 0.58;
    list.style.vAlign = 'top';
    if (region !== undefined) s.elements.push(...appMap({ x: W * 0.53, y: H * 0.2, w: W * 0.41, h: H * 0.6 }, region, 500));
  } else {
    kick.y = H * 0.055;
    list.y = region === undefined ? H * 0.28 : H * 0.48;
    list.h = region === undefined ? H * 0.64 : H * 0.44;
    if (region !== undefined) s.elements.push(...appMap({ x: W * 0.1, y: H * 0.23, w: W * 0.8, h: H * 0.22 }, region, 500));
  }
  s.elements.push(kick);
  s.notes = script;
  s.duration = 3500 + steps.length * 2200;
  return s;
}

// ── tutorial ───────────────────────────────────────────────────────────────

export function tutorialProject(aspect: Aspect = '16:9'): Project {
  const p = emptyProject(aspect, 'corporate');
  p.name = 'Learn SlideForge';
  const { w: W, h: H } = STAGE[aspect];
  const k = textScale(aspect);
  const slides: Slide[] = [];

  const intro = createSlide('title', aspect);
  text(intro, 'kicker', 'Start here');
  text(intro, 'title', 'Make your first slideshow');
  text(intro, 'subtitle', 'A short, friendly tour. Click the slides on the left one by one, or press F5 to watch it play.');
  intro.notes = 'Welcome to SlideForge! In the next two minutes you will learn everything you need to make a great looking slideshow or video. No experience needed.';
  intro.duration = 7000;
  slides.push(intro);

  const parts = createSlide('blank', aspect);
  parts.layout = 'blank';
  const tt = makeText('title', 'Your screen has five parts', { x: W * 0.07, y: H * 0.06, w: W * 0.86, h: H * 0.14 }, k, { anim: anim('rise', 200) });
  parts.elements.push(tt, ...appMap(aspect === '16:9' ? { x: W * 0.22, y: H * 0.26, w: W * 0.56, h: H * 0.66 } : { x: W * 0.08, y: H * 0.2, w: W * 0.84, h: H * 0.4 }, null, 400, true));
  parts.notes =
    'Your screen has five parts. On the left are your slides. In the middle is the canvas, where you design the slide. On the right are the settings for whatever you click. At the bottom is the timeline, and at the top are the buttons for themes, music, preview and export.';
  parts.duration = 12000;
  slides.push(parts);

  slides.push(
    stepSlide(aspect, 'Step 1', 'Add a slide', ['Click New slide at the bottom left', 'Pick a layout: it is already designed for you', 'Drag slides up or down to change the order', 'Right-click a slide to copy or delete it'], 'strip',
      'To add a slide, click New slide at the bottom left and pick a layout. Every layout is already designed for you. Drag slides up or down to change their order, and right-click a slide to copy or delete it.'),
    stepSlide(aspect, 'Step 2', 'Change the words', ['Double-click any text and start typing', 'Click outside the text when you are done', 'Change font, size and color on the right', 'Made a mistake? Press Ctrl + Z to undo'], 'canvas',
      'To change any words, double-click the text and type. Click outside when you are done. You can change the font, size and color on the right. And if you make a mistake, press Control Z to undo it.'),
    stepSlide(aspect, 'Step 3', 'Add photos and videos', ['Drag photos from a folder onto the slide', 'Or click Image or Video in the toolbar', 'Drop a photo on a grey box to fill it', 'Copied a picture? Press Ctrl + V'], ['canvas', 'toolbar'],
      'Adding photos is easy. Drag them from any folder straight onto the slide, or use the Image and Video buttons. Drop a photo on a grey placeholder box to fill it, or paste a copied picture with Control V.'),
  );

  const move = stepSlide(aspect, 'Step 4', 'Move and resize', ['Drag anything to move it', 'Pink lines help you line things up', 'Drag the white corners to resize', 'Use the round handle on top to rotate'], undefined,
    'Click anything to select it, then drag to move it. Pink guide lines appear to help you line things up. Drag the white corners to resize, and use the round handle on top to rotate.');
  if (aspect === '16:9') {
    const box = { x: W * 0.6, y: H * 0.3, w: W * 0.25, h: W * 0.25 * 0.65 };
    const demo = makeShape('rect', box, { radius: 24, fill: 'theme.accent', fill2: 'theme.accent2', anim: { ...anim('pop', 800, 700), loop: 'float' } });
    const sel = makeShape('rect', { x: box.x - 10, y: box.y - 10, w: box.w + 20, h: box.h + 20 }, { radius: 4, fill: 'transparent', stroke: 'theme.accent3', strokeWidth: 3, anim: { ...anim('fade', 1400, 500), loop: 'float' } });
    const handles = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([hx, hy]) =>
      makeShape('rect', { x: box.x - 10 + hx * (box.w + 20) - 9, y: box.y - 10 + hy * (box.h + 20) - 9, w: 18, h: 18 }, { radius: 4, fill: '#ffffff', stroke: 'theme.accent3', strokeWidth: 3, anim: { ...anim('pop', 1600, 400), loop: 'float' } })
    );
    const guide = makeShape('line', { x: W * 0.53, y: box.y + box.h / 2 - 2, w: W * 0.4, h: 4 }, { stroke: '#ff4fd8', strokeWidth: 3, anim: anim('wipe', 2200, 600) });
    move.elements.push(guide, demo, sel, ...handles);
  }
  slides.push(move);

  const animate = stepSlide(aspect, 'Step 5', 'Make things move', ['Click something, then open the Animate tab', 'Pick how it arrives: Fade, Rise, Pop…', 'Add a delay so things appear one by one', 'Add a sound like Pop or Whoosh'], 'inspector',
    'Now the fun part. Click something, then open the Animate tab on the right. Choose how it arrives, like fade, rise or pop. Add a delay so things appear one after another, and even add a sound effect.');
  slides.push(animate);

  const demoAnim = createSlide('blank', aspect);
  demoAnim.layout = 'blank';
  demoAnim.elements.push(makeText('title', 'Like this!', { x: W * 0.07, y: H * 0.08, w: W * 0.86, h: H * 0.16 }, k, { style: { ...textStyle('title', k, 'center', 'middle') }, anim: { ...anim('pop', 200, 700), sfx: 'pop' } }));
  const fx: [string, Parameters<typeof anim>[0], ShapeElement['shape']][] = [
    ['Fade', 'fade', 'ellipse'],
    ['Rise', 'rise', 'rect'],
    ['Pop', 'pop', 'star'],
    ['Spin', 'spin', 'triangle'],
  ];
  const cols = aspect === '16:9' ? 4 : 2;
  fx.forEach(([label, effect, shape], i) => {
    const cw = aspect === '16:9' ? W * 0.18 : W * 0.34;
    const cx = aspect === '16:9' ? W * 0.1 + i * W * 0.21 : W * 0.12 + (i % cols) * W * 0.42;
    const cy = aspect === '16:9' ? H * 0.38 : H * 0.3 + Math.floor(i / cols) * H * 0.3;
    demoAnim.elements.push(
      makeShape(shape, { x: cx + cw * 0.15, y: cy, w: cw * 0.7, h: cw * 0.7 }, { fill: ['theme.accent', 'theme.accent2', 'theme.accent3', 'theme.accent'][i], anim: { ...anim(effect, 1200 + i * 900, 800), sfx: i % 2 ? 'blip' : 'pop', loop: i === 3 ? 'wiggle' : 'none' } }),
      makeText('subtitle', label, { x: cx, y: cy + cw * 0.78, w: cw, h: 60 }, k, { style: { ...textStyle('subtitle', k, 'center') }, anim: anim('fade', 1400 + i * 900, 500) })
    );
  });
  demoAnim.notes = 'Here are a few of the entrance effects. Each one appears a moment after the last, with its own little sound.';
  demoAnim.duration = 7000;
  slides.push(demoAnim);

  slides.push(
    stepSlide(aspect, 'Step 6', 'Adjust the timing', ['Each bar shows when something appears', 'Drag a bar left or right to change when', 'Drag the white marker to make a slide longer', 'Press the Space bar to play the slide'], 'timeline',
      'The timeline at the bottom shows when each thing appears. Drag a bar left or right to change its timing, and drag the white marker to make the slide longer or shorter. Press the space bar to play the slide.'),
    stepSlide(aspect, 'Step 7', 'Pick a look', ['Click the theme button at the top', 'One click changes colors, fonts and backgrounds', 'Click an empty spot on a slide to change its background', 'Choose a transition for each slide there too'], 'topbar',
      'To change the whole look, click the theme button at the top. One click changes all the colors, fonts and backgrounds. To change just one slide, click an empty spot on it, and pick a background or transition on the right.'),
    stepSlide(aspect, 'Step 8', 'Add music and a voice', ['Click Music & voice at the top to add a song', 'Type what to say in each slide’s Narration box', 'Click Generate voice: no microphone needed', 'The music gets quieter while the voice talks'], ['topbar', 'inspector'],
      'Click Music and voice at the top to add a song. To add a narrator, type what should be said in each slide’s narration box and click Generate voice. No microphone needed, and the music gets quieter while the voice talks. This tutorial has a script on every slide, so try narrating it!'),
  );

  const shortcuts = createSlide('twoColumn', aspect);
  text(shortcuts, 'title', 'Two big time-savers');
  text(shortcuts, 'head1', 'From an outline');
  text(shortcuts, 'body1', 'File ▸ New from outline. Paste your notes or headings and SlideForge builds the slides for you.');
  text(shortcuts, 'head2', 'Photo slideshow');
  text(shortcuts, 'body2', 'File ▸ Photo slideshow. Pick a folder of photos and get a moving slideshow in seconds.');
  shortcuts.notes = 'Two big time savers. Paste an outline, and SlideForge builds the slides for you. Or pick a folder of photos, and get a beautiful moving slideshow in seconds. Both are in the File menu and on the welcome screen.';
  shortcuts.duration = 9000;
  slides.push(shortcuts);

  slides.push(
    stepSlide(aspect, 'Step 9', 'Watch it', ['Press F5 to play from the beginning', 'Shift + F5 plays from the slide you are on', 'Space pauses, the arrow keys skip', 'Press Esc to go back to editing'], 'topbar',
      'To watch your slideshow, press F5. Shift F5 plays from the slide you are on. Press space to pause, the arrow keys to skip, and escape to go back to editing.'),
    stepSlide(aspect, 'Step 10', 'Save and share', ['Ctrl + S saves your project to edit later', 'Click Export to make an MP4 video', 'Or export PowerPoint to present it', 'Videos play on phones, YouTube, Facebook…'], 'topbar',
      'Press Control S to save your project, so you can keep editing later. When you are happy, click Export to make an MP4 video, or a PowerPoint file to present. Videos play everywhere: on phones, YouTube, Facebook and more.'),
  );

  const end = createSlide('closing', aspect);
  text(end, 'title', 'You’re ready!');
  text(end, 'subtitle', 'Start fresh with File ▸ New, or practise by editing this tutorial.');
  text(end, 'caption', 'Tip: press ? any time to see every keyboard shortcut');
  end.elements.find((e) => e.slot === 'title')!.anim.sfx = 'chime';
  end.notes = 'That is it, you are ready! Start a new slideshow from the File menu, or practise by changing this tutorial. Have fun!';
  slides.push(end);

  p.slides = slides;
  return p;
}

// ── pitch deck ─────────────────────────────────────────────────────────────

export function pitchProject(): Project {
  const aspect: Aspect = '16:9';
  const p = emptyProject(aspect, 'blueprint');
  p.name = 'Pitch deck';
  const t = createSlide('title', aspect);
  text(t, 'kicker', 'Company name');
  text(t, 'title', 'One sentence that explains what you do');
  text(t, 'subtitle', 'Seed round · 2026');
  const problem = createSlide('bullets', aspect);
  text(problem, 'title', 'The problem');
  bullets(problem, ['Who has the problem, and how often', 'What it costs them today', 'Why existing options fall short']);
  const solution = createSlide('imageRight', aspect);
  text(solution, 'title', 'Our solution');
  text(solution, 'body', 'Describe the product in plain words. Drop a screenshot or photo on the right.');
  const market = createSlide('stat', aspect);
  text(market, 'stat', '$4.2B');
  text(market, 'label', 'market growing 18% a year');
  text(market, 'caption', 'Source: add your source');
  const how = createSlide('stats3', aspect);
  text(how, 'title', 'Traction so far');
  const growth = createSlide('chart', aspect);
  text(growth, 'title', 'Monthly revenue');
  const model = createSlide('table', aspect);
  text(model, 'title', 'Business model');
  const team = createSlide('gallery', aspect);
  text(team, 'title', 'The team');
  const ask = createSlide('stat', aspect);
  text(ask, 'stat', '$1.5M');
  text(ask, 'label', 'to reach 10,000 customers in 18 months');
  drop(ask, 'caption');
  const end = createSlide('closing', aspect);
  text(end, 'title', 'Let’s build this together');
  text(end, 'subtitle', 'your.name@company.com');
  drop(end, 'caption');
  p.slides = [t, problem, solution, market, how, growth, model, team, ask, end];
  return p;
}

// ── vertical social reel ───────────────────────────────────────────────────

export function reelProject(): Project {
  const aspect: Aspect = '9:16';
  const p = emptyProject(aspect, 'impact');
  p.name = 'Social reel';
  const quick = (s: Slide, ms: number) => {
    s.duration = ms;
    s.transition = { type: 'theme', duration: 450, sfx: 'auto' };
    return s;
  };
  const hook = createSlide('title', aspect);
  text(hook, 'kicker', 'Wait for it…');
  text(hook, 'title', '3 tips nobody tells you');
  drop(hook, 'subtitle');
  hook.elements.find((e) => e.slot === 'title')!.anim = { ...anim('pop', 200, 600), sfx: 'boom', loop: 'none' };
  const tips = ['Start with the ending', 'Cut the first 10 seconds', 'Say it in 5 words'].map((tip, i) => {
    const s = createSlide('section', aspect);
    text(s, 'number', `0${i + 1}`);
    text(s, 'title', tip);
    text(s, 'subtitle', 'Add one line that explains why');
    s.elements.find((e) => e.slot === 'number')!.anim.sfx = 'pop';
    return quick(s, 2800);
  });
  const stat = createSlide('stat', aspect);
  text(stat, 'stat', '10×');
  text(stat, 'label', 'more people watch to the end');
  drop(stat, 'caption');
  const cta = createSlide('closing', aspect);
  text(cta, 'title', 'Follow for more');
  text(cta, 'subtitle', '@yourhandle');
  drop(cta, 'caption');
  p.slides = [quick(hook, 2500), ...tips, quick(stat, 2500), quick(cta, 2500)];
  return p;
}

export const TEMPLATES: TemplateInfo[] = [
  { id: 'tutorial', name: 'Learn SlideForge', description: 'A friendly step-by-step tour. Start here!', aspect: '16:9', build: () => tutorialProject('16:9') },
  { id: 'tour', name: 'Feature showcase', description: 'Charts, code, stats and transitions in action', aspect: '16:9', build: () => sampleProject('16:9') },
  { id: 'pitch', name: 'Pitch deck', description: 'Ten slides every investor expects', aspect: '16:9', build: pitchProject },
  { id: 'reel', name: 'Social reel', description: 'Fast vertical video for Reels, TikTok, Shorts', aspect: '9:16', build: reelProject },
];
