// MP4 export, frame by frame (the approach from the reference
// record-intro-reel.mjs, using Electron's own Chromium instead of Puppeteer):
//   1. A hidden offscreen window loads the renderer in #render mode.
//   2. For each frame, the page is set to that exact time (animations are pure
//      functions of time; videos are seeked), then the window is captured and
//      the raw pixels are piped into ffmpeg.
//   3. Sound effects are synthesized from the timeline's cues, mixed with the
//      music and video-clip audio, and muxed into the final file.
import { BrowserWindow } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { ExportJob, ExportProgress, Quality } from '@shared/ipc';
import { encodeWav, renderCues } from '@shared/sfx';
import { buildTimeline, DUCK_IN, DUCK_OUT, type Cue, type NarrationCue } from '@shared/timeline';
import { ffmpegPath, hasAudio, runFfmpeg } from './ffmpeg';
import { getWorkDir } from './workspace';

export interface RenderInfo {
  totalMs: number;
  cues: Cue[];
  clips: { file: string; start: number; duration: number; trimStart: number; volume: number; loop: boolean }[];
}

const QUALITY: Record<Quality, { preset: string; crf: number }> = {
  draft: { preset: 'veryfast', crf: 24 },
  standard: { preset: 'medium', crf: 19 },
  high: { preset: 'slow', crf: 16 },
};

export interface ExportHost {
  loadRenderer(win: BrowserWindow): Promise<void>;
  preload: string;
}

/** Open a hidden offscreen window showing `project` at width×height, ready to render. */
export async function openRenderer(project: ExportJob['project'], width: number, height: number, host: ExportHost) {
  const win = new BrowserWindow({
    show: false,
    width,
    height,
    useContentSize: true,
    frame: false,
    enableLargerThanScreen: true,
    webPreferences: { offscreen: true, preload: host.preload, sandbox: false, backgroundThrottling: false },
  });
  win.webContents.setFrameRate(60);
  try {
    await host.loadRenderer(win);
    // React mounts asynchronously; wait until the page's render hooks exist.
    await win.webContents.executeJavaScript(
      `new Promise((resolve, reject) => { const t0 = Date.now(); (function check() { if (window.__SF_LOAD__) resolve(true); else if (Date.now() - t0 > 15000) reject(new Error('Renderer did not start')); else setTimeout(check, 25); })(); })`
    );
    const info: RenderInfo = await win.webContents.executeJavaScript(`window.__SF_LOAD__(${JSON.stringify({ project, width, height })})`);
    return { win, info };
  } catch (err) {
    win.destroy();
    throw err;
  }
}

/** Capture the window as raw BGRA pixels at exactly width×height. */
export async function captureFrame(win: BrowserWindow, width: number, height: number) {
  let img = await win.webContents.capturePage();
  const size = img.getSize();
  if (size.width !== width || size.height !== height) img = img.resize({ width, height, quality: 'best' });
  return img;
}

