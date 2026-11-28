// The bridge between the editor (renderer) and the Electron main process.
import type { Asset, Project } from './types';

export type Quality = 'draft' | 'standard' | 'high';

export interface PptxOptions {
  /** Animated slides become autoplaying video clips; otherwise every slide is a still image. */
  clips: boolean;
  /** Advance to the next slide automatically after each slide's duration. */
  autoAdvance: boolean;
}

export interface ExportJob {
  format?: 'mp4' | 'pptx';
  pptx?: PptxOptions;
  project: Project;
  outPath: string;
  width: number;
  height: number;
  fps: number;
  quality: Quality;
  audio: boolean;
}

export interface ExportProgress {
  phase: 'preparing' | 'rendering' | 'audio' | 'done' | 'error' | 'cancelled';
  frame: number;
  frames: number;
  elapsedMs: number;
  etaMs: number;
  message?: string;
  outPath?: string;
}

export interface PiperStatus {
  engine: boolean;
  voices: string[];
}

export interface PiperProgress {
  stage: 'engine' | 'voice' | 'done';
  got: number;
  total: number;
}

export interface OpenResult {
  project: Project;
  filePath: string;
}

export interface SfApi {
  platform: string;
  newWorkspace(): Promise<void>;
  openProject(): Promise<OpenResult | null>;
  saveProject(project: Project, filePath: string | null): Promise<string | null>;
  importMedia(kinds: Asset['kind'][]): Promise<Asset[]>;
  importPaths(paths: string[]): Promise<Asset[]>;
  importFolder(): Promise<Asset[]>;
  pasteImage(): Promise<Asset | null>;
  pathForFile(file: File): string;
  chooseExportPath(defaultName: string, ext: 'mp4' | 'pptx'): Promise<string | null>;
  startExport(job: ExportJob): Promise<ExportProgress>;
  cancelExport(): Promise<void>;
  onExportProgress(cb: (p: ExportProgress) => void): () => void;
  showInFolder(path: string): Promise<void>;
  openPath(path: string): Promise<void>;
  ffmpegStatus(): Promise<{ ok: boolean; version?: string; path: string }>;
  piperStatus(): Promise<PiperStatus>;
  piperInstall(voice: string): Promise<void>;
  onPiperProgress(cb: (p: PiperProgress) => void): () => void;
  piperSpeak(text: string, voice: string, speed: number): Promise<Asset>;
  openProjectPath(file: string): Promise<OpenResult>;
  onOpenPath(cb: (file: string) => void): () => void;
  autosave(project: Project, filePath: string | null): Promise<void>;
  getRecovery(): Promise<{ name: string; savedAt: number } | null>;
  restoreRecovery(): Promise<OpenResult | null>;
  clearRecovery(): Promise<void>;
  setDirty(dirty: boolean): void;
  setTitle(title: string): void;
}
