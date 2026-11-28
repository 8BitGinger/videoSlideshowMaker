import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Clapperboard, FolderOpen, Play, Presentation } from 'lucide-react';
import type { ExportProgress, Quality } from '@shared/ipc';
import { buildTimeline, formatTime } from '@shared/timeline';
import { useEditor } from '../store';
import { Modal, Toggle } from './ui/controls';

type Res = '720' | '1080' | '2160';
const RES: Record<Res, { label: string; note: string; k: number }> = {
  '720': { label: '720p', note: 'Fast drafts', k: 2 / 3 },
  '1080': { label: '1080p', note: 'Full HD', k: 1 },
  '2160': { label: '4K', note: 'Slow, crisp', k: 2 },
};

export function ExportDialog() {
  const project = useEditor((s) => s.project);
  const close = () => useEditor.getState().setModal(null);
  const [res, setRes] = useState<Res>('1080');
  const [fps, setFps] = useState(30);
  const [quality, setQuality] = useState<Quality>('standard');
  const [audio, setAudio] = useState(true);
  const [format, setFormat] = useState<'mp4' | 'pptx'>('mp4');
  const [clips, setClips] = useState(true);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [ff, setFf] = useState<{ ok: boolean; version?: string } | null>(null);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const timeline = useMemo(() => buildTimeline(project), [project]);
  const portrait = project.aspect === '9:16';
  const base = portrait ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 };
  const width = Math.round((base.w * RES[res].k) / 2) * 2;
  const height = Math.round((base.h * RES[res].k) / 2) * 2;
  const frames = Math.ceil((timeline.totalMs / 1000) * fps);
  const running = progress && (progress.phase === 'preparing' || progress.phase === 'rendering' || progress.phase === 'audio');

  useEffect(() => {
    window.sf.ffmpegStatus().then(setFf);
    return window.sf.onExportProgress(setProgress);
  }, []);

  const start = async () => {
    const safe = project.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'slideshow';
    const outPath = await window.sf.chooseExportPath(safe, format);
    if (!outPath) return;
    setProgress({ phase: 'preparing', frame: 0, frames, elapsedMs: 0, etaMs: 0 });
    const result = await window.sf.startExport({ format, pptx: { clips, autoAdvance }, project, outPath, width, height, fps, quality, audio });
    setProgress(result);
  };

  const pct = progress && progress.frames ? (progress.frame / progress.frames) * 100 : 0;

  return (
    <Modal title="Export" icon={<Clapperboard size={18} color="#a993ff" />} onClose={() => !running && close()} width={580}>
      {progress && progress.phase !== 'error' && progress.phase !== 'cancelled' ? (
        progress.phase === 'done' ? (
          <div style={{ textAlign: 'center', padding: '10px 0 6px' }}>
            <div className="big-check">
              <Check size={30} color="#fff" />
            </div>
            <h3 style={{ margin: '0 0 6px' }}>{format === 'pptx' ? 'Your presentation is ready' : 'Your video is ready'}</h3>
            <div className="empty-note" style={{ marginBottom: 18, wordBreak: 'break-all' }}>
              {progress.outPath} · rendered in {formatTime(progress.elapsedMs)}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button className="btn primary" onClick={() => window.sf.openPath(progress.outPath!)}>
                <Play size={14} /> {format === 'pptx' ? 'Open in PowerPoint' : 'Play video'}
              </button>
              <button className="btn" onClick={() => window.sf.showInFolder(progress.outPath!)}>
                <FolderOpen size={14} /> Show in folder
              </button>
              <button className="btn ghost" onClick={close}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <div style={{ padding: '8px 0' }}>
            <div style={{ fontWeight: 600, marginBottom: 12 }}>
              {progress.message ?? (progress.phase === 'preparing' ? 'Preparing…' : progress.phase === 'audio' ? 'Mixing audio and saving…' : 'Rendering frames…')}
            </div>
            <div className={`progress${progress.phase !== 'rendering' ? ' indeterminate' : ''}`}>
              <div style={{ width: `${pct}%` }} />
            </div>
            <div className="stat-line">
              <span>
                {progress.frame} / {progress.frames || frames} frames
              </span>
              <span>{progress.phase === 'rendering' && progress.etaMs ? `about ${formatTime(progress.etaMs)} left` : ''}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
              <button className="btn danger" onClick={() => window.sf.cancelExport()}>
                Cancel
              </button>
            </div>
          </div>
        )
      ) : (
        <>
          {progress?.phase === 'error' && (
            <div className="notice">
              <AlertTriangle size={16} /> <span>Export failed: {progress.message}</span>
            </div>
          )}
          {ff && !ff.ok && (
            <div className="notice">
              <AlertTriangle size={16} />
              <span>
                ffmpeg was not found. Install it and make sure it is on your PATH (or set SLIDEFORGE_FFMPEG), then reopen this dialog.
              </span>
            </div>
          )}
          <div className="section-title">Format</div>
          <div className="option-cards" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
            <div className={`option-card${format === 'mp4' ? ' on' : ''}`} onClick={() => setFormat('mp4')}>
              <b>
                <Clapperboard size={13} /> MP4 video
              </b>
              <small>Plays everywhere, with all animations and sound</small>
            </div>
            <div className={`option-card${format === 'pptx' ? ' on' : ''}`} onClick={() => setFormat('pptx')}>
              <b>
                <Presentation size={13} /> PowerPoint
              </b>
              <small>Each slide looks exactly like SlideForge</small>
            </div>
          </div>
          <div className="section-title">Resolution · {width}×{height}</div>
          <div className="option-cards" style={{ marginBottom: 16 }}>
            {(Object.keys(RES) as Res[]).map((r) => (
              <div key={r} className={`option-card${res === r ? ' on' : ''}`} onClick={() => setRes(r)}>
                <b>{RES[r].label}</b>
                <small>{RES[r].note}</small>
              </div>
            ))}
          </div>
          <div className="grid2" style={{ gap: 16, marginBottom: 16 }}>
            <div>
              <div className="section-title">Frame rate</div>
              <div className="segmented full">
                {[24, 30, 60].map((f) => (
                  <button key={f} className={fps === f ? 'on' : ''} onClick={() => setFps(f)}>
                    {f} fps
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="section-title">Quality</div>
              <div className="segmented full">
                {(['draft', 'standard', 'high'] as Quality[]).map((q) => (
                  <button key={q} className={quality === q ? 'on' : ''} onClick={() => setQuality(q)}>
                    {q[0].toUpperCase() + q.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {format === 'pptx' && (
            <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
              <div className="segmented full">
                <button className={clips ? 'on' : ''} onClick={() => setClips(true)}>
                  Animated slides play as video
                </button>
                <button className={!clips ? 'on' : ''} onClick={() => setClips(false)}>
                  Still pictures only
                </button>
              </div>
              <Toggle value={autoAdvance} onChange={setAutoAdvance} label="Advance slides automatically (like a video)" />
              <div className="empty-note">
                Slides are pictures, so text can't be edited in PowerPoint. Transitions use PowerPoint's closest match. Background music isn't included in PowerPoint files.
              </div>
            </div>
          )}
          <Toggle value={audio} onChange={setAudio} label={format === 'pptx' ? 'Include sound effects and video sound in clips' : 'Include music, narration, sound effects and video sound'} />
          <div className="stat-line" style={{ marginTop: 16 }}>
            <span>
              {timeline.slides.length} slides · {formatTime(timeline.totalMs)} long · {frames.toLocaleString()} frames
            </span>
            {ff?.ok && <span>ffmpeg {ff.version}</span>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
            <button className="btn ghost" onClick={close}>
              Cancel
            </button>
            <button className="btn primary" disabled={!ff?.ok || !timeline.slides.length} onClick={start}>
              {format === 'pptx' ? <Presentation size={14} /> : <Clapperboard size={14} />} {format === 'pptx' ? 'Export PowerPoint…' : 'Export MP4…'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
