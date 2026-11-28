import type { BgMotion, BrandOverrides, Color, Project, TransitionType } from './types';

/** Fonts bundled with the app (via @fontsource), so exports look the same everywhere. */
export const FONTS: { family: string; label: string; kind: 'sans' | 'serif' | 'display' | 'mono' }[] = [
  { family: 'Inter Variable', label: 'Inter', kind: 'sans' },
  { family: 'Outfit Variable', label: 'Outfit', kind: 'sans' },
  { family: 'Space Grotesk Variable', label: 'Space Grotesk', kind: 'sans' },
  { family: 'Montserrat Variable', label: 'Montserrat', kind: 'sans' },
  { family: 'Playfair Display Variable', label: 'Playfair Display', kind: 'serif' },
  { family: 'Fraunces Variable', label: 'Fraunces', kind: 'serif' },
  { family: 'DM Serif Display', label: 'DM Serif Display', kind: 'serif' },
  { family: 'Bebas Neue', label: 'Bebas Neue', kind: 'display' },
  { family: 'JetBrains Mono Variable', label: 'JetBrains Mono', kind: 'mono' },
];

export interface ThemeColors {
  bg: string;
  bg2: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  accent3: string;
}

export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  fonts: { heading: string; body: string; code: string };
  headingWeight: number;
  headingUpper: boolean;
  headingTracking: number;
  colors: ThemeColors;
  bgAngle: number;
  motion: Exclude<BgMotion, 'theme'>;
  transition: Exclude<TransitionType, 'theme'>;
  titleEffect: 'none' | 'gradient' | 'glow';
  chart: string[];
  radius: number;
}

const MONO = 'JetBrains Mono Variable';

export const THEMES: Theme[] = [
  {
    id: 'neon',
    name: 'Midnight Neon',
    dark: true,
    fonts: { heading: 'Space Grotesk Variable', body: 'Inter Variable', code: MONO },
    headingWeight: 700,
    headingUpper: false,
    headingTracking: -0.02,
    colors: {
      bg: '#07071a',
      bg2: '#1c0b33',
      surface: 'rgba(255,255,255,0.06)',
      text: '#f4f2ff',
      muted: '#a7a3c7',
      accent: '#a17bff',
      accent2: '#22d3ee',
      accent3: '#f472b6',
    },
    bgAngle: 135,
    motion: 'aurora',
    transition: 'zoom',
    titleEffect: 'gradient',
    chart: ['#a17bff', '#22d3ee', '#f472b6', '#facc15', '#34d399'],
    radius: 24,
  },
  {
    id: 'aurora',
    name: 'Aurora Glass',
    dark: true,
    fonts: { heading: 'Outfit Variable', body: 'Inter Variable', code: MONO },
    headingWeight: 600,
    headingUpper: false,
    headingTracking: -0.01,
    colors: {
      bg: '#04161c',
      bg2: '#0b2440',
      surface: 'rgba(255,255,255,0.07)',
      text: '#ecfeff',
      muted: '#94b8c2',
      accent: '#34d399',
      accent2: '#60a5fa',
      accent3: '#a78bfa',
    },
    bgAngle: 160,
    motion: 'aurora',
    transition: 'fade',
    titleEffect: 'none',
    chart: ['#34d399', '#60a5fa', '#a78bfa', '#fbbf24', '#f87171'],
    radius: 28,
  },
  {
    id: 'corporate',
    name: 'Clean Corporate',
    dark: false,
    fonts: { heading: 'Montserrat Variable', body: 'Inter Variable', code: MONO },
    headingWeight: 700,
    headingUpper: false,
    headingTracking: -0.01,
    colors: {
      bg: '#ffffff',
      bg2: '#eef3fb',
      surface: '#f1f5f9',
      text: '#0f172a',
      muted: '#526077',
      accent: '#2563eb',
      accent2: '#0ea5e9',
      accent3: '#f59e0b',
    },
    bgAngle: 180,
    motion: 'none',
    transition: 'pushLeft',
    titleEffect: 'none',
    chart: ['#2563eb', '#0ea5e9', '#f59e0b', '#10b981', '#8b5cf6'],
    radius: 16,
  },
  {
    id: 'sunset',
    name: 'Sunset Pop',
    dark: true,
    fonts: { heading: 'Outfit Variable', body: 'Outfit Variable', code: MONO },
    headingWeight: 800,
    headingUpper: false,
    headingTracking: -0.02,
    colors: {
      bg: '#ff6a3d',
      bg2: '#d9216f',
      surface: 'rgba(255,255,255,0.16)',
      text: '#ffffff',
      muted: '#ffe1d6',
      accent: '#ffe066',
      accent2: '#2b1055',
      accent3: '#7df9ff',
    },
    bgAngle: 135,
    motion: 'particles',
    transition: 'pushLeft',
    titleEffect: 'none',
    chart: ['#ffe066', '#ffffff', '#2b1055', '#7df9ff', '#ffb4a2'],
    radius: 32,
  },
  {
    id: 'editorial',
    name: 'Editorial',
    dark: false,
    fonts: { heading: 'Playfair Display Variable', body: 'Inter Variable', code: MONO },
    headingWeight: 600,
    headingUpper: false,
    headingTracking: -0.01,
    colors: {
      bg: '#f5f1e8',
      bg2: '#ece5d6',
      surface: '#e8e0cf',
      text: '#16130f',
      muted: '#6b6255',
      accent: '#c2410c',
      accent2: '#1d4ed8',
      accent3: '#15803d',
    },
    bgAngle: 180,
    motion: 'none',
    transition: 'wipe',
    titleEffect: 'none',
    chart: ['#c2410c', '#1d4ed8', '#15803d', '#a16207', '#6d28d9'],
    radius: 6,
  },
  {
    id: 'noir',
    name: 'Noir Gold',
    dark: true,
    fonts: { heading: 'DM Serif Display', body: 'Inter Variable', code: MONO },
    headingWeight: 400,
    headingUpper: false,
    headingTracking: 0,
    colors: {
      bg: '#0b0b0b',
      bg2: '#1f1a12',
      surface: 'rgba(212,175,55,0.08)',
      text: '#f7f1e6',
      muted: '#b2a68f',
      accent: '#d4af37',
      accent2: '#f1d78a',
      accent3: '#9c7a2b',
    },
    bgAngle: 150,
    motion: 'bokeh',
    transition: 'dip',
    titleEffect: 'none',
    chart: ['#d4af37', '#f1d78a', '#9c7a2b', '#e5e5e5', '#7a7a7a'],
    radius: 8,
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    dark: true,
    fonts: { heading: 'Space Grotesk Variable', body: 'Inter Variable', code: MONO },
    headingWeight: 600,
    headingUpper: false,
    headingTracking: -0.01,
    colors: {
      bg: '#0b3b8c',
      bg2: '#06265e',
      surface: 'rgba(255,255,255,0.08)',
      text: '#eaf2ff',
      muted: '#a9c2ea',
      accent: '#ffd166',
      accent2: '#7dd3fc',
      accent3: '#ff8fab',
    },
    bgAngle: 180,
    motion: 'grid',
    transition: 'wipe',
    titleEffect: 'none',
    chart: ['#ffd166', '#7dd3fc', '#ff8fab', '#ffffff', '#a5b4fc'],
    radius: 12,
  },
  {
    id: 'impact',
    name: 'Bold Impact',
    dark: true,
    fonts: { heading: 'Bebas Neue', body: 'Inter Variable', code: MONO },
    headingWeight: 400,
    headingUpper: true,
    headingTracking: 0.02,
    colors: {
      bg: '#0d0d0d',
      bg2: '#1a1a1a',
      surface: 'rgba(255,255,255,0.07)',
      text: '#ffffff',
      muted: '#a3a3a3',
      accent: '#facc15',
      accent2: '#ef4444',
      accent3: '#38bdf8',
    },
    bgAngle: 180,
    motion: 'stripes',
    transition: 'glitch',
    titleEffect: 'none',
    chart: ['#facc15', '#ef4444', '#38bdf8', '#ffffff', '#a3a3a3'],
    radius: 0,
  },
  {
    id: 'forest',
    name: 'Forest Calm',
    dark: true,
    fonts: { heading: 'Fraunces Variable', body: 'Inter Variable', code: MONO },
    headingWeight: 600,
    headingUpper: false,
    headingTracking: -0.01,
    colors: {
      bg: '#0d241a',
      bg2: '#1b3a2a',
      surface: 'rgba(255,255,255,0.07)',
      text: '#effdf4',
      muted: '#a7c4b2',
      accent: '#bef264',
      accent2: '#fbbf24',
      accent3: '#67e8f9',
    },
    bgAngle: 170,
    motion: 'waves',
    transition: 'blur',
    titleEffect: 'none',
    chart: ['#bef264', '#fbbf24', '#67e8f9', '#f0abfc', '#ffffff'],
    radius: 20,
  },
];

