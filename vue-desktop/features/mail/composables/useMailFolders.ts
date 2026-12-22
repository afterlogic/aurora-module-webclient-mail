import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { t } from '@/commons/i18n/i18n'
import { showError } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { isNewTabAppEntry } from '@/commons/utils/appEntry'
import { getFriendlySize } from '@/commons/utils/friendlySize'

import { useGetMailFoldersQuery } from '../queries/getFolders.query'
import { useGetMailQuotaQuery } from '../queries/getMailQuota.query'
import { useGetRelevantFoldersInformationQuery } from '../queries/getRelevantFoldersInformation.query'
import { useGetUnifiedRelevantFoldersInformationQuery } from '../queries/getUnifiedRelevantFoldersInformation.query'
import { getAccountHash } from '../utils/accountHash'
import type { MailFolder, MailFolderTree } from '../utils/mailFolder'
import {
  applyFolderCounts,
  createUnifiedInboxFolderTree,
  parseMailFoldersResponse,
} from '../utils/parseMailFolders'
import {
  getFoldersMissingCachedCounts,
  mergeFolderCounts,
  registerFolderCountsRef,
  type FolderCountsMap,
} from '../utils/folderCountsCache'
import {
  invalidateUnseenMessageListQueries,
  onUnseenFilterRouteActivated,
} from '../utils/mailUnseenFilterState'
import { applyScheduledFolderProperties } from '@/features/mail-scheduled-messages/utils/scheduledFolder'
import { applyNotesFolderProperties } from '@/features/mail-notes/utils/notesFolder'
import {
  mapUnifiedInboxToSideNavItem,
} from '../utils/mapFoldersToSideNav'
import { buildManageFoldersHash, buildMailboxPath } from '../utils/mailFolderLinks'
import { UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import {
  findFolderByKey,
  getFolderNamesToRefresh,
  getUseListStatusIfPossible,
  rebuildNamedCollection,
} from '../utils/mailFolderTree'
import { useMailSessionStore } from '../stores/mailSession.store'
import { useMailAccounts } from './useMailAccounts'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'
import { useMailDefaultRoute } from './useMailDefaultRoute'
import { useMailFolderExpansion } from './useMailFolderExpansion'
import { useMailFolderRoute } from './useMailFolderRoute'
import { useUnifiedMailboxFolderLists } from './useUnifiedMailboxFolderLists'

const starredCountByAccount = ref<Record<number, number>>({})

export function setStarredMessageCount(accountId: number, count: number): void {
  const next = Math.max(0, count)

  if (starredCountByAccount.value[accountId] === next) {
    return
  }

  starredCountByAccount.value = {
    ...starredCountByAccount.value,
    [accountId]: next,
  }
}

export function adjustStarredMessageCount(accountId: number, delta: number): void {
  const current = starredCountByAccount.value[accountId] ?? 0
  setStarredMessageCount(accountId, current + delta)
}

export function useMailFolders() {
  const router = useRouter()
  const route = useRoute()
  const settingsStore = useSettingsStore()
  const mailSessionStore = useMailSessionStore()
  const { accounts } = useMailAccounts()
  const { currentAccount, currentAccountId } = useMailCurrentAccountId()

  const unifiedInboxFolder = ref<MailFolder>(createUnifiedInboxFolderTree())
  const folderCounts = ref<FolderCountsMap>({})

  registerFolderCountsRef(folderCounts)

  watch(currentAccountId, () => {
    folderCounts.value = {}
  })

  const foldersQuery = useGetMailFoldersQuery(currentAccountId)

  const rawFolderTree = computed((): MailFolderTree | null => {
    const accountId = currentAccountId.value

    if (accountId == null || foldersQuery.data.value == null) {
      return null
    }

    return parseMailFoldersResponse(
      accountId,
      foldersQuery.data.value,
      settingsStore.mailModuleSettings,
      starredCountByAccount.value[accountId] ?? 0,
    )
  })

  const { foldersWithExpansion, expandedFolderFullNames, toggleExpand } = useMailFolderExpansion(
    currentAccountId,
    rawFolderTree,
  )

  const folderTree = computed((): MailFolderTree | null => {
    const raw = rawFolderTree.value

    if (!raw) {
      return null
    }

    let collection = foldersWithExpansion.value

    if (Object.keys(folderCounts.value).length > 0) {
      collection = applyFolderCounts(collection, folderCounts.value)
    }

    const tree = {
      ...raw,
      collection,
      namedCollection: rebuildNamedCollection(collection),
    }

    return applyNotesFolderProperties(
      applyScheduledFolderProperties(
        tree,
        settingsStore.mailScheduledMessagesModuleSettings,
      ),
      settingsStore.mailNotesModuleSettings,
    )
  })

  const unifiedMailboxAccounts = computed(() => {
    if (!settingsStore.mailModuleSettings.allowUnifiedInbox) {
      return []
    }

    return accounts.value.filter((account) => account.IncludeInUnifiedMailbox)
  })

  const unifiedInboxAllowed = computed(() => unifiedMailboxAccounts.value.length > 1)

  const { unifiedInboxReady, folderTreesByAccountId } = useUnifiedMailboxFolderLists(
    unifiedMailboxAccounts,
    computed(() => settingsStore.mailModuleSettings),
    starredCountByAccount,
  )

  const { routeState, selectedFolderKey, navigateToFolderKey } = useMailFolderRoute(folderTree)

  useMailDefaultRoute(() => folderTree.value?.inboxFolder?.fullName ?? null)

  const foldersNeedingCounts = computed(() => {
    const raw = rawFolderTree.value
    const accountId = currentAccountId.value

    if (!raw || accountId == null) {
      return null
    }

    const collection = foldersWithExpansion.value
    const foldersMissingCachedCounts = getFoldersMissingCachedCounts(
      collection,
      folderCounts.value,
    )
    const folders =
      foldersMissingCachedCounts.length > 0
        ? foldersMissingCachedCounts
        : getFolderNamesToRefresh(raw, routeState.value.folderFullName)

    if (folders.length === 0) {
      return null
    }

    return {
      AccountID: raw.accountId,
      Folders: folders,
      UseListStatusIfPossible: getUseListStatusIfPossible(raw, folders.length),
    }
  })

  const unifiedFoldersNeedingCounts = computed(() => {
    const tree = folderTree.value
    const raw = rawFolderTree.value
    const accountId = currentAccountId.value

    if (!unifiedInboxReady.value || !tree || !raw || accountId == null) {
      return null
    }

    const currentFolderFullName = routeState.value.folderFullName
    const accountsData = []

    for (const account of accounts.value) {
      const id = account.AccountID
      let accountTree: MailFolderTree | null = null
      let accountCollection: MailFolder[] | null = null

      if (id === accountId) {
        accountTree = raw
        accountCollection = foldersWithExpansion.value
      } else if (account.IncludeInUnifiedMailbox) {
        accountTree = folderTreesByAccountId.value[id] ?? null
        accountCollection = accountTree?.collection ?? null
      }

      if (!accountTree || !accountCollection) {
        continue
      }

      const folders =
        id === accountId
          ? (() => {
              const foldersMissingCachedCounts = getFoldersMissingCachedCounts(
                accountCollection,
                folderCounts.value,
              )

              return foldersMissingCachedCounts.length > 0
                ? foldersMissingCachedCounts
                : getFolderNamesToRefresh(accountTree, currentFolderFullName)
            })()
          : getFolderNamesToRefresh(accountTree, currentFolderFullName)

      if (folders.length === 0) {
        continue
      }

      accountsData.push({
        AccountID: id,
        Folders: folders,
        UseListStatusIfPossible: getUseListStatusIfPossible(accountTree, folders.length),
      })
    }

    if (accountsData.length === 0) {
      return null
    }

    return { AccountsData: accountsData }
  })

  const isNewTab = isNewTabAppEntry()
  const countsQuery = useGetRelevantFoldersInformationQuery(
    computed(() => (isNewTab || unifiedInboxReady.value ? null : foldersNeedingCounts.value)),
  )

  const unifiedCountsQuery = useGetUnifiedRelevantFoldersInformationQuery(
    unifiedFoldersNeedingCounts,
  )

  function applyCountsResult(result: unknown): void {
    if (!result || typeof result !== 'object') {
      return
    }

    const payload = result as {
      Counts?: FolderCountsMap
      Unified?: number[]
      Accounts?: Array<{ AccountId: number; Counts?: FolderCountsMap }>
    }

    if (payload.Accounts) {
      const mergedCounts: FolderCountsMap = { ...folderCounts.value }

      for (const accountData of payload.Accounts) {
        if (accountData.Counts) {
          Object.assign(mergedCounts, accountData.Counts)
        }
      }

      folderCounts.value = mergedCounts
    } else if (payload.Counts) {
      folderCounts.value = mergeFolderCounts(folderCounts.value, payload.Counts)
    }

    if (payload.Unified && Array.isArray(payload.Unified)) {
      unifiedInboxFolder.value = {
        ...unifiedInboxFolder.value,
        messageCount: payload.Unified[0] ?? 0,
        unseenMessageCount: payload.Unified[1] ?? 0,
        uidNext: String(payload.Unified[2] ?? ''),
        hash: String(payload.Unified[3] ?? ''),
        hasExtendedInfo: true,
      }
    }
  }

  watch(
    () => countsQuery.data.value,
    (result) => {
      applyCountsResult(result)
    },
    { immediate: true },
  )

  watch(
    () => unifiedCountsQuery.data.value,
    (result) => {
      applyCountsResult(result)
    },
    { immediate: true },
  )

  // Header unseen badge is owned by useMailUnseenCount (app-level useQuery).

  const unifiedInboxItem = computed(() => {
    if (!unifiedInboxAllowed.value) {
      return null
    }

    return mapUnifiedInboxToSideNavItem(unifiedInboxFolder.value, selectedFolderKey.value)
  })

  const unifiedMailboxInboxFolders = computed(() => {
    const folders: Array<{ accountId: number; folderFullName: string }> = []

    for (const account of unifiedMailboxAccounts.value) {
      const tree = folderTreesByAccountId.value[account.AccountID]
      const inboxFolder = tree?.inboxFolder

      if (!inboxFolder) {
        continue
      }

      folders.push({
        accountId: account.AccountID,
        folderFullName: inboxFolder.fullName,
      })
    }

    return folders
  })

  const showQuotaBar = computed(() =>
    !isNewTab && settingsStore.getBool('CoreWebclient.ShowQuotaBar', false),
  )

  const showQuotaBarTextAsTooltip = computed(() =>
    settingsStore.getBool('CoreWebclient.ShowQuotaBarTextAsTooltip', false),
  )

  const quotaQuery = useGetMailQuotaQuery(currentAccountId, showQuotaBar)

  const quotaState = computed(() => {
    const result = quotaQuery.data.value

    if (!Array.isArray(result) || result.length < 2) {
      return {
        proc: -1,
        description: '',
      }
    }

    const usedSpace = Number(result[0]) || 0
    const quotaLimit = Number(result[1]) || 0
    const proc = quotaLimit > 0 ? Math.min(100, Math.ceil((usedSpace / quotaLimit) * 100)) : -1

    return {
      proc,
      description:
        proc >= 0
          ? t('COREWEBCLIENT/INFO_QUOTA', {
              PROC: String(proc),
              QUOTA: getFriendlySize(quotaLimit * 1024),
            })
          : '',
    }
  })

  const quotaWarningPerc = computed(() =>
    settingsStore.getNumber('CoreWebclient.QuotaWarningPerc', 0),
  )

  watch(
    () => quotaState.value,
    (state) => {
      const warningPerc = quotaWarningPerc.value

      if (warningPerc > 0 && state.proc !== -1 && warningPerc > (100 - state.proc)) {
        showError(t('COREWEBCLIENT/WARNING_QUOTA_ALMOST_REACHED'), true)
      }
    },
  )

  const manageFoldersHash = computed(() => {
    const account = currentAccount.value

    if (!account || !account.AllowManageFolders) {
      return '#'
    }

    if (!settingsStore.isClientModuleAvailable('SettingsWebclient')) {
      return '#'
    }

    return buildManageFoldersHash(getAccountHash(account.AccountID, account.Email))
  })

  const showNewFolderButton = computed(
    () =>
      settingsStore.mailModuleSettings.allowAddNewFolderOnMainScreen &&
      (folderTree.value?.collection.length ?? 0) > 0,
  )

  const isLoading = computed(() => foldersQuery.isLoading.value)
  const isFetchingFolders = computed(() => foldersQuery.isFetching.value)
  const isError = computed(() => foldersQuery.isError.value)

  function onFolderSelect(folderKey: string): void {
    navigateToFolderKey(folderKey)
  }

  function onFolderToggleExpand(folderKey: string): void {
    const folder = findFolderByKey(folderTree.value, folderKey)

    if (folder) {
      toggleExpand(folder)
    }
  }

  function onUnseenCountClick(folderKey: string, event: MouseEvent): void {
    event.preventDefault()
    event.stopPropagation()

    const tree = folderTree.value
    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    if (folderKey === UNIFIED_INBOX_FULL_NAME) {
      if (unifiedInboxFolder.value.unseenMessageCount > 0) {
        onUnseenFilterRouteActivated()

        const targetPath = buildMailboxPath(accountHash, UNIFIED_INBOX_FULL_NAME, {
          filters: 'unseen',
        })

        if (route.path === targetPath) {
          invalidateUnseenMessageListQueries()
          return
        }

        void router.push(targetPath)
      }

      return
    }

    if (!tree) {
      return
    }

    const folder = findFolderByKey(tree, folderKey)

    if (!folder) {
      return
    }

    const expanded = expandedFolderFullNames.value.has(folder.fullName)

    if (
      !expanded &&
      folder.subfoldersMessagesCount > 0 &&
      folder.subfoldersMessagesCount > folder.unseenMessageCount
    ) {
      toggleExpand(folder)
    }

    if (folder.unseenMessageCount > 0) {
      onUnseenFilterRouteActivated()

      const targetPath = buildMailboxPath(accountHash, folder.fullName, {
        filters: 'unseen',
      })

      if (route.path === targetPath) {
        invalidateUnseenMessageListQueries()
        return
      }

      void router.push(targetPath)
    }
  }

  return {
    folderTree,
    unifiedInboxItem,
    routeState,
    selectedFolderKey,
    unifiedInboxAllowed,
    unifiedMailboxInboxFolders,
    manageFoldersHash,
    showNewFolderButton,
    showQuotaBar,
    showQuotaBarTextAsTooltip,
    quotaState,
    isLoading,
    isFetchingFolders,
    isError,
    expandedFolderFullNames,
    onFolderSelect,
    onFolderToggleExpand,
    onUnseenCountClick,
    refetchFolders: foldersQuery.refetch,
  }
}
