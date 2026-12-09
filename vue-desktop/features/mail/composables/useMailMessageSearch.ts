import { computed, ref, watch, type ComputedRef } from 'vue'
import { useRouter } from 'vue-router'

import { t } from '@/commons/i18n/i18n'
import type { MailMessageListSettings, MailModuleSettings } from '@/commons/store'

import { FolderFilter, FolderType, UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { SearchFoldersMode } from '../config/searchFoldersMode'
import { StarredMessagesSource } from '../config/starredMessagesSource'
import { getAccountHash } from '../utils/accountHash'
import { buildMailboxPath } from '../utils/mailFolderLinks'
import {
  buildAdvancedSearchString,
  formatSearchDateForDisplay,
  manualChangeSearchString,
  parseSearchFoldersMode,
} from '../utils/mailSearchDate'
import type { useMailFolders } from './useMailFolders'

interface MailMessageSearchDeps {
  routeState: ReturnType<typeof useMailFolders>['routeState']
  folderTree: ReturnType<typeof useMailFolders>['folderTree']
  currentAccount: ReturnType<typeof import('./useMailCurrentAccountId').useMailCurrentAccountId>['currentAccount']
  listSettings: ComputedRef<MailMessageListSettings>
  moduleSettings: ComputedRef<MailModuleSettings>
  isSearch: { value: boolean }
  isUnseenFilter: { value: boolean }
  isListLoading: { value: boolean }
  isEmptyList: { value: boolean }
}

export function useMailMessageSearch(deps: MailMessageSearchDeps) {
  const router = useRouter()

  const isFocused = ref(false)
  const isAdvancedSearch = ref(false)
  const searchInput = ref('')
  const searchInputFrom = ref('')
  const searchInputTo = ref('')
  const searchInputSubject = ref('')
  const searchInputText = ref('')
  const searchAttachmentsCheckbox = ref(false)
  const searchAttachments = ref('')
  const searchDateStart = ref('')
  const searchDateEnd = ref('')
  const selectedSearchFoldersMode = ref('')

  const searchHighlightedInputFormatted = computed(() =>
    formatSearchDateForDisplay(searchInput.value, deps.listSettings.value.userDateFormat),
  )

  const isStarredFolder = computed(() => deps.routeState.value.filters === FolderFilter.Flagged)

  const isStarredInAllFolders = computed(
    () =>
      isStarredFolder.value &&
      deps.moduleSettings.value.allowChangeStarredMessagesSource &&
      deps.moduleSettings.value.starredMessagesSource === StarredMessagesSource.AllFolders,
  )

  const searchFoldersMode = computed(() => parseSearchFoldersMode(deps.routeState.value.search))

  const isSearchMultiFolders = computed(
    () =>
      searchFoldersMode.value === SearchFoldersMode.Sub ||
      searchFoldersMode.value === SearchFoldersMode.All,
  )

  const isUnifiedFolderCurrent = computed(
    () => deps.routeState.value.folderFullName === UNIFIED_INBOX_FULL_NAME,
  )

  const allowAdvancedSearch = computed(
    () => deps.routeState.value.folderFullName !== 'Notes',
  )

  const allowClearSearch = computed(() => {
    if (
      searchFoldersMode.value === SearchFoldersMode.All &&
      deps.routeState.value.search.trim() === 'folders:all' &&
      isStarredFolder.value
    ) {
      return false
    }

    return true
  })

  const currentFolderDisplayName = computed(() => {
    if (isUnifiedFolderCurrent.value) {
      return t('MAILWEBCLIENT/LABEL_FOLDER_ALL_INBOXES')
    }

    const folder = deps.folderTree.value?.namedCollection[deps.routeState.value.folderFullName]

    return folder?.name ?? deps.routeState.value.folderFullName
  })

  const searchDescriptionSearch = computed(() => {
    const rawSearch = deps.routeState.value.search

    if (isStarredInAllFolders.value) {
      return rawSearch.replace(/\s*folders:all\s*/g, ' ').trim()
    }

    return rawSearch
  })

  const searchText = computed(() => {
    const textOptions = {
      SEARCH: searchDescriptionSearch.value,
      FOLDER: currentFolderDisplayName.value,
    }

    if (searchFoldersMode.value === SearchFoldersMode.Sub) {
      if (isUnifiedFolderCurrent.value) {
        return t('MAILWEBCLIENT/INFO_SEARCH_UNIFIED_SUBFOLDERS_RESULT', textOptions)
      }

      if (deps.routeState.value.search.trim() === 'folders:sub') {
        return t('MAILWEBCLIENT/INFO_MESSAGES_FROM_SUBFOLDERS', textOptions)
      }

      return t('MAILWEBCLIENT/INFO_SEARCH_SUBFOLDERS_RESULT', textOptions)
    }

    if (searchFoldersMode.value === SearchFoldersMode.All) {
      if (isUnifiedFolderCurrent.value) {
        return t('MAILWEBCLIENT/INFO_SEARCH_UNIFIED_ALL_FOLDERS_RESULT', textOptions)
      }

      if (deps.routeState.value.search.trim() === 'folders:all') {
        return t('MAILWEBCLIENT/INFO_MESSAGES_FROM_ALL_FOLDERS', textOptions)
      }

      return t('MAILWEBCLIENT/INFO_SEARCH_ALL_FOLDERS_RESULT', textOptions)
    }

    return t('MAILWEBCLIENT/INFO_SEARCH_RESULT', textOptions)
  })

  const visibleInfoSearchList = computed(
    () =>
      deps.isSearch.value &&
      !deps.isUnseenFilter.value &&
      !deps.isListLoading.value &&
      !deps.isEmptyList.value,
  )

  const unseenFilterText = computed(() => {
    const textOptions = {
      SEARCH: searchDescriptionSearch.value,
      FOLDER: currentFolderDisplayName.value,
    }

    if (deps.routeState.value.search === '') {
      return t('MAILWEBCLIENT/INFO_UNREAD_MESSAGES', textOptions)
    }

    return t('MAILWEBCLIENT/INFO_UNREAD_MESSAGES_SEARCH_RESULT', textOptions)
  })

  const unseenFilterEmptyText = computed(() => {
    if (deps.routeState.value.search === '') {
      return t('MAILWEBCLIENT/INFO_NO_UNREAD_MESSAGES')
    }

    return t('MAILWEBCLIENT/INFO_NO_UNREAD_MESSAGES_FOUND')
  })

  const selectedSearchFoldersModeText = computed(() => {
    if (selectedSearchFoldersMode.value === SearchFoldersMode.Sub) {
      return t('MAILWEBCLIENT/LABEL_SEARCH_CURRENT_FOLDER_AND_SUBFOLDERS')
    }

    if (selectedSearchFoldersMode.value === SearchFoldersMode.All) {
      return t('MAILWEBCLIENT/LABEL_SEARCH_ALL_FOLDERS')
    }

    return t('MAILWEBCLIENT/LABEL_SEARCH_CURRENT_FOLDER')
  })

  watch(
    () => deps.routeState.value.search,
    (search) => {
      let nextSearch = search

      if (isStarredInAllFolders.value) {
        nextSearch = search.replace(/\s*folders:all\s*/g, ' ').trim()
      }

      searchInput.value = nextSearch
      selectedSearchFoldersMode.value = parseSearchFoldersMode(search)
    },
    { immediate: true },
  )

  function clearAdvancedSearch(): void {
    searchInputFrom.value = ''
    searchInputTo.value = ''
    searchInputSubject.value = ''
    searchInputText.value = ''
    isAdvancedSearch.value = false
    searchAttachmentsCheckbox.value = false
    searchAttachments.value = ''
    searchDateStart.value = ''
    searchDateEnd.value = ''
  }

  function navigateWithSearch(search: string, page = 1, uid = ''): void {
    const account = deps.currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, deps.routeState.value.folderFullName, {
        filters: deps.routeState.value.filters,
        sortBy:
          deps.routeState.value.sortBy !== deps.listSettings.value.defaultSortBy
            ? deps.routeState.value.sortBy
            : undefined,
        sortOrder:
          deps.routeState.value.sortOrder !== deps.listSettings.value.defaultSortOrder
            ? deps.routeState.value.sortOrder
            : undefined,
        page,
        search,
        uid,
      }),
    )
  }

  function onSearchClick(): void {
    let nextSearch = searchHighlightedInputFormatted.value

    if (allowAdvancedSearch.value && isAdvancedSearch.value) {
      nextSearch = buildAdvancedSearchString({
        from: searchInputFrom.value,
        to: searchInputTo.value,
        subject: searchInputSubject.value,
        text: searchInputText.value,
        hasAttachments: searchAttachmentsCheckbox.value,
        dateStart: searchDateStart.value,
        dateEnd: searchDateEnd.value,
        foldersMode: selectedSearchFoldersMode.value,
        dateFormat: deps.listSettings.value.userDateFormat,
      })
      isAdvancedSearch.value = false
    } else {
      nextSearch = manualChangeSearchString(nextSearch, deps.listSettings.value.userDateFormat)
    }

    if (isStarredInAllFolders.value) {
      nextSearch = `${nextSearch} folders:all`.trim()
    }

    navigateWithSearch(nextSearch)
  }

  function onClearSearchClick(): void {
    clearAdvancedSearch()
    navigateWithSearch('', 1, deps.routeState.value.uid)
  }

  function onStopSearchClick(): void {
    onClearSearchClick()
  }

  function onAdvancedSearchClick(): void {
    isAdvancedSearch.value = !isAdvancedSearch.value
  }

  function selectFolderSearch(mode: string): void {
    selectedSearchFoldersMode.value = mode
  }

  function onSearchInputUpdate(value: string): void {
    searchInput.value = value
  }

  return {
    isFocused,
    isAdvancedSearch,
    searchInput,
    searchHighlightedInputFormatted,
    searchInputFrom,
    searchInputTo,
    searchInputSubject,
    searchInputText,
    searchAttachmentsCheckbox,
    searchAttachments,
    searchDateStart,
    searchDateEnd,
    selectedSearchFoldersMode,
    selectedSearchFoldersModeText,
    searchFoldersMode,
    isSearchMultiFolders,
    isUnifiedFolderCurrent,
    allowAdvancedSearch,
    allowClearSearch,
    searchText,
    unseenFilterText,
    unseenFilterEmptyText,
    visibleInfoSearchList,
    isStarredFolder,
    onSearchClick,
    onClearSearchClick,
    onStopSearchClick,
    onAdvancedSearchClick,
    selectFolderSearch,
    onSearchInputUpdate,
    clearAdvancedSearch,
  }
}
