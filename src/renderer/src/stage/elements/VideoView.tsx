import { useEffect, useRef, type CSSProperties } from 'react';
import { useStage } from '../StageContext';

interface Props {
  src: string;
  fit: 'cover' | 'contain';
  muted: boolean;
  volume: number;
  /** seconds into the file where playback starts */
  trimStart: number;
  loop: boolean;
  /** ms since the video became visible */
  local: number;
  style?: CSSProperties;
}

/** Where in the file the video should be at `local` ms. */
export function videoTarget(video: HTMLVideoElement | null, trimStart: number, loop: boolean, local: number): number {
  const t = local / 1000;
  const dur = video && Number.isFinite(video.duration) ? video.duration : 0;
  if (!dur) return trimStart + t;
  const span = Math.max(0.05, dur - trimStart);
  return loop ? trimStart + (t % span) : Math.min(dur - 0.05, trimStart + t);
}

/** Seek without piling up: while a seek is running, remember only the latest target. */
function seekTo(v: HTMLVideoElement, target: number) {
  const el = v as HTMLVideoElement & { _sfPending?: number };
  if (v.seeking) {
    el._sfPending = target;
    return;
  }
  el._sfPending = undefined;
  v.currentTime = target;
  v.addEventListener(
    'seeked',
    () => {
      if (el._sfPending !== undefined && Math.abs(v.currentTime - el._sfPending) > 0.04) seekTo(v, el._sfPending);
    },
    { once: true }
  );
}

/**
 * A video on the stage. In export mode it never plays: the renderer seeks it
 * to data-sf-seek before each frame. While playing (preview player or the
 * canvas playhead) it plays natively and is nudged back into sync by
 * adjusting its speed slightly; it only seeks when it is far off (a jump).
 * When paused it shows the frame at the playhead.
 */
export function StageVideo({ src, fit, muted, volume, trimStart, loop, local, style }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const { mode, playing } = useStage();
  const live = (mode === 'play' || mode === 'edit') && playing;
  const target = videoTarget(ref.current, trimStart, loop, local);

  useEffect(() => {
    const v = ref.current;
    if (!v || mode === 'export') return;
    v.muted = muted || mode !== 'play';
    v.volume = Math.max(0, Math.min(1, volume));
    if (v.readyState < 1) return; // onLoadedMetadata positions it
    if (live) {
      const drift = target - v.currentTime;
      const wrapped = loop && Math.abs(drift) > (v.duration - trimStart) / 2;
      if ((Math.abs(drift) > 1 || wrapped) && !v.seeking) {
        v.playbackRate = 1;
        seekTo(v, target);
      } else if (Math.abs(drift) > 0.06) {
        v.playbackRate = 1 + Math.max(-0.25, Math.min(0.25, drift * 0.6));
      } else if (v.playbackRate !== 1) {
        v.playbackRate = 1;
      }
      if (v.paused && !v.ended) {
        v.play().catch(() => {
          // Autoplay with sound can be refused; play muted instead of freezing.
          v.muted = true;
          v.play().catch(() => {});
        });
      }
    } else {
      if (!v.paused) v.pause();
      v.playbackRate = 1;
      if (Math.abs(v.currentTime - target) > 0.04) seekTo(v, target);
    }
  });

  return (
    <video
      ref={ref}
      className="sf-fill"
      src={src}
      muted
      playsInline
      preload="auto"
      data-sf-seek={mode === 'export' ? target.toFixed(4) : undefined}
      data-sf-trim={trimStart}
      data-sf-loop={loop ? 1 : 0}
      data-sf-local={local}
      onLoadedMetadata={(e) => {
        if (mode !== 'export') e.currentTarget.currentTime = videoTarget(e.currentTarget, trimStart, loop, local);
      }}
      onEnded={(e) => {
        // Looping is driven by the timeline; restart if the slide is still showing.
        if (loop && live) {
          e.currentTarget.currentTime = trimStart;
          e.currentTarget.play().catch(() => {});
        }
      }}
      style={{ objectFit: fit, ...style }}
    />
  );
}
