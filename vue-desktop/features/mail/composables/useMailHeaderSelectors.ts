import { computed } from 'vue'

import { useSettingsStore } from '@/commons/store'
import type { AppHeaderDropdownOption, AppHeaderItemType } from '@/commons/store/appHeader.store'

import { getAccountHash } from '../utils/accountHash'
import { formatAccountLabel } from '../utils/formatAccountLabel'
import { useMailAccounts } from './useMailAccounts'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'

export function useMailHeaderSelectors() {
  const settingsStore = useSettingsStore()
  const { accounts } = useMailAccounts()
  const { currentAccount } = useMailCurrentAccountId()

  const showEmailAsTabName = computed(() =>
    settingsStore.getBool('MailWebclient.ShowEmailAsTabName', true),
  )

  const userLoginPartInAccountDropdown = computed(() =>
    settingsStore.getBool('MailWebclient.UserLoginPartInAccountDropdown', false),
  )

  const headerItemType = computed((): AppHeaderItemType =>
    accounts.value.length > 1 ? 'dropdown' : 'link',
  )

  const selectedDropdownId = computed(() => {
    const account = currentAccount.value

    if (!account) {
      return ''
    }

    return getAccountHash(account.AccountID, account.Email)
  })

  const linkText = computed(() => {
    const account = currentAccount.value

    if (showEmailAsTabName.value && account) {
      return formatAccountLabel(account, userLoginPartInAccountDropdown.value)
    }

    // Empty → AppHeader* components resolve `linkTextKey` via `t()`.
    return ''
  })

  const dropdownOptions = computed((): AppHeaderDropdownOption[] => {
    const current = currentAccount.value

    if (!current) {
      return []
    }

    const currentHash = getAccountHash(current.AccountID, current.Email)

    return accounts.value
      .filter((account) => getAccountHash(account.AccountID, account.Email) !== currentHash)
      .map((account) => ({
        id: getAccountHash(account.AccountID, account.Email),
        label: formatAccountLabel(account, userLoginPartInAccountDropdown.value),
      }))
  })

  return {
    headerItemType,
    linkText,
    dropdownOptions,
    selectedDropdownId,
  }
}
