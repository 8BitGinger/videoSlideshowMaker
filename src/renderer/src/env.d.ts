/// <reference types="vite/client" />
import type { SfApi } from '@shared/ipc';

declare global {
  interface Window {
    sf: SfApi & { initialProject(): Promise<import('@shared/ipc').OpenResult | null> };
    __SF_LOAD__?: (job: { project: import('@shared/types').Project; width: number; height: number }) => Promise<unknown>;
    __SF_FRAME__?: (ms: number) => Promise<void>;
    __SF_STILL__?: (index: number, ms: number | null) => Promise<void>;
    __SF_DEBUG__?: Record<string, unknown>;
  }
}
export {};
