import { useEffect, useRef, useState } from 'react';
import { Keyboard, Mic, Music, Palette, Pause, Play, RotateCcw, Trash2, Upload, Volume2 } from 'lucide-react';
import { FONTS, getTheme, projectTheme, THEMES } from '@shared/themes';
import { STAGE } from '@shared/types';
import { pickMusic } from '../lib/media';
import { narrateAll, refreshVoiceStatus, useVoice } from '../lib/voice';
import { VOICES } from '@shared/voices';
import { playSfx } from '../lib/audio';
import { assetUrl, ThemedStage } from '../stage/StageContext';
import { FitStage, SlideView } from '../stage/SlideView';
import { useEditor, useSlide } from '../store';
import { ColorInput, Modal, Row, Select, Slider, Toggle } from './ui/controls';

/** Every theme, previewed live on the current slide. */
export function ThemeGallery() {
  const project = useEditor((s) => s.project);
  const slide = useSlide();
  const { commit, setModal } = useEditor.getState();
  const close = () => setModal(null);
  const { w, h } = STAGE[project.aspect];
  const cardW = project.aspect === '16:9' ? 250 : 140;
  const cardH = (cardW * h) / w;
  const brand = project.brand;
  const theme = projectTheme(project);
  const fontOptions = [{ value: '', label: 'Theme default' }, ...FONTS.map((f) => ({ value: f.family, label: f.label }))];

  return (
    <Modal title="Themes" icon={<Palette size={18} color="#a993ff" />} onClose={close} width={project.aspect === '16:9' ? 880 : 820}>
      <div className="theme-grid" style={project.aspect === '9:16' ? { gridTemplateColumns: 'repeat(5, 1fr)' } : undefined}>
        {THEMES.map((t) => (
          <div key={t.id} className={`theme-card${t.id === project.themeId ? ' on' : ''}`} onClick={() => commit((d) => void (d.themeId = t.id))}>
            <div style={{ display: 'flex', justifyContent: 'center', background: '#000' }}>
              <ThemedStage value={{ project: { ...project, themeId: t.id }, theme: getTheme(t.id, brand), mode: 'thumb', playing: false }}>
                <FitStage width={cardW} height={cardH} aspect={project.aspect}>
                  <SlideView slide={slide} time={null} />
                </FitStage>
              </ThemedStage>
            </div>
            <div className="meta">
              <b>{t.name}</b>
              <span className="dots">
                {[t.colors.accent, t.colors.accent2, t.colors.accent3].map((c) => (
                  <span key={c} style={{ background: c }} />
                ))}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="section-title" style={{ marginTop: 22 }}>
        <span>Brand overrides · applied on top of any theme</span>
        {(brand.accent || brand.accent2 || brand.headingFont || brand.bodyFont) && (
          <button className="btn small ghost" onClick={() => commit((d) => void (d.brand = {}))}>
            <RotateCcw size={12} /> Reset
          </button>
        )}
      </div>
      <div className="grid2" style={{ gap: '4px 18px' }}>
        <Row label="Accent">
          <ColorInput theme={theme} value={brand.accent || theme.colors.accent} onChange={(v) => commit((d) => void (d.brand.accent = v.startsWith('theme.') ? undefined : v))} />
        </Row>
        <Row label="Accent 2">
          <ColorInput theme={theme} value={brand.accent2 || theme.colors.accent2} onChange={(v) => commit((d) => void (d.brand.accent2 = v.startsWith('theme.') ? undefined : v))} />
        </Row>
        <Row label="Headings">
          <Select value={brand.headingFont ?? ''} options={fontOptions} onChange={(v) => commit((d) => void (d.brand.headingFont = v || undefined))} />
        </Row>
        <Row label="Body text">
          <Select value={brand.bodyFont ?? ''} options={fontOptions} onChange={(v) => commit((d) => void (d.brand.bodyFont = v || undefined))} />
        </Row>
      </div>
    </Modal>
  );
}

export function MusicDialog() {
  const project = useEditor((s) => s.project);
  const { commit, setModal } = useEditor.getState();
  const music = project.music;
  const asset = music ? project.assets[music.assetId] : undefined;
  const url = music ? assetUrl(project, music.assetId) : null;
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const set = (fn: (m: NonNullable<typeof music>) => void, merge?: string) =>
    commit((d) => {
      if (d.music) fn(d.music);
    }, merge);

  useEffect(() => {
    if (audio.current && music) audio.current.volume = music.volume;
  }, [music]);

  const toggle = () => {
    const a = audio.current;
    if (!a || !music) return;
    if (playing) a.pause();
    else {
      a.currentTime = music.offset;
      a.play();
    }
    setPlaying(!playing);
  };

  return (
    <Modal title="Music & voice" icon={<Music size={18} color="#22d3ee" />} onClose={() => setModal(null)} width={520}>
      {music && asset ? (
        <>
          {url && <audio ref={audio} src={url} onEnded={() => setPlaying(false)} />}
          <div className="music-card">
            <div className="art">
              <Music size={20} color="#fff" />
            </div>
            <div className="info">
              <b>{asset.name}</b>
              <small>{asset.duration ? `${Math.floor(asset.duration / 60)}:${String(Math.round(asset.duration % 60)).padStart(2, '0')}` : 'Audio'} · plays under the whole video</small>
            </div>
            <button className="icon-btn" onClick={toggle} title="Listen">
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button className="icon-btn" onClick={pickMusic} title="Replace">
              <Upload size={15} />
            </button>
            <button className="icon-btn" onClick={() => commit((d) => void (d.music = null))} title="Remove music">
              <Trash2 size={15} />
            </button>
          </div>
          <Row label="Volume">
            <Slider value={music.volume} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set((m) => void (m.volume = v), 'mvol')} />
          </Row>
          <Row label="Fade in">
            <Slider value={music.fadeIn} min={0} max={8} step={0.5} format={(v) => `${v}s`} onChange={(v) => set((m) => void (m.fadeIn = v), 'fin')} />
          </Row>
          <Row label="Fade out">
            <Slider value={music.fadeOut} min={0} max={10} step={0.5} format={(v) => `${v}s`} onChange={(v) => set((m) => void (m.fadeOut = v), 'fout')} />
          </Row>
          <Row label="Start at">
            <Slider value={music.offset} min={0} max={Math.max(0, Math.floor(asset.duration ?? 120) - 1)} step={0.5} format={(v) => `${v}s`} onChange={(v) => set((m) => void (m.offset = v), 'moff')} />
          </Row>
          <Row label="Loop">
            <Toggle value={music.loop} onChange={(v) => set((m) => void (m.loop = v))} label="Repeat if the video is longer than the song" />
          </Row>
        </>
      ) : (
        <div style={{ textAlign: 'center', padding: '14px 0 20px' }}>
          <div className="big-check" style={{ background: 'linear-gradient(135deg,#22d3ee,#8b6cff)' }}>
            <Music size={28} color="#fff" />
          </div>
          <p className="empty-note" style={{ margin: '0 0 14px' }}>
            Add a song to play under the whole video. It fades in and out automatically.
          </p>
          <button className="btn primary" onClick={pickMusic}>
            <Upload size={14} /> Choose an audio file…
          </button>
        </div>
      )}
      <VoiceSettings />
      <div className="section-title" style={{ marginTop: 16 }}>
        Sound effects
      </div>
      <Row label="Volume">
        <Slider value={project.sfxVolume} min={0} max={1.5} step={0.05} format={(v) => (v ? `${Math.round(v * 100)}%` : 'Off')} onChange={(v) => commit((d) => void (d.sfxVolume = v), 'sfxvol')} />
      </Row>
      <Row label="Try one">
        <button className="btn small" onClick={() => playSfx('whoosh', project.sfxVolume)}>
          <Volume2 size={13} /> Whoosh
        </button>
      </Row>
    </Modal>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Preview from start / from this slide', 'F5 / Shift+F5'],
  ['Play this slide on the canvas', 'Space'],
  ['New slide', 'Ctrl+M'],
  ['Duplicate slide or element', 'Ctrl+D'],
  ['Previous / next slide', 'PgUp / PgDn'],
  ['Undo / redo', 'Ctrl+Z / Ctrl+Y'],
  ['Copy / paste (images too)', 'Ctrl+C / Ctrl+V'],
  ['Delete', 'Del'],
  ['Nudge (10px with Shift)', 'Arrow keys'],
  ['Bring forward / send back', 'Ctrl+] / Ctrl+['],
  ['Edit text', 'Enter or double-click'],
  ['Select all', 'Ctrl+A'],
  ['Add text box', 'T'],
  ['Import media', 'Ctrl+I'],
  ['Save / save as', 'Ctrl+S / Ctrl+Shift+S'],
  ['Open', 'Ctrl+O'],
  ['Export video', 'Ctrl+E'],
  ['Skip snapping while dragging', 'Hold Alt'],
];

export function ShortcutsDialog() {
  return (
    <Modal title="Keyboard shortcuts" icon={<Keyboard size={18} color="#a993ff" />} onClose={() => useEditor.getState().setModal(null)} width={480}>
      <div className="shortcut-list">
        {SHORTCUTS.flatMap(([a, b]) => [
          <span key={a}>{a}</span>,
          <span key={b + a}>
            <kbd>{b}</kbd>
          </span>,
        ])}
      </div>
    </Modal>
  );
}

function VoiceSettings() {
  const project = useEditor((s) => s.project);
  const status = useVoice((s) => s.status);
  const { commit } = useEditor.getState();
  const v = project.voice;
  const set = (fn: (x: typeof v) => void, merge?: string) => commit((d) => fn(d.voice), merge);
  const scripted = project.slides.filter((s) => s.notes.trim()).length;
  const narrated = project.slides.filter((s) => s.narration).length;
  useEffect(() => {
    refreshVoiceStatus();
  }, []);
  return (
    <>
      <div className="section-title" style={{ marginTop: 18 }}>
        Narration voice
      </div>
      <Row label="Voice">
        <Select
          value={v.voice}
          onChange={(key) => set((x) => void (x.voice = key))}
          options={VOICES.map((o) => ({ value: o.key, label: `${status?.voices.includes(o.key) ? '✓ ' : ''}${o.label} · ${o.accent}${o.free ? '' : ' · personal use only'}` }))}
        />
      </Row>
      {!VOICES.find((o) => o.key === v.voice)?.free && (
        <div className="notice" style={{ marginBottom: 10 }}>
          This voice's license ({VOICES.find((o) => o.key === v.voice)?.license ?? 'unknown'}) doesn't allow commercial use. Pick Kristin, John, Norman or Joe for videos you will sell or use for business.
        </div>
      )}
      <Row label="Speed">
        <Slider value={v.speed} min={0.7} max={1.4} step={0.05} format={(x) => `${x.toFixed(2)}×`} onChange={(x) => set((y) => void (y.speed = x), 'vspeed')} />
      </Row>
      <Row label="Music while talking">
        <Slider value={v.duck} min={0} max={1} step={0.05} format={(x) => (x >= 1 ? 'No change' : `${Math.round(x * 100)}%`)} onChange={(x) => set((y) => void (y.duck = x), 'duck')} />
      </Row>
      <Row label="Slide length">
        <Toggle value={v.fitSlides} onChange={(x) => set((y) => void (y.fitSlides = x))} label="Lengthen slides to fit the narration" />
      </Row>
      <Row full>
        <button className="btn block" disabled={!scripted} onClick={() => narrateAll()}>
          <Mic size={14} /> Narrate all slides ({scripted} with a script{narrated ? `, ${narrated} done` : ''})
        </button>
      </Row>
      <div className="empty-note">
        Write each slide's script in the <b>Narration</b> box (click an empty part of the slide to see it). Voices run on this computer: the first use downloads the voice once (about 60 MB), then works offline.
      </div>
    </>
  );
}
