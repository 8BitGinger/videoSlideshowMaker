import { app } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

/**
 * Where ffmpeg lives: $SLIDEFORGE_FFMPEG, then a copy bundled with the app
 * (resources/bin), then whatever is on PATH.
 */
export function ffmpegPath(): string {
  if (process.env.SLIDEFORGE_FFMPEG) return process.env.SLIDEFORGE_FFMPEG;
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const bundled = app.isPackaged ? path.join(process.resourcesPath, 'bin', exe) : path.join(app.getAppPath(), 'resources', 'bin', exe);
  if (existsSync(bundled)) return bundled;
  const devCopy = path.join(app.getAppPath(), 'node_modules', 'ffmpeg-static', exe);
  if (!app.isPackaged && existsSync(devCopy)) return devCopy;
  return 'ffmpeg';
}

export function runFfmpeg(args: string[], signal?: { cancelled: boolean }): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath(), args, { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.stdout.on('data', () => {});
    const timer = signal ? setInterval(() => signal.cancelled && proc.kill('SIGKILL'), 200) : null;
    proc.on('error', (err) => {
      if (timer) clearInterval(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      if (timer) clearInterval(timer);
      if (signal?.cancelled) reject(new Error('cancelled'));
      else if (code === 0) resolve(stderr);
      else reject(new Error(`ffmpeg failed (${code}): ${stderr.trim().split('\n').slice(-4).join('\n')}`));
    });
  });
}

export async function ffmpegStatus(): Promise<{ ok: boolean; version?: string; path: string }> {
  const p = ffmpegPath();
  return new Promise((resolve) => {
    const proc = spawn(p, ['-version'], { windowsHide: true });
    let out = '';
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.on('error', () => resolve({ ok: false, path: p }));
    proc.on('close', (code) => resolve({ ok: code === 0, version: out.split('\n')[0]?.replace(/^ffmpeg version\s*/, '').split(' ')[0], path: p }));
  });
}

/** True if the media file has at least one audio stream. */
export async function hasAudio(file: string): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath(), ['-hide_banner', '-i', file], { windowsHide: true });
    let err = '';
    proc.stderr.on('data', (d) => (err += d.toString()));
    proc.on('error', () => resolve(false));
    proc.on('close', () => resolve(/Stream #\d+:\d+.*Audio:/.test(err)));
  });
}
