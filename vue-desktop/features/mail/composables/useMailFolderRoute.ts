import { computed, watch, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useSettingsStore } from '@/commons/store'

import { FolderFilter } from '../config/folderTypes'
import { getAccountHash } from '../utils/accountHash'
import type { MailFolder } from '../utils/mailFolder'
import type { MailFolderTree } from '../utils/mailFolder'
import {
  buildFolderRoutingPath,
  buildMailboxPath,
  correctStarredSearchFromParams,
  parseMailRouteSegments,
  resolveSelectedFolderKey,
} from '../utils/mailFolderLinks'
import { useMailAccounts } from './useMailAccounts'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'
import { syncUnifiedInboxSelection } from './useMailUnseenCount'

function getRouteSegments(routePath: string): string[] {
  const normalizedPath = routePath.replace(/^\/mail\/?/, '')

  if (!normalizedPath) {
    return []
  }

  return normalizedPath.split('/').filter((segment) => segment.length > 0)
}

export function useMailFolderRoute(folderTree: Ref<MailFolderTree | null>) {
  const route = useRoute()
  const router = useRouter()
  const { accounts } = useMailAccounts()
  const { currentAccount, currentAccountId, setCurrentAccountId } = useMailCurrentAccountId()
  const settingsStore = useSettingsStore()

  const routeState = computed(() => {
    const namedCollection = folderTree.value?.namedCollection
    const parsed = parseMailRouteSegments(
      getRouteSegments(route.path),
      folderTree.value?.inboxFolder?.fullName ?? 'INBOX',
      settingsStore.mailMessageListSettings.defaultSortBy,
      settingsStore.mailMessageListSettings.defaultSortOrder,
      namedCollection
        ? (fullName) => fullName in namedCollection
        : undefined,
    )

    return {
      ...parsed,
      search: correctStarredSearchFromParams(
        parsed.filters,
        parsed.search,
        settingsStore.mailModuleSettings,
      ),
    }
  })

  const selectedFolderKey = computed(() =>
    resolveSelectedFolderKey(
      routeState.value,
      folderTree.value?.inboxFolder?.fullName ?? 'INBOX',
    ),
  )

  watch(
    () => routeState.value.folderFullName,
    (folderFullName) => {
      syncUnifiedInboxSelection(folderFullName)
    },
    { immediate: true },
  )

  watch(
    () => routeState.value.accountHash,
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

  // Keep the hash in sync when starred source settings change while on Starred.
  watch(
    () => [
      settingsStore.mailModuleSettings.allowChangeStarredMessagesSource,
      settingsStore.mailModuleSettings.starredMessagesSource,
      routeState.value.filters,
      routeState.value.search,
      routeState.value.accountHash,
      routeState.value.folderFullName,
    ],
    () => {
      const state = routeState.value
      const account = currentAccount.value

      if (!account || state.filters !== FolderFilter.Flagged) {
        return
      }

      const accountHash = getAccountHash(account.AccountID, account.Email)
      const listSettings = settingsStore.mailMessageListSettings
      const desiredPath = buildMailboxPath(accountHash, state.folderFullName, {
        filters: state.filters,
        sortBy: state.sortBy !== listSettings.defaultSortBy ? state.sortBy : undefined,
        sortOrder:
          state.sortOrder !== listSettings.defaultSortOrder ? state.sortOrder : undefined,
        page: state.page > 1 ? state.page : undefined,
        search: state.search || undefined,
        uid: state.uid || undefined,
      })

      if (route.path !== desiredPath) {
        void router.replace(desiredPath)
      }
    },
  )

  function navigateToFolder(folder: MailFolder): void {
    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildFolderRoutingPath(accountHash, folder, settingsStore.mailModuleSettings),
    )
  }

  function navigateToFolderKey(folderKey: string): void {
    const account = currentAccount.value
    const tree = folderTree.value

    if (!account || !tree) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)
    const folder = tree.namedCollection[folderKey]

    if (folder) {
      navigateToFolder(folder)
      return
    }

    void router.push(buildMailboxPath(accountHash, folderKey))
  }

  return {
    routeState,
    selectedFolderKey,
    navigateToFolder,
    navigateToFolderKey,
  }
}
