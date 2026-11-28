import { emptyProject } from '@shared/project';
import type { Aspect } from '@shared/types';
import { useEditor } from '../store';

function confirmDiscard(): boolean {
  if (!useEditor.getState().dirty) return true;
  return window.confirm('You have unsaved changes. Discard them?');
}

export async function newProject(aspect: Aspect = useEditor.getState().project.aspect) {
  if (!confirmDiscard()) return;
  const themeId = useEditor.getState().project.themeId;
  await window.sf.newWorkspace();
  useEditor.getState().load(emptyProject(aspect, themeId), null);
  window.sf.clearRecovery();
}

export async function openProject() {
  if (!confirmDiscard()) return;
  try {
    const res = await window.sf.openProject();
    if (res) {
      useEditor.getState().load(res.project, res.filePath);
      window.sf.clearRecovery();
      useEditor.getState().toast(`Opened ${res.project.name}`, 'success');
    }
  } catch (err) {
    useEditor.getState().toast(`Could not open the project: ${(err as Error).message}`, 'error');
  }
}

export async function saveProject(saveAs = false) {
  const { project, filePath, markSaved, toast } = useEditor.getState();
  try {
    const path = await window.sf.saveProject(project, saveAs ? null : filePath);
    if (path) {
      markSaved(path);
      window.sf.clearRecovery();
      toast('Saved', 'success');
    }
  } catch (err) {
    toast(`Could not save: ${(err as Error).message}`, 'error');
  }
}
