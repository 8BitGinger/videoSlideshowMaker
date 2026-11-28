// Offline text-to-speech with Piper (https://github.com/rhasspy/piper).
// The engine and voices live in resources/piper when bundled with the app,
// otherwise they are downloaded once into the user's app-data folder.
import { app, net } from 'electron';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import type { PiperProgress, PiperStatus } from '@shared/ipc';
import type { Asset } from '@shared/types';
import { PIPER_ENGINE_URL, voiceUrls } from '@shared/voices';
import { getWorkDir } from './workspace';

const exe = process.platform === 'win32' ? 'piper.exe' : 'piper';
const bundledDir = () => (app.isPackaged ? path.join(process.resourcesPath, 'piper') : path.join(app.getAppPath(), 'resources', 'piper'));
const userDir = () => path.join(app.getPath('userData'), 'piper');

function enginePath(): string | null {
  for (const base of [bundledDir(), userDir()]) {
    const p = path.join(base, 'piper', exe);
    if (existsSync(p)) return p;
  }
  return null;
}

function voicePath(key: string): string | null {
  for (const base of [bundledDir(), userDir()]) {
    const p = path.join(base, 'voices', `${key}.onnx`);
    if (existsSync(p) && existsSync(`${p}.json`)) return p;
  }
  return null;
}

export async function piperStatus(): Promise<PiperStatus> {
  const voices: string[] = [];
  for (const base of [bundledDir(), userDir()]) {
    try {
      for (const f of await fs.readdir(path.join(base, 'voices'))) if (f.endsWith('.onnx') && !voices.includes(f.slice(0, -5))) voices.push(f.slice(0, -5));
    } catch {
      // folder missing
    }
  }
  return { engine: !!enginePath(), voices: voices.filter((v) => voicePath(v)) };
}

async function download(url: string, onBytes: (got: number, total: number) => void): Promise<Buffer> {
  const res = await net.fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}) for ${url}`);
  const total = Number(res.headers.get('content-length') ?? 0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onBytes(got, total);
  }
  return Buffer.concat(chunks);
}

let installing: Promise<void> | null = null;

/** Download the engine (if needed) and a voice. */
export function piperInstall(voice: string, progress: (p: PiperProgress) => void): Promise<void> {
  if (installing) return installing;
  installing = (async () => {
    const base = userDir();
    if (!enginePath()) {
      progress({ stage: 'engine', got: 0, total: 0 });
      const zipData = await download(PIPER_ENGINE_URL, (got, total) => progress({ stage: 'engine', got, total }));
      const zip = await JSZip.loadAsync(zipData);
      for (const entry of Object.values(zip.files)) {
        const out = path.resolve(base, entry.name);
        if (!out.startsWith(path.resolve(base) + path.sep)) continue;
        if (entry.dir) await fs.mkdir(out, { recursive: true });
        else {
          await fs.mkdir(path.dirname(out), { recursive: true });
          await fs.writeFile(out, await entry.async('nodebuffer'));
        }
      }
    }
    if (!voicePath(voice)) {
      const urls = voiceUrls(voice);
      const dir = path.join(base, 'voices');
      await fs.mkdir(dir, { recursive: true });
      const config = await download(urls.config, () => {});
      const model = await download(urls.model, (got, total) => progress({ stage: 'voice', got, total }));
      await fs.writeFile(path.join(dir, `${voice}.onnx.json`), config);
      await fs.writeFile(path.join(dir, `${voice}.onnx`), model);
    }
    progress({ stage: 'done', got: 0, total: 0 });
  })().finally(() => {
    installing = null;
  });
  return installing;
}

/** WAV duration from its header (PCM). */
function wavSeconds(buf: Buffer): number {
  const rate = buf.readUInt32LE(24);
  const blockAlign = buf.readUInt16LE(32);
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'data') return Math.min(size, buf.length - offset - 8) / (rate * blockAlign);
    offset += 8 + size;
  }
  return 0;
}

/** Speak `text` with `voice`; returns the new audio asset in the project folder. */
export async function piperSpeak(text: string, voice: string, speed: number): Promise<Asset> {
  const engine = enginePath();
  const model = voicePath(voice);
  if (!engine || !model) throw new Error('The voice is not installed yet.');
  const id = randomUUID().replace(/-/g, '').slice(0, 12);
  const file = `assets/narration-${id}.wav`;
  const out = path.join(getWorkDir(), file);
  // Piper rewrites --output_file for every input line, so send one line.
  // Lines without ending punctuation get a period, giving a natural pause.
  const input =
    text
      .replace(/\r/g, '')
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (/[.!?:;]$/.test(l) ? l : `${l}.`))
      .join(' ') + '\n';
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(engine, ['--model', model, '--output_file', out, '--length_scale', String((1 / Math.max(0.5, Math.min(2, speed))).toFixed(3)), '--sentence_silence', '0.35'], {
      cwd: path.dirname(engine),
      windowsHide: true,
    });
    let err = '';
    proc.stderr.on('data', (d) => (err += d.toString()));
    proc.on('error', reject);
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Piper failed (${code}): ${err.trim().split('\n').slice(-3).join(' ')}`))));
    proc.stdin.end(input, 'utf8');
  });
  const duration = wavSeconds(await fs.readFile(out));
  return { id, name: `Narration ${id}.wav`, kind: 'audio', file, duration };
}
