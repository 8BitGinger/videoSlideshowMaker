import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { ExportJob, ExportProgress } from '@shared/ipc';
import type { Asset, Project } from '@shared/types';
import { exportMp4 } from './export-mp4';
import { exportPptx } from './export-pptx';
import { ffmpegStatus } from './ffmpeg';
import { piperInstall, piperSpeak, piperStatus } from './piper';
import {
  autosave,
  cleanupOldWorkspaces,
  clearRecovery,
  openProjectPath,
  protectRecovery,
  readRecovery,
  restoreRecovery,
  handleProtocol,
  importDialog,
  importFolderDialog,
  importPaths,
  newWorkspace,
  openProjectDialog,
  openProjectFile,
  pasteImage,
  registerSchemes,
  saveProject,
} from './workspace';

registerSchemes();

// One SlideForge at a time: opening a project file while it runs loads it in
// the open window. (Self-checks run alongside, so they skip this.)
if (!process.env.SF_SMOKE && !app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  const file = argv.find((a) => a.toLowerCase().endsWith('.sforge'));
  if (file) mainWindow.webContents.send('project:openPath', file);
});

const preload = path.join(__dirname, '../preload/index.js');
let mainWindow: BrowserWindow | null = null;
let dirty = false;
let exportSignal: { cancelled: boolean } | null = null;

async function loadRenderer(win: BrowserWindow, hash = '') {
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) await win.loadURL(devUrl + (hash ? `#${hash}` : ''));
  else await win.loadFile(path.join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 980,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    title: 'SlideForge',
    backgroundColor: '#0d0e12',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0d0e12', symbolColor: '#c9ccd6', height: 46 },
    webPreferences: { preload, sandbox: false },
  });
  mainWindow = win;
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  // F12 / Ctrl+Shift+I open the developer tools (there is no app menu).
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) win.webContents.toggleDevTools();
  });
  win.on('close', (e) => {
    if (!dirty) return clearRecovery();
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      buttons: ['Quit without saving', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      title: 'Unsaved changes',
      message: 'You have unsaved changes.',
      detail: 'Quit anyway and lose them?',
    });
    if (choice === 1) e.preventDefault();
    else clearRecovery();
  });
  win.on('closed', () => (mainWindow = null));
  loadRenderer(win);
  if (process.env.SF_SMOKE) runSmoke(win, process.env.SF_SMOKE);
}

function winOf(e: Electron.IpcMainInvokeEvent) {
  return BrowserWindow.fromWebContents(e.sender) ?? mainWindow!;
}

function registerIpc() {
  ipcMain.handle('workspace:new', () => newWorkspace().then(() => undefined));
  ipcMain.handle('project:open', (e) => openProjectDialog(winOf(e)));
  ipcMain.handle('project:save', (e, project: Project, filePath: string | null) => saveProject(winOf(e), project, filePath));
  ipcMain.handle('media:import', (e, kinds: Asset['kind'][]) => importDialog(winOf(e), kinds));
  ipcMain.handle('media:importPaths', (_e, paths: string[]) => importPaths(paths));
  ipcMain.handle('media:paste', () => pasteImage());
  ipcMain.handle('media:importFolder', (e) => importFolderDialog(winOf(e)));
  ipcMain.handle('export:choose', async (e, defaultName: string, ext: string) => {
    const res = await dialog.showSaveDialog(winOf(e), {
      title: ext === 'pptx' ? 'Export PowerPoint' : 'Export video',
      defaultPath: path.join(app.getPath('videos'), `${defaultName}.${ext}`),
      filters: [ext === 'pptx' ? { name: 'PowerPoint presentation', extensions: ['pptx'] } : { name: 'MP4 video', extensions: [ext] }],
    });
    return res.canceled ? null : res.filePath ?? null;
  });
  ipcMain.handle('export:start', async (e, job: ExportJob) => {
    if (exportSignal) throw new Error('An export is already running.');
    exportSignal = { cancelled: false };
    const sender = e.sender;
    try {
      const host = { loadRenderer: (w: BrowserWindow) => loadRenderer(w, 'render'), preload };
      const send = (p: ExportProgress) => !sender.isDestroyed() && sender.send('export:progress', p);
      return job.format === 'pptx' ? await exportPptx(job, host, send, exportSignal) : await exportMp4(job, host, send, exportSignal);
    } finally {
      exportSignal = null;
    }
  });
  ipcMain.handle('export:cancel', () => {
    if (exportSignal) exportSignal.cancelled = true;
  });
  ipcMain.handle('shell:showInFolder', (_e, p: string) => shell.showItemInFolder(p));
  ipcMain.handle('shell:openPath', (_e, p: string) => shell.openPath(p).then(() => undefined));
  ipcMain.handle('ffmpeg:status', () => ffmpegStatus());
  ipcMain.handle('piper:status', () => piperStatus());
  ipcMain.handle('piper:install', (e, voice: string) => piperInstall(voice, (p) => !e.sender.isDestroyed() && e.sender.send('piper:progress', p)));
  ipcMain.handle('piper:speak', (_e, text: string, voice: string, speed: number) => piperSpeak(text, voice, speed));
  ipcMain.handle('project:openPath', (_e, file: string) => openProjectPath(file));
  ipcMain.handle('autosave', (_e, project: Project, filePath: string | null) => autosave(project, filePath));
  ipcMain.handle('recovery:get', () => readRecovery());
  ipcMain.handle('recovery:restore', () => restoreRecovery());
  ipcMain.handle('recovery:clear', () => clearRecovery());
  ipcMain.on('app:dirty', (_e, value: boolean) => (dirty = value));
  ipcMain.on('app:title', (e, title: string) => BrowserWindow.fromWebContents(e.sender)?.setTitle(title));
}

