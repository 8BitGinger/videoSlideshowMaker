// The SlideForge document model. Everything the editor, the preview player and
// the video exporter need is in a Project; it is saved as project.json inside
// a .sforge zip, next to the media files it references.

export type Aspect = '16:9' | '9:16';

export const STAGE: Record<Aspect, { w: number; h: number }> = {
  '16:9': { w: 1920, h: 1080 },
  '9:16': { w: 1080, h: 1920 },
};

/** A color: a hex/rgba string, or a theme token like "theme.accent". */
export type Color = string;

export type SfxName =
  | 'none'
  | 'tick'
  | 'blip'
  | 'pop'
  | 'shutter'
  | 'whoosh'
  | 'rise'
  | 'boom'
  | 'glitch'
  | 'bell'
  | 'chime';

export type Easing = 'smooth' | 'snappy' | 'bounce' | 'elastic' | 'linear';

export type EnterEffect =
  | 'none'
  | 'fade'
  | 'rise'
  | 'drop'
  | 'slideLeft'
  | 'slideRight'
  | 'zoomIn'
  | 'zoomOut'
  | 'pop'
  | 'blur'
  | 'wipe'
  | 'flip'
  | 'spin'
  | 'typewriter';

export type ExitEffect = 'none' | 'fade' | 'sink' | 'rise' | 'slideLeft' | 'slideRight' | 'zoomOut' | 'blur';

export type LoopEffect = 'none' | 'float' | 'pulse' | 'wiggle' | 'spin';

export interface ElementAnim {
  in: { effect: EnterEffect; delay: number; duration: number; easing: Easing };
  /** `lead` is how many ms before the slide ends the exit starts. */
  out: { effect: ExitEffect; duration: number; lead: number };
  loop: LoopEffect;
  sfx: SfxName;
}

export interface TextStyle {
  /** "heading", "body", "code" (theme fonts) or a font family name. */
  font: string;
  size: number;
  weight: number;
  color: Color;
  align: 'left' | 'center' | 'right';
  vAlign: 'top' | 'middle' | 'bottom';
  lineHeight: number;
  letterSpacing: number;
  italic: boolean;
  uppercase: boolean;
  /** 'theme' uses the theme's title effect. */
  effect: 'theme' | 'none' | 'gradient' | 'glow' | 'shadow' | 'outline';
}

interface ElementBase {
  id: string;
  name?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  locked?: boolean;
  hidden?: boolean;
  /** Layout slot this element fills, e.g. "title". Free elements have none. */
  slot?: string;
  anim: ElementAnim;
}

export type TextRole = 'kicker' | 'title' | 'subtitle' | 'body' | 'caption' | 'stat' | 'quote';

export interface TextElement extends ElementBase {
  type: 'text';
  role: TextRole;
  text: string;
  style: TextStyle;
}

export type KenBurns = 'none' | 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight' | 'panUp' | 'panDown';

export interface ImageElement extends ElementBase {
  type: 'image';
  assetId: string | null;
  fit: 'cover' | 'contain';
  motion: KenBurns;
  motionAmount: number;
  radius: number;
  shadow: boolean;
  border: boolean;
}

export interface VideoElement extends ElementBase {
  type: 'video';
  assetId: string | null;
  fit: 'cover' | 'contain';
  muted: boolean;
  volume: number;
  trimStart: number;
  loop: boolean;
  radius: number;
  shadow: boolean;
}

export type ShapeKind = 'rect' | 'ellipse' | 'triangle' | 'line' | 'arrow' | 'star' | 'blob' | 'ring';

export interface ShapeElement extends ElementBase {
  type: 'shape';
  shape: ShapeKind;
  fill: Color;
  /** Second color; when set, the fill is a gradient from `fill` to this. */
  fill2: Color | '';
  stroke: Color;
  strokeWidth: number;
  radius: number;
  shadow: boolean;
}

export type ChartKind = 'bar' | 'column' | 'line' | 'area' | 'pie' | 'donut';

