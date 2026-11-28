import { useEffect, useMemo, useState } from 'react';
import { FileText, FolderOpen, LifeBuoy, GraduationCap, Images, ListTree, Monitor, Music, Smartphone, Sparkles, Wand2 } from 'lucide-react';
import { emptyProject } from '@shared/project';
import { LAYOUT_NAMES, OUTLINE_EXAMPLE, outlineLayout, outlineToSlides, parseOutline } from '@shared/outline';
import { DEFAULT_PHOTO_OPTIONS, photoSlides, type PhotoShowOptions, type PhotoTransitionStyle } from '@shared/photoShow';
import { TEMPLATES } from '@shared/templates';
import type { Asset, Aspect, Project, Slide } from '@shared/types';
import { STAGE } from '@shared/types';
import { openProject } from '../lib/fileOps';
import { pickMusic, probe } from '../lib/media';
import { assetUrl, StageProvider } from '../stage/StageContext';
import { FitStage, SlideView } from '../stage/SlideView';
import { useEditor } from '../store';
import { Chips, Modal, Row, Segmented, Slider, Toggle } from './ui/controls';

/** Replace the deck (fresh project) or insert slides after the current one. */
function applySlides(slides: Slide[], mode: 'replace' | 'add', extra?: (d: Project) => void, name?: string) {
  const st = useEditor.getState();
  if (!slides.length) return;
  if (mode === 'replace') {
    const fresh: Project = { ...emptyProject(st.project.aspect, st.project.themeId), brand: st.project.brand, assets: { ...st.project.assets }, music: st.project.music, voice: st.project.voice, slides, name: name ?? st.project.name };
    extra?.(fresh);
    st.commit((d) => {
      Object.assign(d, fresh);
    });
  } else {
    st.commit((d) => {
      const i = d.slides.findIndex((s) => s.id === st.slideId);
      d.slides.splice(i + 1, 0, ...(slides as never[]));
      extra?.(d as Project);
    });
  }
  st.selectSlide(slides[0].id);
  st.setModal(null);
  st.toast(`Added ${slides.length} slide${slides.length === 1 ? '' : 's'}`, 'success');
}

// ── Welcome ────────────────────────────────────────────────────────────────

