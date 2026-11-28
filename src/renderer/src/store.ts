// Editor state: the project, selection, playhead and undo history.
import { create } from 'zustand';
import { produce, type Draft } from 'immer';
import { uid } from '@shared/elements';
import { applyLayout, createSlide } from '@shared/layouts';
import { withAspect } from '@shared/project';
import { tutorialProject } from '@shared/templates';
import type { Aspect, Asset, Project, Slide, SlideElement } from '@shared/types';

export type Modal = null | 'preview' | 'export' | 'themes' | 'music' | 'shortcuts' | 'welcome' | 'outline' | 'photos';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error' | 'success';
}

interface EditorState {
  project: Project;
  filePath: string | null;
  dirty: boolean;
  slideId: string;
  selection: string[];
  editingId: string | null;
  /** Slide-local scrub time in ms; null shows the static editing view. */
  playhead: number | null;
  slidePlaying: boolean;
  modal: Modal;
  previewStart: number;
  snap: boolean;
  toasts: Toast[];
  past: Project[];
  future: Project[];
  clipboard: SlideElement[] | null;
  /** Media waiting in the photo slideshow dialog (e.g. a dropped folder). */
  pendingMedia: Asset[];
}

interface Actions {
  load(project: Project, filePath: string | null): void;
  /** Apply a change with undo. Calls with the same `merge` key within 1s share one undo step. */
  commit(recipe: (d: Draft<Project>) => void, merge?: string): void;
  /** Start a drag: later `live` calls update without history until `end`. */
  begin(): void;
  live(recipe: (d: Draft<Project>) => void): void;
  end(): void;
  undo(): void;
  redo(): void;
  markSaved(filePath: string): void;

  selectSlide(id: string): void;
  select(ids: string[], additive?: boolean): void;
  setEditing(id: string | null): void;
  setPlayhead(ms: number | null): void;
  setSlidePlaying(v: boolean): void;
  setModal(m: Modal, previewStart?: number): void;
  setSnap(v: boolean): void;
  toast(text: string, kind?: Toast['kind']): void;

  addSlide(layoutId: string, afterId?: string): void;
  duplicateSlide(id: string): void;
  deleteSlide(id: string): void;
  moveSlide(from: number, to: number): void;
  changeLayout(layoutId: string): void;
  setAspect(aspect: Aspect): void;

  addElements(els: SlideElement[]): void;
  updateElement(id: string, recipe: (el: Draft<SlideElement>) => void, merge?: string): void;
  deleteSelection(): void;
  duplicateSelection(): void;
  copySelection(): void;
  paste(): void;
  arrange(dir: 'front' | 'back' | 'forward' | 'backward'): void;
}

export type Store = EditorState & Actions;

let lastMerge = { key: '', at: 0 };
let gestureBase: Project | null = null;
let toastId = 0;

const findSlide = (p: Draft<Project> | Project, id: string) => p.slides.find((s) => s.id === id);

