import { createContext, useContext } from 'react';
import { projectTheme, type Theme } from '@shared/themes';
import type { Project } from '@shared/types';

export type StageMode = 'edit' | 'thumb' | 'play' | 'export';

export interface StageCtx {
  project: Project;
  theme: Theme;
  mode: StageMode;
  /** The preview player is running (videos should play). */
  playing: boolean;
}

const Ctx = createContext<StageCtx | null>(null);

export function StageProvider({ project, mode, playing = false, children }: { project: Project; mode: StageMode; playing?: boolean; children: React.ReactNode }) {
  const theme = projectTheme(project);
  return <Ctx.Provider value={{ project, theme, mode, playing }}>{children}</Ctx.Provider>;
}

/** A stage with a different theme, for theme previews. */
export function ThemedStage({ value, children }: { value: StageCtx; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStage(): StageCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStage outside StageProvider');
  return ctx;
}

export function assetUrl(project: Project, id: string | null | undefined): string | null {
  if (!id) return null;
  const asset = project.assets[id];
  return asset ? `sfasset://local/${asset.file.split('/').map(encodeURIComponent).join('/')}` : null;
}
