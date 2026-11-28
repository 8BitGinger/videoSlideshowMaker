import { useId } from 'react';
import { resolveColor } from '@shared/themes';
import type { ShapeElement } from '@shared/types';
import { useStage } from '../StageContext';

/** Smooth closed path through points (Catmull-Rom converted to cubic Béziers). */
function smoothPath(pts: [number, number][]): string {
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

/** SVG gradient stops ignore alpha in rgba(); split it into stop-opacity. */
function stop(color: string): { stopColor: string; stopOpacity: number } {
  const m = /^rgba(s*([d.]+)s*,s*([d.]+)s*,s*([d.]+)s*,s*([d.]+)s*)$/i.exec(color);
  if (m) return { stopColor: `rgb(${m[1]},${m[2]},${m[3]})`, stopOpacity: Number(m[4]) };
  if (color === 'transparent') return { stopColor: '#000', stopOpacity: 0 };
  return { stopColor: color, stopOpacity: 1 };
}

export function ShapeView({ el, time }: { el: ShapeElement; time: number | null }) {
  const { theme } = useStage();
  const gid = 'g' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { w, h } = el;
  const sw = el.strokeWidth;
  const fill = el.fill2 ? `url(#${gid})` : resolveColor(el.fill, theme);
  const stroke = resolveColor(el.stroke, theme);
  const common = { fill, stroke: sw > 0 ? stroke : 'none', strokeWidth: sw };
  const s = (time ?? 0) / 1000;

  let shape: React.ReactNode;
  switch (el.shape) {
    case 'rect':
      shape = <rect x={sw / 2} y={sw / 2} width={Math.max(0, w - sw)} height={Math.max(0, h - sw)} rx={Math.min(el.radius, h / 2, w / 2)} {...common} />;
      break;
    case 'ellipse':
      shape = <ellipse cx={w / 2} cy={h / 2} rx={Math.max(0, w / 2 - sw / 2)} ry={Math.max(0, h / 2 - sw / 2)} {...common} />;
      break;
    case 'ring':
      shape = <ellipse cx={w / 2} cy={h / 2} rx={Math.max(0, w / 2 - sw / 2)} ry={Math.max(0, h / 2 - sw / 2)} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={`${w * 0.5} ${w * 0.12}`} strokeLinecap="round" />;
      break;
    case 'triangle':
      shape = <polygon points={`${w / 2},${sw} ${w - sw},${h - sw / 2} ${sw},${h - sw / 2}`} strokeLinejoin="round" {...common} />;
      break;
    case 'line':
      shape = <line x1={sw / 2} y1={h / 2} x2={w - sw / 2} y2={h / 2} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
      break;
    case 'arrow': {
      const head = Math.min(w * 0.3, Math.max(sw * 3.2, h * 0.9));
      shape = (
        <>
          <line x1={sw / 2} y1={h / 2} x2={w - head * 0.6} y2={h / 2} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <polygon points={`${w},${h / 2} ${w - head},${h / 2 - head * 0.55} ${w - head},${h / 2 + head * 0.55}`} fill={stroke} strokeLinejoin="round" />
        </>
      );
      break;
    }
    case 'star': {
      const pts: string[] = [];
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 0.5 : 0.21;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push(`${(w / 2 + Math.cos(a) * r * (w - sw)).toFixed(1)},${(h / 2 + 0.05 * h + Math.sin(a) * r * (h - sw)).toFixed(1)}`);
      }
      shape = <polygon points={pts.join(' ')} strokeLinejoin="round" {...common} />;
      break;
    }
    case 'blob': {
      const pts: [number, number][] = [];
      for (let i = 0; i < 8; i += 1) {
        const a = (Math.PI * 2 * i) / 8;
        const r = 0.4 + 0.07 * Math.sin(s * 0.9 + i * 1.9) + 0.03 * Math.cos(s * 1.4 + i * 2.7);
        pts.push([w / 2 + Math.cos(a) * r * w, h / 2 + Math.sin(a) * r * h]);
      }
      shape = <path d={smoothPath(pts)} {...common} />;
      break;
    }
  }

  return (
    <svg className="sf-fill" width={w} height={h} viewBox={`0 0 ${w} ${h}`} overflow="visible" style={{ filter: el.shadow ? 'drop-shadow(0 18px 40px rgba(0,0,0,0.4))' : undefined }}>
      {el.fill2 && (
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" {...stop(resolveColor(el.fill, theme))} />
            <stop offset="1" {...stop(resolveColor(el.fill2, theme))} />
          </linearGradient>
        </defs>
      )}
      {shape}
    </svg>
  );
}
