<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'
import AppScrollArea from '@/commons/components/AppScrollArea.vue'

import { useMailMessageViewerContext } from '../composables/useMailMessageViewerContext'
import MessageViewerPaneControllers from './MessageViewerPaneControllers.vue'

const viewer = useMailMessageViewerContext()
const bodyRef = ref<HTMLElement | null>(null)
const showMessageBody = computed(() => viewer.hasBodyText.value && viewer.isCurrentMessage.value)

watch(bodyRef, (element) => {
  viewer.bodyContainerRef.value = element
})

watch(
  () => viewer.messageBodyHtml.value,
  () => {
    viewer.applyBlockquoteToggles()
  },
)
</script>

<template>
  <div
    class="message"
    :class="{
      has_bodytext: viewer.hasBodyText.value,
      has_attachments: viewer.hasNotInlineAttachments.value,
    }"
  >
    <AppScrollArea
      :scroll-class="{
        message_content: true,
        'scroll-inner': true,
        message_content_not_empty_text: showMessageBody,
      }"
    >
      <div
        v-if="viewer.visibleNoMessageSelectedText.value"
        class="message_body_info"
      >
        <div>{{ t('MAILWEBCLIENT/INFO_NO_MESSAGE_SELECTED') }}</div>
        <div class="message_body_secondary_info">
          {{ t('MAILWEBCLIENT/INFO_SINGLE_DOUBLE_CLICK') }}
        </div>
      </div>

      <MessageViewerPaneControllers place="BeforeMessageBody" />

      <div
        v-if="viewer.visibleMessageLoadError.value"
        class="message_body_info"
      >
        <a href="#" class="link" @click.prevent="viewer.retryLoadMessage()">
          {{ t('MAILWEBCLIENT/ACTION_RETRY') }}
        </a>
      </div>

      <div
        v-if="viewer.isLoading.value"
        class="message_body_info"
      >
        {{ t('COREWEBCLIENT/INFO_LOADING') }}
      </div>

      <div
        v-if="showMessageBody"
        ref="bodyRef"
        class="message_body html"
        :dir="viewer.rtlMessage.value ? 'rtl' : 'ltr'"
        v-html="viewer.messageBodyHtml.value"
        @mousedown="viewer.handleMailtoLinkClick"
      ></div>
    </AppScrollArea>
  </div>
</template>

<script lang="ts">
export default {
  name: 'MailMessageBody',
}
</script>
