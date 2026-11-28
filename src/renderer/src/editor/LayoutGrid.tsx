import { memo, useMemo } from 'react';
import { createSlide, LAYOUTS } from '@shared/layouts';
import { STAGE } from '@shared/types';
import { StageProvider } from '../stage/StageContext';
import { FitStage, SlideView } from '../stage/SlideView';
import { useEditor } from '../store';

/** Live mini-previews of every layout, drawn in the current theme. */
export const LayoutGrid = memo(function LayoutGrid({ onPick, current, compact }: { onPick: (id: string) => void; current?: string; compact?: boolean }) {
  const aspect = useEditor((s) => s.project.aspect);
  const themeId = useEditor((s) => s.project.themeId);
  const brand = useEditor((s) => s.project.brand);
  const previews = useMemo(() => LAYOUTS.map((l) => ({ layout: l, slide: createSlide(l.id, aspect) })), [aspect]);
  const stageProject = useMemo(() => ({ ...useEditor.getState().project, themeId, brand }), [themeId, brand, aspect]);
  const { w, h } = STAGE[aspect];
  const cardW = aspect === '16:9' ? (compact ? 92 : 128) : compact ? 56 : 76;
  const cardH = (cardW * h) / w;
  return (
    <div className="layout-grid" style={{ gridTemplateColumns: `repeat(${aspect === '9:16' ? (compact ? 4 : 5) : 3}, ${cardW}px)` }}>
      <StageProvider project={stageProject} mode="thumb">
        {previews.map(({ layout, slide }) => (
          <div key={layout.id} className={`layout-card${current === layout.id ? ' on' : ''}`} onClick={() => onPick(layout.id)} title={layout.name}>
            <FitStage width={cardW} height={cardH} aspect={aspect}>
              <SlideView slide={slide} time={null} />
            </FitStage>
            <span className="name">{layout.name}</span>
          </div>
        ))}
      </StageProvider>
    </div>
  );
});
