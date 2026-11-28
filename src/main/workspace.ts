// The open project's working folder, the sfasset:// protocol that serves its
// media to the renderer, and saving/opening .sforge bundles (zip files).
import { app, clipboard, dialog, nativeImage, protocol, type BrowserWindow } from 'electron';
import { randomUUID } from 'node:crypto';
import { createReadStream, rmSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import JSZip from 'jszip';
import type { OpenResult } from '@shared/ipc';
import { normalizeProject } from '@shared/project';
import type { Asset, Project } from '@shared/types';

export const SCHEME = 'sfasset';

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};

export function kindOf(file: string): Asset['kind'] | null {
  const mime = MIME[path.extname(file).toLowerCase()];
  if (!mime) return null;
  return mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : 'audio';
}

export const EXTENSIONS: Record<Asset['kind'], string[]> = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg'],
  video: ['mp4', 'm4v', 'mov', 'webm'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'],
};

let workDir = '';
/** A working folder holding unsaved work from a session that didn't close cleanly. */
let protectedDir = '';
const root = () => path.join(app.getPath('temp'), 'slideforge-work');

export const getWorkDir = () => workDir;

export async function newWorkspace(): Promise<string> {
  const dir = path.join(root(), randomUUID());
  await fs.mkdir(path.join(dir, 'assets'), { recursive: true });
  const previous = workDir;
  workDir = dir;
  if (previous) fs.rm(previous, { recursive: true, force: true }).catch(() => {});
  return dir;
}

/** Remove working folders left behind by earlier sessions. */
export async function cleanupOldWorkspaces() {
  try {
    for (const name of await fs.readdir(root())) {
      const dir = path.join(root(), name);
      if (dir !== workDir && dir !== protectedDir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  } catch {
    // nothing to clean
  }
}

export function registerSchemes() {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true, corsEnabled: true } },
  ]);
}

/**
 * Serve sfasset://local/<path inside project>. Implements byte ranges itself,
 * because video seeking needs 206 responses.
 */
export function handleProtocol() {
  protocol.handle(SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      const file = path.resolve(workDir, rel);
      if (!workDir || !file.startsWith(path.resolve(workDir) + path.sep)) return new Response('Forbidden', { status: 403 });
      const { size } = await fs.stat(file);
      const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      const range = request.headers.get('range');
      const m = range ? /bytes=(\d*)-(\d*)/.exec(range) : null;
      if (m && (m[1] || m[2])) {
        let start = m[1] ? Number(m[1]) : size - Number(m[2]);
        let end = m[1] && m[2] ? Number(m[2]) : size - 1;
        start = Math.max(0, start);
        end = Math.min(size - 1, end);
        if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
        const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
        return new Response(body, {
          status: 206,
          headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' },
        });
      }
      const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
      return new Response(body, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

const shortId = () => randomUUID().replace(/-/g, '').slice(0, 12);

/** Files in the given paths; folders are expanded (not recursively), sorted naturally. */
async function expandPaths(paths: string[]): Promise<string[]> {
  const out: string[] = [];
  const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  for (const p of paths) {
    const stat = await fs.stat(p).catch(() => null);
    if (!stat) continue;
    if (stat.isDirectory()) {
      const names = (await fs.readdir(p)).filter((n) => kindOf(n) && !n.startsWith('.')).sort(natural.compare);
      out.push(...names.map((n) => path.join(p, n)));
    } else out.push(p);
  }
  return out;
}

export async function importPaths(paths: string[]): Promise<Asset[]> {
  if (!workDir) await newWorkspace();
  const assets: Asset[] = [];
  for (const src of await expandPaths(paths)) {
    const kind = kindOf(src);
    if (!kind) continue;
    const id = shortId();
    const file = `assets/${id}${path.extname(src).toLowerCase()}`;
    await fs.copyFile(src, path.join(workDir, file));
    assets.push({ id, name: path.basename(src), kind, file });
  }
  return assets;
}

export async function importDialog(win: BrowserWindow, kinds: Asset['kind'][]): Promise<Asset[]> {
  const exts = kinds.flatMap((k) => EXTENSIONS[k]);
  const res = await dialog.showOpenDialog(win, {
    title: 'Import media',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Media', extensions: exts }],
  });
  if (res.canceled) return [];
  return importPaths(res.filePaths);
}

export async function pasteImage(): Promise<Asset | null> {
  // Electron 45's clipboard is async and W3C-style: items with MIME types.
  const items = await clipboard.read().catch(() => []);
  const item = items.find((i) => i.types.some((t) => t.startsWith('image/')));
  if (!item) return null;
  const type = item.types.includes('image/png') ? 'image/png' : item.types.find((t) => t.startsWith('image/'))!;
  const blob = await item.getType(type);
  if (!(blob instanceof Blob)) return null;
  const data = Buffer.from(await blob.arrayBuffer());
  const img = nativeImage.createFromBuffer(data);
  if (img.isEmpty()) return null;
  if (!workDir) await newWorkspace();
  const id = shortId();
  const file = `assets/${id}.png`;
  await fs.writeFile(path.join(workDir, file), type === 'image/png' ? data : img.toPNG());
  const { width, height } = img.getSize();
  return { id, name: 'Pasted image.png', kind: 'image', file, width, height };
}

export async function saveProject(win: BrowserWindow, project: Project, filePath: string | null): Promise<string | null> {
  let target = filePath;
  if (!target) {
    const res = await dialog.showSaveDialog(win, {
      title: 'Save project',
      defaultPath: `${project.name.replace(/[\\/:*?"<>|]/g, '') || 'Untitled deck'}.sforge`,
      filters: [{ name: 'SlideForge project', extensions: ['sforge'] }],
    });
    if (res.canceled || !res.filePath) return null;
    target = res.filePath;
  }
  const zip = new JSZip();
  zip.file('project.json', JSON.stringify(project, null, 2));
  for (const asset of Object.values(project.assets)) {
    try {
      zip.file(asset.file, await fs.readFile(path.join(workDir, asset.file)));
    } catch {
      // asset file missing from the working folder; keep the record anyway
    }
  }
  const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 3 } });
  const tmp = `${target}.saving`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, target);
  return target;
}