export interface ChartElement extends ElementBase {
  type: 'chart';
  chart: ChartKind;
  labels: string[];
  series: { name: string; values: number[] }[];
  showLegend: boolean;
  showValues: boolean;
  showGrid: boolean;
  textColor: Color;
  fontSize: number;
  valueSuffix: string;
}

export interface TableElement extends ElementBase {
  type: 'table';
  rows: string[][];
  header: boolean;
  striped: boolean;
  fontSize: number;
  textColor: Color;
  accent: Color;
  /** Rows appear one after another instead of all at once. */
  buildRows: boolean;
}

export interface CodeElement extends ElementBase {
  type: 'code';
  code: string;
  language: string;
  fontSize: number;
  lineNumbers: boolean;
  typewriter: boolean;
  title: string;
  chrome: boolean;
  highlightLines: string;
}

export type BulletKind = 'disc' | 'number' | 'check' | 'arrow' | 'dash' | 'none';

export interface ListElement extends ElementBase {
  type: 'list';
  items: { text: string; level: number }[];
  bullet: BulletKind;
  style: TextStyle;
  bulletColor: Color;
  /** ms between items building in; 0 shows them together. */
  stagger: number;
  gap: number;
}

export type SlideElement =
  | TextElement
  | ImageElement
  | VideoElement
  | ShapeElement
  | ChartElement
  | TableElement
  | CodeElement
  | ListElement;

export type ElementType = SlideElement['type'];

export type BgMotion = 'theme' | 'none' | 'aurora' | 'particles' | 'grid' | 'waves' | 'bokeh' | 'stripes';

export interface Background {
  kind: 'theme' | 'solid' | 'gradient' | 'image' | 'video';
  color: Color;
  color2: Color;
  angle: number;
  assetId: string | null;
  /** 0..1 dark overlay over image/video backgrounds, for readable text. */
  dim: number;
  motion: BgMotion;
  blur: number;
}

export type TransitionType =
  | 'theme'
  | 'cut'
  | 'fade'
  | 'dip'
  | 'pushLeft'
  | 'pushUp'
  | 'wipe'
  | 'circle'
  | 'zoom'
  | 'blur'
  | 'split'
  | 'flip'
  | 'glitch';

export interface Transition {
  type: TransitionType;
  duration: number;
  /** "auto" picks a sound that suits the transition type. */
  sfx: SfxName | 'auto';
}

export interface Slide {
  id: string;
  name?: string;
  layout: string;
  duration: number;
  background: Background;
  transition: Transition;
  elements: SlideElement[];
  notes: string;
  /** Skipped slides stay in the project but are left out of preview/export. */
  skip?: boolean;
  /** Spoken narration generated from `notes`. */
  narration?: Narration;
}

export interface Narration {
  assetId: string;
  /** The script it was generated from; when notes change it is out of date. */
  text: string;
  voice: string;
  /** seconds */
  duration: number;
}

export interface VoiceSettings {
  /** Piper voice key, e.g. "en_US-lessac-medium". */
  voice: string;
  /** 1 = normal speed. */
  speed: number;
  /** Music level while someone is speaking (0..1). */
  duck: number;
  /** Lengthen slides so the narration fits. */
  fitSlides: boolean;
}

export interface Asset {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'audio';
  /** Path inside the project bundle, e.g. "assets/k3j2.jpg". */
  file: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface Music {
  assetId: string;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  /** Seconds into the track to start from. */
  offset: number;
  loop: boolean;
}

export interface BrandOverrides {
  accent?: string;
  accent2?: string;
  headingFont?: string;
  bodyFont?: string;
}

export interface Project {
  format: 'slideforge';
  version: 1;
  id: string;
  name: string;
  aspect: Aspect;
  themeId: string;
  brand: BrandOverrides;
  slides: Slide[];
  assets: Record<string, Asset>;
  music: Music | null;
  sfxVolume: number;
  voice: VoiceSettings;
}