export function WelcomeDialog() {
  const st = useEditor.getState();
  const [showAtStart, setShowAtStart] = useState(localStorage.getItem('sf.welcome') !== 'off');
  const close = () => st.setModal(null);
  const startWith = async (project: Project) => {
    if (st.dirty && !window.confirm('You have unsaved changes. Discard them?')) return;
    await window.sf.newWorkspace();
    st.load(project, null);
    window.sf.clearRecovery();
    st.setModal(null);
  };
  const blank = (aspect: Aspect) => startWith(emptyProject(aspect, st.project.themeId));
  const previews = useMemo(() => TEMPLATES.map((t) => ({ t, project: t.build() })), []);
  const [recovery, setRecovery] = useState<{ name: string; savedAt: number } | null>(null);
  useEffect(() => {
    window.sf.getRecovery().then((r) => r && !useEditor.getState().dirty && setRecovery(r));
  }, []);
  const restore = async () => {
    const res = await window.sf.restoreRecovery();
    if (!res) return;
    st.load(res.project, res.filePath || null);
    useEditor.setState({ dirty: true });
    st.setModal(null);
    st.toast('Your unsaved work is back. Press Ctrl+S to save it.', 'success');
  };

  return (
    <Modal title="Welcome to SlideForge" icon={<Sparkles size={18} color="#a993ff" />} onClose={close} width={860}>
      {recovery && (
        <div className="notice ok" style={{ alignItems: 'center' }}>
          <LifeBuoy size={16} />
          <span style={{ flex: 1 }}>
            SlideForge closed before “{recovery.name}” was saved. Your work from {new Date(recovery.savedAt).toLocaleString()} can be restored.
          </span>
          <button className="btn small primary" onClick={restore}>
            Restore it
          </button>
          <button
            className="btn small ghost"
            onClick={() => {
              window.sf.clearRecovery();
              setRecovery(null);
            }}
          >
            Discard
          </button>
        </div>
      )}
      <p className="empty-note" style={{ margin: '0 0 16px', fontSize: 13 }}>
        What would you like to make? You can change everything later.
      </p>
      <div className="start-grid">
        <button className="start-card hero" onClick={() => startWith(TEMPLATES[0].build())}>
          <GraduationCap size={26} />
          <b>Learn SlideForge</b>
          <small>New here? A 2-minute guided tour that you can edit as you go.</small>
        </button>
        <button className="start-card" onClick={() => blank('16:9')}>
          <Monitor size={22} />
          <b>Blank presentation</b>
          <small>Widescreen 16:9 for screens and YouTube</small>
        </button>
        <button className="start-card" onClick={() => blank('9:16')}>
          <Smartphone size={22} />
          <b>Vertical video</b>
          <small>9:16 for Reels, TikTok and Shorts</small>
        </button>
        <button className="start-card" onClick={() => st.setModal('photos')}>
          <Images size={22} />
          <b>Photo slideshow</b>
          <small>Pick a folder of photos, get a moving slideshow</small>
        </button>
        <button className="start-card" onClick={() => st.setModal('outline')}>
          <ListTree size={22} />
          <b>From an outline</b>
          <small>Paste your notes, get finished slides</small>
        </button>
        <button
          className="start-card"
          onClick={async () => {
            close();
            await openProject();
          }}
        >
          <FolderOpen size={22} />
          <b>Open a project</b>
          <small>Continue a saved .sforge file</small>
        </button>
      </div>
      <div className="section-title" style={{ marginTop: 22 }}>
        Templates
      </div>
      <div className="template-row">
        {previews.map(({ t, project }) => {
          const { w, h } = STAGE[t.aspect];
          const cw = t.aspect === '16:9' ? 176 : 56;
          return (
            <button key={t.id} className="template-card" onClick={() => startWith(t.build())}>
              <div className="template-thumb">
                <StageProvider project={project} mode="thumb">
                  <FitStage width={cw} height={(cw * h) / w} aspect={t.aspect}>
                    <SlideView slide={project.slides[0]} time={null} />
                  </FitStage>
                </StageProvider>
              </div>
              <b>{t.name}</b>
              <small>{t.description}</small>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 16 }}>
        <Toggle
          value={showAtStart}
          onChange={(v) => {
            setShowAtStart(v);
            localStorage.setItem('sf.welcome', v ? 'on' : 'off');
          }}
          label="Show this screen when SlideForge starts"
        />
      </div>
    </Modal>
  );
}

// ── Outline → slides ───────────────────────────────────────────────────────

export function OutlineDialog() {
  const project = useEditor((s) => s.project);
  const st = useEditor.getState();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'replace' | 'add'>(project.slides.length <= 1 ? 'replace' : 'add');
  const parsed = useMemo(() => parseOutline(text), [text]);

  return (
    <Modal
      title="Create slides from an outline"
      icon={<ListTree size={18} color="#a993ff" />}
      onClose={() => st.setModal(null)}
      width={900}
      footer={
        <>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'add', label: 'Add after this slide' },
              { value: 'replace', label: 'Replace all slides' },
            ]}
          />
          <span style={{ flex: 1 }} />
          <button className="btn ghost" onClick={() => st.setModal(null)}>
            Cancel
          </button>
          <button className="btn primary" disabled={!parsed.length} onClick={() => applySlides(outlineToSlides(text, project.aspect), mode, undefined, mode === 'replace' ? parsed[0]?.title : undefined)}>
            <Wand2 size={14} /> Create {parsed.length || ''} slide{parsed.length === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 18 }}>
        <div>
          <textarea
            className="textarea"
            style={{ minHeight: 360, fontSize: 13.5 }}
            autoFocus
            placeholder={'Type or paste your outline here, for example:\n\n# My big idea\nWhy it matters\n\n# Three reasons\n- It saves time\n- It is easy\n- People love it'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <button className="btn small ghost" onClick={() => setText(OUTLINE_EXAMPLE)}>
              <FileText size={13} /> Show me an example
            </button>
            <label className="btn small ghost" style={{ cursor: 'pointer' }}>
              <FolderOpen size={13} /> Open a file…
              <input
                type="file"
                accept=".md,.txt,.markdown,text/plain,text/markdown"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) setText(await file.text());
                }}
              />
            </label>
          </div>
        </div>
        <div>
          <div className="section-title">How to write it</div>
          <div className="outline-help">
            <div>
              <code># Heading</code> or a plain line → a new slide
            </div>
            <div>
              <code>- point</code> or an indented line → a bullet
            </div>
            <div>
              <code>&gt; quote</code> then <code>— Name</code> → a quote slide
            </div>
            <div>
              <code># 87% of people…</code> → a big number slide
            </div>
            <div>
              <code>Say: …</code> → the narration script
            </div>
          </div>
          <div className="section-title" style={{ marginTop: 16 }}>
            Preview · {parsed.length} slide{parsed.length === 1 ? '' : 's'}
          </div>
          <div className="outline-preview">
            {parsed.map((o, i) => (
              <div key={i} className="outline-row">
                <span className="n">{i + 1}</span>
                <span className="chip on">{LAYOUT_NAMES[outlineLayout(o, i, parsed.length)]}</span>
                <span className="t">{o.quote ? `“${o.quote.text}”` : o.title || '(untitled)'}</span>
                {o.notes.length > 0 && <span title="Has a narration script">🎙</span>}
              </div>
            ))}
            {!parsed.length && <div className="empty-note">Your slides will be listed here as you type.</div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ── Photo slideshow ────────────────────────────────────────────────────────

const TRANSITIONS: { value: PhotoTransitionStyle; label: string }[] = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'fade', label: 'Crossfade' },
  { value: 'zoom', label: 'Zoom' },
  { value: 'pushLeft', label: 'Push' },
  { value: 'dip', label: 'Dip to black' },
];