export async function exportMp4(
  job: ExportJob,
  host: ExportHost,
  send: (p: ExportProgress) => void,
  signal: { cancelled: boolean }
): Promise<ExportProgress> {
  const started = Date.now();
  const { width, height, fps } = job;
  const tmp = path.join(getWorkDir(), `.export-${Date.now()}`);
  await fs.mkdir(tmp, { recursive: true });
  const rawVideo = path.join(tmp, 'video.mp4');
  const progress = (p: Partial<ExportProgress>): ExportProgress => ({ phase: 'rendering', frame: 0, frames: 0, elapsedMs: Date.now() - started, etaMs: 0, ...p });

  send(progress({ phase: 'preparing', message: 'Loading slides…' }));

  let win: BrowserWindow | null = null;

  try {
    const opened = await openRenderer(job.project, width, height, host);
    win = opened.win;
    const { info } = opened;
    const wc = win.webContents;
    const frames = Math.max(1, Math.ceil((info.totalMs / 1000) * fps));

    const q = QUALITY[job.quality];
    const ffmpeg = spawn(
      ffmpegPath(),
      [
        '-y', '-v', 'error',
        '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${width}x${height}`, '-framerate', String(fps), '-i', '-',
        '-c:v', 'libx264', '-preset', q.preset, '-crf', String(q.crf), '-pix_fmt', 'yuv420p',
        rawVideo,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true }
    );
    let ffErr = '';
    ffmpeg.stderr.on('data', (d) => (ffErr += d.toString()));
    const ffDone = new Promise<void>((resolve, reject) => {
      ffmpeg.on('error', reject);
      ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}: ${ffErr.trim()}`))));
    });
    ffDone.catch(() => {});

    for (let f = 0; f < frames; f += 1) {
      if (signal.cancelled) {
        ffmpeg.kill('SIGKILL');
        throw new Error('cancelled');
      }
      const ms = Math.min((f * 1000) / fps, info.totalMs - 0.5);
      await wc.executeJavaScript(`window.__SF_FRAME__(${ms})`);
      const bitmap = (await captureFrame(win, width, height)).toBitmap();
      if (bitmap.length !== width * height * 4) throw new Error(`Captured frame has the wrong size (expected ${width}x${height})`);
      if (!ffmpeg.stdin.write(bitmap)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
      if (f % 5 === 0 || f === frames - 1) {
        const elapsed = Date.now() - started;
        const per = elapsed / (f + 1);
        send(progress({ phase: 'rendering', frame: f + 1, frames, etaMs: per * (frames - f - 1) }));
      }
    }
    ffmpeg.stdin.end();
    await ffDone;
    win.destroy();

    send(progress({ phase: 'audio', frame: frames, frames, message: 'Mixing audio…' }));
    await muxAudio(job, info, rawVideo, tmp, signal);

    const done = progress({ phase: 'done', frame: frames, frames, outPath: job.outPath });
    send(done);
    return done;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const res = progress({ phase: msg === 'cancelled' ? 'cancelled' : 'error', message: msg === 'cancelled' ? 'Export cancelled' : msg });
    send(res);
    return res;
  } finally {
    if (win && !win.isDestroyed()) win.destroy();
    fs.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

/** ffmpeg volume expression (t in seconds) for the music ducking curve in timeline.duckFactor. */
function duckExpression(narration: NarrationCue[], duck: number): string {
  if (!narration.length || duck >= 1) return '1';
  const parts = narration.map((n) => {
    const a = (n.t - DUCK_IN) / 1000;
    const b = (n.t + n.duration + DUCK_OUT) / 1000;
    return `min(clip((t-${a.toFixed(3)})/${DUCK_IN / 1000},0,1),clip((${b.toFixed(3)}-t)/${DUCK_OUT / 1000},0,1))`;
  });
  const max = parts.reduce((acc, p) => `max(${acc},${p})`);
  return `1-${(1 - duck).toFixed(3)}*${max}`;
}

async function muxAudio(job: ExportJob, info: RenderInfo, rawVideo: string, tmp: string, signal: { cancelled: boolean }) {
  const total = info.totalMs / 1000;
  const { project } = job;
  const timeline = buildTimeline(project);
  const inputs: string[] = ['-i', rawVideo];
  const filters: string[] = [];
  const labels: string[] = [];
  let idx = 1;
  const fmt = 'aformat=sample_rates=48000:channel_layouts=stereo';
  const add = (chain: string) => {
    filters.push(`[${idx}:a]${chain}[a${idx}]`);
    labels.push(`[a${idx}]`);
    idx += 1;
  };

  if (!job.audio) {
    await runFfmpeg(['-y', '-v', 'error', '-i', rawVideo, '-map', '0:v', '-an', '-c:v', 'copy', '-movflags', '+faststart', job.outPath], signal);
    return;
  }

  // Sound effects, synthesized from the cue list.
  if (info.cues.length && project.sfxVolume > 0) {
    const wav = path.join(tmp, 'sfx.wav');
    await fs.writeFile(wav, encodeWav(renderCues(info.cues, info.totalMs, project.sfxVolume)));
    inputs.push('-i', wav);
    add(fmt);
  }

  // Narration, one input per slide.
  for (const n of timeline.narration) {
    const asset = project.assets[n.assetId];
    if (!asset) continue;
    inputs.push('-i', path.join(getWorkDir(), asset.file));
    add(`${fmt},atrim=0:${(n.duration / 1000).toFixed(3)},adelay=${Math.round(n.t)}:all=1`);
  }

  // Background music, faded and ducked under the narration.
  const music = project.music;
  const musicAsset = music ? project.assets[music.assetId] : undefined;
  if (music && musicAsset) {
    if (music.loop) inputs.push('-stream_loop', '-1');
    inputs.push('-ss', String(Math.max(0, music.offset)), '-i', path.join(getWorkDir(), musicAsset.file));
    const fo = Math.min(music.fadeOut, total);
    const chain = [fmt, `volume=${music.volume.toFixed(3)}`];
    if (timeline.narration.length) chain.push(`volume='${duckExpression(timeline.narration, project.voice.duck)}':eval=frame`);
    if (music.fadeIn > 0) chain.push(`afade=t=in:st=0:d=${music.fadeIn}`);
    if (fo > 0) chain.push(`afade=t=out:st=${Math.max(0, total - fo).toFixed(3)}:d=${fo}`);
    chain.push(`atrim=0:${total.toFixed(3)}`);
    add(chain.join(','));
  }

  // Sound from video clips on the slides.
  for (const clip of info.clips) {
    const file = path.join(getWorkDir(), clip.file);
    if (!(await hasAudio(file))) continue;
    if (clip.loop) inputs.push('-stream_loop', '-1');
    inputs.push('-ss', String(Math.max(0, clip.trimStart)), '-i', file);
    add(`${fmt},atrim=0:${(clip.duration / 1000).toFixed(3)},volume=${clip.volume.toFixed(3)},adelay=${Math.max(0, Math.round(clip.start))}:all=1`);
  }

  const args = ['-y', '-v', 'error', ...inputs];
  if (labels.length) {
    filters.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,alimiter=limit=0.97,atrim=0:${total.toFixed(3)}[aout]`);
    args.push('-filter_complex', filters.join(';'), '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '192k');
  } else {
    args.push('-map', '0:v', '-an');
  }
  args.push('-c:v', 'copy', '-t', total.toFixed(3), '-movflags', '+faststart', job.outPath);
  await runFfmpeg(args, signal);
}
