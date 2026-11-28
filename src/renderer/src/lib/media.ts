// Importing media into the project and placing it on slides.
import type { Draft } from 'immer';
import { makeImage, makeVideo } from '@shared/elements';
import type { Asset, Project, SlideElement } from '@shared/types';
import { STAGE } from '@shared/types';
import { assetUrl } from '../stage/StageContext';
import { getSlide, useEditor } from '../store';

/** Read width/height/duration of a freshly imported asset. */
export async function probe(asset: Asset): Promise<Asset> {
  const url = `sfasset://local/${asset.file.split('/').map(encodeURIComponent).join('/')}`;
  try {
    if (asset.kind === 'image') {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { ...asset, width: img.naturalWidth, height: img.naturalHeight };
    }
    const media = document.createElement(asset.kind === 'video' ? 'video' : 'audio');
    media.preload = 'metadata';
    media.src = url;
    await new Promise<void>((resolve) => {
      media.onloadedmetadata = () => resolve();
      media.onerror = () => resolve();
      setTimeout(resolve, 5000);
    });
    const v = media as HTMLVideoElement;
    return { ...asset, duration: Number.isFinite(media.duration) ? media.duration : undefined, width: v.videoWidth || undefined, height: v.videoHeight || undefined };
  } catch {
    return asset;
  }
}

function fitBox(asset: Asset, maxW: number, maxH: number) {
  const ratio = asset.width && asset.height ? asset.width / asset.height : 16 / 9;
  let w = maxW;
  let h = w / ratio;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  return { w, h };
}

/** Add imported assets to the project and drop them on the current slide. */
export async function placeAssets(raw: Asset[], at?: { x: number; y: number }) {
  if (!raw.length) return;
  const assets = await Promise.all(raw.map(probe));
  const { project, commit, toast } = useEditor.getState();
  const { w: W, h: H } = STAGE[project.aspect];
  const visual = assets.filter((a) => a.kind !== 'audio');
  const audio = assets.find((a) => a.kind === 'audio');
  const els: SlideElement[] = visual.map((asset, i) => {
    const { w, h } = fitBox(asset, W * 0.5, H * 0.6);
    const cx = (at?.x ?? W / 2) + i * 40;
    const cy = (at?.y ?? H / 2) + i * 40;
    const r = { x: cx - w / 2, y: cy - h / 2, w, h };
    return asset.kind === 'image' ? makeImage(r, { assetId: asset.id, motion: 'none', radius: 16, shadow: true }) : makeVideo(r, { assetId: asset.id, radius: 16, shadow: true });
  });
  const slideId = getSlide().id;
  commit((d) => {
    for (const a of assets) d.assets[a.id] = a;
    d.slides.find((s) => s.id === slideId)?.elements.push(...(els as Draft<SlideElement>[]));
    if (audio) d.music = { assetId: audio.id, volume: 0.7, fadeIn: 1.5, fadeOut: 3, offset: 0, loop: true };
  });
  if (els.length) useEditor.getState().select(els.map((e) => e.id));
  if (audio) toast(`“${audio.name}” is now the background music`, 'success');
}

export async function pickAndPlace(kinds: Asset['kind'][]) {
  placeAssets(await window.sf.importMedia(kinds));
}

/** Put an imported image/video into an existing element (e.g. a placeholder). */
export async function fillElement(elementId: string, asset: Asset) {
  const a = await probe(asset);
  const { commit } = useEditor.getState();
  const slideId = getSlide().id;
  commit((d) => {
    d.assets[a.id] = a;
    const el = d.slides.find((s) => s.id === slideId)?.elements.find((e) => e.id === elementId);
    if (!el) return;
    if (el.type === 'image' && a.kind === 'image') el.assetId = a.id;
    else if (el.type === 'video' && a.kind === 'video') el.assetId = a.id;
    else if (el.type === 'image' && a.kind === 'video') {
      const { id, x, y, w, h, rotation, opacity, slot, anim, radius, shadow } = el;
      Object.assign(el, makeVideo({ x, y, w, h }, { id, rotation, opacity, slot, anim, radius, shadow, assetId: a.id }));
    }
  });
}

export async function replaceMedia(elementId: string, kind: 'image' | 'video') {
  const [asset] = await window.sf.importMedia([kind]);
  if (asset) fillElement(elementId, asset);
}

export async function pickBackground(kind: 'image' | 'video') {
  const [raw] = await window.sf.importMedia([kind]);
  if (!raw) return;
  const asset = await probe(raw);
  const slideId = getSlide().id;
  useEditor.getState().commit((d) => {
    d.assets[asset.id] = asset;
    const s = d.slides.find((x) => x.id === slideId);
    if (s) {
      s.background.kind = kind;
      s.background.assetId = asset.id;
    }
  });
}

export async function pickMusic() {
  const [raw] = await window.sf.importMedia(['audio']);
  if (!raw) return;
  const asset = await probe(raw);
  useEditor.getState().commit((d) => {
    d.assets[asset.id] = asset;
    d.music = { assetId: asset.id, volume: 0.7, fadeIn: 1.5, fadeOut: 3, offset: 0, loop: true };
  });
}

/** Paste: an image from the system clipboard wins, else copied elements. */
export async function pasteAnything() {
  const asset = await window.sf.pasteImage();
  if (asset) return placeAssets([asset]);
  useEditor.getState().paste();
}

export const projectAssetUrl = (project: Project, id: string | null | undefined) => assetUrl(project, id);

// Used by the SF_SMOKE self-checks in the main process.
window.__SF_DEBUG__ = { ...window.__SF_DEBUG__, placeAssets, fillElement };
