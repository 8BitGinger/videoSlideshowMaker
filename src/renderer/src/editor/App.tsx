import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useVoice } from '../lib/voice';
import { makeFreeElement } from '@shared/elements';
import { newProject, openProject, saveProject } from '../lib/fileOps';
import { pasteAnything, pickAndPlace } from '../lib/media';
import { getSlide, useEditor } from '../store';
import { Canvas } from './Canvas';
import { MusicDialog, ShortcutsDialog, ThemeGallery } from './Dialogs';
import { OutlineDialog, PhotoDialog, WelcomeDialog } from './QuickStart';
import { ExportDialog } from './ExportDialog';
import { Inspector } from './inspector/Inspector';
import { PreviewPlayer } from './PreviewPlayer';
import { SlideStrip } from './SlideStrip';
import { Timeline } from './Timeline';
import { TopBar } from './TopBar';

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useEditor.getState();
      if (st.modal) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      // Work everywhere, even while typing.
      if (ctrl && k === 's') {
        e.preventDefault();
        return saveProject(e.shiftKey);
      }
      if (ctrl && k === 'o') {
        e.preventDefault();
        return openProject();
      }
      if (ctrl && k === 'e') {
        e.preventDefault();
        return st.setModal('export');
      }
      if (e.key === 'F5') {
        e.preventDefault();
        const idx = st.project.slides.filter((s) => !s.skip).findIndex((s) => s.id === st.slideId);
        return st.setModal('preview', e.shiftKey ? Math.max(0, idx) : 0);
      }
      if (isTyping(e)) return;

      const slides = st.project.slides;
      const idx = slides.findIndex((s) => s.id === st.slideId);
      const sel = st.selection;
      if (ctrl && k === 'z' && !e.shiftKey) return void (e.preventDefault(), st.undo());
      if ((ctrl && k === 'y') || (ctrl && e.shiftKey && k === 'z')) return void (e.preventDefault(), st.redo());
      if (ctrl && k === 'n') return void (e.preventDefault(), newProject());
      if (ctrl && k === 'm') return void (e.preventDefault(), st.addSlide(getSlide().layout === 'title' ? 'bullets' : getSlide().layout));
      if (ctrl && k === 'i') return void (e.preventDefault(), pickAndPlace(['image', 'video']));
      if (ctrl && k === 'a') return void (e.preventDefault(), st.select(getSlide().elements.filter((x) => !x.hidden && !x.locked).map((x) => x.id)));
      if (ctrl && k === 'c') {
        st.copySelection();
        // Replace any image on the system clipboard so Ctrl+V pastes these elements.
        if (sel.length) navigator.clipboard.writeText('SlideForge elements').catch(() => {});
        return;
      }
      if (ctrl && k === 'x') {
        st.copySelection();
        navigator.clipboard.writeText('SlideForge elements').catch(() => {});
        return st.deleteSelection();
      }
      if (ctrl && k === 'v') return void (e.preventDefault(), pasteAnything());
      if (ctrl && k === 'd') {
        e.preventDefault();
        return sel.length ? st.duplicateSelection() : st.duplicateSlide(st.slideId);
      }
      if (ctrl && e.key === ']') return st.arrange(e.shiftKey ? 'front' : 'forward');
      if (ctrl && e.key === '[') return st.arrange(e.shiftKey ? 'back' : 'backward');
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        return sel.length ? st.deleteSelection() : st.deleteSlide(st.slideId);
      }
      if (e.key === 'Escape') {
        if (st.slidePlaying || st.playhead !== null) {
          st.setSlidePlaying(false);
          return st.setPlayhead(null);
        }
        return st.select([]);
      }
      if (e.key === 'PageDown' || (e.key === 'ArrowDown' && !sel.length)) {
        e.preventDefault();
        return idx < slides.length - 1 && st.selectSlide(slides[idx + 1].id);
      }
      if (e.key === 'PageUp' || (e.key === 'ArrowUp' && !sel.length)) {
        e.preventDefault();
        return idx > 0 && st.selectSlide(slides[idx - 1].id);
      }
      if (e.key.startsWith('Arrow') && sel.length) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0;
        const dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
        return st.commit((dr) => {
          dr.slides.find((s) => s.id === st.slideId)?.elements.forEach((x) => {
            if (sel.includes(x.id) && !x.locked) {
              x.x += dx;
              x.y += dy;
            }
          });
        }, 'nudge');
      }
      if (e.key === ' ') {
        e.preventDefault();
        const dur = getSlide().duration;
        if (!st.slidePlaying && (st.playhead === null || st.playhead >= dur)) st.setPlayhead(0);
        return st.setSlidePlaying(!st.slidePlaying);
      }
      if (e.key === 'Enter' && sel.length === 1) {
        const el = getSlide().elements.find((x) => x.id === sel[0]);
        if (el && (el.type === 'text' || el.type === 'list' || el.type === 'code')) {
          e.preventDefault();
          return st.setEditing(el.id);
        }
      }
      if (k === 't' && !ctrl && !e.altKey) return st.addElements([makeFreeElement('text', st.project.aspect)]);
      if (e.key === '?') return st.setModal('shortcuts');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  const modal = useEditor((s) => s.modal);
  const name = useEditor((s) => s.project.name);
  const dirty = useEditor((s) => s.dirty);
  const toasts = useEditor((s) => s.toasts);
  const voiceJob = useVoice((s) => s.job);
  useShortcuts();

  useEffect(() => {
    if (localStorage.getItem('sf.welcome') === 'off') useEditor.getState().setModal(null);
    window.sf.initialProject().then((res) => {
      if (!res) return;
      useEditor.getState().load(res.project, res.filePath);
      useEditor.getState().setModal(null);
    });
    // Dropping files outside the canvas should not navigate the window away.
    const stop = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  // Autosave unsaved work every 30 seconds for crash recovery.
  useEffect(() => {
    let last: unknown = null;
    const timer = setInterval(() => {
      const { project, filePath, dirty: isDirty } = useEditor.getState();
      if (!isDirty || project === last) return;
      last = project;
      window.sf.autosave(project, filePath).catch(() => {});
    }, 30000);
    // A project file opened while SlideForge is already running.
    const off = window.sf.onOpenPath(async (file) => {
      if (useEditor.getState().dirty && !window.confirm('You have unsaved changes. Discard them and open the other project?')) return;
      try {
        const res = await window.sf.openProjectPath(file);
        useEditor.getState().load(res.project, res.filePath);
        useEditor.getState().setModal(null);
        window.sf.clearRecovery();
      } catch (err) {
        useEditor.getState().toast(`Could not open the project: ${(err as Error).message}`, 'error');
      }
    });
    return () => {
      clearInterval(timer);
      off();
    };
  }, []);

  useEffect(() => {
    window.sf.setDirty(dirty);
    window.sf.setTitle(`${dirty ? '• ' : ''}${name} — SlideForge`);
  }, [dirty, name]);

  return (
    <div className="app">
      <TopBar />
      <SlideStrip />
      <Canvas />
      <Timeline />
      <Inspector />
      {modal === 'preview' && <PreviewPlayer />}
      {modal === 'export' && <ExportDialog />}
      {modal === 'themes' && <ThemeGallery />}
      {modal === 'music' && <MusicDialog />}
      {modal === 'shortcuts' && <ShortcutsDialog />}
      {modal === 'welcome' && <WelcomeDialog />}
      {modal === 'outline' && <OutlineDialog />}
      {modal === 'photos' && <PhotoDialog />}
      {voiceJob && (
        <div className="job-pill">
          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Loader2 size={14} className="spin" /> {voiceJob.label}
          </span>
          <div className={`progress${voiceJob.pct === null ? ' indeterminate' : ''}`}>
            <div style={{ width: `${(voiceJob.pct ?? 0) * 100}%` }} />
          </div>
        </div>
      )}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
