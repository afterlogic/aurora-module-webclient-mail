import type { ComposeRouteFileItem } from '../types/composeRouteData'

export type ComposeFilesSelectorHandler = (
  onSelected: (files: ComposeRouteFileItem[]) => void,
) => void

let filesSelectorHandler: ComposeFilesSelectorHandler | null = null

export function registerComposeFilesSelector(handler: ComposeFilesSelectorHandler): () => void {
  filesSelectorHandler = handler

  return () => {
    if (filesSelectorHandler === handler) {
      filesSelectorHandler = null
    }
  }
}

export function openComposeFilesSelector(
  onSelected: (files: ComposeRouteFileItem[]) => void,
): boolean {
  if (!filesSelectorHandler) {
    return false
  }

  filesSelectorHandler(onSelected)
  return true
}

export function hasComposeFilesSelector(): boolean {
  return filesSelectorHandler != null
}
