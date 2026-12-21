import { computed, onScopeDispose, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'

import { isNewTabAppEntry } from '@/commons/utils/appEntry'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import { showError } from '@/commons/composables/useReportPanel'
import { getAppDataRevision } from '@/commons/utils/appDataRevision'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { FolderFilter, FolderType } from '../config/folderTypes'
import { Importance } from '../config/messageTypes'
import { useGetMailMessagesQuery } from '../queries/getMessages.query'

import { getAccountHash } from '../utils/accountHash'
import { buildMailboxPath } from '../utils/mailFolderLinks'
import {
  navigateToComposeDraft,
  shouldOpenDraftInCompose,
} from '../utils/composeNavigation'
import { canDragMessagesFromFolder } from '../utils/mailFolderDisplay'
import {
  clearUnseenMessageListRefreshRequest,
  onUnseenFilterRouteActivated,
} from '../utils/mailUnseenFilterState'
import { setMailMessagesLoading } from '../utils/mailDebugState'
import type { MailMessageListItemView } from '../utils/mailMessage'
import {
  attachSelectionState,
  computeThreadData,
  flattenMessagesWithThreads,
  getThreadCheckedUids,
} from '../utils/mailMessageThreads'
import {
  applyFolderTransferCountsDelta,
  collectMailMessagesQueryKeys,
  collectRawMessagesForTransfer,
  discardInactiveFlaggedMailMessageLists,
  getMailMessagesQueryKey,
  groupShortUidsByFolder,
  invalidateMailMessagesAfterFolderTransfer,
  optimisticallyAddMessagesToDestinationFolderCache,
  removeMessagesFromMailMessagesCache,
  restoreMailMessagesCache,
  restoreOptimisticMoveDestinationCache,
  setMessagesFlaggedInMailMessagesCache,
  snapshotMailMessagesCache,
  whenMailMessageListFetchesSettle,
} from '../utils/mailMessagesQueryCache'
import { getMessageSubjectForDisplay, parseMailMessagesResponse } from '../utils/parseMailMessages'
import { createUnifiedInboxFolderTree } from '../utils/parseMailFolders'
import { getUnifiedInboxThreadingAccountIds } from '../utils/mailThreading'
import {
  getUnifiedMailboxLabelsByAccountId,
  isUnifiedInboxFolder,
} from '../utils/unifiedMailboxLabels'
import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'
import { useMailMessageDrag } from './useMailMessageDrag'
import { useMailFolderReceivedAnim } from './useMailFolderReceivedAnim'
import {
  adjustStarredMessageCount,
  setStarredMessageCount,
  useMailFolders,
} from './useMailFolders'
import {
  buildMailMessagesNavigationKey,
  useMailMessageListLoading,
} from './useMailMessageListLoading'
import { useMailMessageSearch } from './useMailMessageSearch'
import { useMailMessageSelection } from './useMailMessageSelection'
import { useMailMessageThreads } from './useMailMessageThreads'
import { useMailMessageToolbar } from './useMailMessageToolbar'
import { useCopyMessagesMutation } from '../queries/copyMailMessages.mutation'
import { useMoveMessagesMutation } from '../queries/moveMailMessages.mutation'
import { useSetMessageFlaggedMutation } from '../queries/setMessageFlagged.mutation'
import { useMailMessageKeyboardNavigation } from './useMailMessageKeyboardNavigation'
import { useMailLayoutMode } from './useMailLayoutMode'
import { isNotesFolderRoute } from '@/features/mail-notes/utils/notesFolder'
import { onMessageRemovedInPopup, openMessageInNewTab } from '../utils/openMessageInNewTab'

export function useMailMessages() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const settingsStore = useSettingsStore()
  const { currentAccount, currentAccountId } = useMailCurrentAccountId()
  const { isSeparatedLayout } = useMailLayoutMode()
  const listSettings = computed(() => settingsStore.mailMessageListSettings)
  const moduleSettings = computed(() => settingsStore.mailModuleSettings)
  const { folderTree, routeState, unifiedMailboxInboxFolders } = useMailFolders()
  const setFlaggedMutation = useSetMessageFlaggedMutation()
  const moveMessagesMutation = useMoveMessagesMutation()
  const copyMessagesMutation = useCopyMessagesMutation()
  const { triggerFolderReceivedAnim } = useMailFolderReceivedAnim()

  let flagClickRequestId = 0
  const isDragActive = ref(false)
  const threadCountForLoadByUid = ref<Record<string, number>>({})
  const threadNextLoadingLinkHiddenByUid = ref<Set<string>>(new Set())
  const separatedMessageOpened = ref(false)

  watch(
    () => routeState.value.customAction,
    (customAction) => {
      if (customAction === 'create-note' && isSeparatedLayout.value) {
        separatedMessageOpened.value = true
      }
    },
    { immediate: true },
  )

  watch(
    () => [
      routeState.value.folderFullName,
      routeState.value.filters,
      routeState.value.page,
      routeState.value.search,
      routeState.value.sortBy,
      routeState.value.sortOrder,
    ],
    () => {
      separatedMessageOpened.value = false
    },
  )

  watch(
    () => routeState.value.uid,
    (uid) => {
      if (uid.trim() === '') {
        separatedMessageOpened.value = false
      }
    },
  )

  function closeSeparatedMessage(): void {
    separatedMessageOpened.value = false
  }

  const currentFolder = computed(() => {
    const tree = folderTree.value
    const folderFullName = routeState.value.folderFullName

    if (!tree) {
      return null
    }

    return tree.namedCollection[folderFullName] ?? null
  })

  const isStarredFolder = computed(() => routeState.value.filters === FolderFilter.Flagged)
  const isUnseenFilter = computed(() => routeState.value.filters === FolderFilter.Unseen)
  const isSearch = computed(() => routeState.value.search.trim() !== '')
  const isUnifiedFolder = computed(() => isUnifiedInboxFolder(routeState.value.folderFullName))

  const unifiedThreadingAccountIds = computed(() => {
    if (!isUnifiedFolder.value) {
      return new Set<number>()
    }

    return getUnifiedInboxThreadingAccountIds(getMailAccountsFromBootstrap())
  })

  const useThreadingForAccount = computed(() => {
    if (isUnifiedFolder.value) {
      return unifiedThreadingAccountIds.value.size > 0
    }

    return currentAccount.value?.UseThreading === true
  })

  // Unified inbox is not a folder of the current account, so thread UI needs its own folder.
  const threadListFolder = computed(() => {
    if (isUnifiedFolder.value) {
      return createUnifiedInboxFolderTree()
    }

    return currentFolder.value
  })

  const queryParams = computed(() => {
    const accountId = currentAccountId.value
    const folder = routeState.value.folderFullName
    const settings = listSettings.value

    if (accountId == null || folder === '') {
      return null
    }

    const page = routeState.value.page
    const offset = (page - 1) * settings.mailsPerPage
    const folderWithoutThreads =
      currentFolder.value?.type === FolderType.Drafts ||
      currentFolder.value?.type === FolderType.Spam ||
      currentFolder.value?.type === FolderType.Trash

    const useThreading =
      useThreadingForAccount.value &&
      !folderWithoutThreads &&
      routeState.value.search === '' &&
      routeState.value.filters === ''

    return {
      AccountID: accountId,
      Folder: folder,
      Offset: offset,
      Limit: settings.mailsPerPage,
      Search: routeState.value.search,
      Filters: routeState.value.filters,
      UseThreading: useThreading,
      SortBy: routeState.value.sortBy || settings.defaultSortBy,
      SortOrder: routeState.value.sortOrder ?? settings.defaultSortOrder,
      InboxUidnext:
        currentFolder.value?.type === FolderType.Inbox && routeState.value.filters === ''
          ? currentFolder.value.uidNext
          : '',
    }
  })

  const messagesQuery = useGetMailMessagesQuery(queryParams)
  const appDataRevision = getAppDataRevision()
  const navigationKey = computed(() => buildMailMessagesNavigationKey(queryParams.value))
  const { isListLoading, retryListLoad } = useMailMessageListLoading({
    ...messagesQuery,
    navigationKey,
  })

  watch(
    isListLoading,
    (loading) => {
      setMailMessagesLoading(loading)
    },
    { immediate: true },
  )

  watch(
    () => routeState.value.filters,
    (filters) => {
      if (filters === FolderFilter.Unseen) {
        onUnseenFilterRouteActivated()
      }
    },
    { immediate: true },
  )

  watch(
    () => [isListLoading.value, routeState.value.filters] as const,
    ([loading, filters]) => {
      if (!loading && filters === FolderFilter.Unseen) {
        clearUnseenMessageListRefreshRequest()
      }
    },
  )

  const parsedList = computed(() => {
    const account = currentAccount.value
    const raw = messagesQuery.data.value
    // Re-parse when bootstrap mail accounts change (e.g. unified label settings saved).
    void appDataRevision.value

    if (!account || raw == null) {
      return null
    }

    if (isListLoading.value && messagesQuery.isPlaceholderData.value) {
      return null
    }

    return parseMailMessagesResponse(
      raw,
      account.AccountID,
      account.Email,
      currentFolder.value,
      listSettings.value.useMeRecipientForMessages,
      queryParams.value?.UseThreading === true,
      {
        isUnifiedFolder: isUnifiedFolder.value,
        unifiedLabelsByAccountId: isUnifiedFolder.value
          ? getUnifiedMailboxLabelsByAccountId(moduleSettings.value.allowUnifiedInbox)
          : undefined,
        threadingAccountIds:
          isUnifiedFolder.value && queryParams.value?.UseThreading === true
            ? unifiedThreadingAccountIds.value
            : undefined,
      },
    )
  })

  const baseMessages = computed(() => parsedList.value?.messages ?? [])

  watch(
    () => {
      if (
        !isStarredFolder.value ||
        isSearch.value ||
        currentFolder.value?.type !== FolderType.Inbox ||
        currentAccountId.value == null ||
        parsedList.value == null
      ) {
        return null
      }

      return {
        accountId: currentAccountId.value,
        count: parsedList.value.meta.resultCount,
      }
    },
    (value) => {
      if (!value) {
        return
      }

      setStarredMessageCount(value.accountId, value.count)
    },
  )

  const threadOptions = computed(() => ({
    useThreading: useThreadingForAccount.value,
    search: routeState.value.search,
    filters: routeState.value.filters,
    accountId: currentAccountId.value,
    accountEmail: currentAccount.value?.Email ?? '',
    useMeRecipient: listSettings.value.useMeRecipientForMessages,
  }))

  const {
    useThreading,
    expandedThreadUids,
    collapsingThreadUids,
    threadChildrenByParentUid,
    threadAnimationByLongUid,
    toggleThread,
    loadMoreThreadMessages,
    threadLoadingParentUid,
  } = useMailMessageThreads(baseMessages, threadListFolder, threadOptions)

  const displayMessages = computed(() => {
    const messages = baseMessages.value.map((message) => {
      const children = threadChildrenByParentUid.value[message.longUid] ?? []
      const threadData =
        children.length > 0 ? computeThreadData(children) : { threadUnreadCount: 0, partialFlagged: false }

      return {
        ...message,
        threadCountForLoad:
          threadCountForLoadByUid.value[message.longUid] ?? message.threadCountForLoad,
        threadOpened: expandedThreadUids.value.has(message.longUid),
        threadLoading: threadLoadingParentUid.value === message.longUid,
        threadUnreadCount: threadData.threadUnreadCount,
        partialFlagged: message.partialFlagged || threadData.partialFlagged,
        threadNextLoadingVisible:
          expandedThreadUids.value.has(message.longUid) &&
          message.threadUids.length > (threadCountForLoadByUid.value[message.longUid] ?? 5),
        threadNextLoadingLinkVisible: !threadNextLoadingLinkHiddenByUid.value.has(message.longUid),
      }
    })

    return flattenMessagesWithThreads(
      messages,
      expandedThreadUids.value,
      collapsingThreadUids.value,
      threadChildrenByParentUid.value,
      threadAnimationByLongUid.value,
    )
  })

  const {
    selectedUid,
    checkedUids,
    checkAll,
    checkAllIncomplete,
    toggleChecked,
    handleRowClick,
    selectMessage,
    clearChecked,
  } = useMailMessageSelection(displayMessages)

  watch(
    [() => routeState.value.uid, displayMessages],
    ([uid, msgs]) => {
      if (!uid) {
        selectMessage('')
        return
      }

      if (msgs.length === 0 || msgs.some((message) => message.longUid === uid)) {
        selectMessage(uid)
      }
    },
    { immediate: true },
  )

  watch(threadLoadingParentUid, (current, previous) => {
    if (previous && !current) {
      const next = new Set(threadNextLoadingLinkHiddenByUid.value)
      next.delete(previous)
      threadNextLoadingLinkHiddenByUid.value = next
    }
  })

  const messages = computed((): MailMessageListItemView[] =>
    attachSelectionState(
      displayMessages.value,
      selectedUid.value,
      checkedUids.value,
    ),
  )

  const isError = computed(() => messagesQuery.isError.value)
  const isEmptyList = computed(() => messages.value.length === 0)

  const visibleInfoLoading = computed(() => !isSearch.value && isListLoading.value)
  const visibleInfoSearchLoading = computed(() => isSearch.value && isListLoading.value)
  const visibleInfoMessageListEmpty = computed(
    () =>
      !isListLoading.value &&
      !isSearch.value &&
      routeState.value.filters === '' &&
      isEmptyList.value &&
      !isError.value,
  )
  const visibleInfoStarredFolderEmpty = computed(
    () =>
      !isListLoading.value &&
      !isSearch.value &&
      isStarredFolder.value &&
      isEmptyList.value &&
      !isError.value,
  )
  const visibleInfoSearchEmpty = computed(
    () => isSearch.value && !isUnseenFilter.value && isEmptyList.value && !isError.value && !isListLoading.value,
  )
  const visibleInfoMessageListError = computed(
    () => !isSearch.value && isError.value && !isListLoading.value,
  )
  const visibleInfoSearchError = computed(
    () => isSearch.value && isError.value && !isListLoading.value,
  )
  const visibleInfoUnseenFilterList = computed(
    () => isUnseenFilter.value && (isListLoading.value || !isEmptyList.value),
  )
  const visibleInfoUnseenFilterEmpty = computed(
    () => isUnseenFilter.value && isEmptyList.value && !isError.value && !isListLoading.value,
  )

  const totalCount = computed(() => {
    const raw = messagesQuery.data.value

    if (raw == null || messagesQuery.isPlaceholderData.value) {
      return 0
    }

    const payload = raw as { MessageResultCount?: number; '@Count'?: number }
    const count = Number(payload.MessageResultCount ?? payload['@Count'] ?? 0)

    return Number.isFinite(count) && count >= 0 ? count : 0
  })
  const currentPage = computed(() => routeState.value.page)
  const mailsPerPage = computed(() => listSettings.value.mailsPerPage)

  const showUploaderMask = computed(
    () => currentFolder.value?.type !== FolderType.Spam,
  )

  const search = useMailMessageSearch({
    routeState,
    folderTree,
    currentAccount,
    listSettings,
    moduleSettings,
    isSearch,
    isUnseenFilter,
    isListLoading,
    isEmptyList,
  })

  const toolbar = useMailMessageToolbar({
    routeState,
    folderTree,
    currentAccount,
    currentAccountId,
    listSettings,
    queryParams,
    baseMessages,
    checkedUids,
    selectedUid,
    isEmptyList,
    clearChecked,
    triggerFolderReceivedAnim,
    unifiedMailboxInboxFolders,
  })

  useMailMessageKeyboardNavigation({
    messages,
    selectedUid,
    checkedUids,
    navigateToMessage,
    onDelete: toolbar.onDelete,
    mailsPerPage,
  })

  const disableMoveMessages = computed(() => !canDragMessagesFromFolder(currentFolder.value))

  async function transferMessagesToFolder(
    toFolder: string,
    longUids: string[],
    copy: boolean,
  ): Promise<void> {
    const accountId = currentAccountId.value

    if (accountId == null || toFolder === '' || longUids.length === 0) {
      return
    }

    triggerFolderReceivedAnim(toFolder)

    if (copy) {
      const grouped = groupShortUidsByFolder(longUids)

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
      return
    }

    const longUidSet = new Set(longUids)
    const queryKey = getMailMessagesQueryKey(queryParams.value)
    const snapshot = queryKey ? snapshotMailMessagesCache(queryClient, queryKey) : null
    const fromFolders = Object.keys(groupShortUidsByFolder(longUids))
    const rawMessages = collectRawMessagesForTransfer(
      queryClient,
      accountId,
      longUids,
      fromFolders,
      baseMessages.value,
    )
    const destinationSnapshots = optimisticallyAddMessagesToDestinationFolderCache(
      queryClient,
      accountId,
      toFolder,
      rawMessages,
    )

    if (queryKey) {
      removeMessagesFromMailMessagesCache(queryClient, queryKey, longUidSet, accountId)
    }

    try {
      const grouped = groupShortUidsByFolder(longUids)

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

      applyFolderTransferCountsDelta(longUids, toFolder, baseMessages.value)
      clearChecked()
      await invalidateMailMessagesAfterFolderTransfer(
        queryClient,
        accountId,
        toFolder,
        fromFolders,
      )
    } catch {
      if (queryKey && snapshot) {
        restoreMailMessagesCache(queryClient, queryKey, snapshot)
      }

      restoreOptimisticMoveDestinationCache(queryClient, destinationSnapshots)
    }
  }

  const { onMessagePointerDown, isFolderDropHover, cancelMessageDrag } = useMailMessageDrag(
    (messageUid) => {
      if (disableMoveMessages.value) {
        return []
      }

      const uids = checkedUids.value.has(messageUid) ? checkedUids.value : new Set([messageUid])
      return getThreadCheckedUids(baseMessages.value, uids)
    },
    transferMessagesToFolder,
  )

  watch([currentAccountId, () => routeState.value.folderFullName], cancelMessageDrag)

  function navigateToMessage(longUid: string): void {
    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== listSettings.value.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== listSettings.value.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page: routeState.value.page,
        search: routeState.value.search,
        uid: longUid,
      }),
    )
  }

  if (!isNewTabAppEntry()) {
    onScopeDispose(onMessageRemovedInPopup((longUid) => {
      if (routeState.value.uid === longUid) {
        navigateToMessage('')
      }
    }))
  }

  function navigateToPage(page: number): void {
    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== listSettings.value.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== listSettings.value.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page,
        search: routeState.value.search,
        uid: routeState.value.uid,
      }),
    )
  }

  function onMessageClick(message: MailMessageListItemView, index: number, event: MouseEvent): void {
    handleRowClick(message.longUid, index, event)

    if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
      navigateToMessage(message.longUid)
    }
  }

  function onMessageDblClick(message: MailMessageListItemView): void {
    if (currentFolder.value?.isNotesStorage && !isSeparatedLayout.value) {
      return
    }

    if (shouldOpenDraftInCompose(currentFolder.value)) {
      const account = currentAccount.value

      if (!account) {
        return
      }

      void navigateToComposeDraft(
        router,
        account.AccountID,
        account.Email,
        message.folder,
        message.longUid,
      )
      return
    }

    if (isSeparatedLayout.value) {
      separatedMessageOpened.value = true
      return
    }

    openMessageInNewTab({
      accountId: message.accountId,
      accountEmail: message.accountEmail,
      folder: message.folder,
      longUid: message.longUid,
      useUnifiedInboxFolder: isUnifiedFolder.value,
    })
  }

  function onCheckboxClick(message: MailMessageListItemView, event: MouseEvent): void {
    event.stopPropagation()
    toggleChecked(message.longUid)
  }

  function onFlagClick(message: MailMessageListItemView, event: MouseEvent): void {
    event.stopPropagation()

    const accountId = currentAccountId.value
    const queryKey = getMailMessagesQueryKey(queryParams.value)

    if (accountId == null || !queryKey) {
      return
    }

    const nextFlagged = !message.flagged
    const requestId = ++flagClickRequestId
    const longUidSet = new Set([message.longUid])
    const folders = [message.folder, routeState.value.folderFullName]
    const viewingStarred = isStarredFolder.value
    const messageFolder = folderTree.value?.namedCollection[message.folder]
    const adjustStarredCount =
      !viewingStarred &&
      routeState.value.search.trim() === '' &&
      message.accountId === accountId &&
      messageFolder?.type === FolderType.Inbox

    const applyFlaggedState = (): void => {
      const keys = collectMailMessagesQueryKeys(queryClient, accountId, folders, queryKey)

      for (const key of keys) {
        const isFlaggedList = key[2].Filters === FolderFilter.Flagged

        if (isFlaggedList && !viewingStarred) {
          continue
        }

        setMessagesFlaggedInMailMessagesCache(
          queryClient,
          key,
          longUidSet,
          nextFlagged,
          accountId,
          { removeWhenUnflagged: viewingStarred && isFlaggedList },
        )
      }

      if (!viewingStarred) {
        discardInactiveFlaggedMailMessageLists(queryClient, accountId, message.folder)
      }
    }

    const snapshots = new Map(
      collectMailMessagesQueryKeys(queryClient, accountId, folders, queryKey).map((key) => [
        key,
        snapshotMailMessagesCache(queryClient, key),
      ]),
    )

    applyFlaggedState()

    if (adjustStarredCount) {
      adjustStarredMessageCount(accountId, nextFlagged ? 1 : -1)
    }

    void setFlaggedMutation
      .mutateAsync({
        AccountID: accountId,
        Folder: message.folder,
        Uids: [message.uid],
        SetAction: nextFlagged,
      })
      .then(async () => {
        await whenMailMessageListFetchesSettle(queryClient, accountId, folders)

        if (requestId !== flagClickRequestId) {
          return
        }

        applyFlaggedState()
      })
      .catch(() => {
        for (const [key, snapshot] of snapshots) {
          restoreMailMessagesCache(queryClient, key, snapshot)
        }

        if (adjustStarredCount) {
          adjustStarredMessageCount(accountId, nextFlagged ? -1 : 1)
        }
      })
  }

  function onThreadPinClick(message: MailMessageListItemView, event: MouseEvent): void {
    event.stopPropagation()
    toggleThread(message)
  }

  function onLoadMoreThreadClick(message: MailMessageListItemView, event: MouseEvent): void {
    event.stopPropagation()

    const parentUid = message.threadParentUid || message.longUid

    threadCountForLoadByUid.value = {
      ...threadCountForLoadByUid.value,
      [parentUid]: (threadCountForLoadByUid.value[parentUid] ?? 5) + 5,
    }

    threadNextLoadingLinkHiddenByUid.value = new Set([
      ...threadNextLoadingLinkHiddenByUid.value,
      parentUid,
    ])

    const parent =
      baseMessages.value.find((entry) => entry.longUid === parentUid) ?? message

    loadMoreThreadMessages(parent)
  }

  function onRetryClick(): void {
    void retryListLoad(() => messagesQuery.refetch())
  }

  function onClearFilterClick(): void {
    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        search: routeState.value.search,
      }),
    )
  }

  async function uploadEmlFile(file: File): Promise<void> {
    const accountId = currentAccountId.value
    const folder = routeState.value.folderFullName

    if (accountId == null || folder === '') {
      return
    }

    if (!file.type.startsWith('message/') && !file.name.toLowerCase().endsWith('.eml')) {
      showError(t('MAILWEBCLIENT/ERROR_FILE_NOT_EML'))
      return
    }

    const response = await getAjax().upload({
      module: 'Mail',
      method: 'UploadMessage',
      file,
      parameters: {
        AccountID: accountId,
        Folder: folder,
      },
    })

    if (isFailedApiResult(response.Result)) {
      if (shouldDisplayApiError(response.ErrorCode)) {
        showErrorByCode(response)
      }

      throw new Error('Mail API request failed')
    }
    void queryClient.invalidateQueries({ queryKey: ['Mail', 'GetMessages'] })
    void queryClient.invalidateQueries({ queryKey: ['Mail', 'GetUnifiedMailboxMessages'] })
    void queryClient.invalidateQueries({ queryKey: ['Mail', 'GetFolders'] })
  }

  function onDragEnter(): void {
    isDragActive.value = true
  }

  function onDragLeave(): void {
    isDragActive.value = false
  }

  async function onFileDrop(files: FileList | File[]): Promise<void> {
    isDragActive.value = false
    const list = Array.from(files)

    for (const file of list) {
      await uploadEmlFile(file)
    }
  }

  const isNotesFolderCurrent = computed(
    () =>
      settingsStore.mailNotesModuleSettings.isAvailable &&
      (currentFolder.value?.isNotesStorage === true ||
        isNotesFolderRoute(routeState.value.folderFullName)),
  )

  return {
    messages,
    baseMessages,
    folderTree,
    routeState,
    listSettings,
    separatedMessageOpened,
    closeSeparatedMessage,
    folderFullName: computed(() => routeState.value.folderFullName),
    isNotesFolderCurrent,
    folderType: computed(() => currentFolder.value?.type ?? FolderType.User),
    useThreading,
    isDragActive,
    showUploaderMask,
    checkAll,
    checkAllIncomplete,
    isLoading: isListLoading,
    isFetching: computed(() => messagesQuery.isFetching.value),
    isSearch,
    isUnseenFilter,
    isEmptyList,
    visibleInfoLoading,
    visibleInfoSearchLoading,
    visibleInfoMessageListEmpty,
    visibleInfoStarredFolderEmpty,
    visibleInfoSearchEmpty,
    visibleInfoMessageListError,
    visibleInfoSearchError,
    visibleInfoUnseenFilterList,
    visibleInfoUnseenFilterEmpty,
    totalCount,
    currentPage,
    mailsPerPage,
    getMessageSubjectForDisplay,
    importanceHigh: Importance.High,
    onMessageClick,
    onMessageDblClick,
    onCheckboxClick,
    onFlagClick,
    onThreadPinClick,
    onLoadMoreThreadClick,
    onRetryClick,
    onClearFilterClick,
    onDragEnter,
    onDragLeave,
    onFileDrop,
    disableMoveMessages,
    onMessagePointerDown,
    isFolderDropHover,
    navigateToPage,
    clearChecked,
    queryParams,
    ...search,
    ...toolbar,
  }
}
