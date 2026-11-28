// PowerPoint export, pixel-perfect: every slide is a full-bleed picture of the
// slide, so it looks exactly like SlideForge. Slides that move become short
// video clips that start automatically (PowerPoint can't play our animations).
//
// pptxgenjs builds the file; afterwards we patch each slide's XML to add the
// slide transition, the auto-advance time and the "play video automatically"
// timing, which pptxgenjs doesn't support.
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import type { ExportJob, ExportProgress } from '@shared/ipc';
import { getTheme } from '@shared/themes';
import { buildTimeline } from '@shared/timeline';
import type { Project, Slide, TransitionType } from '@shared/types';
import { captureFrame, exportMp4, openRenderer, type ExportHost } from './export-mp4';
import { getWorkDir } from './workspace';

/** Does anything on this slide move? Static slides are exported as a picture. */
export function slideMoves(slide: Slide, project: Project): boolean {
  const theme = getTheme(project.themeId);
  const bgMotion = slide.background.motion === 'theme' ? (slide.background.kind === 'theme' ? theme.motion : 'none') : slide.background.motion;
  if (bgMotion !== 'none' || slide.background.kind === 'video') return true;
  return slide.elements.some(
    (el) =>
      !el.hidden &&
      (el.anim.in.effect !== 'none' ||
        el.anim.out.effect !== 'none' ||
        el.anim.loop !== 'none' ||
        el.type === 'video' ||
        el.type === 'chart' ||
        (el.type === 'image' && el.motion !== 'none') ||
        (el.type === 'shape' && el.shape === 'blob') ||
        (el.type === 'code' && el.typewriter))
  );
}

/** The closest built-in PowerPoint transition for each SlideForge transition. */
const PPT_TRANSITION: Record<Exclude<TransitionType, 'theme'>, string> = {
  cut: '',
  fade: '<p:fade/>',
  dip: '<p:fade thruBlk="1"/>',
  pushLeft: '<p:push dir="l"/>',
  pushUp: '<p:push dir="u"/>',
  wipe: '<p:wipe dir="l"/>',
  circle: '<p:circle/>',
  zoom: '<p:zoom/>',
  blur: '<p:fade/>',
  split: '<p:split orient="vert" dir="out"/>',
  flip: '<p:fade/>',
  glitch: '<p:cut/>',
};

/** Timing XML that starts the video shape `spid` as soon as the slide appears. */
function autoplayTiming(spid: number, durMs: number): string {
  return (
    '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' +
    '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' +
    '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>' +
    '<p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
    '<p:par><p:cTn id="5" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
    `<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="6" dur="${Math.round(durMs)}" fill="hold"/><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cBhvr></p:cmd>` +
    '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>' +
    '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>' +
    '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>' +
    `<p:video><p:cMediaNode vol="80000"><p:cTn id="7" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cMediaNode></p:video>` +
    '</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>'
  );
}

const CLIP_NAME = 'SlideForge clip';

