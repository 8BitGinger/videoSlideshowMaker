import { memo } from 'react';
import { elementState, transitionStyles, visualStyle } from '@shared/anim';
import type { Timeline } from '@shared/timeline';
import { layersAt } from '@shared/timeline';
import type { Slide, SlideElement } from '@shared/types';
import { STAGE } from '@shared/types';
import { BackgroundView } from './Background';
import { ChartView } from './elements/ChartView';
import { ImageView, VideoView } from './elements/MediaViews';
import { ShapeView } from './elements/ShapeView';
import { CodeView, ListView, TableView, TextView } from './elements/TextViews';
import { useStage } from './StageContext';

interface ElementProps {
  el: SlideElement;
  time: number | null;
  duration: number;
}

export const ElementView = memo(function ElementView({ el, time, duration }: ElementProps) {
  const perItem = el.type === 'list' && el.stagger > 0;
  const state = elementState(el, time, duration, perItem);
  if (!state.visible) return null;
  const style = visualStyle(state.visual, el.rotation);
  const opacity = (style.opacity as number) * el.opacity;
  let body: React.ReactNode = null;
  switch (el.type) {
    case 'text':
      body = <TextView el={el} state={state} />;
      break;
    case 'image':
      body = <ImageView el={el} time={time} duration={duration} />;
      break;
    case 'video':
      body = <VideoView el={el} local={time === null ? 0 : state.local} />;
      break;
    case 'shape':
      body = <ShapeView el={el} time={time} />;
      break;
    case 'chart':
      body = <ChartView el={el} local={state.local} />;
      break;
    case 'table':
      body = <TableView el={el} state={state} />;
      break;
    case 'code':
      body = <CodeView el={el} state={state} />;
      break;
    case 'list':
      body = <ListView el={el} state={state} />;
      break;
  }
  return (
    <div className="sf-el" data-el={el.id} style={{ left: el.x, top: el.y, width: el.w, height: el.h, ...style, opacity }}>
      {body}
    </div>
  );
});

interface SlideProps {
  slide: Slide;
  /** slide-local ms, or null for the static editing view */
  time: number | null;
  /** elements hidden while being edited in place */
  hideId?: string | null;
}

export const SlideView = memo(function SlideView({ slide, time, hideId }: SlideProps) {
  const { project } = useStage();
  const { w, h } = STAGE[project.aspect];
  return (
    <div className="sf-slide" style={{ width: w, height: h }}>
      <BackgroundView bg={slide.background} time={time} duration={slide.duration} />
      {slide.elements.map((el) => (el.hidden || el.id === hideId ? null : <ElementView key={el.id} el={el} time={time} duration={slide.duration} />))}
    </div>
  );
});

/** The whole deck at deck time `time`, with transitions between slides. */
export function Composition({ timeline, time }: { timeline: Timeline; time: number }) {
  const { project } = useStage();
  const { w, h } = STAGE[project.aspect];
  const layers = layersAt(timeline, time);
  return (
    <div className="sf-slide" style={{ width: w, height: h, background: '#000' }}>
      {layers.map((layer) => {
        const ts = layer.role === 'solo' ? null : transitionStyles(layer.transType, layer.p, w, h);
        const style = !ts ? {} : layer.role === 'out' ? ts.out : ts.in;
        return (
          <div key={layer.entry.slide.id} className="sf-layer" style={{ ...style, zIndex: layer.role === 'in' ? 2 : 1 }}>
            <SlideView slide={layer.entry.slide} time={layer.local} />
          </div>
        );
      })}
    </div>
  );
}

/** Scales a fixed-size stage to fit a box, keeping its aspect ratio. */
export function FitStage({ width, height, aspect, children, className }: { width: number; height: number; aspect: keyof typeof STAGE; children: React.ReactNode; className?: string }) {
  const { w, h } = STAGE[aspect];
  const scale = Math.min(width / w, height / h);
  return (
    <div className={className} style={{ width: w * scale, height: h * scale, position: 'relative', overflow: 'hidden' }}>
      <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: '0 0', position: 'absolute', left: 0, top: 0 }}>{children}</div>
    </div>
  );
}
