import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'

import { isTextFieldFocused } from '@/commons/utils/isTextFieldFocused'

import { buildMailComposeHash } from '../utils/mailComposeLinks'
import { navigateToComposePath } from '../utils/composeNavigation'

import { useMailCurrentAccountId } from './useMailCurrentAccountId'

function focusSearchInput(): void {
  const searchField = document.querySelector(
    '.search_block .field[contenteditable="true"]',
  ) as HTMLElement | null

  searchField?.focus()
}

export function useMailHotkeys(): void {
  const router = useRouter()
  const { currentAccount } = useMailCurrentAccountId()

  function onKeydown(event: KeyboardEvent): void {
    const { key, ctrlKey, metaKey, altKey, shiftKey } = event

    if (ctrlKey || metaKey || altKey || shiftKey || isTextFieldFocused()) {
      return
    }

    // S: focus the search input
    if (key === 's' || key === 'S') {
      event.preventDefault()
      focusSearchInput()
      return
    }

    // N: open the new email compose form
    if (key === 'n' || key === 'N') {
      event.preventDefault()

      const account = currentAccount.value

      if (!account) {
        return
      }

      void navigateToComposePath(
        router,
        buildMailComposeHash(account.AccountID, account.Email).replace(/^#/, '/'),
      )
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydown)
  })

  onUnmounted(() => {
    document.removeEventListener('keydown', onKeydown)
  })
}