export const useEditor = create<Store>((set, get) => {
  const initial = tutorialProject();

  const push = (prev: Project, next: Project) => {
    set((s) => ({ project: next, past: [...s.past.slice(-99), prev], future: [], dirty: true }));
  };

  return {
    project: initial,
    filePath: null,
    dirty: false,
    slideId: initial.slides[0].id,
    selection: [],
    editingId: null,
    playhead: null,
    slidePlaying: false,
    modal: 'welcome',
    previewStart: 0,
    snap: true,
    toasts: [],
    past: [],
    future: [],
    clipboard: null,
    pendingMedia: [],

    load(project, filePath) {
      set({ project, filePath, dirty: false, past: [], future: [], slideId: project.slides[0]?.id ?? '', selection: [], editingId: null, playhead: null });
    },

    commit(recipe, merge) {
      const prev = get().project;
      const next = produce(prev, recipe);
      if (next === prev) return;
      const now = Date.now();
      if (merge && lastMerge.key === merge && now - lastMerge.at < 1000) {
        set({ project: next, dirty: true });
      } else {
        push(prev, next);
      }
      lastMerge = { key: merge ?? '', at: now };
    },

    begin() {
      gestureBase = get().project;
    },
    live(recipe) {
      set((s) => ({ project: produce(s.project, recipe) }));
    },
    end() {
      const base = gestureBase;
      gestureBase = null;
      const cur = get().project;
      if (base && base !== cur) set((s) => ({ past: [...s.past.slice(-99), base], future: [], dirty: true }));
      lastMerge = { key: '', at: 0 };
    },

    undo() {
      const { past, project, future } = get();
      if (!past.length) return;
      const prev = past[past.length - 1];
      set({ project: prev, past: past.slice(0, -1), future: [project, ...future], dirty: true, editingId: null });
      fixSelection();
    },
    redo() {
      const { past, project, future } = get();
      if (!future.length) return;
      const [next, ...rest] = future;
      set({ project: next, past: [...past, project], future: rest, dirty: true, editingId: null });
      fixSelection();
    },
    markSaved(filePath) {
      set({ filePath, dirty: false });
    },

    selectSlide(id) {
      set({ slideId: id, selection: [], editingId: null, playhead: null, slidePlaying: false });
    },
    select(ids, additive) {
      if (!additive) return set({ selection: ids, editingId: null });
      const cur = new Set(get().selection);
      for (const id of ids) {
        if (cur.has(id)) cur.delete(id);
        else cur.add(id);
      }
      set({ selection: [...cur], editingId: null });
    },
    setEditing(id) {
      set({ editingId: id, selection: id ? [id] : get().selection });
    },
    setPlayhead(ms) {
      set({ playhead: ms });
    },
    setSlidePlaying(v) {
      set({ slidePlaying: v });
    },
    setModal(m, previewStart = 0) {
      set({ modal: m, previewStart, slidePlaying: false });
    },
    setSnap(v) {
      set({ snap: v });
    },
    toast(text, kind = 'info') {
      const id = ++toastId;
      set((s) => ({ toasts: [...s.toasts, { id, text, kind }] }));
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === 'error' ? 6000 : 3200);
    },

    addSlide(layoutId, afterId) {
      const { project, slideId } = get();
      const slide = createSlide(layoutId, project.aspect);
      const anchor = afterId ?? slideId;
      get().commit((d) => {
        const i = d.slides.findIndex((s) => s.id === anchor);
        d.slides.splice(i < 0 ? d.slides.length : i + 1, 0, slide);
      });
      get().selectSlide(slide.id);
    },
    duplicateSlide(id) {
      const src = findSlide(get().project, id);
      if (!src) return;
      const copy: Slide = { ...structuredClone(src), id: uid('s'), elements: src.elements.map((e) => ({ ...structuredClone(e), id: uid('e') })) };
      get().commit((d) => {
        const i = d.slides.findIndex((s) => s.id === id);
        d.slides.splice(i + 1, 0, copy);
      });
      get().selectSlide(copy.id);
    },
    deleteSlide(id) {
      const { project } = get();
      if (project.slides.length <= 1) return get().toast('A deck needs at least one slide.');
      const i = project.slides.findIndex((s) => s.id === id);
      get().commit((d) => {
        d.slides.splice(i, 1);
      });
      const slides = get().project.slides;
      get().selectSlide(slides[Math.min(i, slides.length - 1)].id);
    },
    moveSlide(from, to) {
      if (from === to) return;
      get().commit((d) => {
        const [s] = d.slides.splice(from, 1);
        d.slides.splice(to, 0, s);
      });
    },
    changeLayout(layoutId) {
      const { project, slideId } = get();
      const slide = findSlide(project, slideId);
      if (!slide) return;
      const next = applyLayout(slide, layoutId, project.aspect);
      get().commit((d) => {
        const i = d.slides.findIndex((s) => s.id === slideId);
        d.slides[i] = next as Draft<Slide>;
      });
      set({ selection: [] });
    },
    setAspect(aspect) {
      const prev = get().project;
      if (prev.aspect === aspect) return;
      push(prev, withAspect(prev, aspect));
      set({ selection: [], playhead: null });
    },

    addElements(els) {
      const { slideId } = get();
      get().commit((d) => {
        findSlide(d, slideId)?.elements.push(...(els as Draft<SlideElement>[]));
      });
      set({ selection: els.map((e) => e.id) });
    },
    updateElement(id, recipe, merge) {
      const { slideId } = get();
      get().commit((d) => {
        const el = findSlide(d, slideId)?.elements.find((e) => e.id === id);
        if (el) recipe(el);
      }, merge);
    },
    deleteSelection() {
      const { slideId, selection } = get();
      if (!selection.length) return;
      get().commit((d) => {
        const s = findSlide(d, slideId);
        if (s) s.elements = s.elements.filter((e) => !selection.includes(e.id));
      });
      set({ selection: [], editingId: null });
    },
    duplicateSelection() {
      const { project, slideId, selection } = get();
      const slide = findSlide(project, slideId);
      if (!slide || !selection.length) return;
      const copies = slide.elements.filter((e) => selection.includes(e.id)).map((e) => ({ ...structuredClone(e), id: uid('e'), slot: undefined, x: e.x + 40, y: e.y + 40 }));
      get().addElements(copies);
    },
    copySelection() {
      const { project, slideId, selection } = get();
      const slide = findSlide(project, slideId);
      if (!slide) return;
      const els = slide.elements.filter((e) => selection.includes(e.id)).map((e) => structuredClone(e));
      if (els.length) set({ clipboard: els });
    },
    paste() {
      const { clipboard } = get();
      if (!clipboard?.length) return;
      get().addElements(clipboard.map((e) => ({ ...structuredClone(e), id: uid('e'), slot: undefined, x: e.x + 30, y: e.y + 30 })));
    },
    arrange(dir) {
      const { slideId, selection } = get();
      get().commit((d) => {
        const s = findSlide(d, slideId);
        if (!s) return;
        const picked = s.elements.filter((e) => selection.includes(e.id));
        const rest = s.elements.filter((e) => !selection.includes(e.id));
        if (dir === 'front') s.elements = [...rest, ...picked];
        else if (dir === 'back') s.elements = [...picked, ...rest];
        else {
          const els = [...s.elements];
          const order = dir === 'forward' ? [...els.keys()].reverse() : [...els.keys()];
          for (const i of order) {
            if (!selection.includes(els[i].id)) continue;
            const j = dir === 'forward' ? i + 1 : i - 1;
            if (j < 0 || j >= els.length || selection.includes(els[j].id)) continue;
            [els[i], els[j]] = [els[j], els[i]];
          }
          s.elements = els;
        }
      });
    },
  };

  function fixSelection() {
    const { project, slideId, selection } = get();
    const slide = findSlide(project, slideId) ?? project.slides[0];
    const ids = new Set(slide.elements.map((e) => e.id));
    set({ slideId: slide.id, selection: selection.filter((id) => ids.has(id)) });
  }
});

export const useSlide = () => useEditor((s) => findSlide(s.project, s.slideId) ?? s.project.slides[0]);

export const getSlide = () => {
  const s = useEditor.getState();
  return findSlide(s.project, s.slideId) ?? s.project.slides[0];
};

// Used by the SF_SMOKE self-checks in the main process.
window.__SF_DEBUG__ = { store: useEditor, project: () => useEditor.getState().project };
