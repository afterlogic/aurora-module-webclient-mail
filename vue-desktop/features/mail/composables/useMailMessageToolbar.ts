import { computed, ref, type ComputedRef } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { useRouter } from 'vue-router'

import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'
import type { MailMessageListSettings } from '@/commons/store'
import { refetchMailQueries } from '@/features/auto-refresh/utils/refetchMailQueries'

import { FolderFilter, FolderType, UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { SortOrder } from '../config/messageTypes'
import type { GetMailMessagesParams } from '../queries/getMessages.query'

import { getAccountHash } from '../utils/accountHash'
import { formatMailAddress } from '../utils/mailAddress'
import { buildMailboxPath } from '../utils/mailFolderLinks'
import { findFolderByType } from '../utils/mailFolderTree'
import type { MailMessage } from '../utils/mailMessage'
import { setMailCheckMailStarted } from '../utils/mailDebugState'
import { getThreadCheckedUids } from '../utils/mailMessageThreads'
import {
  applyFolderTransferCountsDelta,
  clearMailMessagesCache,
  collectRawMessagesForTransfer,
  getMailMessagesQueryKey,
  groupShortUidsByFolder,
  invalidateFolderQueries,
  invalidateMailMessagesAfterFolderTransfer,
  optimisticallyAddMessagesToDestinationFolderCache,
  removeMessagesFromMailMessagesCache,
  restoreMailMessagesCache,
  restoreOptimisticMoveDestinationCache,
  setAllMessagesSeenInMailMessagesCache,
  setMessagesSeenInMailMessagesCache,
  snapshotMailMessagesCache,
  type MailMessagesQueryKey,
  type RawMessageCollection,
} from '../utils/mailMessagesQueryCache'
import { parseSearchFoldersMode } from '../utils/mailSearchDate'
import { patchFolderCountsDelta, beginOptimisticFolderCountChange, finishOptimisticFolderCountChange } from '../utils/folderCountsCache'
import { shouldRemoveSeenMessagesFromList } from '../utils/mailUnseenFilterState'
import { parseMessageLongUid } from '../utils/mailMessageLinks'
import type { useMailFolders } from './useMailFolders'
import { useClearFolderMutation } from '../queries/clearMailFolder.mutation'
import { useCopyMessagesMutation } from '../queries/copyMailMessages.mutation'
import { useDeleteMessagesMutation } from '../queries/deleteMailMessages.mutation'
import { useMoveMessagesMutation } from '../queries/moveMailMessages.mutation'
import { useSetAllMessagesSeenMutation } from '../queries/setAllMessagesSeen.mutation'
import { useSetMessagesSeenMutation } from '../queries/setMessagesSeen.mutation'

export type SelectAfterRemoval = (optimistic?: boolean) => (() => Promise<void>) | undefined

interface MailMessageToolbarDeps {
  routeState: ReturnType<typeof useMailFolders>['routeState']
  folderTree: ReturnType<typeof useMailFolders>['folderTree']
  currentAccount: ReturnType<typeof import('./useMailCurrentAccountId').useMailCurrentAccountId>['currentAccount']
  currentAccountId: ReturnType<typeof import('./useMailCurrentAccountId').useMailCurrentAccountId>['currentAccountId']
  listSettings: ComputedRef<MailMessageListSettings>
  queryParams: { value: GetMailMessagesParams | null }
  baseMessages: { value: MailMessage[] }
  checkedUids: { value: Set<string> }
  selectedUid: { value: string }
  isEmptyList: { value: boolean }
  clearChecked: () => void
  prepareSelectionAfterRemoval: (removedUids: ReadonlySet<string>) => SelectAfterRemoval | undefined
  triggerFolderReceivedAnim: (folderKey: string) => void
  unifiedMailboxInboxFolders: ReturnType<typeof useMailFolders>['unifiedMailboxInboxFolders']
}

export function useMailMessageToolbar(deps: MailMessageToolbarDeps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const modal = useModal()
  const checkMailIndicator = ref(false)

  const setMessagesSeenMutation = useSetMessagesSeenMutation()
  const setAllMessagesSeenMutation = useSetAllMessagesSeenMutation()
  const deleteMessagesMutation = useDeleteMessagesMutation()
  const moveMessagesMutation = useMoveMessagesMutation()
  const copyMessagesMutation = useCopyMessagesMutation()
  const clearFolderMutation = useClearFolderMutation()

  const messagesQueryKey = computed(() => getMailMessagesQueryKey(deps.queryParams.value))

  const currentFolder = computed(() => {
    const tree = deps.folderTree.value
    const folderFullName = deps.routeState.value.folderFullName

    if (!tree) {
      return null
    }

    return tree.namedCollection[folderFullName] ?? null
  })

  const isTrashFolder = computed(() => currentFolder.value?.type === FolderType.Trash)
  const isSpamFolder = computed(() => currentFolder.value?.type === FolderType.Spam)
  const isTemplateFolder = computed(() => currentFolder.value?.type === FolderType.Template)
  const isScheduledFolder = computed(() => currentFolder.value?.isScheduledStorage === true)
  const isNotesFolder = computed(() => currentFolder.value?.isNotesStorage === true)
  const isUnifiedFolderCurrent = computed(
    () => deps.routeState.value.folderFullName === UNIFIED_INBOX_FULL_NAME,
  )

  const isSearchMultiFolders = computed(() => {
    const mode = parseSearchFoldersMode(deps.routeState.value.search)

    return mode === 'sub' || mode === 'all'
  })

  const checkedOrSelectedUids = computed(() => {
    let checked = [...deps.checkedUids.value]

    if (checked.length === 0 && deps.selectedUid.value) {
      checked = [deps.selectedUid.value]
    }

    return getThreadCheckedUids(deps.baseMessages.value, new Set(checked))
  })

  const selectedCount = computed(() => deps.checkedUids.value.size)

  const isEnableGroupOperations = computed(() => checkedOrSelectedUids.value.length > 0)

  const visibleMarkTool = computed(
    () => !isTemplateFolder.value && !isScheduledFolder.value && !isNotesFolder.value,
  )
  const visibleMoveTool = computed(
    () => !isUnifiedFolderCurrent.value && !isScheduledFolder.value && !isNotesFolder.value,
  )
  const visibleSortByTool = computed(
    () =>
      deps.listSettings.value.messagesSortByAllow &&
      deps.listSettings.value.messagesSortByList.length > 0 &&
      deps.routeState.value.search === '' &&
      deps.routeState.value.filters === '',
  )

  const allowedSpamAction = computed(
    () =>
      deps.listSettings.value.allowSpamFolder &&
      findFolderByType(deps.folderTree.value, FolderType.Spam) != null &&
      !isSpamFolder.value &&
      !isTemplateFolder.value &&
      !isScheduledFolder.value &&
      !isNotesFolder.value,
  )

  const allowedNotSpamAction = computed(
    () => deps.listSettings.value.allowSpamFolder && isSpamFolder.value && !isTemplateFolder.value,
  )

  const sortBy = computed(() => deps.routeState.value.sortBy || deps.listSettings.value.defaultSortBy)
  const sortOrder = computed(
    () => deps.routeState.value.sortOrder ?? deps.listSettings.value.defaultSortOrder,
  )

  const isMarkDisabled = computed(() => deps.isEmptyList.value || !isEnableGroupOperations.value)
  const isMoveDisabled = computed(() => !isEnableGroupOperations.value)
  const isDeleteDisabled = computed(() => !isEnableGroupOperations.value)
  const isSpamDisabled = computed(() => !isEnableGroupOperations.value)

  function isPermanentDelete(): boolean {
    if (isSearchMultiFolders.value) {
      return false
    }

    return isTrashFolder.value || isSpamFolder.value
  }

  async function withOptimisticMessagesUpdate(
    applyOptimistic: (accountId: number) => void,
    request: () => Promise<void>,
    options?: {
      transferToFolder?: string
      transferFromFolders?: string[]
      transferLongUids?: string[]
      selectAfterRemoval?: SelectAfterRemoval
    },
  ): Promise<void> {
    const queryKey = messagesQueryKey.value
    const accountId = deps.currentAccountId.value

    if (!queryKey || accountId == null) {
      await request()
      options?.selectAfterRemoval?.()

      if (options?.transferToFolder && deps.currentAccountId.value != null) {
        void invalidateMailMessagesAfterFolderTransfer(
          queryClient,
          deps.currentAccountId.value,
          options.transferToFolder,
          options.transferFromFolders ?? [],
        )
      }

      return
    }

    const snapshot = snapshotMailMessagesCache(queryClient, queryKey)
    let destinationSnapshots = new Map<MailMessagesQueryKey, RawMessageCollection>()
    let restoreSelection: (() => Promise<void>) | undefined

    beginOptimisticFolderCountChange()

    try {
      if (options?.transferToFolder && options.transferLongUids?.length) {
        const rawMessages = collectRawMessagesForTransfer(
          queryClient,
          accountId,
          options.transferLongUids,
          options.transferFromFolders ?? [],
          deps.baseMessages.value,
        )

        destinationSnapshots = optimisticallyAddMessagesToDestinationFolderCache(
          queryClient,
          accountId,
          options.transferToFolder,
          rawMessages,
        )
      }

      applyOptimistic(accountId)
      restoreSelection = options?.selectAfterRemoval?.(true)
      await request()

      if (options?.transferToFolder && options.transferLongUids?.length) {
        applyFolderTransferCountsDelta(
          options.transferLongUids,
          options.transferToFolder,
          deps.baseMessages.value,
        )
      }
    } catch {
      restoreMailMessagesCache(queryClient, queryKey, snapshot)
      restoreOptimisticMoveDestinationCache(queryClient, destinationSnapshots)
      await restoreSelection?.()
      throw new Error('Mail message action failed')
    } finally {
      const refreshFolderCounts = finishOptimisticFolderCountChange()
      if (deps.currentAccountId.value != null) {
        if (options?.transferToFolder) {
          // Reconcile the lists without delaying navigation to the next message.
          void invalidateMailMessagesAfterFolderTransfer(
            queryClient,
            accountId,
            options.transferToFolder,
            options.transferFromFolders ?? [],
            refreshFolderCounts,
          )
        } else if (refreshFolderCounts) {
          await invalidateFolderQueries(queryClient)
        }
      }
    }
  }

  async function runSeenMutation(
    uids: string[],
    setAction: boolean,
    allInFolder = false,
  ): Promise<void> {
    const accountId = deps.currentAccountId.value
    const folder = deps.routeState.value.folderFullName

    if (accountId == null || folder === '') {
      return
    }

    const longUidSet = new Set(uids)

    if (allInFolder && isUnifiedFolderCurrent.value) {
      const inboxFolders = deps.unifiedMailboxInboxFolders.value

      if (inboxFolders.length === 0) {
        return
      }

      await withOptimisticMessagesUpdate(
        () => {
          const queryKey = messagesQueryKey.value

          if (!queryKey) {
            return
          }

          setAllMessagesSeenInMailMessagesCache(queryClient, queryKey)
        },
        async () => {
          await Promise.all(
            inboxFolders.map((inboxFolder) =>
              setAllMessagesSeenMutation.mutateAsync({
                AccountID: inboxFolder.accountId,
                Folder: inboxFolder.folderFullName,
              }),
            ),
          )
        },
      )

      deps.clearChecked()
      return
    }

    await withOptimisticMessagesUpdate(
      (resolvedAccountId) => {
        const queryKey = messagesQueryKey.value
        const isUnseenFilter = deps.routeState.value.filters === FolderFilter.Unseen
        const removeWhenUnseenFilter = shouldRemoveSeenMessagesFromList(
          deps.routeState.value.filters,
        )

        if (!queryKey) {
          return
        }

        if (allInFolder) {
          setAllMessagesSeenInMailMessagesCache(queryClient, queryKey)

          if (isUnseenFilter) {
            clearMailMessagesCache(queryClient, queryKey)
          }

          const unseenCount = currentFolder.value?.unseenMessageCount ?? 0
          patchFolderCountsDelta(folder, { unseen: -unseenCount })
          return
        }

        const unseenDeltaByFolder = new Map<string, number>()

        for (const longUid of longUidSet) {
          const parsed = parseMessageLongUid(longUid)
          const listMessage = deps.baseMessages.value.find((item) => item.longUid === longUid)

          if (setAction && listMessage && !listMessage.seen) {
            const folderName = parsed.folder || folder
            unseenDeltaByFolder.set(
              folderName,
              (unseenDeltaByFolder.get(folderName) ?? 0) - 1,
            )
          } else if (!setAction && listMessage?.seen) {
            const folderName = parsed.folder || folder
            unseenDeltaByFolder.set(
              folderName,
              (unseenDeltaByFolder.get(folderName) ?? 0) + 1,
            )
          }
        }

        for (const [folderName, unseenDelta] of unseenDeltaByFolder) {
          patchFolderCountsDelta(folderName, { unseen: unseenDelta })
        }

        setMessagesSeenInMailMessagesCache(
          queryClient,
          queryKey,
          longUidSet,
          setAction,
          resolvedAccountId,
          { removeWhenUnseenFilter },
        )
      },
      async () => {
        if (allInFolder) {
          await setAllMessagesSeenMutation.mutateAsync({ AccountID: accountId, Folder: folder })
          return
        }

        const grouped = groupShortUidsByFolder(uids)

        await Promise.all(
          Object.entries(grouped).map(([folderName, shortUids]) =>
            setMessagesSeenMutation.mutateAsync({
              AccountID: accountId,
              Folder: folderName,
              Uids: shortUids,
              SetAction: setAction,
            }),
          ),
        )
      },
    )

    deps.clearChecked()
  }

  async function onMarkAsRead(): Promise<void> {
    await runSeenMutation(checkedOrSelectedUids.value, true)
  }

  async function onMarkAsUnread(): Promise<void> {
    await runSeenMutation(checkedOrSelectedUids.value, false)
  }

  async function onMarkAllRead(): Promise<void> {
    await runSeenMutation([], true, true)
  }

  async function deleteUids(uids: string[]): Promise<void> {
    const accountId = deps.currentAccountId.value

    if (accountId == null || uids.length === 0) {
      return
    }

    const trashFolder = findFolderByType(deps.folderTree.value, FolderType.Trash)
    const permanentDelete = isPermanentDelete()

    if (permanentDelete) {
      try {
        await modal.confirm({
          message: t('MAILWEBCLIENT/CONFIRM_DELETE_MESSAGES_PLURAL', {}, undefined, uids.length),
          okText: t('COREWEBCLIENT/ACTION_DELETE'),
        })
      } catch {
        return
      }
    } else if (!trashFolder) {
      const account = deps.currentAccount.value

      try {
        await modal.confirm({
          message: t('MAILWEBCLIENT/CONFIRM_MESSAGES_DELETE_NO_TRASH_FOLDER'),
          heading: account
            ? formatMailAddress(account.FriendlyName, account.Email)
            : '',
        })
      } catch {
        return
      }
    }

    const longUidSet = new Set(uids)
    const transferToFolder = !permanentDelete && trashFolder ? trashFolder.fullName : undefined
    const selectAfterRemoval = deps.prepareSelectionAfterRemoval(longUidSet)

    await withOptimisticMessagesUpdate(
      (resolvedAccountId) => {
        const queryKey = messagesQueryKey.value

        if (!queryKey) {
          return
        }

        removeMessagesFromMailMessagesCache(queryClient, queryKey, longUidSet, resolvedAccountId)
      },
      async () => {
        const grouped = groupShortUidsByFolder(uids)

        if (permanentDelete || !trashFolder) {
          await Promise.all(
            Object.entries(grouped).map(([folderName, shortUids]) =>
              deleteMessagesMutation.mutateAsync({
                AccountID: accountId,
                Folder: folderName,
                Uids: shortUids,
              }),
            ),
          )
          return
        }

        await Promise.all(
          Object.entries(grouped).map(([folderName, shortUids]) =>
            moveMessagesMutation.mutateAsync({
              AccountID: accountId,
              Folder: folderName,
              ToFolder: trashFolder.fullName,
              Uids: shortUids,
            }),
          ),
        )
      },
      {
        transferToFolder,
        transferFromFolders: Object.keys(groupShortUidsByFolder(uids)),
        transferLongUids: uids,
        selectAfterRemoval,
      },
    )

    deps.clearChecked()
  }

  async function onDelete(): Promise<void> {
    await deleteUids(checkedOrSelectedUids.value)
  }

  async function moveUidsToFolder(toFolder: string, uids: string[]): Promise<void> {
    const accountId = deps.currentAccountId.value
    const movedUids = uids.filter((uid) => parseMessageLongUid(uid).folder !== toFolder)

    if (accountId == null || toFolder === '' || movedUids.length === 0) {
      return
    }

    const longUidSet = new Set(movedUids)
    const grouped = groupShortUidsByFolder(movedUids)
    const selectAfterRemoval = deps.prepareSelectionAfterRemoval(longUidSet)

    deps.triggerFolderReceivedAnim(toFolder)

    await withOptimisticMessagesUpdate(
      (resolvedAccountId) => {
        const queryKey = messagesQueryKey.value

        if (!queryKey) {
          return
        }

        removeMessagesFromMailMessagesCache(queryClient, queryKey, longUidSet, resolvedAccountId)
      },
      async () => {
        await Promise.all(
          Object.entries(grouped).map(([folderName, shortUids]) =>
            moveMessagesMutation.mutateAsync({
              AccountID: accountId,
              Folder: folderName,
              ToFolder: toFolder,
              Uids: shortUids,
            }),
          ),
        )
      },
      {
        transferToFolder: toFolder,
        transferFromFolders: Object.keys(grouped),
        transferLongUids: movedUids,
        selectAfterRemoval,
      },
    )

    deps.clearChecked()
  }

  async function onMoveToFolder(toFolder: string): Promise<void> {
    await moveUidsToFolder(toFolder, checkedOrSelectedUids.value)
  }

  async function onCopyToFolder(toFolder: string): Promise<void> {
    const accountId = deps.currentAccountId.value

    if (accountId == null || toFolder === '') {
      return
    }

    deps.triggerFolderReceivedAnim(toFolder)

    try {
      const grouped = groupShortUidsByFolder(checkedOrSelectedUids.value)

      await Promise.all(
        Object.entries(grouped).map(([folderName, shortUids]) =>
          copyMessagesMutation.mutateAsync({
            AccountID: accountId,
            Folder: folderName,
            ToFolder: toFolder,
            Uids: shortUids,
          }),
        ),
      )

      await invalidateMailMessagesAfterFolderTransfer(
        queryClient,
        accountId,
        toFolder,
        Object.keys(grouped),
      )
    } catch {
      // Silently fail — the mutation handles its own error state
    }

    deps.clearChecked()
  }

  async function onSpam(): Promise<void> {
    const spamFolder = findFolderByType(deps.folderTree.value, FolderType.Spam)

    if (!spamFolder) {
      return
    }

    await onMoveToFolder(spamFolder.fullName)
  }

  async function onNotSpam(): Promise<void> {
    const inboxFolder = deps.folderTree.value?.inboxFolder

    if (!inboxFolder || !isSpamFolder.value) {
      return
    }

    await onMoveToFolder(inboxFolder.fullName)
  }

  async function onEmptyTrash(): Promise<void> {
    const trashFolder = findFolderByType(deps.folderTree.value, FolderType.Trash)
    const accountId = deps.currentAccountId.value

    if (!trashFolder || accountId == null || trashFolder.messageCount === 0) {
      return
    }

    try {
      await modal.confirm({ message: t('MAILWEBCLIENT/CONFIRM_EMPTY_FOLDER') })
    } catch {
      return
    }

    await withOptimisticMessagesUpdate(
      () => {
        const queryKey = messagesQueryKey.value

        if (queryKey) {
          clearMailMessagesCache(queryClient, queryKey)
        }
      },
      async () => {
        await clearFolderMutation.mutateAsync({
          AccountID: accountId,
          Folder: trashFolder.fullName,
        })
      },
    )
  }

  async function onEmptySpam(): Promise<void> {
    const spamFolder = findFolderByType(deps.folderTree.value, FolderType.Spam)
    const accountId = deps.currentAccountId.value

    if (!spamFolder || accountId == null || spamFolder.messageCount === 0) {
      return
    }

    try {
      await modal.confirm({ message: t('MAILWEBCLIENT/CONFIRM_EMPTY_FOLDER') })
    } catch {
      return
    }

    await withOptimisticMessagesUpdate(
      () => {
        const queryKey = messagesQueryKey.value

        if (queryKey) {
          clearMailMessagesCache(queryClient, queryKey)
        }
      },
      async () => {
        await clearFolderMutation.mutateAsync({
          AccountID: accountId,
          Folder: spamFolder.fullName,
        })
      },
    )
  }

  async function onCheckMail(): Promise<void> {
    checkMailIndicator.value = true
    setMailCheckMailStarted(true)

    try {
      await refetchMailQueries()
    } finally {
      window.setTimeout(() => {
        checkMailIndicator.value = false
        setMailCheckMailStarted(false)
      }, 800)
    }
  }

  function onSort(sortByValue: string): void {
    const account = deps.currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)
    const currentSortBy = sortBy.value
    let nextSortOrder = sortOrder.value

    if (currentSortBy === sortByValue) {
      nextSortOrder = nextSortOrder === SortOrder.Asc ? SortOrder.Desc : SortOrder.Asc
    } else {
      nextSortOrder = deps.listSettings.value.defaultSortOrder
    }

    void router.push(
      buildMailboxPath(accountHash, deps.routeState.value.folderFullName, {
        filters: deps.routeState.value.filters,
        sortBy: sortByValue,
        sortOrder: nextSortOrder,
        page: deps.routeState.value.page,
        search: deps.routeState.value.search,
        uid: '',
      }),
    )
  }

  return {
    checkMailIndicator,
    visibleMarkTool,
    visibleMoveTool,
    visibleSortByTool,
    allowedSpamAction,
    allowedNotSpamAction,
    isTrashFolder,
    isSpamFolder,
    isMarkDisabled,
    isMoveDisabled,
    isDeleteDisabled,
    isSpamDisabled,
    isEnableGroupOperations,
    selectedCount,
    sortBy,
    sortOrder,
    isSearchMultiFolders,
    onCheckMail,
    onMarkAsRead,
    onMarkAsUnread,
    onMarkAllRead,
    onDelete,
    onMoveToFolder,
    moveUidsToFolder,
    onCopyToFolder,
    onSpam,
    onNotSpam,
    onEmptyTrash,
    onEmptySpam,
    onSort,
  }
}
