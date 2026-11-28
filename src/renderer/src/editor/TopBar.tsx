import { useRef, useState } from 'react';
import { ChevronDown, GraduationCap, Images, ListTree, Download, FilePlus2, FolderOpen, ImagePlus, Keyboard, Monitor, Music, Palette, Play, Redo2, Save, Smartphone, Undo2 } from 'lucide-react';
import { getTheme } from '@shared/themes';
import { newProject, openProject, saveProject } from '../lib/fileOps';
import { pickAndPlace } from '../lib/media';
import { useEditor } from '../store';
import { Menu, Popover, Segmented } from './ui/controls';

export function TopBar() {
  const name = useEditor((s) => s.project.name);
  const aspect = useEditor((s) => s.project.aspect);
  const themeId = useEditor((s) => s.project.themeId);
  const hasMusic = useEditor((s) => !!s.project.music);
  const dirty = useEditor((s) => s.dirty);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const { commit, undo, redo, setAspect, setModal } = useEditor.getState();
  const fileBtn = useRef<HTMLButtonElement>(null);
  const [fileOpen, setFileOpen] = useState(false);
  const theme = getTheme(themeId);

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff">
            <path d="M5 3l14 9-14 9V3z" />
          </svg>
        </span>
        SlideForge
      </div>
      <button ref={fileBtn} className="btn ghost small" onClick={() => setFileOpen((o) => !o)}>
        File <ChevronDown size={13} />
      </button>
      {fileOpen && (
        <Popover anchor={fileBtn.current} onClose={() => setFileOpen(false)}>
          <Menu
            onClose={() => setFileOpen(false)}
            items={[
              { label: 'New 16:9 deck', icon: <FilePlus2 size={15} />, kbd: 'Ctrl+N', onClick: () => newProject('16:9') },
              { label: 'New 9:16 vertical deck', icon: <Smartphone size={15} />, onClick: () => newProject('9:16') },
              { label: 'Open…', icon: <FolderOpen size={15} />, kbd: 'Ctrl+O', onClick: () => openProject() },
              { label: 'Templates & tutorial…', icon: <GraduationCap size={15} />, onClick: () => setModal('welcome') },
              '-',
              { label: 'New from outline…', icon: <ListTree size={15} />, onClick: () => setModal('outline') },
              { label: 'Photo slideshow…', icon: <Images size={15} />, onClick: () => setModal('photos') },
              '-',
              { label: 'Save', icon: <Save size={15} />, kbd: 'Ctrl+S', onClick: () => saveProject() },
              { label: 'Save as…', icon: <Save size={15} />, kbd: 'Ctrl+Shift+S', onClick: () => saveProject(true) },
              '-',
              { label: 'Import images or video…', icon: <ImagePlus size={15} />, kbd: 'Ctrl+I', onClick: () => pickAndPlace(['image', 'video']) },
              { label: 'Export video…', icon: <Download size={15} />, kbd: 'Ctrl+E', onClick: () => setModal('export') },
              '-',
              { label: 'Keyboard shortcuts', icon: <Keyboard size={15} />, kbd: '?', onClick: () => setModal('shortcuts') },
            ]}
          />
        </Popover>
      )}
      <div className="divider" />
      <input
        className="project-name"
        value={name}
        spellCheck={false}
        onChange={(e) => commit((d) => void (d.name = e.target.value), 'name')}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      {dirty && <span className="dirty-dot" title="Unsaved changes" />}
      <button className="icon-btn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">
        <Undo2 size={16} />
      </button>
      <button className="icon-btn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">
        <Redo2 size={16} />
      </button>
      <div className="spacer" />
      <Segmented
        value={aspect}
        onChange={(a) => setAspect(a)}
        options={[
          { value: '16:9', label: <><Monitor size={14} /> 16:9</>, title: 'Landscape 1920×1080' },
          { value: '9:16', label: <><Smartphone size={14} /> 9:16</>, title: 'Vertical 1080×1920 for Reels, TikTok and Shorts' },
        ]}
      />
      <div className="divider" />
      <button className="btn" onClick={() => setModal('themes')} title="Change the look of the whole deck">
        <span className="dots">
          <span style={{ background: theme.colors.accent }} />
          <span style={{ background: theme.colors.accent2 }} />
        </span>
        <Palette size={14} /> {theme.name}
      </button>
      <button className={`btn${hasMusic ? '' : ''}`} onClick={() => setModal('music')} title="Background music, narration voice and sound effects">
        <Music size={14} color={hasMusic ? '#22d3ee' : undefined} /> Music &amp; voice
      </button>
      <button className="btn" onClick={() => setModal('preview', 0)} title="Preview from the start (F5)">
        <Play size={14} /> Preview
      </button>
      <button className="btn primary" onClick={() => setModal('export')}>
        <Download size={15} /> Export
      </button>
    </header>
  );
}
