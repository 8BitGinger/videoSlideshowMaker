import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { buildTimeline, duckFactor, formatTime, slideAt } from '@shared/timeline';
import { STAGE } from '@shared/types';
import { audioContext, cueTrack } from '../lib/audio';
import { assetUrl, StageProvider } from '../stage/StageContext';
import { Composition } from '../stage/SlideView';
import { useEditor } from '../store';

/** Full-window preview of the whole deck with transitions, music and sound effects. */
export function PreviewPlayer() {
  const project = useEditor((s) => s.project);
  const startIndex = useEditor((s) => s.previewStart);
  const close = () => useEditor.getState().setModal(null);
  const timeline = useMemo(() => buildTimeline(project), [project]);
  // From the start: include the opening transition. From a slide: start once it is fully in.
  const [time, setTime] = useState(() => {
    const s = timeline.slides[Math.min(startIndex, timeline.slides.length - 1)];
    return !s || startIndex === 0 ? 0 : s.start + s.transIn;
  });
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [box, setBox] = useState({ w: 1200, h: 700 });
  const stageRef = useRef<HTMLDivElement>(null);
  const clock = useRef({ startT: 0, startNow: 0 });
  const sfxSrc = useRef<AudioBufferSourceNode | null>(null);
  const voiceSrcs = useRef<AudioBufferSourceNode[]>([]);
  const voiceBufs = useRef(new Map<string, AudioBuffer>());
  const sfxGain = useRef<GainNode | null>(null);
  const music = useRef<HTMLAudioElement | null>(null);
  const timeRef = useRef(time);
  timeRef.current = time;

  const sfxBuffer = useMemo(() => cueTrack(timeline.cues, timeline.totalMs, project.sfxVolume), [timeline, project.sfxVolume]);
  const musicAsset = project.music ? project.assets[project.music.assetId] : undefined;
  const musicUrl = project.music ? assetUrl(project, project.music.assetId) : null;

  // Decode the narration clips once.
  useEffect(() => {
    for (const n of timeline.narration) {
      if (voiceBufs.current.has(n.assetId)) continue;
      const url = assetUrl(project, n.assetId);
      if (!url) continue;
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => audioContext().decodeAudioData(b))
        .then((buf) => voiceBufs.current.set(n.assetId, buf))
        .catch(() => {});
    }
  }, [timeline, project]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stopAudio = () => {
    try {
      sfxSrc.current?.stop();
    } catch {
      // already stopped
    }
    sfxSrc.current = null;
    for (const v of voiceSrcs.current) {
      try {
        v.stop();
      } catch {
        // not started
      }
    }
    voiceSrcs.current = [];
    music.current?.pause();
  };

  const startAudio = (t: number) => {
    stopAudio();
    const ac = audioContext();
    ac.resume();
    const gain = ac.createGain();
    gain.gain.value = muted ? 0 : 1;
    gain.connect(ac.destination);
    sfxGain.current = gain;
    const src = ac.createBufferSource();
    src.buffer = sfxBuffer;
    src.connect(gain);
    src.start(0, Math.min(t / 1000, sfxBuffer.duration));
    sfxSrc.current = src;
    for (const n of timeline.narration) {
      const buf = voiceBufs.current.get(n.assetId);
      if (!buf || t >= n.t + n.duration) continue;
      const v = ac.createBufferSource();
      v.buffer = buf;
      v.connect(gain);
      v.start(ac.currentTime + Math.max(0, (n.t - t) / 1000), Math.max(0, (t - n.t) / 1000), n.duration / 1000);
      voiceSrcs.current.push(v);
    }
    const m = music.current;
    const cfg = project.music;
    if (m && cfg) {
      const dur = Number.isFinite(m.duration) ? m.duration : 0;
      let pos = cfg.offset + t / 1000;
      if (dur && cfg.loop) pos = pos % dur;
      if (!dur || pos < dur) {
        m.currentTime = pos;
        m.play().catch(() => {});
      }
    }
  };

  // Playback clock.
  useEffect(() => {
    if (!playing) {
      stopAudio();
      return;
    }
    clock.current = { startT: timeRef.current >= timeline.totalMs - 1 ? 0 : timeRef.current, startNow: performance.now() };
    startAudio(clock.current.startT);
    let raf = 0;
    const tick = (now: number) => {
      const t = clock.current.startT + (now - clock.current.startNow);
      if (t >= timeline.totalMs) {
        setTime(timeline.totalMs - 1);
        setPlaying(false);
        return;
      }
      setTime(t);
      const m = music.current;
      const cfg = project.music;
      if (m && cfg) {
        const s = t / 1000;
        const total = timeline.totalMs / 1000;
        let v = cfg.volume * duckFactor(t, timeline.narration, project.voice.duck);
        if (cfg.fadeIn > 0 && s < cfg.fadeIn) v *= s / cfg.fadeIn;
        if (cfg.fadeOut > 0 && s > total - cfg.fadeOut) v *= Math.max(0, (total - s) / cfg.fadeOut);
        m.volume = muted ? 0 : Math.max(0, Math.min(1, v));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stopAudio();
    };
  // Restart only on play/pause; the other inputs are read through refs or are stable.
  }, [playing]);

  useEffect(() => {
    if (sfxGain.current) sfxGain.current.gain.value = muted ? 0 : 1;
  }, [muted]);

  const seek = (t: number) => {
    const clamped = Math.max(0, Math.min(timeline.totalMs - 1, t));
    setTime(clamped);
    if (playing) {
      clock.current = { startT: clamped, startNow: performance.now() };
      startAudio(clamped);
    }
  };

  const current = slideAt(timeline, time);
  const goSlide = (i: number) => {
    const s = timeline.slides[Math.max(0, Math.min(timeline.slides.length - 1, i))];
    if (s) seek(s.start + s.transIn);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') goSlide(current + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goSlide(current - 1);
      else if (e.key === 'm') setMuted((v) => !v);
      e.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });

  const { w: W, h: H } = STAGE[project.aspect];
  const scale = Math.min(box.w / W, box.h / H);

  const scrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const go = (cx: number) => seek(((cx - r.left) / r.width) * timeline.totalMs);
    go(e.clientX);
    const move = (ev: PointerEvent) => go(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  if (!timeline.slides.length) {
    return (
      <div className="player" onClick={close}>
        <div className="player-stage">All slides are skipped.</div>
      </div>
    );
  }

  return (
    <div className="player">
      {musicUrl && <audio ref={music} src={musicUrl} preload="auto" loop={project.music?.loop} title={musicAsset?.name} />}
      <div className="player-stage" ref={stageRef} onClick={() => setPlaying((p) => !p)}>
        <div style={{ width: W * scale, height: H * scale, position: 'relative', overflow: 'hidden' }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', position: 'absolute' }}>
            <StageProvider project={project} mode="play" playing={playing}>
              <Composition timeline={timeline} time={time} />
            </StageProvider>
          </div>
        </div>
      </div>
      <div className="player-bar">
        <button className="icon-btn" onClick={() => setPlaying((p) => !p)} title="Play/pause (Space)">
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button className="icon-btn" onClick={() => goSlide(current - 1)} title="Previous slide (←)">
          <ChevronLeft size={18} />
        </button>
        <button className="icon-btn" onClick={() => goSlide(current + 1)} title="Next slide (→)">
          <ChevronRight size={18} />
        </button>
        <span className="player-time">
          {formatTime(time)} / {formatTime(timeline.totalMs)}
        </span>
        <div className="scrubber" onPointerDown={scrub}>
          <div className="rail">
            <div className="fill" style={{ width: `${(time / timeline.totalMs) * 100}%` }} />
          </div>
          {timeline.slides.slice(1).map((s) => (
            <div key={s.slide.id} className="mark" style={{ left: `${(s.start / timeline.totalMs) * 100}%` }} />
          ))}
          <div className="knob" style={{ left: `${(time / timeline.totalMs) * 100}%` }} />
        </div>
        <span className="player-time" style={{ minWidth: 80 }}>
          Slide {current + 1} / {timeline.slides.length}
        </span>
        <button className="icon-btn" onClick={() => setMuted((m) => !m)} title="Mute (M)">
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button className="icon-btn" onClick={close} title="Close (Esc)">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
