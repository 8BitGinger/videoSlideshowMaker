import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { COLOR_TOKENS, resolveColor, type Theme } from '@shared/themes';

export function Row({ label, children, full }: { label?: ReactNode; children: ReactNode; full?: boolean }) {
  return (
    <div className={`row${full || !label ? ' full' : ''}`}>
      {label && <span className="label">{label}</span>}
      {children}
    </div>
  );
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="section">
      <div className="section-title">
        <span>{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

/** A number box whose label can be dragged left/right to scrub the value. */
export function NumberInput({
  value,
  onChange,
  label,
  unit,
  step = 1,
  min = -Infinity,
  max = Infinity,
  precision = 0,
}: {
  value: number;
  onChange: (v: number) => void;
  label?: string;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  precision?: number;
}) {
  const [text, setText] = useState(value.toFixed(precision));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value.toFixed(precision));
  }, [value, precision]);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const commit = (raw: string) => {
    const v = Number(raw);
    if (Number.isFinite(v)) onChange(clamp(Number(v.toFixed(precision))));
    else setText(value.toFixed(precision));
  };
  const onScrub = (e: React.PointerEvent) => {
    const x0 = e.clientX;
    const v0 = value;
    const move = (ev: PointerEvent) => {
      const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      onChange(clamp(Number((v0 + Math.round((ev.clientX - x0) / 2) * step * mult).toFixed(precision))));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return (
    <div className="num">
      {label && <label onPointerDown={onScrub}>{label}</label>}
      <input
        value={text}
        onFocus={(e) => {
          focused.current = true;
          e.currentTarget.select();
        }}
        onBlur={(e) => {
          focused.current = false;
          commit(e.currentTarget.value);
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const d = (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
            const v = clamp(Number((value + d).toFixed(precision)));
            onChange(v);
            setText(v.toFixed(precision));
          }
        }}
      />
      {unit && <span className="unit">{unit}</span>}
    </div>
  );
}

export function Slider({ value, onChange, min, max, step = 1, format }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string }) {
  return (
    <div className="slider-row">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="val">{format ? format(value) : value}</span>
    </div>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <span className={`toggle${value ? ' on' : ''}`} onClick={() => onChange(!value)} role="switch" aria-checked={value}>
      <span className="track" />
      {label}
    </span>
  );
}

export function Segmented<T extends string>({ value, options, onChange, full }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; full?: boolean }) {
  return (
    <div className={`segmented${full ? ' full' : ''}`}>
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)} title={o.title} type="button">
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <select
      className="select"
      value={String(value)}
      onChange={(e) => {
        const opt = options.find((o) => String(o.value) === e.target.value);
        if (opt) onChange(opt.value);
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Chips<T extends string>({ value, options, onChange, cols = 3 }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; cols?: 3 | 4 }) {
  return (
    <div className={`chips${cols === 4 ? ' four' : ''}`}>
      {options.map((o) => (
        <button key={o.value} type="button" className={`chip${o.value === value ? ' on' : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A floating panel anchored to an element; closes on outside click or Escape. */
export function Popover({ anchor, onClose, children, className = '', align = 'left' }: { anchor: HTMLElement | null; onClose: () => void; children: ReactNode; className?: string; align?: 'left' | 'right' }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const a = anchor.getBoundingClientRect();
    const p = ref.current.getBoundingClientRect();
    let left = align === 'right' ? a.right - p.width : a.left;
    let top = a.bottom + 6;
    left = Math.max(8, Math.min(left, window.innerWidth - p.width - 8));
    if (top + p.height > window.innerHeight - 8) top = Math.max(8, a.top - p.height - 6);
    setPos({ left, top });
  }, [anchor, align]);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (ref.current?.contains(e.target as Node) || anchor?.contains(e.target as Node)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [anchor, onClose]);
  return createPortal(
    <div ref={ref} className={`popover ${className}`} style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}>
      {children}
    </div>,
    document.body
  );
}

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  kbd?: string;
  danger?: boolean;
  onClick: () => void;
}

export function Menu({ items, onClose }: { items: (MenuItem | '-')[]; onClose: () => void }) {
  return (
    <div className="menu">
      {items.map((it, i) =>
        it === '-' ? (
          <div key={i} className="menu-sep" />
        ) : (
          <button
            key={i}
            className={`menu-item${it.danger ? ' danger' : ''}`}
            onClick={() => {
              onClose();
              it.onClick();
            }}
          >
            {it.icon}
            {it.label}
            {it.kbd && <span className="kbd">{it.kbd}</span>}
          </button>
        )
      )}
    </div>
  );
}

/** Menu shown at the pointer, e.g. on right-click. */
export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: (MenuItem | '-')[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ left: Math.min(x, window.innerWidth - r.width - 8), top: Math.min(y, window.innerHeight - r.height - 8) });
  }, [x, y]);
  useEffect(() => {
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [onClose]);
  return createPortal(
    <div ref={ref} className="popover" style={pos}>
      <Menu items={items} onClose={onClose} />
    </div>,
    document.body
  );
}

const PALETTE = ['#ffffff', '#e5e7eb', '#9ca3af', '#4b5563', '#1f2937', '#000000', '#ef4444', '#f97316', '#f59e0b', '#facc15', '#84cc16', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', 'transparent'];

/** Color picker with theme colors first, so decks follow theme changes. */
export function ColorInput({ value, onChange, theme, allowNone }: { value: string; onChange: (v: string) => void; theme: Theme; allowNone?: boolean }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const token = COLOR_TOKENS.find((t) => t.token === value);
  const resolved = resolveColor(value, theme);
  const hex = /^#[0-9a-f]{6}$/i.test(resolved) ? resolved : '#ffffff';
  return (
    <>
      <button ref={btn} type="button" className="color-field" onClick={() => setOpen((o) => !o)}>
        <span className="swatch">
          <span style={{ background: resolved }} />
        </span>
        <span className="name">{token ? `Theme · ${token.label}` : value === 'transparent' || !value ? 'None' : value}</span>
      </button>
      {open && (
        <Popover anchor={btn.current} onClose={() => setOpen(false)} className="color-pop">
          <h6>Theme colors</h6>
          <div className="swatch-grid">
            {COLOR_TOKENS.map((t) => (
              <span key={t.token} title={t.label} className={`swatch${value === t.token ? ' on' : ''}`} onClick={() => onChange(t.token)}>
                <span style={{ background: resolveColor(t.token, theme) }} />
              </span>
            ))}
          </div>
          <h6>Palette</h6>
          <div className="swatch-grid">
            {PALETTE.filter((c) => allowNone || c !== 'transparent').map((c) => (
              <span key={c} title={c} className={`swatch${value === c ? ' on' : ''}`} onClick={() => onChange(c)}>
                <span style={{ background: c }} />
              </span>
            ))}
          </div>
          <div className="grid2">
            <input className="input" defaultValue={value.startsWith('theme.') ? hex : value} onKeyDown={(e) => e.key === 'Enter' && onChange((e.target as HTMLInputElement).value)} onBlur={(e) => e.target.value !== value && e.target.value && onChange(e.target.value)} />
            <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} style={{ width: '100%', height: 30, border: 0, background: 'transparent', cursor: 'pointer' }} />
          </div>
        </Popover>
      )}
    </>
  );
}

export function Modal({ title, onClose, children, footer, width = 640, icon }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number; icon?: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return createPortal(
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width }}>
        <div className="modal-head">
          {icon}
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export const ms = (v: number) => `${(v / 1000).toFixed(1)}s`;
