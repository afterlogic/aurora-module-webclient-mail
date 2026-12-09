<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import AppPageSwitcher from '@/commons/components/AppPageSwitcher.vue'
import AppScrollArea from '@/commons/components/AppScrollArea.vue'
import { t } from '@/commons/i18n/i18n'
import MailNotesListItem from '@/features/mail-notes/components/MailNotesListItem.vue'

import { useMailMessageListContext } from '../composables/useMailMessageListContext'
import MailMessageListItem from './MailMessageListItem.vue'
import MailMessageSearch from './MailMessageSearch.vue'

const {
  messages,
  folderFullName,
  isNotesFolderCurrent,
  useThreading,
  isDragActive,
  showUploaderMask,
  checkAll,
  checkAllIncomplete,
  visibleInfoLoading,
  visibleInfoSearchLoading,
  visibleInfoSearchList,
  visibleInfoMessageListEmpty,
  visibleInfoStarredFolderEmpty,
  visibleInfoSearchEmpty,
  visibleInfoMessageListError,
  visibleInfoSearchError,
  visibleInfoUnseenFilterList,
  visibleInfoUnseenFilterEmpty,
  allowClearSearch,
  searchText,
  unseenFilterText,
  unseenFilterEmptyText,
  totalCount,
  currentPage,
  mailsPerPage,
  importanceHigh,
  getMessageSubjectForDisplay,
  onMessageClick,
  onMessageDblClick,
  onCheckboxClick,
  onFlagClick,
  onThreadPinClick,
  onLoadMoreThreadClick,
  onRetryClick,
  onClearFilterClick,
  onClearSearchClick,
  onStopSearchClick,
  onDragEnter,
  onDragLeave,
  onFileDrop,
  navigateToPage,
} = useMailMessageListContext()

const listRoot = ref<HTMLElement | null>(null)
const scrollAreaRef = ref<InstanceType<typeof AppScrollArea> | null>(null)

const showPagination = computed(() => {
  const perPage = mailsPerPage.value

  if (perPage <= 0) {
    return false
  }

  const pagesCount = Math.ceil(totalCount.value / perPage)

  return pagesCount > 1
})

watch(
  () => folderFullName.value,
  () => {
    scrollAreaRef.value?.scrollToTop()
  },
)

watch(currentPage, () => {
  scrollAreaRef.value?.scrollToTop()
})

function onDragOver(event: DragEvent): void {
  if (!showUploaderMask.value || !event.dataTransfer?.types.includes('Files')) {
    return
  }

  event.preventDefault()
  onDragEnter()
}

function onListDragLeave(event: DragEvent): void {
  if (!(event.relatedTarget instanceof Node) || !listRoot.value?.contains(event.relatedTarget)) {
    onDragLeave()
  }
}

function onDrop(event: DragEvent): void {
  onDragLeave()
  const files = event.dataTransfer?.files

  if (!files?.length) {
    return
  }

  event.preventDefault()

  if (showUploaderMask.value) {
    void onFileDrop(files).catch(onDragLeave)
  }
}
</script>

