import { useModalStore } from '@/commons/store/modal.store'

export interface ComposeEscapeContext {
  hasEditorOpenedPopup: () => boolean
  closeEditorPopups: () => void
}

function hasBlockingModalOpen(): boolean {
  return useModalStore().stack.length > 0
}

export function handleComposePopupEscape(
  context: ComposeEscapeContext,
  minimize: () => void,
): void {
  if (hasBlockingModalOpen()) {
    return
  }

  const editorHasPopup = context.hasEditorOpenedPopup()

  if (!editorHasPopup) {
    minimize()
  }

  if (editorHasPopup) {
    context.closeEditorPopups()
  }
}

export function handleComposeNewTabEscape(context: ComposeEscapeContext): void {
  if (hasBlockingModalOpen()) {
    return
  }

  if (!context.hasEditorOpenedPopup()) {
    return
  }

  context.closeEditorPopups()
}

export function closeVisibleSummernoteDialogs(): void {
  document.querySelectorAll('.note-modal.open .close').forEach((button) => {
    if (button instanceof HTMLElement) {
      button.click()
    }
  })
}

export function hasVisibleSummernoteDialog(): boolean {
  return document.querySelector('.note-modal.open') !== null
}
