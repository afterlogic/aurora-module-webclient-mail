import { computed, onScopeDispose, ref, watch } from 'vue'

import { queryClient } from '@/api-client'
import { useSettingsStore } from '@/commons/store'

import { UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { useGetMailFoldersQuery } from '../queries/getFolders.query'
import {
  useGetRelevantFoldersInformationQuery,
  type RelevantFoldersInformationParams,
} from '../queries/getRelevantFoldersInformation.query'
import {
  useGetUnifiedRelevantFoldersInformationQuery,
  type UnifiedRelevantFoldersInformationParams,
} from '../queries/getUnifiedRelevantFoldersInformation.query'
import { useMailSessionStore } from '../stores/mailSession.store'
import { parseMailFoldersResponse } from '../utils/parseMailFolders'
import {
  extractInboxUnseenFromFolderCountsPayload,
  extractUnifiedUnseenFromFolderCountsPayload,
  readInboxUnseenFromCountsMap,
  syncMailHeaderUnseenCount,
} from '../utils/syncMailHeaderUnseenCount'
import { useMailAccounts } from './useMailAccounts'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'

let refreshMailUnseenCountImpl: (() => void) | null = null

export function refreshMailUnseenCount(): void {
  refreshMailUnseenCountImpl?.()
}

function readInboxUnseenFromCache(accountId: number): number | null {
  let latest: number | null = null
  let latestUpdatedAt = -1

  for (const query of queryClient.getQueryCache().findAll({
    queryKey: ['Mail', 'GetRelevantFoldersInformation'],
  })) {
    if (query.state.status !== 'success') {
      continue
    }

    const params = query.queryKey[2] as RelevantFoldersInformationParams | undefined

    if (params?.AccountID !== accountId) {
      continue
    }

    const unseen = extractInboxUnseenFromFolderCountsPayload(query.state.data)

    if (unseen != null && query.state.dataUpdatedAt >= latestUpdatedAt) {
      latest = unseen
      latestUpdatedAt = query.state.dataUpdatedAt
    }
  }

  // When unified-inbox queries are the only live counts source, still read this
  // account's INBOX unseen (legacy Cache.newMessagesCount uses inbox when not on unified).
  for (const query of queryClient.getQueryCache().findAll({
    queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'],
  })) {
    if (query.state.status !== 'success' || !query.state.data || typeof query.state.data !== 'object') {
      continue
    }

    if (query.state.dataUpdatedAt < latestUpdatedAt) {
      continue
    }

    const payload = query.state.data as {
      Counts?: Record<string, number[]>
      Accounts?: Array<{
        AccountId?: number
        AccountID?: number
        Counts?: Record<string, number[]>
      }>
    }

    let candidate: number | null = readInboxUnseenFromCountsMap(payload.Counts)

    for (const account of payload.Accounts ?? []) {
      const id = account.AccountId ?? account.AccountID

      if (id !== accountId) {
        continue
      }

      const accountUnseen = readInboxUnseenFromCountsMap(account.Counts)

      if (accountUnseen != null) {
        candidate = accountUnseen
      }
    }

    if (candidate != null) {
      latest = candidate
      latestUpdatedAt = query.state.dataUpdatedAt
    }
  }

  return latest
}

function readUnifiedUnseenFromCache(): number | null {
  let latest: number | null = null
  let latestUpdatedAt = -1

  for (const query of queryClient.getQueryCache().findAll({
    queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'],
  })) {
    if (query.state.status !== 'success') {
      continue
    }

    const unseen = extractUnifiedUnseenFromFolderCountsPayload(query.state.data)

    if (unseen != null && query.state.dataUpdatedAt >= latestUpdatedAt) {
      latest = unseen
      latestUpdatedAt = query.state.dataUpdatedAt
    }
  }

  return latest
}

/**
 * App-level mail unseen (legacy Cache.newMessagesCount → HeaderItemView.unseenCount).
 *
 * Subscribes via useQuery so the shared tanstack-query cache dedupes with Mail screen /
 * auto-refresh consumers of the same keys.
 */
export function useMailUnseenCount() {
  const settingsStore = useSettingsStore()
  const mailSessionStore = useMailSessionStore()
  const { accounts } = useMailAccounts()
  const { currentAccountId } = useMailCurrentAccountId()

  const unifiedMailboxAccounts = computed(() => {
    if (!settingsStore.mailModuleSettings.allowUnifiedInbox) {
      return []
    }

    return accounts.value.filter((account) => account.IncludeInUnifiedMailbox)
  })

  const unifiedInboxAllowed = computed(() => unifiedMailboxAccounts.value.length > 1)

  const useUnifiedCounts = computed(
    () => mailSessionStore.unifiedInboxSelected && unifiedInboxAllowed.value,
  )

  const inboxCountsParams = computed((): RelevantFoldersInformationParams | null => {
    if (useUnifiedCounts.value || currentAccountId.value == null) {
      return null
    }

    return {
      AccountID: currentAccountId.value,
      Folders: ['INBOX'],
      UseListStatusIfPossible: true,
    }
  })

  const unifiedCountsParams = computed((): UnifiedRelevantFoldersInformationParams | null => {
    if (!useUnifiedCounts.value) {
      return null
    }

    return {
      AccountsData: unifiedMailboxAccounts.value.map((account) => ({
        AccountID: account.AccountID,
        Folders: ['INBOX'],
        UseListStatusIfPossible: true,
      })),
    }
  })

  // Keep an INBOX (or unified) counts query subscribed for the whole session —
  // mirrors legacy Cache always refreshing folder counts outside the Mail screen.
  const inboxCountsQuery = useGetRelevantFoldersInformationQuery(inboxCountsParams)
  const unifiedCountsQuery = useGetUnifiedRelevantFoldersInformationQuery(unifiedCountsParams)

  // Legacy Cache.init → GetFolders; Extended.MessageUnseenCount can seed the badge
  // before GetRelevantFoldersInformation returns.
  const foldersQuery = useGetMailFoldersQuery(currentAccountId)

  // Bumped when sibling counts/folders queries update (different keys than ours).
  const cacheRevision = ref(0)

  const unseenFromFoldersExtended = computed((): number | null => {
    if (useUnifiedCounts.value || currentAccountId.value == null) {
      return null
    }

    const raw = foldersQuery.data.value

    if (raw == null) {
      return null
    }

    const tree = parseMailFoldersResponse(
      currentAccountId.value,
      raw,
      settingsStore.mailModuleSettings,
    )
    const inbox = tree.inboxFolder

    if (!inbox?.hasExtendedInfo) {
      return null
    }

    return inbox.unseenMessageCount
  })

  function resolveUnseenCount(): number {
    const accountId = currentAccountId.value

    if (accountId == null) {
      return 0
    }

    if (useUnifiedCounts.value) {
      return (
        readUnifiedUnseenFromCache() ??
        extractUnifiedUnseenFromFolderCountsPayload(unifiedCountsQuery.data.value) ??
        0
      )
    }

    return (
      readInboxUnseenFromCache(accountId) ??
      extractInboxUnseenFromFolderCountsPayload(inboxCountsQuery.data.value) ??
      unseenFromFoldersExtended.value ??
      0
    )
  }

  const unseenCount = computed(() => {
    // Depend on own queries + sibling cache revisions.
    cacheRevision.value
    inboxCountsQuery.data.value
    unifiedCountsQuery.data.value
    unseenFromFoldersExtended.value
    useUnifiedCounts.value
    currentAccountId.value

    return resolveUnseenCount()
  })

  watch(
    unseenCount,
    (count) => {
      syncMailHeaderUnseenCount(count)
    },
    { immediate: true },
  )

  // Mail screen may fetch a broader Folders[] list (different query key). When that
  // cache entry updates, re-resolve so the header stays in sync without a second writer.
  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') {
      return
    }

    const method = event.query.queryKey[1]

    if (
      method === 'GetRelevantFoldersInformation' ||
      method === 'GetUnifiedRelevantFoldersInformation' ||
      method === 'GetFolders'
    ) {
      cacheRevision.value += 1
    }
  })

  function refresh(): void {
    void queryClient.invalidateQueries({ queryKey: ['Mail', 'GetRelevantFoldersInformation'] })
    void queryClient.invalidateQueries({
      queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'],
    })
  }

  refreshMailUnseenCountImpl = refresh

  onScopeDispose(() => {
    unsubscribe()

    if (refreshMailUnseenCountImpl === refresh) {
      refreshMailUnseenCountImpl = null
    }
  })

  return {
    unseenCount,
    refresh,
  }
}

export function syncUnifiedInboxSelection(folderFullName: string): void {
  const mailSessionStore = useMailSessionStore()
  mailSessionStore.setUnifiedInboxSelected(folderFullName === UNIFIED_INBOX_FULL_NAME)
}

export function disposeMailUnseenCountForTests(): void {
  refreshMailUnseenCountImpl = null
}
