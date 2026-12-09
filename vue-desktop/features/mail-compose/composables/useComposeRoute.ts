import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'

import { getAccountHash } from '@/features/mail/utils/accountHash'
import { useMailAccounts } from '@/features/mail/composables/useMailAccounts'
import { useMailCurrentAccountId } from '@/features/mail/composables/useMailCurrentAccountId'

import { useComposePopupStore } from '../stores/composePopup.store'
import type { ComposeRoute, ComposeState } from '../types/compose'
import { isComposeNewTab } from '../utils/isComposeNewTab'
import {
  getComposeRouteSegments,
  parseComposeRouteSegments,
} from '../utils/parseComposeRoute'

export function useComposeRoute() {
  const route = useRoute()
  const composePopupStore = useComposePopupStore()
  const { accounts } = useMailAccounts()
  const { currentAccountId, setCurrentAccountId } = useMailCurrentAccountId()

  const effectiveRoutePath = computed(() => {
    if (!isComposeNewTab() && composePopupStore.isOpen && composePopupStore.routePath !== '') {
      return composePopupStore.routePath
    }

    return route.path
  })

  const composeRoute = computed((): ComposeRoute => {
    const segments = getComposeRouteSegments(effectiveRoutePath.value)

    return parseComposeRouteSegments(segments, currentAccountId.value)
  })

  const accountId = computed(() => {
    const accountHash = composeRoute.value.accountHash

    if (accountHash) {
      const account = accounts.value.find(
        (entry) => getAccountHash(entry.AccountID, entry.Email) === accountHash,
      )

      if (account) {
        return account.AccountID
      }
    }

    return currentAccountId.value
  })

  const composeState = computed((): ComposeState => {
    const routeState = composeRoute.value
    const toAddr = routeState.toAddr

    return {
      accountId: accountId.value,
      mode: routeState.mode,
      route: routeState,
      to: toAddr?.to ?? '',
      cc: toAddr?.cc ?? '',
      bcc: toAddr?.bcc ?? '',
      subject: toAddr?.subject ?? '',
      body: toAddr?.body ?? '',
      attachments: [],
      draftUid: routeState.mode === 'draft' ? routeState.messageUid : '',
      draftFolder: routeState.mode === 'draft' ? routeState.messageFolderName : '',
    }
  })

  watch(
    () => composeRoute.value.accountHash,
    (accountHash) => {
      if (!accountHash) {
        return
      }

      const account = accounts.value.find(
        (entry) => getAccountHash(entry.AccountID, entry.Email) === accountHash,
      )

      if (account && account.AccountID !== currentAccountId.value) {
        setCurrentAccountId(account.AccountID)
      }
    },
    { immediate: true },
  )

  return {
    composeRoute,
    composeState,
    accountId,
    mode: computed(() => composeRoute.value.mode),
  }
}
