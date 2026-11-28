import { useState } from 'react';
import { BarChart3, Code2, Film, Image as ImageIcon, LayoutTemplate, List, Shapes, Sparkles, Table2, Type, SlidersHorizontal } from 'lucide-react';
import { elementLabel } from '@shared/elements';
import type { SlideElement } from '@shared/types';
import { useEditor, useSlide } from '../../store';
import { Segmented } from '../ui/controls';
import { AnimatePanel } from './AnimatePanel';
import { ElementPanel } from './ElementPanel';
import { SlidePanel } from './SlidePanel';

export const TYPE_ICONS: Record<SlideElement['type'], React.ReactNode> = {
  text: <Type size={15} />,
  image: <ImageIcon size={15} />,
  video: <Film size={15} />,
  shape: <Shapes size={15} />,
  chart: <BarChart3 size={15} />,
  table: <Table2 size={15} />,
  code: <Code2 size={15} />,
  list: <List size={15} />,
};

export function Inspector() {
  const slide = useSlide();
  const selection = useEditor((s) => s.selection);
  const [tab, setTab] = useState<'design' | 'animate'>('design');
  const selected = slide.elements.filter((e) => selection.includes(e.id));
  const el = selected.length === 1 ? selected[0] : null;

  if (!selected.length) {
    return (
      <aside className="inspector">
        <div className="insp-head">
          <span className="kind">
            <LayoutTemplate size={15} />
          </span>
          <span className="title">Slide {useEditor.getState().project.slides.findIndex((s) => s.id === slide.id) + 1}</span>
        </div>
        <div className="insp-body">
          <SlidePanel slide={slide} />
        </div>
      </aside>
    );
  }

  return (
    <aside className="inspector">
      <div className="insp-head">
        <span className="kind">{el ? TYPE_ICONS[el.type] : <Shapes size={15} />}</span>
        <span className="title">{el ? elementLabel(el) : `${selected.length} elements`}</span>
      </div>
      <div className="insp-tabs">
        <Segmented
          full
          value={tab}
          onChange={setTab}
          options={[
            { value: 'design', label: <><SlidersHorizontal size={13} /> Design</> },
            { value: 'animate', label: <><Sparkles size={13} /> Animate</> },
          ]}
        />
      </div>
      <div className="insp-body">{tab === 'design' ? <ElementPanel els={selected} /> : <AnimatePanel els={selected} />}</div>
    </aside>
  );
}
