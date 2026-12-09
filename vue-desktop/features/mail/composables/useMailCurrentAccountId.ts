import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import type { MailAccount } from '../utils/mailAccount'
import { useMailSessionStore } from '../stores/mailSession.store'
import { useMailAccounts } from './useMailAccounts'

export function useMailCurrentAccountId() {
  const mailSessionStore = useMailSessionStore()
  const { currentAccountId: explicitAccountId } = storeToRefs(mailSessionStore)
  const { accounts } = useMailAccounts()

  const currentAccountId = computed(() => {
    const explicitId = explicitAccountId.value

    if (
      explicitId != null &&
      accounts.value.some((account) => account.AccountID === explicitId)
    ) {
      return explicitId
    }

    return accounts.value[0]?.AccountID ?? null
  })

  const currentAccount = computed((): MailAccount | null => {
    const id = currentAccountId.value

    if (id == null) {
      return null
    }

    return accounts.value.find((account) => account.AccountID === id) ?? null
  })

  function setCurrentAccountId(accountId: number): void {
    mailSessionStore.setCurrentAccountId(accountId)
  }

  return {
    currentAccountId,
    currentAccount,
    setCurrentAccountId,
  }
}