export function PhotoDialog() {
  const project = useEditor((s) => s.project);
  const pending = useEditor((s) => s.pendingMedia);
  const st = useEditor.getState();
  const [media, setMedia] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [opts, setOpts] = useState<PhotoShowOptions>(DEFAULT_PHOTO_OPTIONS);
  const [mode, setMode] = useState<'replace' | 'add'>(project.slides.length <= 1 ? 'replace' : 'add');
  const set = (p: Partial<PhotoShowOptions>) => setOpts((o) => ({ ...o, ...p }));
  const visual = media.filter((m) => m.kind !== 'audio');
  const music = project.music ? project.assets[project.music.assetId] : undefined;

  const take = async (assets: Asset[]) => {
    if (!assets.length) return;
    setLoading(true);
    const probed = await Promise.all(assets.map(probe));
    setMedia((m) => [...m, ...probed]);
    const audio = probed.find((a) => a.kind === 'audio');
    if (audio)
      st.commit((d) => {
        d.assets[audio.id] = audio;
        d.music = { assetId: audio.id, volume: 0.7, fadeIn: 1.5, fadeOut: 3, offset: 0, loop: true };
      });
    setLoading(false);
  };

  useEffect(() => {
    if (pending.length) {
      take(pending);
      useEditor.setState({ pendingMedia: [] });
    }
    // Runs when media is handed over by a folder drop.
  }, [pending]);

  const totalSec = visual.reduce((a, m) => a + (m.kind === 'video' ? Math.min(15, m.duration ?? opts.seconds) : opts.seconds), 0) + (opts.title ? 3.5 : 0);

  const create = () => {
    const slides = photoSlides(visual, project.aspect, opts);
    applySlides(
      slides,
      mode,
      (d) => {
        for (const a of visual) d.assets[a.id] = a;
      },
      opts.title || undefined
    );
  };

  return (
    <Modal
      title="Photo slideshow"
      icon={<Images size={18} color="#22d3ee" />}
      onClose={() => st.setModal(null)}
      width={820}
      footer={
        <>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'add', label: 'Add after this slide' },
              { value: 'replace', label: 'Replace all slides' },
            ]}
          />
          <span style={{ flex: 1 }} />
          <span className="empty-note">{visual.length ? `${visual.length} items · about ${Math.round(totalSec)}s` : ''}</span>
          <button className="btn primary" disabled={!visual.length} onClick={create}>
            <Wand2 size={14} /> Make my slideshow
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button className="btn primary" onClick={async () => take(await window.sf.importFolder())}>
          <FolderOpen size={14} /> Choose a folder…
        </button>
        <button className="btn" onClick={async () => take(await window.sf.importMedia(['image', 'video']))}>
          <Images size={14} /> Choose photos…
        </button>
        {media.length > 0 && (
          <button className="btn ghost" onClick={() => setMedia([])}>
            Clear
          </button>
        )}
        <span className="empty-note" style={{ alignSelf: 'center', marginLeft: 6 }}>
          Tip: you can also drag a folder onto the slide list.
        </span>
      </div>
      <div className="photo-grid">
        {visual.map((m) =>
          m.kind === 'image' ? (
            <img key={m.id} src={assetUrl({ ...project, assets: { [m.id]: m } }, m.id) ?? ''} alt="" />
          ) : (
            <div key={m.id} className="photo-video">▶ {Math.round(m.duration ?? 0)}s</div>
          )
        )}
        {!visual.length && <div className="empty-note photo-empty">{loading ? 'Loading…' : 'Your photos and videos will appear here, in name order.'}</div>}
      </div>
      <div className="grid2" style={{ gap: '4px 22px', marginTop: 16 }}>
        <Row label="Title slide">
          <input className="input" placeholder="Optional, e.g. Summer 2026" value={opts.title} onChange={(e) => set({ title: e.target.value })} />
        </Row>
        <Row label="Each photo">
          <Slider value={opts.seconds} min={2} max={10} step={0.5} format={(v) => `${v}s`} onChange={(v) => set({ seconds: v })} />
        </Row>
        <Row label="Photos">
          <Segmented
            value={opts.fit}
            onChange={(v) => set({ fit: v })}
            options={[
              { value: 'fill', label: 'Fill the screen', title: 'Crop photos so they fill the frame' },
              { value: 'fit', label: 'Show whole photo', title: 'Show the full photo over a blurred copy' },
            ]}
          />
        </Row>
        <Row label="Music">
          <button className="btn small" onClick={pickMusic}>
            <Music size={13} /> {music ? music.name : 'Add a song…'}
          </button>
        </Row>
        <Row label="Effects">
          <div style={{ display: 'grid', gap: 8 }}>
            <Toggle value={opts.kenBurns} onChange={(v) => set({ kenBurns: v })} label="Gentle pan & zoom" />
            <Toggle value={opts.captions} onChange={(v) => set({ captions: v })} label="Captions from file names" />
          </div>
        </Row>
        <Row label="Transitions">
          <Chips value={opts.transition} onChange={(v) => set({ transition: v })} options={TRANSITIONS} />
        </Row>
      </div>
    </Modal>
  );
}
