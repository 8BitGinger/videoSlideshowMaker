import { memo, type CSSProperties } from 'react';
import { hash01 } from '@shared/anim';
import { alpha, resolveColor, type Theme } from '@shared/themes';
import type { Background, BgMotion } from '@shared/types';
import { STAGE } from '@shared/types';
import { assetUrl, useStage } from './StageContext';
import { StageVideo } from './elements/VideoView';

interface Props {
  bg: Background;
  /** slide-local ms; null for the static editing view */
  time: number | null;
  duration: number;
}

export const BackgroundView = memo(function BackgroundView({ bg, time, duration }: Props) {
  const { project, theme } = useStage();
  const { w: W, h: H } = STAGE[project.aspect];
  const s = (time ?? 0) / 1000;
  const motion: Exclude<BgMotion, 'theme'> = bg.motion === 'theme' ? (bg.kind === 'theme' ? theme.motion : 'none') : bg.motion;

  let base: CSSProperties;
  switch (bg.kind) {
    case 'solid':
      base = { background: resolveColor(bg.color, theme) };
      break;
    case 'gradient':
      base = { background: `linear-gradient(${bg.angle}deg, ${resolveColor(bg.color, theme)}, ${resolveColor(bg.color2, theme)})` };
      break;
    case 'image':
    case 'video':
      base = { background: theme.colors.bg };
      break;
    default:
      base = { background: `linear-gradient(${theme.bgAngle}deg, ${theme.colors.bg} 0%, ${theme.colors.bg2} 100%)` };
  }

  const url = bg.kind === 'image' || bg.kind === 'video' ? assetUrl(project, bg.assetId) : null;
  const zoom = time === null ? 1 : 1 + 0.06 * Math.min(1, time / Math.max(1, duration));

  return (
    <div className="sf-bg" style={base}>
      {url && bg.kind === 'image' && (
        <img className="sf-fill" src={url} alt="" draggable={false} style={{ objectFit: 'cover', transform: `scale(${zoom})`, filter: bg.blur ? `blur(${bg.blur}px)` : undefined }} />
      )}
      {url && bg.kind === 'video' && (
        <StageVideo src={url} fit="cover" muted volume={0} trimStart={0} loop local={time === null ? 0 : time} style={{ filter: bg.blur ? `blur(${bg.blur}px)` : undefined }} />
      )}
      {url && bg.dim > 0 && <div className="sf-fill" style={{ background: `rgba(0,0,0,${bg.dim})` }} />}
      {motion !== 'none' && <Motion kind={motion} s={s} W={W} H={H} theme={theme} />}
    </div>
  );
});

