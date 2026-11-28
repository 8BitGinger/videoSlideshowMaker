// Narration: turning speaker notes into speech with Piper.
import { create } from 'zustand';
import type { PiperStatus } from '@shared/ipc';
import { buildTimeline, slideLengthFor } from '@shared/timeline';
import { VOICES } from '@shared/voices';
import { useEditor } from '../store';

interface VoiceJob {
  label: string;
  /** 0..1, or null when unknown */
  pct: number | null;
}

export const useVoice = create<{ status: PiperStatus | null; job: VoiceJob | null; busySlides: string[] }>(() => ({ status: null, job: null, busySlides: [] }));

export async function refreshVoiceStatus() {
  useVoice.setState({ status: await window.sf.piperStatus() });
}

window.sf?.onPiperProgress((p) => {
  if (p.stage === 'done') return;
  const what = p.stage === 'engine' ? 'Downloading the voice engine' : 'Downloading the voice';
  const mb = p.total ? ` · ${Math.round(p.got / 1e6)} of ${Math.round(p.total / 1e6)} MB` : '';
  useVoice.setState({ job: { label: `${what}${mb}`, pct: p.total ? p.got / p.total : null } });
});

export const voiceInstalled = (voice: string) => {
  const s = useVoice.getState().status;
  return !!s?.engine && s.voices.includes(voice);
};

/** Make sure the engine and the voice are on this computer (downloads once). */
export async function ensureVoice(voice: string): Promise<boolean> {
  if (!useVoice.getState().status) await refreshVoiceStatus();
  if (voiceInstalled(voice)) return true;
  const info = VOICES.find((v) => v.key === voice);
  useVoice.setState({ job: { label: `Getting the ${info?.label.split(' —')[0] ?? voice} voice ready…`, pct: null } });
  try {
    await window.sf.piperInstall(voice);
    await refreshVoiceStatus();
    return true;
  } catch (err) {
    useEditor.getState().toast(`Could not download the voice: ${(err as Error).message}`, 'error');
    return false;
  } finally {
    useVoice.setState({ job: null });
  }
}

/** Generate narration for one slide from its speaker notes. */
export async function narrateSlide(slideId: string, quiet = false): Promise<boolean> {
  const st = useEditor.getState();
  const slide = st.project.slides.find((s) => s.id === slideId);
  if (!slide) return false;
  const text = slide.notes.trim();
  if (!text) {
    if (!quiet) st.toast('Write what should be said in the Script box first.');
    return false;
  }
  const { voice, speed, fitSlides } = st.project.voice;
  if (!(await ensureVoice(voice))) return false;
  useVoice.setState((s) => ({ busySlides: [...s.busySlides, slideId] }));
  try {
    const asset = await window.sf.piperSpeak(text, voice, speed);
    useEditor.getState().commit((d) => {
      d.assets[asset.id] = asset;
      const s = d.slides.find((x) => x.id === slideId);
      if (!s) return;
      if (s.narration) delete d.assets[s.narration.assetId];
      s.narration = { assetId: asset.id, text, voice, duration: asset.duration ?? 0 };
      if (fitSlides) {
        const entry = buildTimeline(d as never).slides.find((e) => e.slide.id === slideId);
        const need = slideLengthFor(asset.duration ?? 0, entry?.transIn ?? 0);
        if (s.duration < need) s.duration = need;
      }
    });
    return true;
  } catch (err) {
    useEditor.getState().toast(`Narration failed: ${(err as Error).message}`, 'error');
    return false;
  } finally {
    useVoice.setState((s) => ({ busySlides: s.busySlides.filter((id) => id !== slideId) }));
  }
}

/** Narrate every slide that has a script and no up-to-date narration. */
export async function narrateAll(force = false) {
  const st = useEditor.getState();
  const todo = st.project.slides.filter((s) => s.notes.trim() && (force || !s.narration || s.narration.text !== s.notes.trim() || s.narration.voice !== st.project.voice.voice));
  if (!todo.length) return st.toast('Every slide with a script already has narration.');
  if (!(await ensureVoice(st.project.voice.voice))) return;
  let done = 0;
  for (const s of todo) {
    useVoice.setState({ job: { label: `Narrating slide ${st.project.slides.indexOf(s) + 1} (${done + 1} of ${todo.length})`, pct: done / todo.length } });
    if (await narrateSlide(s.id, true)) done += 1;
  }
  useVoice.setState({ job: null });
  useEditor.getState().toast(`Narrated ${done} slide${done === 1 ? '' : 's'}`, 'success');
}

export function removeNarration(slideId: string) {
  useEditor.getState().commit((d) => {
    const s = d.slides.find((x) => x.id === slideId);
    if (s?.narration) {
      delete d.assets[s.narration.assetId];
      delete s.narration;
    }
  });
}

// Used by the SF_SMOKE self-checks in the main process.
window.__SF_DEBUG__ = { ...window.__SF_DEBUG__, narrateAll, narrateSlide };
