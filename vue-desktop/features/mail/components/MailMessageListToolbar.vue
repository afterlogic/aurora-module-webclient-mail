<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { SortOrder } from '../config/messageTypes'
import { useMailMessageListContext } from '../composables/useMailMessageListContext'
import MailMoveToFolderItem from './MailMoveToFolderItem.vue'

const props = defineProps<{
  onResizeDblClick?: () => void
}>()

const {
  folderTree,
  routeState,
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
  selectedCount,
  sortBy,
  sortOrder,
  isSearchMultiFolders,
  isEmptyList,
  onCheckMail,
  onMarkAsRead,
  onMarkAsUnread,
  onMarkAllRead,
  onDelete,
  onMoveToFolder,
  onCopyToFolder,
  onSpam,
  onNotSpam,
  onEmptyTrash,
  onEmptySpam,
  onSort,
} = useMailMessageListContext()

const settingsStore = useSettingsStore()

const markMenuOpen = ref(false)
const moveMenuOpen = ref(false)
const sortMenuOpen = ref(false)
const markRootRef = ref<HTMLElement | null>(null)
const moveRootRef = ref<HTMLElement | null>(null)
const sortRootRef = ref<HTMLElement | null>(null)

const sortList = computed(() =>
  settingsStore.mailMessageListSettings.messagesSortByList.map((item) => ({
    sortBy: item.sortBy,
    label: t(`MAILWEBCLIENT/${item.langConst}`),
  })),
)

let documentClickListener: ((event: MouseEvent) => void) | null = null

function detachDocumentClickListener(): void {
  if (documentClickListener) {
    document.removeEventListener('click', documentClickListener)
    documentClickListener = null
  }
}

function closeMenus(): void {
  markMenuOpen.value = false
  moveMenuOpen.value = false
  sortMenuOpen.value = false
  detachDocumentClickListener()
}

function openMenu(menu: 'mark' | 'move' | 'sort'): void {
  const nextMark = menu === 'mark' ? !markMenuOpen.value : false
  const nextMove = menu === 'move' ? !moveMenuOpen.value : false
  const nextSort = menu === 'sort' ? !sortMenuOpen.value : false

  markMenuOpen.value = nextMark
  moveMenuOpen.value = nextMove
  sortMenuOpen.value = nextSort

  if (!nextMark && !nextMove && !nextSort) {
    detachDocumentClickListener()
    return
  }

  window.setTimeout(() => {
    documentClickListener = (event: MouseEvent) => {
      const roots = [markRootRef.value, moveRootRef.value, sortRootRef.value]
      const clickedInside = roots.some((root) => root?.contains(event.target as Node))

      if (!clickedInside) {
        closeMenus()
      }
    }

    document.addEventListener('click', documentClickListener)
  }, 0)
}

function onResizerDblClick(event: MouseEvent): void {
  event.preventDefault()
  window.getSelection()?.removeAllRanges()
  props.onResizeDblClick?.()
}

function handleMoveSelect(folderFullName: string, copy: boolean): void {
  closeMenus()
  if (copy) {
    void onCopyToFolder(folderFullName)
  } else {
    void onMoveToFolder(folderFullName)
  }
}

function handleSortSelect(sortByValue: string): void {
  closeMenus()
  onSort(sortByValue)
}

onUnmounted(() => {
  detachDocumentClickListener()
})
</script>

