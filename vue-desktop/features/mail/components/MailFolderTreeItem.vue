<script setup lang="ts">
import { computed, inject } from 'vue'

import type { MailModuleSettings } from '@/commons/store'
import {
  mailMessageListKey,
  type MailMessageListContext,
} from '../composables/useMailMessageListContext'
import { useMailCurrentAccountId } from '../composables/useMailCurrentAccountId'
import { getAccountHash } from '../utils/accountHash'
import { useMailFolderReceivedAnim } from '../composables/useMailFolderReceivedAnim'
import { FolderType } from '../config/folderTypes'
import type { MailFolder } from '../utils/mailFolder'
import { buildFolderRoutingHash } from '../utils/mailFolderLinks'
import { shouldOpenFolderLinkInNewTab } from '../utils/mailFolderNavigation'
import {
  canFolderAcceptMessageDrop,
  canFolderBeSelected,
  canFolderExpand,
  getFolderDisplayName,
  getFolderIconClass,
  getFolderItemCssClass,
  getFolderStorageKey,
  getUnseenCountToShow,
  isFolderVisible,
  shouldShowTotalCount,
  shouldShowUnseenCount,
} from '../utils/mailFolderDisplay'

import MailFolderTreeItem from './MailFolderTreeItem.vue'

const props = defineProps<{
  folder: MailFolder
  settings: MailModuleSettings
  selectedFolderKey: string
  expandedFolderFullNames: Set<string>
}>()

const emit = defineEmits<{
  select: [folderKey: string]
  'toggle-expand': [folderKey: string]
  'unseen-click': [folderKey: string, event: MouseEvent]
}>()

const mailContext = inject(mailMessageListKey, null) as MailMessageListContext | null
const { currentAccount } = useMailCurrentAccountId()
const { isFolderReceivedAnim } = useMailFolderReceivedAnim()

const visible = computed(() => isFolderVisible(props.folder))
const storageKey = computed(() => getFolderStorageKey(props.folder))
const expanded = computed(() => props.expandedFolderFullNames.has(props.folder.fullName))
const selectable = computed(() => canFolderBeSelected(props.folder))
const accordion = computed(() => canFolderExpand(props.folder))
const unseenToShow = computed(() => getUnseenCountToShow(props.folder, expanded.value))
const acceptMessageDrop = computed(() =>
  canFolderAcceptMessageDrop(props.folder, props.selectedFolderKey),
)
const showReceivedAnim = computed(() => isFolderReceivedAnim(storageKey.value))
const folderTypeAttr = computed(() => {
  switch (props.folder.type) {
    case FolderType.Inbox:
      return 'inbox'
    case FolderType.Sent:
      return 'sent'
    case FolderType.Drafts:
      return 'drafts'
    case FolderType.Spam:
      return 'spam'
    case FolderType.Trash:
      return 'trash'
    case FolderType.Starred:
      return 'starred'
    default:
      return 'user'
  }
})
const isDropHover = computed(() => mailContext?.isFolderDropHover(props.folder.fullName) ?? false)

const routingHash = computed(() => {
  const account = currentAccount.value

  if (!account) {
    return '#'
  }

  return buildFolderRoutingHash(
    getAccountHash(account.AccountID, account.Email),
    props.folder,
    props.settings,
  )
})

const itemClass = computed(() =>
  getFolderItemCssClass(props.folder, {
    selected: props.selectedFolderKey === storageKey.value,
    expanded: expanded.value,
    selectable: selectable.value,
    accordion: accordion.value,
  }),
)

const titleClass = computed(() => ({
  recivedAnim: showReceivedAnim.value,
  droppableHover: isDropHover.value,
}))

const showTotalCount = computed(() => shouldShowTotalCount(props.folder, props.settings))
const showUnseenCount = computed(() => shouldShowUnseenCount(props.folder, unseenToShow.value))

const visibleChildren = computed(() =>
  props.folder.children.filter((child) => isFolderVisible(child)),
)

function onSelect(event: MouseEvent): void {
  if (!selectable.value) {
    return
  }

  if (shouldOpenFolderLinkInNewTab(event)) {
    return
  }

  event.preventDefault()
  emit('select', storageKey.value)
}

function onToggleExpand(event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  emit('toggle-expand', storageKey.value)
}

function onUnseenClick(event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  emit('unseen-click', storageKey.value, event)
}

</script>

<template>
  <div v-if="visible" :class="['item', itemClass]">
    <a
      v-if="selectable"
      class="title"
      :data-test-id="'mail-folder'"
      :data-folder-type="folderTypeAttr"
      :class="titleClass"
      :href="routingHash"
      @click="onSelect"
      :data-mail-drop-folder="acceptMessageDrop ? folder.fullName : undefined"
    >
      <span v-if="showTotalCount" class="count total">{{ folder.messageCount }}</span>
      <span
        v-if="showUnseenCount"
        v-tooltip="'MAILWEBCLIENT/ACTION_SHOW_UNREAD_MESSAGES'"
        class="count unseen"
        data-test-id="mail-folder-unseen-count"
        @click="onUnseenClick"
      >
        {{ unseenToShow }}
      </span>
      <span class="name">
        <span class="icon" :class="getFolderIconClass(folder)"></span>
        <span class="text animGoal">{{ getFolderDisplayName(folder) }}</span>
        <span
          v-if="accordion"
          class="collapse_handler"
          :class="{ expanded, collapsed: !expanded }"
          @click="onToggleExpand"
        ></span>
      </span>
    </a>
    <span v-else class="title">
      <span v-if="showTotalCount" class="count total">{{ folder.messageCount }}</span>
      <span
        v-if="showUnseenCount"
        v-tooltip="'MAILWEBCLIENT/ACTION_SHOW_UNREAD_MESSAGES'"
        class="count unseen"
        data-test-id="mail-folder-unseen-count"
        @click="onUnseenClick"
      >
        {{ unseenToShow }}
      </span>
      <span class="name">
        <span class="icon" :class="getFolderIconClass(folder)"></span>
        <span class="text animGoal">{{ getFolderDisplayName(folder) }}</span>
        <span
          v-if="accordion"
          class="collapse_handler"
          :class="{ expanded, collapsed: !expanded }"
          @click="onToggleExpand"
        ></span>
      </span>
    </span>

    <template v-if="folder.type === FolderType.Inbox">
      <slot name="under-inbox" />
    </template>

    <div v-if="!folder.isNamespace" class="children">
      <MailFolderTreeItem
        v-for="child in visibleChildren"
        :key="getFolderStorageKey(child)"
        :folder="child"
        :settings="settings"
        :selected-folder-key="selectedFolderKey"
        :expanded-folder-full-names="expandedFolderFullNames"
        @select="emit('select', $event)"
        @toggle-expand="emit('toggle-expand', $event)"
        @unseen-click="(folderKey, event) => emit('unseen-click', folderKey, event)"
      >
        <template #under-inbox>
          <slot name="under-inbox" />
        </template>
      </MailFolderTreeItem>
    </div>

    <template v-if="folder.isNamespace">
      <MailFolderTreeItem
        v-for="child in visibleChildren"
        :key="getFolderStorageKey(child)"
        :folder="child"
        :settings="settings"
        :selected-folder-key="selectedFolderKey"
        :expanded-folder-full-names="expandedFolderFullNames"
        @select="emit('select', $event)"
        @toggle-expand="emit('toggle-expand', $event)"
        @unseen-click="(folderKey, event) => emit('unseen-click', folderKey, event)"
      >
        <template #under-inbox>
          <slot name="under-inbox" />
        </template>
      </MailFolderTreeItem>
    </template>
  </div>
</template>
