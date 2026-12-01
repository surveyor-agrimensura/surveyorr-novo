export type GenerationStudioToolEventDetail = {
  pathname: string;
  toolId: string;
};

export type GenerationStudioProjectEventDetail = {
  pathname: string;
  selected: boolean;
};

export const GENERATION_STUDIO_TOOL_EVENT = 'surveyor:generation-studio-tool';
export const GENERATION_STUDIO_SECTION_EVENT = 'surveyor:generation-studio-section';
export const GENERATION_STUDIO_PROJECT_EVENT = 'surveyor:generation-studio-project';

const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';
const projectSelectionByPath = new Map<string, boolean>();

if (typeof window !== 'undefined') {
  window.addEventListener(GENERATION_STUDIO_PROJECT_EVENT, event => {
    const detail = (event as CustomEvent<GenerationStudioProjectEventDetail>).detail;
    projectSelectionByPath.set(normalizePath(detail.pathname), detail.selected);
  });
}

export function isGenerationStudioProjectSelected(pathname: string): boolean {
  return projectSelectionByPath.get(normalizePath(pathname)) === true;
}

export function dispatchGenerationStudioTool(pathname: string, toolId: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<GenerationStudioToolEventDetail>(GENERATION_STUDIO_TOOL_EVENT, {
    detail: { pathname: normalizePath(pathname), toolId }
  }));
}

export function setGenerationStudioSection(pathname: string, toolId: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<GenerationStudioToolEventDetail>(GENERATION_STUDIO_SECTION_EVENT, {
    detail: { pathname: normalizePath(pathname), toolId }
  }));
}

export function setGenerationStudioProjectSelection(pathname: string, selected: boolean) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<GenerationStudioProjectEventDetail>(GENERATION_STUDIO_PROJECT_EVENT, {
    detail: { pathname: normalizePath(pathname), selected }
  }));
}
