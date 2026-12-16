<script setup lang="ts">
import { computed, inject } from 'vue'

import { t } from '@/commons/i18n/i18n'

import {
  mailMessageListKey,
  type MailMessageListContext,
} from '../composables/useMailMessageListContext'
import MailMessageCustomLabels from '@/features/mail-custom-labels/components/MailMessageCustomLabels.vue'
import { formatMailMessageDate } from '../utils/formatMailMessageDate'
import { getThreadCountHint } from '../utils/mailMessageThreads'
import type { MailMessageListItemView } from '../utils/mailMessage'

const props = defineProps<{
  message: MailMessageListItemView
  importanceHigh: number
  getSubjectForDisplay: (subject: string) => string
}>()

const mailContext = inject(mailMessageListKey, null) as MailMessageListContext | null
const isDraggable = computed(() => !(mailContext?.disableMoveMessages.value ?? true))

const displayDate = computed(() => formatMailMessageDate(props.message.timeStampInUtc))

const threadCountHint = computed(() =>
  getThreadCountHint(
    props.message.threadUids.length,
    props.message.threadOpened,
    props.message.threadUnreadCount,
  ),
)

const searchFolderTooltip = computed(() => {
  const fullName = props.message.searchFolderFullName
  const displayName = props.message.searchFolderName

  if (!fullName || !displayName || fullName === displayName) {
    return undefined
  }

  return fullName
})

const emit = defineEmits<{
  click: [event: MouseEvent]
  dblclick: [event: MouseEvent]
  'checkbox-click': [event: MouseEvent]
  'flag-click': [event: MouseEvent]
  'thread-click': [event: MouseEvent]
  'load-more-click': [event: MouseEvent]
}>()

function onPointerDown(event: PointerEvent): void {
  if (isDraggable.value) {
    mailContext?.onMessagePointerDown(props.message.longUid, event)
  }
}
</script>

<template>
  <div
    class="item dragHandle"
    data-test-id="mail-message-item"
    :class="{
      unseen: !message.seen,
      selected: message.selected,
      checked: message.checked,
      forwarded: message.forwarded,
      answered: message.answered,
      deleted: message.deleted || message.threadHideAnimation,
      nosubject: message.subject.trim() === '',
      threaded: message.threadPart,
      show: message.threadShowAnimation,
    }"
    @click="emit('click', $event)"
    @dblclick="emit('dblclick', $event)"
    @pointerdown="onPointerDown"
    @dragstart.prevent
  >
    <div class="item_content">
      <span class="controls">
        <span
          class="custom_checkbox"
          data-test-id="mail-message-checkbox"
          :class="{ checked: message.checked }"
          @click="emit('checkbox-click', $event)"
        >
          <span class="icon"></span>
        </span>
        <span class="separator"></span>
        <span
          class="flag"
          data-test-id="mail-message-star"
          :class="{ flagged: message.flagged, partial: message.partialFlagged }"
          @click="emit('flag-click', $event)"
        ></span>
      </span>
      <span class="data">
        <span class="size">{{ message.friendlySize }}</span>
        <span class="date">{{ displayDate }}</span>
        <span
          v-if="message.searchFolderName"
          v-tooltip="searchFolderTooltip"
          class="search_folder_marker"
        >
          {{ message.searchFolderName }}
        </span>
        <span
          v-if="message.showUnifiedMailboxLabel"
          class="unified_marker"
          :style="{ background: message.unifiedMailboxLabelColor }"
        >
          {{ message.unifiedMailboxLabelText }}
        </span>
        <MailMessageCustomLabels :message-long-uid="message.longUid" />
        <span
          v-if="message.hasAttachments"
          class="attachments has_attachments"
          :class="{
            has_ical_attachment: message.hasIcalAttachment,
            has_vcard_attachment: message.hasVcardAttachment,
          }"
        ></span>
        <span class="marker"></span>
        <span class="from fadeout">
          <span>{{ message.fromOrToText }}</span>
        </span>
        <span class="separator"></span>
        <span
          v-if="message.threadUids.length > 0 && !message.threadPart && !message.threadLoading"
          v-tooltip="() => threadCountHint"
          class="thread-pin"
          :class="{ unread: message.threadUnreadCount > 0 }"
          @click="emit('thread-click', $event)"
        >
          {{ message.threadUids.length }}
        </span>
        <span
          v-if="message.threadLoading"
          class="thread-pin"
          :class="{ unread: message.threadUnreadCount > 0 }"
        >
          {{ t('COREWEBCLIENT/INFO_LOADING') }}
        </span>
        <span class="subject fadeout">
          <span
            v-if="message.importance === importanceHigh"
            class="importance"
          ></span>
          <span>{{ getSubjectForDisplay(message.subject) }}</span>
        </span>
      </span>
      <div class="separator"></div>
    </div>
  </div>

  <div
    v-if="message.threadNextLoadingVisible && !message.threadPart"
    class="item threaded thread_more_messages"
    :class="{
      show: true,
      deleted: message.threadHideAnimation,
    }"
  >
    <div class="item_content">
      <span
        v-if="message.threadNextLoadingLinkVisible"
        class="link"
        @click="emit('load-more-click', $event)"
      >
        {{ t('MAILWEBCLIENT/ACTION_LOAD_MORE_MESSAGES') }}
      </span>
      <span
        v-else
        style="color: #999999; font-size: 15px;"
      >
        {{ t('COREWEBCLIENT/INFO_LOADING') }}
      </span>
    </div>
  </div>
</template>
