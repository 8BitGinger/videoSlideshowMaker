// Preview audio: the generated sound effects, played through Web Audio.
import { Mixer, renderCues } from '@shared/sfx';
import type { Cue } from '@shared/timeline';
import type { SfxName } from '@shared/types';

let ctx: AudioContext | null = null;
export const audioContext = () => (ctx ??= new AudioContext());

function toBuffer(samples: Float32Array, rate: number): AudioBuffer {
  const ac = audioContext();
  const buf = ac.createBuffer(1, samples.length, rate);
  buf.getChannelData(0).set(samples);
  return buf;
}

/** Play one sound effect now (for trying sounds in the inspector). */
export function playSfx(name: SfxName, volume = 1) {
  if (name === 'none') return;
  const ac = audioContext();
  const mixer = new Mixer(1.6, ac.sampleRate, volume);
  mixer.play(name, 0.01);
  const src = ac.createBufferSource();
  src.buffer = toBuffer(mixer.clip(), ac.sampleRate);
  src.connect(ac.destination);
  src.start();
}

/** All of a deck's sound effects as one buffer, for the preview player. */
export function cueTrack(cues: Cue[], totalMs: number, volume: number): AudioBuffer {
  const rate = audioContext().sampleRate;
  return toBuffer(renderCues(cues, totalMs, volume, rate), rate);
}
