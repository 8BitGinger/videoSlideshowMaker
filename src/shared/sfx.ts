// Sound effects generated in code, so a project needs no audio files for them.
// Ported from the Python mixer in the reference render_intro_reel.py. The same
// code makes the preview sounds (Web Audio) and the export's WAV track.
import type { Cue } from './timeline';
import type { SfxName } from './types';

export const SFX_LABELS: Record<SfxName, string> = {
  none: 'None',
  tick: 'Tick',
  blip: 'Blip',
  pop: 'Pop',
  shutter: 'Shutter',
  whoosh: 'Whoosh',
  rise: 'Rise',
  boom: 'Boom',
  glitch: 'Glitch',
  bell: 'Bell',
  chime: 'Chime',
};

const MASTER = 0.6;

/** Small seeded PRNG (mulberry32) so noise sounds the same every render. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Mixer {
  readonly buf: Float32Array;
  private rand = rng(8);

  constructor(seconds: number, readonly rate = 48000, readonly volume = 1) {
    this.buf = new Float32Array(Math.max(1, Math.ceil(seconds * rate)));
  }

  private static env(x: number, attack: number, peak: number, decay: number): number {
    const floor = 0.0001;
    if (x < 0) return 0;
    if (x < attack) return floor * Math.pow(peak / floor, x / attack);
    if (x < attack + decay) return peak * Math.pow(floor / peak, (x - attack) / decay);
    return 0;
  }

  tone(kind: 'sine' | 'square', fFrom: number, fTo: number | null, start: number, duration: number, peak: number, attack = 0.005) {
    const { rate, buf } = this;
    const gain = MASTER * this.volume;
    let phase = 0;
    const first = Math.floor(start * rate);
    const count = Math.floor((attack + duration + 0.05) * rate);
    for (let n = 0; n < count; n += 1) {
      const i = first + n;
      if (i >= buf.length) break;
      if (i < 0) continue;
      const x = n / rate;
      const freq = fTo ? fFrom * Math.pow(fTo / fFrom, Math.min(x / duration, 1)) : fFrom;
      phase += (2 * Math.PI * freq) / rate;
      let s = Math.sin(phase);
      if (kind === 'square') s = s >= 0 ? 1 : -1;
      buf[i] += s * Mixer.env(x, attack, peak, duration) * gain;
    }
  }

  /** White noise through a sweeping biquad filter. */
  hiss(start: number, duration: number, kind: 'lowpass' | 'highpass' | 'bandpass', fFrom: number, fTo: number, peak: number, attack = 0.01, q = 1) {
    const { rate, buf } = this;
    const gain = MASTER * this.volume;
    let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const first = Math.floor(start * rate);
    const span = attack + duration;
    const Q = kind === 'bandpass' ? q : 0.707;
    const count = Math.floor((span + 0.05) * rate);
    for (let n = 0; n < count; n += 1) {
      const i = first + n;
      if (i >= buf.length) break;
      const x = n / rate;
      if (n % 32 === 0) {
        const freq = fFrom * Math.pow(fTo / fFrom, Math.min(x / span, 1));
        const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
        const al = Math.sin(w) / (2 * Q);
        const cw = Math.cos(w);
        if (kind === 'lowpass') [b0, b1, b2] = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2];
        else if (kind === 'highpass') [b0, b1, b2] = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2];
        else [b0, b1, b2] = [al, 0, -al];
        const a0 = 1 + al;
        b0 /= a0;
        b1 /= a0;
        b2 /= a0;
        a1 = (-2 * cw) / a0;
        a2 = (1 - al) / a0;
      }
      const sample = this.rand() * 2 - 1;
      const y = b0 * sample + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = sample;
      y2 = y1;
      y1 = y;
      if (i >= 0) buf[i] += y * Mixer.env(x, attack, peak, duration) * gain;
    }
  }

  play(name: Exclude<SfxName, 'none'>, t: number) {
    switch (name) {
      case 'tick':
        return this.tone('square', 1800, null, t, 0.025, 0.025);
      case 'blip':
        return this.tone('square', 660, 990, t, 0.07, 0.03);
      case 'pop':
        return this.tone('sine', 420, 840, t, 0.09, 0.12);
      case 'shutter':
        this.hiss(t, 0.04, 'highpass', 3000, 3000, 0.1);
        return this.hiss(t + 0.06, 0.03, 'highpass', 4000, 4000, 0.06);
      case 'whoosh':
        return this.hiss(t, 0.45, 'bandpass', 350, 2600, 0.16, 0.18, 0.8);
      case 'rise':
        return this.hiss(t, 0.15, 'bandpass', 200, 3200, 0.07, 0.8, 1.2);
      case 'boom':
        this.tone('sine', 140, 38, t, 0.7, 0.45);
        return this.hiss(t, 0.15, 'lowpass', 900, 200, 0.15);
      case 'glitch':
        [0, 0.045, 0.1, 0.13].forEach((o, i) => this.tone('square', [320, 1180, 540, 920][i], null, t + o, 0.03, 0.03));
        return this.hiss(t, 0.18, 'highpass', 1500, 1500, 0.06);
      case 'bell':
        this.tone('sine', 1046, null, t, 0.9, 0.05, 0.01);
        return this.tone('sine', 2093, null, t, 0.5, 0.015, 0.01);
      case 'chime':
        return [1047, 1319, 1568, 2093].forEach((f, i) => this.tone('square', f, null, t + i * 0.075, 0.1, 0.03));
    }
  }

  clip() {
    const { buf } = this;
    for (let i = 0; i < buf.length; i += 1) buf[i] = Math.max(-1, Math.min(1, buf[i]));
    return buf;
  }
}

/** Render a whole cue list to mono samples. */
export function renderCues(cues: Cue[], totalMs: number, volume = 1, rate = 48000): Float32Array {
  const mixer = new Mixer(totalMs / 1000 + 1.5, rate, volume);
  for (const cue of cues) mixer.play(cue.name, cue.t / 1000 + 0.01);
  return mixer.clip();
}

/** 16-bit mono PCM WAV file bytes. */
export function encodeWav(samples: Float32Array, rate = 48000): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) view.setInt16(44 + i * 2, Math.round(samples[i] * 32767), true);
  return bytes;
}