<template>
  <div class="toolbar">
    <span class="resizer" @dblclick="onResizerDblClick"></span>
    <span class="content">
      <span
        class="item checkstate"
        :class="{ process: checkMailIndicator }"
        v-tooltip="'MAILWEBCLIENT/ACTION_CHECK_MAIL'"
        @click="onCheckMail"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_CHECK_MAIL') }}</span>
      </span>

      <span
        v-if="visibleMarkTool"
        ref="markRootRef"
        class="group mark"
        :class="{ disabled: isMarkDisabled, expand: markMenuOpen }"
      >
        <span
          class="item"
          v-tooltip="'MAILWEBCLIENT/ACTION_MARK_AS_READ'"
          @click="!isMarkDisabled && onMarkAsRead()"
        >
          <span class="icon"></span>
          <span class="text">{{ t('MAILWEBCLIENT/ACTION_MARK_AS_READ') }}</span>
        </span>
        <span class="item control" @click.stop="!isMarkDisabled && openMenu('mark')">
          <span class="icon arrow"></span>
          <span class="dropdown">
            <span class="dropdown_helper">
              <span class="dropdown_arrow"><span></span></span>
              <span class="dropdown_content">
                <span
                  v-if="!isSearchMultiFolders"
                  class="item allread"
                  @click="onMarkAllRead"
                >
                  {{ t('MAILWEBCLIENT/ACTION_MARK_ALL_READ') }}
                </span>
                <span class="item unread" @click="onMarkAsUnread">
                  {{ t('MAILWEBCLIENT/ACTION_MARK_AS_UNREAD') }}
                </span>
              </span>
            </span>
          </span>
        </span>
      </span>

      <span
        v-if="visibleMoveTool"
        ref="moveRootRef"
        class="item move"
        data-test-id="mail-action-moveToFolder"
        :class="{ disabled: isMoveDisabled, expand: moveMenuOpen }"
        v-tooltip="'MAILWEBCLIENT/ACTION_MOVE_TO_FOLDER'"
        @click.stop="!isMoveDisabled && openMenu('move')"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_MOVE_TO_FOLDER') }}</span>
        <span class="icon arrow"></span>
        <span class="dropdown">
          <span class="dropdown_helper">
            <span class="dropdown_arrow"><span></span></span>
            <span class="folders dropdown_content">
              <span class="scroll-inner">
                <MailMoveToFolderItem
                  v-for="folder in folderTree?.collection ?? []"
                  :key="folder.fullName"
                  :folder="folder"
                  :current-folder-full-name="routeState.folderFullName"
                  :is-search-multi-folders="isSearchMultiFolders"
                  @select="(folderName: string, copy: boolean) => handleMoveSelect(folderName, copy)"
                />
              </span>
            </span>
          </span>
        </span>
      </span>

      <span
        class="item delete"
        data-test-id="mail-action-delete"
        :class="{ disabled: isDeleteDisabled }"
        v-tooltip="'COREWEBCLIENT/ACTION_DELETE'"
        @click="!isDeleteDisabled && onDelete()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('COREWEBCLIENT/ACTION_DELETE') }}</span>
        <span v-if="selectedCount > 0" class="hint">{{ selectedCount }}</span>
      </span>

      <span
        v-if="isTrashFolder"
        class="item empty_trash"
        data-test-id="mail-empty-folder-button"
        :class="{ disabled: isEmptyList }"
        v-tooltip="'MAILWEBCLIENT/ACTION_EMPTY_TRASH'"
        @click="!isEmptyList && onEmptyTrash()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_EMPTY_TRASH') }}</span>
      </span>

      <span
        v-if="isSpamFolder"
        class="item empty_spam"
        data-test-id="mail-empty-spam-button"
        :class="{ disabled: isEmptyList }"
        v-tooltip="'MAILWEBCLIENT/ACTION_EMPTY_SPAM'"
        @click="!isEmptyList && onEmptySpam()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_EMPTY_SPAM') }}</span>
      </span>

      <span
        v-if="allowedSpamAction"
        class="item spam"
        data-test-id="mail-action-toSpam"
        :class="{ disabled: isSpamDisabled }"
        v-tooltip="'MAILWEBCLIENT/ACTION_MARK_SPAM'"
        @click="!isSpamDisabled && onSpam()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_MARK_SPAM') }}</span>
      </span>

      <span
        v-if="allowedNotSpamAction"
        class="item notspam"
        data-test-id="mail-action-notSpam"
        :class="{ disabled: isSpamDisabled }"
        v-tooltip="'MAILWEBCLIENT/ACTION_MARK_NOT_SPAM'"
        @click="!isSpamDisabled && onNotSpam()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_MARK_NOT_SPAM') }}</span>
      </span>

      <span
        v-if="visibleSortByTool"
        ref="sortRootRef"
        class="item sort"
        :class="{
          sort_asc: sortOrder === SortOrder.Asc,
          sort_desc: sortOrder === SortOrder.Desc,
          expand: sortMenuOpen,
        }"
        v-tooltip="'COREWEBCLIENT/ACTION_SORT_BY'"
        @click.stop="openMenu('sort')"
      >
        <span class="icon"></span>
        <span class="text">{{ t('COREWEBCLIENT/ACTION_SORT_BY') }}</span>
        <span class="dropdown">
          <span class="dropdown_helper">
            <span class="dropdown_arrow"><span></span></span>
            <span class="dropdown_content">
              <span
                v-for="item in sortList"
                :key="item.sortBy"
                class="item"
                :class="{ selected: sortBy === item.sortBy }"
                @click="handleSortSelect(item.sortBy)"
              >
                <span>{{ item.label }}</span>
                <span
                  v-if="sortBy === item.sortBy"
                  class="sort-order-icon"
                  :class="{ 'sort-order-desc-icon': sortOrder === SortOrder.Desc }"
                ></span>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  </div>
</template>
