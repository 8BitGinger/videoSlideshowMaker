import { memo, useDeferredValue, useRef, useState } from 'react';
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Copy, EyeOff, Plus, Trash2, Eye, ArrowUp, ArrowDown, Images, ListTree } from 'lucide-react';
import { STAGE, type Project, type Slide } from '@shared/types';
import { StageProvider } from '../stage/StageContext';
import { FitStage, SlideView } from '../stage/SlideView';
import { useEditor } from '../store';
import { ContextMenu, Popover } from './ui/controls';
import { LayoutGrid } from './LayoutGrid';

const THUMB_W = 160;

const Thumb = memo(function Thumb({ slide, index, active, aspect }: { slide: Slide; index: number; active: boolean; aspect: Project['aspect'] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slide.id });
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const { selectSlide, duplicateSlide, deleteSlide, commit, moveSlide, project } = useEditor.getState();
  const { w, h } = STAGE[aspect];
  const height = aspect === '16:9' ? (THUMB_W * h) / w : 150;
  return (
    <div
      ref={setNodeRef}
      className={`thumb${active ? ' active' : ''}${isDragging ? ' dragging' : ''}${slide.skip ? ' skipped' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => selectSlide(slide.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        selectSlide(slide.id);
        setMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      <span className="thumb-num">{index + 1}</span>
      <div className="thumb-card" style={{ height }}>
        <FitStage width={THUMB_W} height={height} aspect={aspect}>
          <SlideView slide={slide} time={null} />
        </FitStage>
        <span className="thumb-meta">
          {slide.skip && <EyeOff size={10} />}
          {(slide.duration / 1000).toFixed(1)}s
        </span>
      </div>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Duplicate', icon: <Copy size={14} />, kbd: 'Ctrl+D', onClick: () => duplicateSlide(slide.id) },
            {
              label: slide.skip ? 'Include in video' : 'Skip in video',
              icon: slide.skip ? <Eye size={14} /> : <EyeOff size={14} />,
              onClick: () =>
                commit((d) => {
                  const s = d.slides.find((x) => x.id === slide.id);
                  if (s) s.skip = !s.skip;
                }),
            },
            { label: 'Move up', icon: <ArrowUp size={14} />, onClick: () => moveSlide(index, Math.max(0, index - 1)) },
            { label: 'Move down', icon: <ArrowDown size={14} />, onClick: () => moveSlide(index, Math.min(project.slides.length - 1, index + 1)) },
            '-',
            { label: 'Delete slide', icon: <Trash2 size={14} />, danger: true, onClick: () => deleteSlide(slide.id) },
          ]}
        />
      )}
    </div>
  );
});

export function SlideStrip() {
  const live = useEditor((s) => s.project);
  // Thumbnails can lag a frame behind while dragging, which keeps the canvas smooth.
  const project = useDeferredValue(live);
  const slideId = useEditor((s) => s.slideId);
  const moveSlide = useEditor((s) => s.moveSlide);
  const addSlide = useEditor((s) => s.addSlide);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const addBtn = useRef<HTMLButtonElement>(null);
  const [picker, setPicker] = useState(false);
  const [dropping, setDropping] = useState(false);
  const total = project.slides.filter((s) => !s.skip).reduce((a, s) => a + s.duration, 0);

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = project.slides.findIndex((s) => s.id === e.active.id);
    const to = project.slides.findIndex((s) => s.id === e.over!.id);
    moveSlide(from, to);
  };

  return (
    <aside
      className={'strip' + (dropping ? ' drop-target' : '')}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setDropping(false);
        // Dropping photos or a folder on the slide list starts a photo slideshow.
        const paths = [...e.dataTransfer.files].map((f) => window.sf.pathForFile(f)).filter(Boolean);
        if (!paths.length) return;
        const assets = await window.sf.importPaths(paths);
        if (!assets.length) return useEditor.getState().toast('No photos or videos found there.', 'error');
        useEditor.setState({ pendingMedia: assets });
        useEditor.getState().setModal('photos');
      }}
    >
      <div className="strip-head">
        <span>
          Slides · {project.slides.length}
        </span>
        <span title="Total length (before transition overlaps)">{Math.round(total / 1000)}s</span>
      </div>
      <div className="strip-list">
        <StageProvider project={project} mode="thumb">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={project.slides.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              {project.slides.map((s, i) => (
                <Thumb key={s.id} slide={s} index={i} active={s.id === slideId} aspect={project.aspect} />
              ))}
            </SortableContext>
          </DndContext>
        </StageProvider>
      </div>
      <button ref={addBtn} className="btn primary strip-add" onClick={() => setPicker((p) => !p)}>
        <Plus size={15} /> New slide
      </button>
      {picker && (
        <Popover anchor={addBtn.current} onClose={() => setPicker(false)} className="layout-pop">
          <div style={{ width: 420, padding: 6 }}>
            <div className="section-title" style={{ padding: '2px 2px 8px' }}>
              Choose a layout
            </div>
            <LayoutGrid
              onPick={(id) => {
                setPicker(false);
                addSlide(id);
              }}
            />
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <button
                className="btn small"
                onClick={() => {
                  setPicker(false);
                  useEditor.getState().setModal('outline');
                }}
              >
                <ListTree size={13} /> From an outline…
              </button>
              <button
                className="btn small"
                onClick={() => {
                  setPicker(false);
                  useEditor.getState().setModal('photos');
                }}
              >
                <Images size={13} /> From photos…
              </button>
            </div>
          </div>
        </Popover>
      )}
    </aside>
  );
}
