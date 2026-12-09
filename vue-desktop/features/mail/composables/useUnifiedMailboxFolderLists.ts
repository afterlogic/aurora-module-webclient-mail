import { useQueries } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import type { MailAccount } from '../utils/mailAccount'
import type { MailFolderTree } from '../utils/mailFolder'
import { parseMailFoldersResponse } from '../utils/parseMailFolders'
import type { MailModuleSettings } from '@/commons/store'
import { useSettingsStore } from '@/commons/store'
import { applyScheduledFolderProperties } from '@/features/mail-scheduled-messages/utils/scheduledFolder'

export function useUnifiedMailboxFolderLists(
  unifiedMailboxAccounts: Ref<MailAccount[]>,
  settings: Ref<MailModuleSettings>,
  starredCountByAccount: Ref<Record<number, number>>,
) {
  const settingsStore = useSettingsStore()
  const accountIds = computed(() =>
    unifiedMailboxAccounts.value.map((account) => account.AccountID),
  )

  const folderQueries = useQueries({
    queries: computed(() =>
      accountIds.value.map((accountId) => ({
        queryKey: ['Mail', 'GetFolders', { AccountID: accountId }],
        enabled: accountId > 0,
      })),
    ),
  })

  const unifiedInboxReady = computed(() => {
    if (accountIds.value.length === 0) {
      return false
    }

    return folderQueries.value.every((query) => query.isSuccess)
  })

  const folderTreesByAccountId = computed((): Record<number, MailFolderTree> => {
    const trees: Record<number, MailFolderTree> = {}

    folderQueries.value.forEach((query, index) => {
      const accountId = accountIds.value[index]

      if (accountId == null || query.data == null) {
        return
      }

      trees[accountId] = applyScheduledFolderProperties(
        parseMailFoldersResponse(
          accountId,
          query.data,
          settings.value,
          starredCountByAccount.value[accountId] ?? 0,
        ),
        settingsStore.mailScheduledMessagesModuleSettings,
      )!
    })

    return trees
  })

  return {
    unifiedInboxReady,
    folderTreesByAccountId,
  }
}
