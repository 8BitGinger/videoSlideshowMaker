// Animation math. Every visual state is a pure function of time, which is what
// lets the editor scrub, the preview play and the exporter render frame by
// frame and all show exactly the same picture.
import type { Easing, EnterEffect, ExitEffect, KenBurns, LoopEffect, SlideElement, TransitionType } from './types';

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const EASE: Record<Easing, (t: number) => number> = {
  linear: (t) => t,
  smooth: (t) => 1 - Math.pow(1 - t, 3),
  snappy: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  bounce: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  elastic: (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export interface Visual {
  opacity: number;
  tx: number;
  ty: number;
  scale: number;
  rotate: number;
  rotateY: number;
  blur: number;
  /** CSS clip-path or '' */
  clip: string;
}

const REST: Visual = { opacity: 1, tx: 0, ty: 0, scale: 1, rotate: 0, rotateY: 0, blur: 0, clip: '' };

/** State during an entrance, e = eased progress 0..1 (may overshoot). */
function enterVisual(effect: EnterEffect, e: number, raw: number): Visual {
  const v = { ...REST };
  const inv = 1 - e;
  switch (effect) {
    case 'none':
    case 'typewriter':
      break;
    case 'fade':
      v.opacity = clamp01(raw * 1.2);
      break;
    case 'rise':
      v.opacity = clamp01(raw * 2);
      v.ty = inv * 70;
      break;
    case 'drop':
      v.opacity = clamp01(raw * 2);
      v.ty = -inv * 70;
      break;
    case 'slideLeft':
      v.opacity = clamp01(raw * 2);
      v.tx = inv * 120;
      break;
    case 'slideRight':
      v.opacity = clamp01(raw * 2);
      v.tx = -inv * 120;
      break;
    case 'zoomIn':
      v.opacity = clamp01(raw * 1.6);
      v.scale = 0.6 + 0.4 * e;
      break;
    case 'zoomOut':
      v.opacity = clamp01(raw * 1.6);
      v.scale = 1.5 - 0.5 * e;
      break;
    case 'pop':
      v.opacity = clamp01(raw * 3);
      v.scale = 0.3 + 0.7 * EASE.bounce(raw);
      break;
    case 'blur':
      v.opacity = clamp01(raw * 1.4);
      v.blur = inv * 24;
      v.scale = 1.06 - 0.06 * e;
      break;
    case 'wipe':
      v.clip = `inset(0 ${(1 - clamp01(e)) * 100}% 0 0)`;
      break;
    case 'flip':
      v.opacity = clamp01(raw * 2);
      v.rotateY = inv * 90;
      break;
    case 'spin':
      v.opacity = clamp01(raw * 2);
      v.rotate = -inv * 180;
      v.scale = 0.4 + 0.6 * e;
      break;
  }
  return v;
}

/** State during an exit, e = eased progress 0..1. */
function exitVisual(effect: ExitEffect, e: number): Visual {
  const v = { ...REST };
  switch (effect) {
    case 'none':
      break;
    case 'fade':
      v.opacity = 1 - e;
      break;
    case 'sink':
      v.opacity = 1 - e;
      v.ty = e * 60;
      break;
    case 'rise':
      v.opacity = 1 - e;
      v.ty = -e * 60;
      break;
    case 'slideLeft':
      v.opacity = 1 - e;
      v.tx = -e * 140;
      break;
    case 'slideRight':
      v.opacity = 1 - e;
      v.tx = e * 140;
      break;
    case 'zoomOut':
      v.opacity = 1 - e;
      v.scale = 1 - 0.4 * e;
      break;
    case 'blur':
      v.opacity = 1 - e;
      v.blur = e * 24;
      break;
  }
  return v;
}

function loopVisual(loop: LoopEffect, tSec: number, v: Visual) {
  switch (loop) {
    case 'float':
      v.ty += Math.sin(tSec * Math.PI * 0.8) * 12;
      break;
    case 'pulse':
      v.scale *= 1 + Math.sin(tSec * Math.PI * 1.6) * 0.035;
      break;
    case 'wiggle':
      v.rotate += Math.sin(tSec * Math.PI * 2.2) * 3;
      break;
    case 'spin':
      v.rotate += tSec * 36;
      break;
    case 'none':
      break;
  }
}

export interface ElementState {
  visual: Visual;
  /** Raw entrance progress 0..1 (1 once fully in). */
  enter: number;
  /** ms since the element started entering (>= 0). */
  local: number;
  visible: boolean;
}

/**
 * The element's look at slide-local time `t` (ms). `t === null` means the
 * static editing view: fully entered, no exit, loops at rest.
 */
export function elementState(el: SlideElement, t: number | null, slideDuration: number, perItem = false): ElementState {
  if (t === null) return { visual: { ...REST }, enter: 1, local: Number.POSITIVE_INFINITY, visible: true };
  const a = el.anim;
  const local = t - a.in.delay;
  const dur = Math.max(1, a.in.duration);
  let visual: Visual = { ...REST };
  let enter = 1;
  if (a.in.effect !== 'none') {
    const raw = clamp01(local / dur);
    enter = raw;
    if (!perItem) visual = enterVisual(a.in.effect, EASE[a.in.easing](raw), raw);
    if (local < 0 && !perItem) return { visual: { ...visual, opacity: 0 }, enter: 0, local: 0, visible: false };
  } else if (local < 0) {
    return { visual: { ...REST, opacity: 0 }, enter: 0, local: 0, visible: false };
  }
  if (a.out.effect !== 'none') {
    const outStart = slideDuration - a.out.lead - a.out.duration;
    if (t > outStart) {
      const e = EASE.smooth(clamp01((t - outStart) / Math.max(1, a.out.duration)));
      const x = exitVisual(a.out.effect, e);
      visual = combine(visual, x);
    }
  }
  loopVisual(a.loop, Math.max(0, local) / 1000, visual);
  return { visual, enter, local: Math.max(0, local), visible: true };
}

/** Per-item entrance state for lists and table rows. */
export function itemVisual(effect: EnterEffect, easing: Easing, local: number, duration: number): Visual {
  const raw = clamp01(local / Math.max(1, duration));
  if (local < 0) return { ...REST, opacity: 0 };
  return enterVisual(effect === 'typewriter' ? 'fade' : effect, EASE[easing](raw), raw);
}

function combine(a: Visual, b: Visual): Visual {
  return {
    opacity: a.opacity * b.opacity,
    tx: a.tx + b.tx,
    ty: a.ty + b.ty,
    scale: a.scale * b.scale,
    rotate: a.rotate + b.rotate,
    rotateY: a.rotateY + b.rotateY,
    blur: a.blur + b.blur,
    clip: a.clip || b.clip,
  };
}

export function visualStyle(v: Visual, baseRotation = 0): Record<string, string | number> {
  const parts: string[] = [];
  if (v.tx || v.ty) parts.push(`translate(${v.tx.toFixed(2)}px, ${v.ty.toFixed(2)}px)`);
  const rot = baseRotation + v.rotate;
  if (rot) parts.push(`rotate(${rot.toFixed(3)}deg)`);
  if (v.rotateY) parts.push(`perspective(1200px) rotateY(${v.rotateY.toFixed(2)}deg)`);
  if (v.scale !== 1) parts.push(`scale(${v.scale.toFixed(4)})`);
  const style: Record<string, string | number> = { opacity: Math.max(0, Math.min(1, v.opacity)) };
  if (parts.length) style.transform = parts.join(' ');
  if (v.blur > 0.05) style.filter = `blur(${v.blur.toFixed(2)}px)`;
  if (v.clip) style.clipPath = v.clip;
  return style;
}

/** Ken Burns pan/zoom transform for an image at progress p (0..1) of the slide. */
export function kenBurns(motion: KenBurns, amount: number, p: number): string {
  if (motion === 'none') return '';
  const e = easeInOut(clamp01(p)) * 0.7 + clamp01(p) * 0.3;
  const a = Math.max(0.02, amount);
  const s = 1 + a;
  const shift = (a / 2 / s) * 100;
  switch (motion) {
    case 'zoomIn':
      return `scale(${(1 + a * e).toFixed(4)})`;
    case 'zoomOut':
      return `scale(${(1 + a * (1 - e)).toFixed(4)})`;
    case 'panLeft':
      return `scale(${s}) translateX(${(shift - 2 * shift * e).toFixed(3)}%)`;
    case 'panRight':
      return `scale(${s}) translateX(${(-shift + 2 * shift * e).toFixed(3)}%)`;
    case 'panUp':
      return `scale(${s}) translateY(${(shift - 2 * shift * e).toFixed(3)}%)`;
    case 'panDown':
      return `scale(${s}) translateY(${(-shift + 2 * shift * e).toFixed(3)}%)`;
  }
}

// ── Slide transitions ───────────────────────────────────────────────────────

export interface LayerStyle {
  opacity?: number;
  transform?: string;
  filter?: string;
  clipPath?: string;
  zIndex?: number;
}

/** Deterministic pseudo-random in [0,1) from an integer seed. */
export function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Styles for the outgoing and incoming slide layers at progress p (0..1).
 * When there is no outgoing slide (the first slide), the stage is black.
 */
export function transitionStyles(type: Exclude<TransitionType, 'theme'>, p: number, w: number, h: number): { out: LayerStyle; in: LayerStyle; blackUnder?: boolean } {
  const e = easeInOut(clamp01(p));
  switch (type) {
    case 'cut':
      return { out: { opacity: 0 }, in: {} };
    case 'fade':
      return { out: {}, in: { opacity: e } };
    case 'dip':
      return p < 0.5 ? { out: { opacity: 1 - e * 2 }, in: { opacity: 0 }, blackUnder: true } : { out: { opacity: 0 }, in: { opacity: (e - 0.5) * 2 }, blackUnder: true };
    case 'pushLeft':
      return { out: { transform: `translateX(${(-e * w).toFixed(2)}px)` }, in: { transform: `translateX(${((1 - e) * w).toFixed(2)}px)` } };
    case 'pushUp':
      return { out: { transform: `translateY(${(-e * h).toFixed(2)}px)` }, in: { transform: `translateY(${((1 - e) * h).toFixed(2)}px)` } };
    case 'wipe':
      return { out: {}, in: { clipPath: `inset(0 0 0 ${((1 - e) * 100).toFixed(3)}%)` } };
    case 'circle':
      return { out: { transform: `scale(${1 + e * 0.06})` }, in: { clipPath: `circle(${(e * 120).toFixed(3)}% at 50% 50%)` } };
    case 'zoom':
      return {
        out: { transform: `scale(${(1 + e * 0.35).toFixed(4)})`, opacity: 1 - e, filter: `blur(${(e * 10).toFixed(2)}px)` },
        in: { transform: `scale(${(0.82 + 0.18 * e).toFixed(4)})`, opacity: e },
        blackUnder: true,
      };
    case 'blur':
      return {
        out: { filter: `blur(${(e * 36).toFixed(2)}px)`, opacity: 1 - e },
        in: { filter: `blur(${((1 - e) * 36).toFixed(2)}px)`, opacity: e },
        blackUnder: true,
      };
    case 'split':
      return { out: {}, in: { clipPath: `inset(0 ${((1 - e) * 50).toFixed(3)}% 0 ${((1 - e) * 50).toFixed(3)}%)` } };
    case 'flip':
      return p < 0.5
        ? { out: { transform: `perspective(${w * 2}px) rotateY(${(-e * 180).toFixed(2)}deg)` }, in: { opacity: 0 }, blackUnder: true }
        : { out: { opacity: 0 }, in: { transform: `perspective(${w * 2}px) rotateY(${((1 - e) * 180).toFixed(2)}deg)` }, blackUnder: true };
    case 'glitch': {
      const frame = Math.floor(p * 24);
      const j = (hash01(frame) - 0.5) * 80 * Math.sin(p * Math.PI);
      const k = (hash01(frame + 7) - 0.5) * 30 * Math.sin(p * Math.PI);
      const rgb = Math.sin(p * Math.PI) * 14;
      const filter = `drop-shadow(${rgb.toFixed(1)}px 0 0 rgba(255,0,80,0.8)) drop-shadow(${(-rgb).toFixed(1)}px 0 0 rgba(0,220,255,0.8))`;
      return p < 0.5
        ? { out: { transform: `translate(${j.toFixed(1)}px, ${k.toFixed(1)}px)`, filter }, in: { opacity: 0 } }
        : { out: { opacity: 0 }, in: { transform: `translate(${j.toFixed(1)}px, ${k.toFixed(1)}px)`, filter } };
    }
  }
}

export const TRANSITION_LABELS: Record<Exclude<TransitionType, 'theme'>, string> = {
  cut: 'Cut',
  fade: 'Crossfade',
  dip: 'Dip to black',
  pushLeft: 'Push',
  pushUp: 'Push up',
  wipe: 'Wipe',
  circle: 'Circle',
  zoom: 'Zoom',
  blur: 'Blur',
  split: 'Split',
  flip: 'Flip',
  glitch: 'Glitch',
};

export const ENTER_LABELS: Record<EnterEffect, string> = {
  none: 'None',
  fade: 'Fade',
  rise: 'Rise',
  drop: 'Drop',
  slideLeft: 'Slide ←',
  slideRight: 'Slide →',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  pop: 'Pop',
  blur: 'Focus',
  wipe: 'Wipe',
  flip: 'Flip',
  spin: 'Spin',
  typewriter: 'Typewriter',
};

export const EXIT_LABELS: Record<ExitEffect, string> = {
  none: 'None',
  fade: 'Fade',
  sink: 'Sink',
  rise: 'Rise',
  slideLeft: 'Slide ←',
  slideRight: 'Slide →',
  zoomOut: 'Shrink',
  blur: 'Blur',
};
