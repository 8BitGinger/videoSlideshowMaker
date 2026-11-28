// Build a photo/video slideshow from a list of media in one go.
import { anim, defaultBackground, makeImage, makeShape, makeText, makeVideo, textScale, textStyle, uid } from './elements';
import { createSlide } from './layouts';
import type { Asset, Aspect, KenBurns, Slide, TextElement, TransitionType } from './types';
import { STAGE } from './types';

export type PhotoTransitionStyle = 'mixed' | 'fade' | 'zoom' | 'pushLeft' | 'dip';

export interface PhotoShowOptions {
  /** seconds each photo stays on screen */
  seconds: number;
  transition: PhotoTransitionStyle;
  kenBurns: boolean;
  /** 'fill' crops to fill the screen; 'fit' shows the whole photo over a blurred copy */
  fit: 'fill' | 'fit';
  captions: boolean;
  title: string;
}

export const DEFAULT_PHOTO_OPTIONS: PhotoShowOptions = { seconds: 4, transition: 'mixed', kenBurns: true, fit: 'fill', captions: false, title: '' };

const MIX: Exclude<TransitionType, 'theme'>[] = ['fade', 'zoom', 'pushLeft', 'wipe', 'circle', 'fade', 'split', 'blur'];
const MOTIONS: KenBurns[] = ['zoomIn', 'panLeft', 'zoomOut', 'panRight', 'panUp', 'zoomIn', 'panDown'];

/** "IMG_2041 beach-sunset.jpg" -> "Beach sunset" */
export function captionFromName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b(img|dsc|pxl|vid|mov|photo)\s*\d+\b/gi, '').replace(/\s+/g, ' ').trim();
  return base ? base[0].toUpperCase() + base.slice(1) : '';
}

export function photoSlides(assets: Asset[], aspect: Aspect, opts: PhotoShowOptions): Slide[] {
  const { w: W, h: H } = STAGE[aspect];
  const k = textScale(aspect);
  const slides: Slide[] = [];

  if (opts.title.trim()) {
    const t = createSlide('title', aspect);
    t.elements = t.elements.filter((e) => e.slot !== 'kicker' && e.slot !== 'subtitle');
    const title = t.elements.find((e) => e.slot === 'title') as TextElement;
    title.text = opts.title.trim();
    t.duration = 3500;
    t.transition = { type: 'fade', duration: 900, sfx: 'none' };
    // Use the first photo, darkened and blurred, behind the title.
    const first = assets.find((a) => a.kind === 'image');
    if (first) t.background = { ...defaultBackground(), kind: 'image', assetId: first.id, dim: 0.55, blur: 18, motion: 'none' };
    slides.push(t);
  }

  assets
    .filter((a) => a.kind !== 'audio')
    .forEach((asset, i) => {
      const n = slides.length;
      const type = opts.transition === 'mixed' ? MIX[i % MIX.length] : opts.transition;
      const durMs = asset.kind === 'video' ? Math.min(15000, Math.max(3000, (asset.duration ?? opts.seconds) * 1000)) : opts.seconds * 1000;
      const slide: Slide = {
        id: uid('s'),
        layout: 'blank',
        duration: Math.round(durMs + (type === 'cut' ? 0 : 800)),
        background: { ...defaultBackground(), kind: 'solid', color: '#000000', motion: 'none' },
        transition: { type: n === 0 ? 'fade' : type, duration: 800, sfx: 'none' },
        elements: [],
        notes: '',
      };
      const full = { x: 0, y: 0, w: W, h: H };
      const fit = opts.fit === 'fit' && !!asset.width && !!asset.height && Math.abs(asset.width / asset.height - W / H) > 0.15;
      if (fit) slide.background = { ...defaultBackground(), kind: asset.kind === 'video' ? 'video' : 'image', assetId: asset.id, dim: 0.35, blur: 40, motion: 'none' };
      if (asset.kind === 'image') {
        slide.elements.push(
          makeImage(full, {
            assetId: asset.id,
            fit: fit ? 'contain' : 'cover',
            motion: opts.kenBurns ? MOTIONS[i % MOTIONS.length] : 'none',
            motionAmount: 0.1,
            anim: anim('none', 0, 0),
            slot: 'image',
          })
        );
      } else {
        slide.elements.push(makeVideo(full, { assetId: asset.id, fit: fit ? 'contain' : 'cover', muted: false, loop: false, anim: anim('none', 0, 0), slot: 'video' }));
      }
      const caption = opts.captions ? captionFromName(asset.name) : '';
      if (caption) {
        slide.elements.push(
          makeShape('rect', { x: 0, y: H * 0.72, w: W, h: H * 0.28 }, { radius: 0, fill: 'rgba(0,0,0,0)', fill2: 'rgba(0,0,0,0.65)', anim: anim('fade', 300, 800), name: 'Shade' }),
          makeText('subtitle', caption, { x: W * 0.06, y: H * 0.82, w: W * 0.88, h: H * 0.1 }, k, {
            style: { ...textStyle('subtitle', k * 1.1), color: '#ffffff', weight: 600, effect: 'shadow', vAlign: 'bottom' },
            anim: anim('rise', 700, 800),
            slot: 'caption',
          })
        );
      }
      slides.push(slide);
    });
  return slides;
}
