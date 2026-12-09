import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useMailSessionStore = defineStore('mailSession', () => {
  const currentAccountId = ref<number | null>(null)
  const unifiedInboxSelected = ref(false)

  function setCurrentAccountId(accountId: number): void {
    currentAccountId.value = accountId
  }

  function setUnifiedInboxSelected(selected: boolean): void {
    unifiedInboxSelected.value = selected
  }

  return {
    currentAccountId,
    unifiedInboxSelected,
    setCurrentAccountId,
    setUnifiedInboxSelected,
  }
})
