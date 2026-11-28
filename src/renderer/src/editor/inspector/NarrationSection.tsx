import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, RefreshCw, Trash2 } from 'lucide-react';
import type { Slide } from '@shared/types';
import { VOICES } from '@shared/voices';
import { narrateSlide, refreshVoiceStatus, removeNarration, useVoice, voiceInstalled } from '../../lib/voice';
import { assetUrl } from '../../stage/StageContext';
import { useEditor } from '../../store';
import { Section } from '../ui/controls';

/** Script + generated voice-over for one slide. */
export function NarrationSection({ slide, onNotes }: { slide: Slide; onNotes: (v: string) => void }) {
  const project = useEditor((s) => s.project);
  const busy = useVoice((s) => s.busySlides.includes(slide.id));
  useVoice((s) => s.status);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const n = slide.narration;
  const stale = !!n && (n.text !== slide.notes.trim() || n.voice !== project.voice.voice);
  const voice = VOICES.find((v) => v.key === project.voice.voice);
  const installed = voiceInstalled(project.voice.voice);

  useEffect(() => {
    refreshVoiceStatus();
  }, []);
  useEffect(() => () => audio.current?.pause(), [slide.id]);

  const toggle = () => {
    if (!n) return;
    if (playing) {
      audio.current?.pause();
      return setPlaying(false);
    }
    const a = new Audio(assetUrl(project, n.assetId) ?? '');
    a.onended = () => setPlaying(false);
    audio.current = a;
    a.play();
    setPlaying(true);
  };

  return (
    <Section title="Narration · voice-over">
      <textarea
        className="textarea"
        style={{ minHeight: 84 }}
        placeholder="Type what the narrator should say on this slide. These are also your speaker notes."
        value={slide.notes}
        onChange={(e) => onNotes(e.target.value)}
      />
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
        {busy ? (
          <span className="empty-note" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Loader2 size={14} className="spin" /> Recording the voice…
          </span>
        ) : n ? (
          <>
            <button className="btn small" onClick={toggle}>
              {playing ? <Pause size={13} /> : <Play size={13} />} {n.duration.toFixed(1)}s
            </button>
            {stale && (
              <button className="btn small primary" onClick={() => narrateSlide(slide.id)} title="The script or voice changed since this was recorded">
                <RefreshCw size={13} /> Update voice
              </button>
            )}
            {!stale && (
              <button className="btn small ghost" onClick={() => narrateSlide(slide.id)} title="Record again">
                <RefreshCw size={13} />
              </button>
            )}
            <button className="btn small ghost danger" onClick={() => removeNarration(slide.id)} title="Remove narration">
              <Trash2 size={13} />
            </button>
          </>
        ) : (
          <button className="btn small primary" disabled={!slide.notes.trim()} onClick={() => narrateSlide(slide.id)}>
            <Mic size={13} /> Generate voice
          </button>
        )}
      </div>
      <div className="empty-note" style={{ marginTop: 8 }}>
        Voice: {voice?.label.split(' —')[0] ?? project.voice.voice}
        {!installed && ` · downloads once (${voice?.sizeMb ?? 63} MB)`} · change it in <b>Music &amp; voice</b>.
        {stale && <div style={{ color: '#fbbf24' }}>The script changed since this was recorded.</div>}
      </div>
    </Section>
  );
}
