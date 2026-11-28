// The deck timeline: where each slide starts and ends, how transitions
// overlap, and the list of sound-effect cues. Used by the preview player and
// the exporter, so they always agree.
import { getTheme } from './themes';
import type { Project, SfxName, Slide, TransitionType } from './types';

export interface TimelineSlide {
  slide: Slide;
  index: number;
  start: number;
  end: number;
  /** Overlap with the previous slide (the incoming transition), ms. */
  transIn: number;
  transType: Exclude<TransitionType, 'theme'>;
}

export interface Cue {
  t: number;
  name: Exclude<SfxName, 'none'>;
}

export interface NarrationCue {
  /** deck ms when the voice starts */
  t: number;
  assetId: string;
  /** ms */
  duration: number;
}

export interface Timeline {
  slides: TimelineSlide[];
  totalMs: number;
  cues: Cue[];
  narration: NarrationCue[];
}

/** Narration starts this long after its slide has fully transitioned in. */
export const NARRATION_LEAD = 300;
/** Slide length needed to fit a narration clip of `seconds`. */
export const slideLengthFor = (seconds: number, transIn: number) => Math.ceil((transIn + NARRATION_LEAD + seconds * 1000 + 900) / 250) * 250;

/**
 * Music level multiplier at deck time t (ms): 1 normally, `duck` while a
 * narration plays, with short ramps. The exporter turns the same curve into
 * an ffmpeg volume expression, so preview and video match.
 */
export const DUCK_IN = 300;
export const DUCK_OUT = 500;
export function duckFactor(t: number, narration: NarrationCue[], duck: number): number {
  let d = 0;
  for (const n of narration) {
    const a = Math.min(1, Math.max(0, (t - (n.t - DUCK_IN)) / DUCK_IN));
    const b = Math.min(1, Math.max(0, (n.t + n.duration + DUCK_OUT - t) / DUCK_OUT));
    d = Math.max(d, Math.min(a, b));
  }
  return 1 - (1 - duck) * d;
}

const AUTO_SFX: Record<Exclude<TransitionType, 'theme'>, SfxName> = {
  cut: 'none',
  fade: 'none',
  dip: 'none',
  pushLeft: 'whoosh',
  pushUp: 'whoosh',
  wipe: 'whoosh',
  circle: 'pop',
  zoom: 'whoosh',
  blur: 'rise',
  split: 'shutter',
  flip: 'whoosh',
  glitch: 'glitch',
};

export function resolveTransition(project: Project, slide: Slide): Exclude<TransitionType, 'theme'> {
  return slide.transition.type === 'theme' ? getTheme(project.themeId).transition : slide.transition.type;
}

export function buildTimeline(project: Project): Timeline {
  const live = project.slides.filter((s) => !s.skip);
  const slides: TimelineSlide[] = [];
  const cues: Cue[] = [];
  const narration: NarrationCue[] = [];
  let cursor = 0;
  live.forEach((slide, index) => {
    const type = resolveTransition(project, slide);
    const prev = slides[index - 1];
    let transIn = type === 'cut' ? 0 : slide.transition.duration;
    if (prev) transIn = Math.min(transIn, prev.slide.duration * 0.5, slide.duration * 0.5);
    else transIn = Math.min(transIn, slide.duration * 0.5);
    const start = prev ? cursor - transIn : 0;
    const end = start + slide.duration;
    slides.push({ slide, index, start, end, transIn, transType: type });
    cursor = end;

    const sfx = slide.transition.sfx === 'auto' ? AUTO_SFX[type] : slide.transition.sfx;
    if (sfx !== 'none' && (index > 0 || transIn > 0)) cues.push({ t: start, name: sfx });
    for (const el of slide.elements) {
      if (el.hidden || el.anim.sfx === 'none') continue;
      cues.push({ t: start + el.anim.in.delay, name: el.anim.sfx });
    }
    const n = slide.narration;
    if (n && project.assets[n.assetId]) {
      const t = start + transIn + NARRATION_LEAD;
      narration.push({ t, assetId: n.assetId, duration: Math.min(n.duration * 1000, Math.max(0, end - t)) });
    }
  });
  cues.sort((a, b) => a.t - b.t);
  return { slides, totalMs: cursor, cues, narration };
}

export interface Layer {
  entry: TimelineSlide;
  /** Slide-local time, ms. */
  local: number;
  role: 'solo' | 'in' | 'out';
  /** Transition progress 0..1 for 'in'/'out' layers. */
  p: number;
  transType: Exclude<TransitionType, 'theme'>;
}

/** The slide layers visible at deck time t. */
export function layersAt(tl: Timeline, t: number): Layer[] {
  const { slides } = tl;
  if (!slides.length) return [];
  const time = Math.max(0, Math.min(t, tl.totalMs - 0.001));
  let i = slides.findIndex((s) => time >= s.start && time < s.end);
  if (i < 0) i = slides.length - 1;
  // Prefer the later slide when two overlap: it is the one transitioning in.
  if (i + 1 < slides.length && time >= slides[i + 1].start) i += 1;
  const cur = slides[i];
  const local = time - cur.start;
  if (cur.transIn > 0 && local < cur.transIn) {
    const p = local / cur.transIn;
    const layers: Layer[] = [];
    const prev = slides[i - 1];
    if (prev) layers.push({ entry: prev, local: time - prev.start, role: 'out', p, transType: cur.transType });
    layers.push({ entry: cur, local, role: 'in', p, transType: cur.transType });
    return layers;
  }
  return [{ entry: cur, local, role: 'solo', p: 1, transType: cur.transType }];
}

export function slideAt(tl: Timeline, t: number): number {
  const layers = layersAt(tl, t);
  return layers.length ? layers[layers.length - 1].entry.index : 0;
}

export function formatTime(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}
