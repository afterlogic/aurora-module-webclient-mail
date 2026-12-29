import { nextTick, onMounted, onUnmounted, type Ref } from 'vue'

function isMacPlatform(): boolean {
  return navigator.platform.toUpperCase().includes('MAC')
}

function isModifierPressed(event: KeyboardEvent): boolean {
  return isMacPlatform() ? event.metaKey : event.ctrlKey
}

export function isComposeSaveKey(event: KeyboardEvent): boolean {
  const key = event.key.toLowerCase()
  return key === 's' || (event.code === 'KeyS' && !/^[a-z]$/.test(key))
}

export interface ComposeHotkeysOptions {
  rootRef: Ref<HTMLElement | null>
  isActive: () => boolean
  allowQuickSendOnCompose: () => boolean
  canSave: () => boolean
  canSend: () => boolean
  onSave: () => void
  onSend: () => void
  onEscape: (event: KeyboardEvent) => void
}

export function useComposeHotkeys(options: ComposeHotkeysOptions): void {
  function onKeydown(event: KeyboardEvent): void {
    if (!options.isActive()) {
      return
    }

    if (event.key === 'Escape') {
      const target = event.target
      if (target instanceof HTMLInputElement && target.hasAttribute('data-compose-recipient-editing')) {
        return
      }

      if (
        target instanceof HTMLInputElement &&
        target.type.toLowerCase() === 'file'
      ) {
        target.blur()
        return
      }

      event.preventDefault()
      event.stopPropagation()
      options.onEscape(event)

      return
    }

    if (!isModifierPressed(event) || event.altKey || event.shiftKey) {
      return
    }

    if (isComposeSaveKey(event)) {
      event.preventDefault()
      event.stopPropagation()

      if (options.canSave()) {
        options.onSave()
      }

      return
    }

    if (event.key === 'Enter') {
      if (!options.allowQuickSendOnCompose()) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      if (options.canSend()) {
        options.onSend()
      }
    }
  }

  // Legacy binds Escape/Enter handling on `document` (CoreWebclient/js/Popups.js's
  // keyupPopup), always dispatching to whatever popup is active — regardless of
  // where DOM focus currently is. Binding to rootRef here (instead of document)
  // silently drops the event whenever focus has moved outside the popup subtree,
  // e.g. right after clicking the non-focusable Save `<span>` button. Match
  // legacy's document-level binding so Escape/Enter reach the handler the same
  // way in both apps.
  onMounted(() => {
    void nextTick(() => {
      document.addEventListener('keydown', onKeydown, true)
    })
  })

  onUnmounted(() => {
    document.removeEventListener('keydown', onKeydown, true)
  })
}