export async function exportPptx(job: ExportJob, host: ExportHost, send: (p: ExportProgress) => void, signal: { cancelled: boolean }): Promise<ExportProgress> {
  const started = Date.now();
  const opts = job.pptx ?? { clips: true, autoAdvance: true };
  const { project } = job;
  const timeline = buildTimeline(project);
  const live = timeline.slides;
  const { width, height } = job;
  const tmp = path.join(getWorkDir(), `.pptx-${Date.now()}`);
  await fs.mkdir(tmp, { recursive: true });
  const progress = (p: Partial<ExportProgress>): ExportProgress => ({ phase: 'rendering', frame: 0, frames: 0, elapsedMs: Date.now() - started, etaMs: 0, ...p });

  const moving = live.map((e) => opts.clips && slideMoves(e.slide, project));
  const clipFrames = live.map((e, i) => (moving[i] ? Math.ceil((e.slide.duration / 1000) * job.fps) : 0));
  const totalFrames = clipFrames.reduce((a, b) => a + b, 0) + live.length;
  let doneFrames = 0;
  const report = (message: string, extra = 0) => {
    const frame = doneFrames + extra;
    const elapsed = Date.now() - started;
    send(progress({ phase: 'rendering', frame, frames: totalFrames, message, etaMs: frame ? (elapsed / frame) * (totalFrames - frame) : 0 }));
  };

  try {
    send(progress({ phase: 'preparing', frames: totalFrames, message: 'Drawing slides…' }));

    // 1. Pictures: the finished slide (the slide's background picture) and, for
    //    moving slides, the clip's first frame (its cover, so playback starts
    //    seamlessly).
    const pictures: Buffer[] = [];
    const covers: (Buffer | null)[] = [];
    const { win } = await openRenderer(project, width, height, host);
    try {
      for (let i = 0; i < live.length; i += 1) {
        if (signal.cancelled) throw new Error('cancelled');
        await win.webContents.executeJavaScript(`window.__SF_STILL__(${i}, null)`);
        pictures.push((await captureFrame(win, width, height)).toJPEG(92));
        if (moving[i]) {
          await win.webContents.executeJavaScript(`window.__SF_STILL__(${i}, 0)`);
          covers.push((await captureFrame(win, width, height)).toPNG());
        } else covers.push(null);
        doneFrames += 1;
        report(`Drawing slide ${i + 1} of ${live.length}`);
      }
    } finally {
      win.destroy();
    }

    // 2. A short video for each slide that moves, with its own sound effects.
    const clips: (string | null)[] = [];
    for (let i = 0; i < live.length; i += 1) {
      if (!moving[i]) {
        clips.push(null);
        continue;
      }
      if (signal.cancelled) throw new Error('cancelled');
      const slide: Slide = { ...live[i].slide, transition: { ...live[i].slide.transition, type: 'cut' } };
      const out = path.join(tmp, `clip-${i + 1}.mp4`);
      const res = await exportMp4(
        { ...job, format: 'mp4', project: { ...project, slides: [slide], music: null }, outPath: out },
        host,
        (p) => p.phase === 'rendering' && report(`Animating slide ${i + 1} of ${live.length}`, p.frame),
        signal
      );
      if (res.phase !== 'done') throw new Error(res.message ?? 'cancelled');
      doneFrames += clipFrames[i];
      clips.push(out);
    }

    // 3. Assemble the presentation.
    send(progress({ phase: 'audio', frame: totalFrames, frames: totalFrames, message: 'Building the presentation…' }));
    const pptx = new PptxGenJS();
    const portrait = project.aspect === '9:16';
    const W = portrait ? 7.5 : 13.333;
    const H = portrait ? 13.333 : 7.5;
    pptx.defineLayout({ name: 'SLIDEFORGE', width: W, height: H });
    pptx.layout = 'SLIDEFORGE';
    pptx.title = project.name;
    pptx.company = 'Made with SlideForge';
    for (let i = 0; i < live.length; i += 1) {
      const s = pptx.addSlide();
      s.addImage({ data: `image/jpeg;base64,${pictures[i].toString('base64')}`, x: 0, y: 0, w: W, h: H });
      const clip = clips[i];
      if (clip) {
        const mp4 = await fs.readFile(clip);
        s.addMedia({ type: 'video', data: `video/mp4;base64,${mp4.toString('base64')}`, cover: `data:image/png;base64,${covers[i]!.toString('base64')}`, x: 0, y: 0, w: W, h: H, objectName: CLIP_NAME });
      }
      if (live[i].slide.notes) s.addNotes(live[i].slide.notes);
    }
    const raw = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;

    // 4. Patch in transitions, auto-advance and video autoplay.
    const zip = await JSZip.loadAsync(raw);
    for (let i = 0; i < live.length; i += 1) {
      const name = `ppt/slides/slide${i + 1}.xml`;
      const file = zip.file(name);
      if (!file) continue;
      let xml = await file.async('string');
      const entry = live[i];
      const dur = entry.slide.duration;
      const effect = i === 0 ? '' : PPT_TRANSITION[entry.transType];
      const spd = entry.transIn > 900 ? 'slow' : entry.transIn > 500 ? 'med' : 'fast';
      const advance = opts.autoAdvance ? ` advTm="${Math.round(dur)}"` : '';
      let extra = `<p:transition spd="${spd}"${advance}>${effect}</p:transition>`;
      if (clips[i]) {
        const m = new RegExp(`<p:cNvPr id="(\\d+)" name="${CLIP_NAME}"`).exec(xml);
        if (m) extra += autoplayTiming(Number(m[1]), dur);
      }
      xml = xml.replace('</p:clrMapOvr>', `</p:clrMapOvr>${extra}`);
      zip.file(name, xml);
    }
    const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 4 } });
    await fs.writeFile(job.outPath, data);

    const done = progress({ phase: 'done', frame: totalFrames, frames: totalFrames, outPath: job.outPath });
    send(done);
    return done;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const res = progress({ phase: msg === 'cancelled' ? 'cancelled' : 'error', message: msg === 'cancelled' ? 'Export cancelled' : msg });
    send(res);
    return res;
  } finally {
    fs.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}
