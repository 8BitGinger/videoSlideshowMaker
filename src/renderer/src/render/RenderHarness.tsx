// The page the exporter drives. It shows the deck at one exact moment and
// exposes two functions to the main process:
//   __SF_LOAD__(job)  -> loads a project, returns the timeline info
//   __SF_FRAME__(ms)  -> shows deck time `ms` and resolves once it is painted
//   __SF_STILL__(i, ms) -> shows only live slide i at slide time ms (null = fully built)
import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { resolveFont, projectTheme, FONTS } from '@shared/themes';
import { buildTimeline } from '@shared/timeline';
import type { Project } from '@shared/types';
import { STAGE } from '@shared/types';
import { assetUrl, StageProvider } from '../stage/StageContext';
import { Composition, SlideView } from '../stage/SlideView';

interface Job {
  project: Project;
  width: number;
  height: number;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function waitFor(target: EventTarget, event: string, ms: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      target.removeEventListener(event, done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    target.addEventListener(event, done, { once: true });
  });
}

async function seekVideo(video: HTMLVideoElement) {
  if (video.readyState < 1) await waitFor(video, 'loadedmetadata', 4000);
  const trim = Number(video.dataset.sfTrim ?? 0);
  const loop = video.dataset.sfLoop === '1';
  const local = Number(video.dataset.sfLocal ?? 0) / 1000;
  const dur = Number.isFinite(video.duration) ? video.duration : 0;
  let target = trim + local;
  if (dur) target = loop ? trim + (local % Math.max(0.05, dur - trim)) : Math.min(dur - 0.05, target);
  if (!video.paused) video.pause();
  if (Math.abs(video.currentTime - target) < 0.0005 && video.readyState >= 2) return;
  const seeked = waitFor(video, 'seeked', 3000);
  video.currentTime = target;
  await seeked;
  if (video.readyState < 2) await waitFor(video, 'loadeddata', 2000);
}

async function preload(project: Project) {
  const theme = projectTheme(project);
  const families = new Set<string>([theme.fonts.heading, theme.fonts.body, theme.fonts.code]);
  for (const s of project.slides) {
    for (const el of s.elements) {
      if (el.type === 'text' || el.type === 'list') families.add(el.style.font);
    }
  }
  const loads: Promise<unknown>[] = [];
  for (const f of families) {
    const family = resolveFont(f, theme).split(',')[0];
    for (const weight of [400, 500, 600, 700, 800]) loads.push(document.fonts.load(`${weight} 40px ${family}`).catch(() => {}));
  }
  for (const f of FONTS) loads.push(document.fonts.load(`400 40px "${f.family}"`).catch(() => {}));
  for (const asset of Object.values(project.assets)) {
    if (asset.kind !== 'image') continue;
    const url = assetUrl(project, asset.id);
    if (!url) continue;
    const img = new Image();
    img.src = url;
    loads.push(img.decode().catch(() => {}));
  }
  await Promise.all(loads);
  await document.fonts.ready;
}

export function RenderHarness() {
  const [job, setJob] = useState<Job | null>(null);
  const [time, setTime] = useState(0);
  const [still, setStill] = useState<{ index: number; time: number | null } | null>(null);
  const timeline = useMemo(() => (job ? buildTimeline(job.project) : null), [job]);

  useEffect(() => {
    window.__SF_LOAD__ = async (next: Job) => {
      await preload(next.project);
      flushSync(() => {
        setJob(next);
        setTime(0);
      });
      const tl = buildTimeline(next.project);
      const clips = tl.slides.flatMap((entry) =>
        entry.slide.elements.flatMap((el) => {
          if (el.type !== 'video' || el.hidden || el.muted || !el.assetId) return [];
          const asset = next.project.assets[el.assetId];
          if (!asset) return [];
          const start = entry.start + el.anim.in.delay;
          return [{ file: asset.file, start, duration: Math.max(0, entry.end - start), trimStart: el.trimStart, volume: el.volume, loop: el.loop }];
        })
      );
      await nextFrame();
      return { totalMs: tl.totalMs, cues: tl.cues, clips };
    };
    const settle = async () => {
      await document.fonts.ready;
      const imgs = [...document.querySelectorAll('img')].filter((i) => !i.complete);
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      await Promise.all([...document.querySelectorAll<HTMLVideoElement>('video')].map(seekVideo));
      await nextFrame();
    };
    window.__SF_STILL__ = async (index: number, ms: number | null) => {
      flushSync(() => setStill({ index, time: ms }));
      await settle();
    };
    window.__SF_FRAME__ = async (ms: number) => {
      flushSync(() => {
        setStill(null);
        setTime(ms);
      });
      await document.fonts.ready;
      const imgs = [...document.querySelectorAll('img')].filter((i) => !i.complete);
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      await Promise.all([...document.querySelectorAll<HTMLVideoElement>('video')].map(seekVideo));
      await nextFrame();
    };
  }, []);

  if (!job || !timeline) return null;
  const { w } = STAGE[job.project.aspect];
  const scale = job.width / w;
  return (
    <div style={{ width: job.width, height: job.height, overflow: 'hidden', position: 'relative' }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <StageProvider project={job.project} mode="export">
          {still && timeline.slides[still.index] ? (
            <SlideView slide={timeline.slides[still.index].slide} time={still.time} />
          ) : (
            <Composition timeline={timeline} time={time} />
          )}
        </StageProvider>
      </div>
    </div>
  );
}
