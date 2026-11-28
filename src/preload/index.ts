import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { ExportProgress, PiperProgress, SfApi } from '@shared/ipc';

const api: SfApi & { initialProject(): Promise<unknown> } = {
  platform: process.platform,
  newWorkspace: () => ipcRenderer.invoke('workspace:new'),
  openProject: () => ipcRenderer.invoke('project:open'),
  saveProject: (project, filePath) => ipcRenderer.invoke('project:save', project, filePath),
  importMedia: (kinds) => ipcRenderer.invoke('media:import', kinds),
  importPaths: (paths) => ipcRenderer.invoke('media:importPaths', paths),
  importFolder: () => ipcRenderer.invoke('media:importFolder'),
  pasteImage: () => ipcRenderer.invoke('media:paste'),
  pathForFile: (file) => webUtils.getPathForFile(file),
  chooseExportPath: (name, ext) => ipcRenderer.invoke('export:choose', name, ext),
  startExport: (job) => ipcRenderer.invoke('export:start', job),
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
  onExportProgress: (cb) => {
    const listener = (_e: unknown, p: ExportProgress) => cb(p);
    ipcRenderer.on('export:progress', listener);
    return () => ipcRenderer.removeListener('export:progress', listener);
  },
  showInFolder: (p) => ipcRenderer.invoke('shell:showInFolder', p),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),
  ffmpegStatus: () => ipcRenderer.invoke('ffmpeg:status'),
  piperStatus: () => ipcRenderer.invoke('piper:status'),
  piperInstall: (voice) => ipcRenderer.invoke('piper:install', voice),
  onPiperProgress: (cb) => {
    const listener = (_e: unknown, p: PiperProgress) => cb(p);
    ipcRenderer.on('piper:progress', listener);
    return () => ipcRenderer.removeListener('piper:progress', listener);
  },
  piperSpeak: (text, voice, speed) => ipcRenderer.invoke('piper:speak', text, voice, speed),
  openProjectPath: (file) => ipcRenderer.invoke('project:openPath', file),
  onOpenPath: (cb) => {
    const listener = (_e: unknown, file: string) => cb(file);
    ipcRenderer.on('project:openPath', listener);
    return () => ipcRenderer.removeListener('project:openPath', listener);
  },
  autosave: (project, filePath) => ipcRenderer.invoke('autosave', project, filePath),
  getRecovery: () => ipcRenderer.invoke('recovery:get'),
  restoreRecovery: () => ipcRenderer.invoke('recovery:restore'),
  clearRecovery: () => ipcRenderer.invoke('recovery:clear'),
  setDirty: (d) => ipcRenderer.send('app:dirty', d),
  setTitle: (t) => ipcRenderer.send('app:title', t),
  initialProject: () => ipcRenderer.invoke('project:initial'),
};

contextBridge.exposeInMainWorld('sf', api);