/**
 * Development self-checks, driven by the SF_SMOKE environment variable:
 *   snapshot:<file.png>[:<js to run first>]   capture the editor window
 *   export:<file.mp4>                         export the current deck
 */
async function runSmoke(win: BrowserWindow, spec: string) {
  const [kind, ...rest] = spec.split('|');
  await new Promise<void>((r) => win.webContents.once('did-finish-load', () => r()));
  await new Promise((r) => setTimeout(r, 2500));
  try {
    if (kind === 'snapshot') {
      const [file, ...code] = rest;
      const script = code.join('|');
      if (script) {
        await win.webContents.executeJavaScript(script);
        await new Promise((r) => setTimeout(r, 1200));
      }
      const img = await win.webContents.capturePage();
      await fs.writeFile(file, img.toPNG());
    } else if (kind === 'eval') {
      const script = rest.join('|');
      const out = await win.webContents.executeJavaScript(`Promise.resolve(${script}).then((r) => JSON.stringify(r), (e) => 'ERROR ' + String(e && e.stack || e))`);
      console.log(`[smoke] eval: ${out}`);
    } else if (kind === 'export' || kind === 'pptx') {
      const [file, w = '1280', h = '720', ...code] = rest;
      const script = code.join('|');
      if (script) console.log('[smoke] script:', await win.webContents.executeJavaScript(`Promise.resolve(${script}).then(() => 'ok', (e) => String(e && e.stack || e))`));
      const project: Project = await win.webContents.executeJavaScript('window.__SF_DEBUG__.project()');
      const t0 = Date.now();
      const smokeJob: ExportJob = { format: kind === 'pptx' ? 'pptx' : 'mp4', pptx: { clips: true, autoAdvance: true }, project, outPath: file, width: Number(w), height: Number(h), fps: 30, quality: 'draft', audio: true };
      const res = await (kind === 'pptx' ? exportPptx : exportMp4)(
        smokeJob,
        { loadRenderer: (bw) => loadRenderer(bw, 'render'), preload },
        (p) => p.frame % 60 === 0 && console.log(`[smoke] ${p.phase} ${p.frame}/${p.frames}`),
        { cancelled: false }
      );
      console.log(`[smoke] result ${JSON.stringify(res)} in ${Date.now() - t0}ms`);
    }
  } catch (err) {
    console.error('[smoke] failed', err);
  }
  dirty = false;
  app.quit();
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  await newWorkspace();
  await protectRecovery();
  cleanupOldWorkspaces();
  handleProtocol();
  registerIpc();
  const fileArg = process.argv.find((a) => a.endsWith('.sforge'));
  if (fileArg) {
    // Opened by double-clicking a project file: the renderer asks for it.
    ipcMain.handle('project:initial', () => openProjectFile(fileArg).catch(() => null));
  } else {
    ipcMain.handle('project:initial', () => null);
  }
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
