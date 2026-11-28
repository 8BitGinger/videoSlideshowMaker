import { useMemo } from 'react';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import { clamp01, itemVisual, visualStyle, type ElementState } from '@shared/anim';
import { alpha, resolveColor, resolveFont } from '@shared/themes';
import type { CodeElement, ListElement, TableElement, TextElement } from '@shared/types';
import { useStage } from '../StageContext';
import { textCss, vAlignFlex } from '../textCss';

const LANGS = { bash, cpp, csharp, css, go, java, javascript, json, python, rust, sql, typescript, html: xml };
for (const [name, lang] of Object.entries(LANGS)) hljs.registerLanguage(name, lang);
export const CODE_LANGUAGES = ['typescript', 'javascript', 'python', 'json', 'html', 'css', 'bash', 'sql', 'csharp', 'java', 'go', 'rust', 'cpp', 'plaintext'];

export function TextView({ el, state }: { el: TextElement; state: ElementState }) {
  const { theme } = useStage();
  const css = textCss(el.style, theme, el.role === 'title');
  let text = el.text;
  const typing = el.anim.in.effect === 'typewriter' && state.enter < 1;
  if (typing) text = text.slice(0, Math.floor(text.length * state.enter));
  return (
    <div className="sf-fill sf-text" style={{ display: 'flex', flexDirection: 'column', justifyContent: vAlignFlex(el.style.vAlign) }}>
      <div style={css}>
        {text}
        {typing && <span style={{ opacity: 0.9, color: theme.colors.accent, WebkitTextFillColor: theme.colors.accent }}>▍</span>}
      </div>
    </div>
  );
}

const BULLETS: Record<ListElement['bullet'], (i: number) => string> = {
  disc: () => '●',
  number: (i) => `${i + 1}.`,
  check: () => '✓',
  arrow: () => '→',
  dash: () => '—',
  none: () => '',
};

export function ListView({ el, state }: { el: ListElement; state: ElementState }) {
  const { theme } = useStage();
  const css = textCss(el.style, theme);
  const bulletColor = resolveColor(el.bulletColor, theme);
  let n = 0;
  return (
    <div className="sf-fill sf-text" style={{ display: 'flex', flexDirection: 'column', justifyContent: vAlignFlex(el.style.vAlign), gap: `${el.gap}em`, fontSize: el.style.size }}>
      {el.items.map((item, i) => {
        const number = item.level === 0 ? n++ : 0;
        const v = itemVisual(el.anim.in.effect, el.anim.in.easing, state.local - i * el.stagger, el.anim.in.duration);
        const isCheck = el.bullet === 'check';
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: '0.6em', paddingLeft: `${item.level * 1.4}em`, ...visualStyle(v) }}>
            {el.bullet !== 'none' && (
              <span
                style={{
                  ...css,
                  color: bulletColor,
                  flex: '0 0 auto',
                  minWidth: el.bullet === 'number' ? '1.4em' : undefined,
                  fontSize: el.bullet === 'disc' ? '0.55em' : isCheck ? '0.8em' : '1em',
                  transform: el.bullet === 'disc' ? 'translateY(-0.25em)' : undefined,
                  fontWeight: 700,
                  ...(isCheck ? { background: alpha(bulletColor, 0.18), borderRadius: '50%', width: '1.4em', height: '1.4em', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transform: 'translateY(0.1em)' } : {}),
                }}
              >
                {BULLETS[el.bullet](number)}
              </span>
            )}
            <span style={{ ...css, fontSize: item.level ? '0.85em' : '1em', opacity: item.level ? 0.85 : 1 }}>{item.text}</span>
          </div>
        );
      })}
    </div>
  );
}

function contrastText(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#111111' : '#ffffff';
}