function Motion({ kind, s, W, H, theme }: { kind: Exclude<BgMotion, 'theme' | 'none'>; s: number; W: number; H: number; theme: Theme }) {
  const c = theme.colors;
  const big = Math.max(W, H);
  switch (kind) {
    case 'aurora': {
      const colors = [c.accent, c.accent2, c.accent3, c.accent];
      return (
        <div className="sf-fill" style={{ mixBlendMode: theme.dark ? 'screen' : 'multiply', opacity: theme.dark ? 0.9 : 0.35 }}>
          {colors.map((col, i) => {
            const size = big * (0.75 + 0.25 * hash01(i + 3));
            const cx = W * (0.15 + 0.7 * hash01(i + 11)) + Math.sin(s * 0.22 + i * 1.7) * W * 0.14;
            const cy = H * (0.1 + 0.8 * hash01(i + 21)) + Math.cos(s * 0.18 + i * 2.3) * H * 0.16;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: cx - size / 2,
                  top: cy - size / 2,
                  width: size,
                  height: size,
                  borderRadius: '50%',
                  background: `radial-gradient(circle at center, ${alpha(col, 0.42)} 0%, ${alpha(col, 0.16)} 35%, transparent 68%)`,
                }}
              />
            );
          })}
        </div>
      );
    }
    case 'particles': {
      const dots = Array.from({ length: 48 }, (_, i) => {
        const speed = 18 + 40 * hash01(i + 50);
        const x = hash01(i) * W + Math.sin(s * 0.5 + i) * 20;
        const y = (((hash01(i + 100) * H - s * speed) % H) + H) % H;
        const r = 2 + 5 * hash01(i + 200);
        const tw = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(s * (1 + hash01(i + 300) * 2) + i));
        return { x, y, r, tw, col: i % 3 === 0 ? c.accent : c.text };
      });
      return (
        <svg className="sf-fill" viewBox={`0 0 ${W} ${H}`}>
          {dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.col} opacity={d.tw * 0.7} />
          ))}
        </svg>
      );
    }
    case 'grid': {
      const step = 80;
      const off = (s * 18) % step;
      return (
        <>
          <div
            className="sf-fill"
            style={{
              backgroundImage: `linear-gradient(${alpha(c.text, 0.07)} 1.5px, transparent 1.5px), linear-gradient(90deg, ${alpha(c.text, 0.07)} 1.5px, transparent 1.5px)`,
              backgroundSize: `${step}px ${step}px`,
              backgroundPosition: `${off}px ${off}px`,
            }}
          />
          <div className="sf-fill" style={{ background: `radial-gradient(ellipse at 50% 0%, ${alpha(c.accent2, 0.22)}, transparent 60%)` }} />
        </>
      );
    }
    case 'waves': {
      const wave = (amp: number, freq: number, speed: number, base: number, ph: number) => {
        let d = `M 0 ${H}`;
        for (let x = 0; x <= W; x += 40) {
          const y = H * base + Math.sin((x / W) * Math.PI * 2 * freq + s * speed + ph) * amp + Math.sin((x / W) * Math.PI * 5 + s * speed * 0.6) * amp * 0.25;
          d += ` L ${x} ${y.toFixed(1)}`;
        }
        return `${d} L ${W} ${H} Z`;
      };
      return (
        <svg className="sf-fill" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <path d={wave(H * 0.05, 1.2, 0.5, 0.72, 0)} fill={alpha(c.accent, 0.1)} />
          <path d={wave(H * 0.04, 1.6, -0.4, 0.8, 2)} fill={alpha(c.accent2, 0.1)} />
          <path d={wave(H * 0.03, 2.1, 0.7, 0.88, 4)} fill={alpha(c.accent3, 0.09)} />
        </svg>
      );
    }
    case 'bokeh': {
      return (
        <div className="sf-fill">
          {Array.from({ length: 14 }, (_, i) => {
            const size = 80 + 240 * hash01(i + 7);
            const x = hash01(i + 1) * W + Math.sin(s * 0.15 + i) * 60;
            const y = hash01(i + 2) * H + Math.cos(s * 0.12 + i * 1.3) * 50;
            const col = i % 2 ? c.accent : c.accent2;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: x - size / 2,
                  top: y - size / 2,
                  width: size,
                  height: size,
                  borderRadius: '50%',
                  background: `radial-gradient(circle, ${alpha(col, 0.16 + 0.12 * hash01(i + 9))} 0%, ${alpha(col, 0.08)} 50%, transparent 70%)`,
                }}
              />
            );
          })}
        </div>
      );
    }
    case 'stripes':
      return (
        <div
          className="sf-fill"
          style={{
            backgroundImage: `repeating-linear-gradient(115deg, ${alpha(c.text, 0.035)} 0 46px, transparent 46px 92px)`,
            // One stripe period measured along x, so the loop has no visible jump.
            backgroundPosition: `${(s * 40) % (92 / Math.sin((115 * Math.PI) / 180))}px 0`,
          }}
        />
      );
  }
}

export const MOTION_LABELS: Record<BgMotion, string> = {
  theme: 'Theme default',
  none: 'None',
  aurora: 'Aurora',
  particles: 'Particles',
  grid: 'Grid',
  waves: 'Waves',
  bokeh: 'Bokeh',
  stripes: 'Stripes',
};