export async function openProjectFile(file: string): Promise<OpenResult> {
  const zip = await JSZip.loadAsync(await fs.readFile(file));
  const json = zip.file('project.json');
  if (!json) throw new Error('This file is not a SlideForge project (project.json is missing).');
  const project = normalizeProject(JSON.parse(await json.async('string')));
  const dir = await newWorkspace();
  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !entry.name.startsWith('assets/')) continue;
    const out = path.resolve(dir, entry.name);
    if (!out.startsWith(path.resolve(dir) + path.sep)) continue;
    await fs.writeFile(out, await entry.async('nodebuffer'));
  }
  return { project, filePath: file };
}

export async function openProjectDialog(win: BrowserWindow): Promise<OpenResult | null> {
  const res = await dialog.showOpenDialog(win, {
    title: 'Open project',
    properties: ['openFile'],
    filters: [{ name: 'SlideForge project', extensions: ['sforge'] }],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return openProjectFile(res.filePaths[0]);
}

export async function importFolderDialog(win: BrowserWindow): Promise<Asset[]> {
  const res = await dialog.showOpenDialog(win, { title: 'Choose a folder of photos and videos', properties: ['openDirectory'] });
  if (res.canceled || !res.filePaths[0]) return [];
  return importPaths(res.filePaths);
}

// ── Autosave & recovery ───────────────────────────────────────────────────
// Every half minute the editor sends the unsaved project here. It is written
// into the working folder (next to its media), and recovery.json points at it.
// A clean exit removes recovery.json; after a crash the Welcome screen offers
// to restore it.
export interface RecoveryInfo {
  workDir: string;
  name: string;
  savedAt: number;
  filePath: string | null;
}

const recoveryFile = () => path.join(app.getPath('userData'), 'recovery.json');

export async function autosave(project: Project, filePath: string | null) {
  if (!workDir) return;
  await fs.writeFile(path.join(workDir, 'autosave.json'), JSON.stringify(project));
  const info: RecoveryInfo = { workDir, name: project.name, savedAt: Date.now(), filePath };
  await fs.writeFile(recoveryFile(), JSON.stringify(info));
}

export function clearRecovery() {
  try {
    rmSync(recoveryFile(), { force: true });
  } catch {
    // nothing to clear
  }
}

export async function readRecovery(): Promise<RecoveryInfo | null> {
  try {
    const info: RecoveryInfo = JSON.parse(await fs.readFile(recoveryFile(), 'utf8'));
    await fs.access(path.join(info.workDir, 'autosave.json'));
    return info;
  } catch {
    return null;
  }
}

/** Keep the recoverable folder from being cleaned up at startup. */
export async function protectRecovery() {
  const info = await readRecovery();
  if (info && info.workDir !== workDir) protectedDir = info.workDir;
  return info;
}

export async function restoreRecovery(): Promise<OpenResult | null> {
  const info = await readRecovery();
  if (!info) return null;
  const project = normalizeProject(JSON.parse(await fs.readFile(path.join(info.workDir, 'autosave.json'), 'utf8')));
  const previous = workDir;
  workDir = info.workDir;
  protectedDir = '';
  if (previous && previous !== workDir) fs.rm(previous, { recursive: true, force: true }).catch(() => {});
  return { project, filePath: info.filePath ?? '' };
}

export async function openProjectPath(file: string): Promise<OpenResult> {
  return openProjectFile(file);
}