<template>
  <div class="panel_top">
    <span
      class="custom_checkbox"
      data-test-id="mail-select-all"
      :class="{ checked: checkAll, incomplete: checkAllIncomplete }"
      @click="checkAll = !checkAll"
    >
      <span class="icon"></span>
    </span>
    <MailMessageSearch />
  </div>

  <AppScrollArea ref="scrollAreaRef" scroll-class="unselectable" inner-class="message_list_scroll">
    <div
      ref="listRoot"
      class="items_list message_list"
      data-test-id="mail-message-list"
      :class="folderFullName"
      @dragenter="onDragOver"
      @dragleave="onListDragLeave"
      @dragover="onDragOver"
      @drop="onDrop"
    >
      <span>
        <span
          v-if="visibleInfoSearchLoading && !visibleInfoUnseenFilterList"
          class="list_notification"
        >
          <span
            v-if="allowClearSearch"
            class="link"
            @click="onStopSearchClick"
          >
            {{ t('MAILWEBCLIENT/ACTION_STOP_SEARCH') }}
          </span>
          <span class="description" v-html="searchText"></span>
        </span>

        <span v-if="visibleInfoSearchList" class="list_notification search_results">
          <span
            v-if="allowClearSearch"
            class="link"
            @click="onClearSearchClick"
          >
            {{ t('COREWEBCLIENT/ACTION_CLEAR_SEARCH') }}
          </span>
          <span class="description" v-html="searchText"></span>
        </span>

        <span v-if="visibleInfoSearchEmpty" class="list_notification">
          <span
            v-if="allowClearSearch"
            class="link"
            @click="onClearSearchClick"
          >
            {{ t('COREWEBCLIENT/ACTION_CLEAR_SEARCH') }}
          </span>
          <span class="description">{{ t('MAILWEBCLIENT/INFO_SEARCH_EMPTY') }}</span>
        </span>

        <span v-if="visibleInfoSearchError" class="list_notification">
          <span class="link" @click="onRetryClick">{{ t('MAILWEBCLIENT/ACTION_RETRY') }}</span>
          <span class="link" @click="onClearSearchClick">
            {{ t('MAILWEBCLIENT/ACTION_SWITCH_TO_MESSAGE_LIST') }}
          </span>
          <span class="description">{{ t('MAILWEBCLIENT/INFO_SEARCH_ERROR') }}</span>
        </span>

        <span v-if="visibleInfoUnseenFilterList" class="list_notification" data-test-id="mail-filter-banner">
          <span class="link" data-test-id="mail-filter-clear" @click="onClearFilterClick">
            {{ t('MAILWEBCLIENT/ACTION_CLEAR_FILTER') }}
          </span>
          <span class="description" v-html="unseenFilterText"></span>
        </span>

        <span v-if="visibleInfoUnseenFilterEmpty" class="list_notification" data-test-id="mail-filter-banner">
          <span class="link" data-test-id="mail-filter-clear" @click="onClearFilterClick">
            {{ t('MAILWEBCLIENT/ACTION_CLEAR_FILTER') }}
          </span>
          <span class="description">{{ unseenFilterEmptyText }}</span>
        </span>

        <span v-if="visibleInfoMessageListEmpty" class="list_notification" data-test-id="mail-empty-folder">
          <span class="description">{{ t('MAILWEBCLIENT/INFO_MESSAGE_LIST_EMPTY') }}</span>
        </span>

        <span v-if="visibleInfoStarredFolderEmpty" class="list_notification">
          <span class="description">{{ t('MAILWEBCLIENT/INFO_STARRED_FOLDER_EMPTY') }}</span>
        </span>

        <span v-if="visibleInfoMessageListError" class="list_notification">
          <span class="link" @click="onRetryClick">{{ t('MAILWEBCLIENT/ACTION_RETRY') }}</span>
          <span class="description">{{ t('MAILWEBCLIENT/INFO_MESSAGE_LIST_ERROR') }}</span>
        </span>
      </span>

      <div
        class="items_sub_list message_sub_list"
        :class="{ not_use_threads: !useThreading, use_threads: useThreading }"
      >
        <MailNotesListItem
          v-if="isNotesFolderCurrent"
          v-for="(message, index) in messages"
          :key="message.longUid"
          :message="message"
          :get-subject-for-display="getMessageSubjectForDisplay"
          @click="onMessageClick(message, index, $event)"
          @dblclick="onMessageDblClick(message)"
          @checkbox-click="onCheckboxClick(message, $event)"
        />
        <MailMessageListItem
          v-else
          v-for="(message, index) in messages"
          :key="message.longUid"
          :message="message"
          :importance-high="importanceHigh"
          :get-subject-for-display="getMessageSubjectForDisplay"
          @click="onMessageClick(message, index, $event)"
          @dblclick="onMessageDblClick(message)"
          @checkbox-click="onCheckboxClick(message, $event)"
          @flag-click="onFlagClick(message, $event)"
          @thread-click="onThreadPinClick(message, $event)"
          @load-more-click="onLoadMoreThreadClick(message, $event)"
        />
      </div>

      <span v-if="visibleInfoLoading" class="list_notification" data-test-id="mail-list-loading">
        <span class="description">{{ t('MAILWEBCLIENT/INFO_LOADING_MESSAGE_LIST') }}</span>
      </span>

      <span v-if="visibleInfoSearchLoading" class="list_notification">
        <span class="description">{{ t('MAILWEBCLIENT/INFO_SEARCHING_FOR_MESSAGES') }}</span>
      </span>

      <div
        v-if="showUploaderMask"
        class="uploader_mask"
        :class="{ active: isDragActive }"
      >
        <div class="inner"></div>
      </div>
    </div>
  </AppScrollArea>

  <div v-if="showPagination" class="panel_bottom unselectable">
    <AppPageSwitcher
      :current-page="currentPage"
      :total-count="totalCount"
      :per-page="mailsPerPage"
      @page-change="(page) => navigateToPage(page)"
    />
  </div>
</template>

<style scoped>
.uploader_mask {
  pointer-events: none;
}
</style>