export function getTheme(id: string, brand?: BrandOverrides): Theme {
  const base = THEMES.find((t) => t.id === id) ?? THEMES[0];
  if (!brand || (!brand.accent && !brand.accent2 && !brand.headingFont && !brand.bodyFont)) return base;
  return {
    ...base,
    fonts: {
      ...base.fonts,
      heading: brand.headingFont || base.fonts.heading,
      body: brand.bodyFont || base.fonts.body,
    },
    colors: {
      ...base.colors,
      accent: brand.accent || base.colors.accent,
      accent2: brand.accent2 || base.colors.accent2,
    },
    chart: [brand.accent || base.chart[0], brand.accent2 || base.chart[1], ...base.chart.slice(2)],
  };
}

export const projectTheme = (p: Pick<Project, 'themeId' | 'brand'>) => getTheme(p.themeId, p.brand);

export const COLOR_TOKENS: { token: string; label: string }[] = [
  { token: 'theme.text', label: 'Text' },
  { token: 'theme.muted', label: 'Muted' },
  { token: 'theme.accent', label: 'Accent' },
  { token: 'theme.accent2', label: 'Accent 2' },
  { token: 'theme.accent3', label: 'Accent 3' },
  { token: 'theme.surface', label: 'Surface' },
  { token: 'theme.bg', label: 'Background' },
];

export function resolveColor(c: Color | undefined, theme: Theme): string {
  if (!c) return 'transparent';
  if (c.startsWith('theme.')) {
    const key = c.slice(6) as keyof ThemeColors;
    return theme.colors[key] ?? c;
  }
  return c;
}

export function resolveFont(font: string, theme: Theme): string {
  const family =
    font === 'heading' ? theme.fonts.heading : font === 'body' ? theme.fonts.body : font === 'code' ? theme.fonts.code : font;
  return `"${family}", "Inter Variable", system-ui, sans-serif`;
}

/** Hex color with alpha, e.g. alpha('#ff0000', 0.5) -> rgba(255,0,0,0.5). */
export function alpha(color: string, a: number): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
  if (!m) return color;
  let hex = m[1];
  if (hex.length === 3) hex = hex.replace(/./g, (ch) => ch + ch);
  const n = parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
