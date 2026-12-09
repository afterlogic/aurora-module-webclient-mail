import { computed } from 'vue'

import { useSettingsStore } from '@/commons/store'

import { parseMailAccounts } from '../utils/parseMailAccounts'
import { getAppDataRevision } from '@/commons/utils/appDataRevision'
import { getMailAccountsBootstrapRevision } from '../utils/updateMailAccountsBootstrap'

/**
 * Legacy loads accounts once from bootstrap appData only:
 * AccountList.parse(window.auroraAppData.Mail.Accounts)
 */
export function useMailAccounts() {
  const settingsStore = useSettingsStore()
  const mailAccountsRevision = getMailAccountsBootstrapRevision()
  const appDataRevision = getAppDataRevision()

  const accounts = computed(() => {
    mailAccountsRevision.value
    appDataRevision.value

    return parseMailAccounts(settingsStore.get('Mail.Accounts') as unknown)
  })

  return {
    accounts,
  }
}
