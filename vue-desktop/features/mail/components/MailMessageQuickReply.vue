<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import { useMailMessageQuickReply } from '../composables/useMailMessageQuickReply'
import { useMailMessageViewerContext } from '../composables/useMailMessageViewerContext'

const viewer = useMailMessageViewerContext()

const {
  replyText,
  replyTextFocus,
  placeholderText,
  sendButtonText,
  saveButtonText,
  replyLoadingText,
  isEnableSendQuickReply,
  isEnableSaveQuickReply,
  quickReplyRootClass,
  quickReplyRowClass,
  defaultFontName,
  executeSendQuickReply,
  executeSaveQuickReply,
  openFullReply,
  onReplyTextKeydown,
} = useMailMessageQuickReply({
  message: viewer.message,
  isCurrentMessageLoaded: viewer.isCurrentMessageLoaded,
  selectedLongUid: viewer.selectedLongUid,
  openFullReply: viewer.executeReplyAll,
})
</script>

<template>
  <div class="quick_reply fields" :class="quickReplyRootClass">
    <div class="status">
      <div class="text">{{ replyLoadingText }}</div>
    </div>
    <div class="row" :class="quickReplyRowClass">
      <label for="reply_text" class="placeholder">
        {{ placeholderText }}
      </label>
      <textarea
        id="reply_text"
        v-model="replyText"
        class="input"
        :style="{ fontFamily: defaultFontName }"
        @focus="replyTextFocus = true"
        @blur="replyTextFocus = false"
        @keydown="onReplyTextKeydown"
      ></textarea>
    </div>
    <div class="buttons">
      <span
        class="button"
        :class="{ disabled: !isEnableSendQuickReply }"
        @click="executeSendQuickReply"
      >
        {{ sendButtonText }}
      </span>
      <span
        class="button contour_button"
        :class="{ disabled: !isEnableSaveQuickReply }"
        @click="executeSaveQuickReply"
      >
        {{ saveButtonText }}
      </span>
      <span class="text hint">{{ t('COREWEBCLIENT/LABEL_SEND_HOTKEY') }}</span>
      <span
        class="link full_form"
        :class="{ disabled: !viewer.isCurrentMessageLoaded }"
        @click="openFullReply"
      >
        {{ t('MAILWEBCLIENT/ACTION_OPEN_FULL_REPLY') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'MailMessageQuickReply',
}
</script>
