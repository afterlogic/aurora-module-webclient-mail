import { watch } from 'vue'
import { useRouter } from 'vue-router'

import { useAppHeaderStore } from '@/commons/store/appHeader.store'

import { getAccountHash } from '../utils/accountHash'
import { useMailAccounts } from './useMailAccounts'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'
import { useMailHeaderSelectors } from './useMailHeaderSelectors'

export function useMailHeaderRegistration(): void {
  const headerStore = useAppHeaderStore()
  const router = useRouter()
  const { accounts } = useMailAccounts()
  const { setCurrentAccountId } = useMailCurrentAccountId()
  const {
    headerItemType,
    linkText,
    dropdownOptions,
    selectedDropdownId,
  } = useMailHeaderSelectors()

  function onDropdownOptionSelect(optionId: string): void {
    const account = accounts.value.find(
      (entry) => getAccountHash(entry.AccountID, entry.Email) === optionId,
    )

    if (!account) {
      return
    }

    setCurrentAccountId(account.AccountID)
    void router.push('/mail')
  }

  watch(
    [headerItemType, linkText, dropdownOptions, selectedDropdownId],
    () => {
      headerStore.updateItem('mail', {
        type: headerItemType.value,
        linkText: linkText.value,
        dropdownOptions: dropdownOptions.value,
        selectedDropdownId: selectedDropdownId.value,
        onDropdownOptionSelect,
      })
    },
    { immediate: true },
  )
}
