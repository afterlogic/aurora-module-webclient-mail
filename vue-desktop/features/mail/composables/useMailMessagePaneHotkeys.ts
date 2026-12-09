import { onMounted, onUnmounted, type ComputedRef } from 'vue'

import { isTextFieldFocused } from '@/commons/utils/isTextFieldFocused'

export interface MailMessagePaneHotkeysDeps {
  isVisibleReplyTool: ComputedRef<boolean>
  replyPaneVisible: ComputedRef<boolean>
  executeReply: () => void
}

export function useMailMessagePaneHotkeys(deps: MailMessagePaneHotkeysDeps): void {
  function onKeydown(event: KeyboardEvent): void {
    const { key, ctrlKey, metaKey, altKey, shiftKey } = event

    if (ctrlKey || metaKey || altKey || shiftKey || isTextFieldFocused()) {
      return
    }

    if (!deps.isVisibleReplyTool.value || !deps.replyPaneVisible.value) {
      return
    }

    if (key === 'q' || key === 'Q') {
      event.preventDefault()
      const quickReplyField = document.querySelector('#reply_text') as HTMLTextAreaElement | null
      quickReplyField?.focus()
      return
    }

    if (key === 'r' || key === 'R') {
      event.preventDefault()
      deps.executeReply()
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydown)
  })

  onUnmounted(() => {
    document.removeEventListener('keydown', onKeydown)
  })
}
