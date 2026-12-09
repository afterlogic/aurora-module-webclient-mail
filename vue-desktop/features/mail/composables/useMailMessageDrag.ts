import { onScopeDispose, ref } from 'vue'

import { t } from '@/commons/i18n/i18n'
import {
  createDraggableItemsGhost,
  positionDraggableItemsGhostAtCursor,
  removeDraggableItemsGhost,
  uiDropHelperAnim,
} from '@/commons/utils/draggableItemsGhost'

const DRAG_DISTANCE = 20
const PREVIEW_OFFSET = 12

export function useMailMessageDrag(
  getDraggedUids: (messageUid: string) => string[],
  transferMessages: (folder: string, uids: string[], copy: boolean) => Promise<void>,
) {
  const hoveredFolder = ref<string | null>(null)
  let cancelDrag: (() => void) | null = null
  let dropAnimation: Animation | undefined

  onScopeDispose(() => {
    cancelDrag?.()
    dropAnimation?.cancel()
  })

  function onMessagePointerDown(messageUid: string, event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0 || event.pointerType === 'touch') {
      return
    }

    const isMac = navigator.platform.toUpperCase().includes('MAC')

    if (isMac && event.ctrlKey) {
      return
    }

    cancelDrag?.()

    const root = document.documentElement
    const { pointerId, clientX: startX, clientY: startY } = event
    const listeners = new AbortController()
    const options = { capture: true, signal: listeners.signal }
    let ghost: HTMLElement | null = null
    let previewWidth = 0
    let previewHeight = 0
    let uids: string[] = []
    let copy = false

    function cleanup(): void {
      listeners.abort()

      if (root.hasPointerCapture(pointerId)) {
        root.releasePointerCapture(pointerId)
      }

      removeDraggableItemsGhost(ghost)
      root.classList.remove('mail-message-dragging')
      hoveredFolder.value = null
      cancelDrag = null
    }

    function getDropTarget({ clientX, clientY }: PointerEvent): HTMLElement | null {
      return document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>(
        '[data-mail-drop-folder]',
      ) ?? null
    }

    function onPointerMove(moveEvent: PointerEvent): void {
      if (moveEvent.pointerId !== pointerId) {
        return
      }

      const { clientX, clientY } = moveEvent

      if (!ghost) {
        if (Math.hypot(clientX - startX, clientY - startY) < DRAG_DISTANCE) {
          return
        }

        uids = getDraggedUids(messageUid)

        if (uids.length === 0 || (isMac && moveEvent.ctrlKey)) {
          cleanup()
          return
        }

        copy = isMac ? moveEvent.metaKey : moveEvent.ctrlKey
        const count = uids.length
        const label = t(
          'MAILWEBCLIENT/LABEL_DRAG_MESSAGES_PLURAL',
          { COUNT: copy ? '+ ' + count : String(count) },
          undefined,
          count,
        )

        dropAnimation?.cancel()
        dropAnimation = undefined
        root.setPointerCapture(pointerId)
        root.classList.add('mail-message-dragging')

        ghost = createDraggableItemsGhost(label)
        document.body.appendChild(ghost)
        const labelElement = ghost.querySelector<HTMLElement>('.aurora-drag-preview-count')
        previewWidth = labelElement?.offsetWidth ?? 0
        previewHeight = labelElement?.offsetHeight ?? 0
      }

      moveEvent.preventDefault()

      const left = clientX + PREVIEW_OFFSET
      const top = clientY + PREVIEW_OFFSET
      positionDraggableItemsGhostAtCursor(
        ghost,
        left + previewWidth <= innerWidth ? left : Math.max(0, clientX - previewWidth - PREVIEW_OFFSET),
        top + previewHeight <= innerHeight ? top : Math.max(0, clientY - previewHeight - PREVIEW_OFFSET),
      )
      hoveredFolder.value = getDropTarget(moveEvent)?.dataset.mailDropFolder ?? null
    }

    function onPointerUp(upEvent: PointerEvent): void {
      if (upEvent.pointerId !== pointerId) {
        return
      }

      const target = ghost ? getDropTarget(upEvent) : null
      const folder = target?.dataset.mailDropFolder

      if (target && folder && ghost) {
        dropAnimation = uiDropHelperAnim(target, ghost)
        ghost = null
        void transferMessages(folder, uids, copy)
      }

      cleanup()
    }

    function onPointerCancel(cancelEvent: PointerEvent): void {
      if (cancelEvent.pointerId === pointerId) {
        cleanup()
      }
    }

    cancelDrag = cleanup
    window.addEventListener('pointermove', onPointerMove, options)
    window.addEventListener('pointerup', onPointerUp, options)
    window.addEventListener('pointercancel', onPointerCancel, options)
    root.addEventListener('lostpointercapture', onPointerCancel, options)
    window.addEventListener('blur', cleanup, options)
    window.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key === 'Escape') {
        cleanup()
      }
    }, options)
  }

  return {
    onMessagePointerDown,
    isFolderDropHover: (folder: string) => hoveredFolder.value === folder,
    cancelMessageDrag: () => cancelDrag?.(),
  }
}
