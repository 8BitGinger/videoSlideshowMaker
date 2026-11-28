import { kenBurns } from '@shared/anim';
import type { ImageElement, VideoElement } from '@shared/types';
import { assetUrl, useStage } from '../StageContext';
import { StageVideo } from './VideoView';

const SHADOW = '0 30px 80px rgba(0,0,0,0.42), 0 8px 24px rgba(0,0,0,0.25)';

function Placeholder({ kind }: { kind: 'image' | 'video' }) {
  const { mode, theme } = useStage();
  if (mode === 'export' || mode === 'play') return <div className="sf-fill" style={{ background: theme.colors.surface }} />;
  return (
    <div className="sf-placeholder" style={{ color: theme.colors.muted, borderColor: theme.colors.muted }}>
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'image' ? (
          <>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
          </>
        ) : (
          <>
            <rect x="2" y="5" width="15" height="14" rx="2" />
            <path d="m22 8-5 4 5 4V8z" />
          </>
        )}
      </svg>
      <span>{kind === 'image' ? 'Drop an image here' : 'Drop a video here'}</span>
    </div>
  );
}

export function ImageView({ el, time, duration }: { el: ImageElement; time: number | null; duration: number }) {
  const { project } = useStage();
  const url = assetUrl(project, el.assetId);
  const p = time === null ? 0 : time / Math.max(1, duration);
  return (
    <div
      className="sf-fill"
      style={{
        borderRadius: el.radius,
        overflow: 'hidden',
        boxShadow: el.shadow ? SHADOW : undefined,
        outline: el.border ? '3px solid rgba(255,255,255,0.85)' : undefined,
        outlineOffset: -3,
      }}
    >
      {url ? (
        <img className="sf-fill" src={url} alt="" draggable={false} style={{ objectFit: el.fit, transform: kenBurns(el.motion, el.motionAmount, p) || undefined }} />
      ) : (
        <Placeholder kind="image" />
      )}
    </div>
  );
}

export function VideoView({ el, local }: { el: VideoElement; local: number }) {
  const { project } = useStage();
  const url = assetUrl(project, el.assetId);
  return (
    <div className="sf-fill" style={{ borderRadius: el.radius, overflow: 'hidden', boxShadow: el.shadow ? SHADOW : undefined, background: '#000' }}>
      {url ? (
        <StageVideo src={url} fit={el.fit} muted={el.muted} volume={el.volume} trimStart={el.trimStart} loop={el.loop} local={Number.isFinite(local) ? local : 0} />
      ) : (
        <Placeholder kind="video" />
      )}
    </div>
  );
}