export function TableView({ el, state }: { el: TableElement; state: ElementState }) {
  const { theme } = useStage();
  const text = resolveColor(el.textColor, theme);
  const accent = resolveColor(el.accent, theme);
  const cols = Math.max(1, ...el.rows.map((r) => r.length));
  return (
    <div className="sf-fill" style={{ borderRadius: Math.min(theme.radius, 24), overflow: 'hidden', background: alpha(theme.dark ? '#ffffff' : '#000000', 0.03), border: `1.5px solid ${alpha(text, 0.12)}` }}>
      <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontFamily: resolveFont('body', theme), fontSize: el.fontSize, color: text }}>
        <tbody>
          {el.rows.map((row, ri) => {
            const head = el.header && ri === 0;
            const v = el.buildRows ? itemVisual('rise', 'smooth', state.local - ri * 140, 500) : null;
            return (
              <tr
                key={ri}
                style={{
                  background: head ? accent : el.striped && ri % 2 === (el.header ? 0 : 1) ? alpha(text, 0.06) : 'transparent',
                  color: head ? contrastText(accent) : undefined,
                  fontWeight: head ? 700 : 400,
                  ...(v ? visualStyle(v) : {}),
                }}
              >
                {Array.from({ length: cols }, (_, ci) => (
                  <td key={ci} style={{ padding: '0.45em 0.8em', borderTop: ri && !head ? `1px solid ${alpha(text, 0.08)}` : undefined, fontWeight: ci === 0 && !head ? 600 : undefined, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {row[ci] ?? ''}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function parseLines(spec: string): Set<number> {
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i += 1) out.add(i);
  }
  return out;
}

export function CodeView({ el, state }: { el: CodeElement; state: ElementState }) {
  const { theme } = useStage();
  const chars = el.typewriter ? Math.floor(el.code.length * clamp01(state.local / Math.max(1, el.anim.in.duration))) : el.code.length;
  const visible = el.code.slice(0, chars);
  const html = useMemo(() => {
    if (el.language === 'plaintext' || !hljs.getLanguage(el.language)) return visible.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
    return hljs.highlight(visible, { language: el.language, ignoreIllegals: true }).value;
  }, [visible, el.language]);
  const totalLines = el.code.split('\n').length;
  const lh = 1.55;
  const marks = parseLines(el.highlightLines);
  const typing = el.typewriter && chars < el.code.length;
  return (
    <div className="sf-fill sf-code" style={{ borderRadius: Math.min(theme.radius, 22), background: '#0f1220', boxShadow: '0 30px 80px rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {el.chrome && (
        <div style={{ display: 'flex', alignItems: 'center', gap: el.fontSize * 0.35, padding: `${el.fontSize * 0.55}px ${el.fontSize * 0.8}px`, background: 'rgba(255,255,255,0.04)', borderBottom: '1px solid rgba(255,255,255,0.06)', flex: '0 0 auto' }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
            <span key={c} style={{ width: el.fontSize * 0.45, height: el.fontSize * 0.45, borderRadius: '50%', background: c }} />
          ))}
          <span style={{ marginLeft: el.fontSize * 0.5, color: 'rgba(255,255,255,0.55)', fontFamily: resolveFont('body', theme), fontSize: el.fontSize * 0.62 }}>{el.title}</span>
        </div>
      )}
      <div style={{ position: 'relative', flex: 1, padding: `${el.fontSize * 0.7}px ${el.fontSize * 0.9}px`, fontFamily: resolveFont('code', theme), fontSize: el.fontSize, lineHeight: lh, color: '#e6e9f5', display: 'flex', gap: el.fontSize * 0.9, overflow: 'hidden' }}>
        {[...marks].map((line) => (
          <div key={line} style={{ position: 'absolute', left: 0, right: 0, top: el.fontSize * 0.7 + (line - 1) * el.fontSize * lh, height: el.fontSize * lh, background: alpha(theme.colors.accent, 0.16), borderLeft: `4px solid ${theme.colors.accent}` }} />
        ))}
        {el.lineNumbers && (
          <pre style={{ margin: 0, color: 'rgba(255,255,255,0.28)', textAlign: 'right', userSelect: 'none', font: 'inherit', position: 'relative' }}>
            {Array.from({ length: totalLines }, (_, i) => i + 1).join('\n')}
          </pre>
        )}
        <pre style={{ margin: 0, font: 'inherit', whiteSpace: 'pre', position: 'relative' }}>
          <code dangerouslySetInnerHTML={{ __html: html + (typing ? `<span class="sf-caret">▍</span>` : '') }} />
        </pre>
      </div>
    </div>
  );
}
