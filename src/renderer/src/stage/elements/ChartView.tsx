import { clamp01, EASE } from '@shared/anim';
import { resolveColor, resolveFont } from '@shared/themes';
import type { ChartElement } from '@shared/types';
import { useStage } from '../StageContext';

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

const fmt = (v: number) => (Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(1)}`);

/**
 * Charts draw themselves in: bars grow, lines trace, pies sweep. Progress
 * comes from the element's entrance time, so it scrubs and exports exactly.
 */
export function ChartView({ el, local }: { el: ChartElement; local: number }) {
  const { theme } = useStage();
  const { w, h, fontSize: fs } = el;
  const dur = Math.max(300, el.anim.in.duration);
  const prog = (offset = 0) => (Number.isFinite(local) ? EASE.smooth(clamp01((local - offset) / dur)) : 1);
  const colors = theme.chart;
  const text = resolveColor(el.textColor, theme);
  const font = resolveFont('body', theme);
  const series = el.series.filter((s) => s.values.length);
  const n = el.labels.length;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const legendH = el.showLegend && series.length > 0 ? fs * 2.2 : 0;

  // Legend entries sit side by side; widths are estimated from text length.
  const legendNames = el.chart === 'pie' || el.chart === 'donut' ? el.labels : series.map((s) => s.name);
  const legendX = legendNames.reduce<number[]>((xs, _name, i) => [...xs, i ? xs[i - 1] + fs * (2.6 + legendNames[i - 1].length * 0.58) : 0], []);
  const legend = el.showLegend && (
    <g>
      {legendNames.map((name, i) => {
        const x = legendX[i];
        return (
          <g key={i} transform={`translate(${x}, ${fs * 0.2})`} opacity={prog(i * 80)}>
            <rect width={fs * 0.8} height={fs * 0.8} y={fs * 0.1} rx={fs * 0.2} fill={colors[i % colors.length]} />
            <text x={fs * 1.2} y={fs * 0.85} fontSize={fs} fill={text}>
              {name}
            </text>
          </g>
        );
      })}
    </g>
  );

  if (el.chart === 'pie' || el.chart === 'donut') {
    const values = series[0]?.values ?? [];
    const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    const cx = w / 2;
    const cy = legendH + (h - legendH) / 2;
    const r = Math.min(w, h - legendH) / 2 - fs * 0.5;
    const inner = el.chart === 'donut' ? r * 0.58 : 0;
    const sweep = prog() * Math.PI * 2;
    let acc = -Math.PI / 2;
    const slices = values.map((v, i) => {
      const a0 = acc;
      const span = (Math.max(0, v) / total) * Math.PI * 2;
      acc += span;
      const visibleEnd = Math.min(a0 + span, -Math.PI / 2 + sweep);
      if (visibleEnd <= a0) return null;
      const large = visibleEnd - a0 > Math.PI ? 1 : 0;
      const p = (a: number, rad: number) => `${(cx + Math.cos(a) * rad).toFixed(2)} ${(cy + Math.sin(a) * rad).toFixed(2)}`;
      const d = inner
        ? `M ${p(a0, r)} A ${r} ${r} 0 ${large} 1 ${p(visibleEnd, r)} L ${p(visibleEnd, inner)} A ${inner} ${inner} 0 ${large} 0 ${p(a0, inner)} Z`
        : `M ${cx} ${cy} L ${p(a0, r)} A ${r} ${r} 0 ${large} 1 ${p(visibleEnd, r)} Z`;
      const mid = a0 + span / 2;
      const lr = inner ? (r + inner) / 2 : r * 0.64;
      const showLabel = el.showValues && visibleEnd >= a0 + span * 0.99 && span > 0.25;
      return (
        <g key={i}>
          <path d={d} fill={colors[i % colors.length]} stroke={theme.colors.bg} strokeWidth={Math.max(2, fs * 0.12)} />
          {showLabel && (
            <text x={cx + Math.cos(mid) * lr} y={cy + Math.sin(mid) * lr + fs * 0.35} fontSize={fs} fontWeight={700} textAnchor="middle" fill="#fff" style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.25)', strokeWidth: 3 }}>
              {Math.round((v / total) * 100)}%
            </text>
          )}
        </g>
      );
    });
    return (
      <svg className="sf-fill" viewBox={`0 0 ${w} ${h}`} style={{ fontFamily: font }}>
        {legend}
        {slices}
      </svg>
    );
  }

  const horizontal = el.chart === 'bar';
  const padL = horizontal ? fs * 4.2 : fs * 2.8;
  const padB = horizontal ? fs * 1.8 : fs * 2;
  const padT = legendH + fs * 0.6;
  const padR = fs * 1.2;
  const pw = Math.max(10, w - padL - padR);
  const ph = Math.max(10, h - padT - padB);
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  const grid = el.showGrid && (
    <g opacity={0.9 * prog()}>
      {ticks.map((t) =>
        horizontal ? (
          <g key={t}>
            <line x1={padL + pw * t} x2={padL + pw * t} y1={padT} y2={padT + ph} stroke={text} strokeOpacity={0.16} strokeWidth={1.5} />
            <text x={padL + pw * t} y={padT + ph + fs * 1.3} fontSize={fs * 0.8} fill={text} textAnchor="middle">
              {fmt(max * t)}
            </text>
          </g>
        ) : (
          <g key={t}>
            <line x1={padL} x2={padL + pw} y1={padT + ph * (1 - t)} y2={padT + ph * (1 - t)} stroke={text} strokeOpacity={0.16} strokeWidth={1.5} />
            <text x={padL - fs * 0.5} y={padT + ph * (1 - t) + fs * 0.3} fontSize={fs * 0.8} fill={text} textAnchor="end">
              {fmt(max * t)}
            </text>
          </g>
        )
      )}
    </g>
  );

  const labels = el.labels.map((label, i) => {
    const center = ((i + 0.5) / Math.max(n, 1)) * (horizontal ? ph : pw);
    return horizontal ? (
      <text key={i} x={padL - fs * 0.5} y={padT + center + fs * 0.35} fontSize={fs} fill={text} textAnchor="end">
        {label}
      </text>
    ) : (
      <text key={i} x={padL + center} y={padT + ph + fs * 1.4} fontSize={fs} fill={text} textAnchor="middle">
        {label}
      </text>
    );
  });

  let body: React.ReactNode;
  if (el.chart === 'line' || el.chart === 'area') {
    const reveal = prog();
    body = series.map((s, si) => {
      const pts = s.values.slice(0, n).map((v, i) => [padL + ((i + 0.5) / n) * pw, padT + ph * (1 - v / max)] as const);
      if (!pts.length) return null;
      const line = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      const color = colors[si % colors.length];
      const clipW = padL + pw * reveal + fs;
      return (
        <g key={si}>
          <clipPath id={`clip-${el.id}-${si}`}>
            <rect x={0} y={0} width={clipW} height={h} />
          </clipPath>
          <g clipPath={`url(#clip-${el.id}-${si})`}>
            {el.chart === 'area' && <path d={`${line} L ${pts[pts.length - 1][0]} ${padT + ph} L ${pts[0][0]} ${padT + ph} Z`} fill={color} fillOpacity={0.22} />}
            <path d={line} fill="none" stroke={color} strokeWidth={Math.max(3, fs * 0.2)} strokeLinejoin="round" strokeLinecap="round" />
            {pts.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={Math.max(5, fs * 0.28)} fill={theme.colors.bg} stroke={color} strokeWidth={Math.max(3, fs * 0.16)} />
            ))}
          </g>
          {el.showValues &&
            pts.map((p, i) =>
              p[0] <= clipW - fs ? (
                <text key={i} x={p[0]} y={p[1] - fs * 0.8} fontSize={fs * 0.85} fontWeight={700} textAnchor="middle" fill={text}>
                  {fmt(s.values[i])}
                  {el.valueSuffix}
                </text>
              ) : null
            )}
        </g>
      );
    });
  } else {
    const groups = Math.max(n, 1);
    const band = (horizontal ? ph : pw) / groups;
    const inner = band * 0.72;
    const barT = inner / Math.max(series.length, 1);
    body = el.labels.map((_, i) =>
      series.map((s, si) => {
        const v = s.values[i] ?? 0;
        const g = prog(i * 110 + si * 60);
        const len = (v / max) * (horizontal ? pw : ph) * g;
        const off = band * i + (band - inner) / 2 + barT * si;
        const color = colors[si % colors.length];
        const rad = Math.min(barT * 0.25, fs * 0.4);
        const valueOpacity = clamp01((g - 0.7) / 0.3);
        if (horizontal) {
          const y = padT + off + barT * 0.08;
          return (
            <g key={`${i}-${si}`}>
              <rect x={padL} y={y} width={Math.max(0, len)} height={barT * 0.84} rx={rad} fill={color} />
              {el.showValues && (
                <text x={padL + len + fs * 0.4} y={y + barT * 0.42 + fs * 0.35} fontSize={fs * 0.85} fontWeight={700} fill={text} opacity={valueOpacity}>
                  {fmt(v)}
                  {el.valueSuffix}
                </text>
              )}
            </g>
          );
        }
        const x = padL + off + barT * 0.08;
        return (
          <g key={`${i}-${si}`}>
            <rect x={x} y={padT + ph - len} width={barT * 0.84} height={Math.max(0, len)} rx={rad} fill={color} />
            {el.showValues && (
              <text x={x + barT * 0.42} y={padT + ph - len - fs * 0.45} fontSize={fs * 0.85} fontWeight={700} textAnchor="middle" fill={text} opacity={valueOpacity}>
                {fmt(v)}
                {el.valueSuffix}
              </text>
            )}
          </g>
        );
      })
    );
  }

  return (
    <svg className="sf-fill" viewBox={`0 0 ${w} ${h}`} style={{ fontFamily: font, overflow: 'visible' }}>
      {legend}
      {grid}
      {labels}
      {body}
      <line x1={padL} x2={horizontal ? padL : padL + pw} y1={horizontal ? padT : padT + ph} y2={padT + ph} stroke={text} strokeOpacity={0.4} strokeWidth={2} />
    </svg>
  );
}
