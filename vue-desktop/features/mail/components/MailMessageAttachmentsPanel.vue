<script setup lang="ts">
import { computed } from 'vue'

import AppFileView from '@/commons/components/AppFileView.vue'
import { useFileViewItemsState } from '@/commons/composables/useFileViewItemsState'
import { t } from '@/commons/i18n/i18n'

import { getMailAttachmentsDownloadMethods } from '../utils/mailAttachmentsDownloadMethods'
import { mailAttachmentsToFileViewItems } from '../utils/mailAttachmentToFileViewItem'
import { useMailMessageViewerContext } from '../composables/useMailMessageViewerContext'

const viewer = useMailMessageViewerContext()

const extraDownloadMethods = getMailAttachmentsDownloadMethods()

const showDownloadAllMenu = computed(
  () =>
    viewer.notInlineAttachments.value.length > 1 || extraDownloadMethods.length > 0,
)

const sourceFileViewItems = computed(() => {
  const message = viewer.message.value

  if (!message) {
    return mailAttachmentsToFileViewItems(viewer.notInlineAttachments.value)
  }

  return mailAttachmentsToFileViewItems(viewer.notInlineAttachments.value, {
    accountId: message.accountId,
    folder: message.folder,
    uid: message.uid,
  }, message)
})

const fileViewItems = useFileViewItemsState(sourceFileViewItems)
</script>

<template>
  <div class="panel attachments_panel">
    <div class="scroll-inner">
      <div class="attachments large">
          <div v-if="showDownloadAllMenu" class="download_menu">
            <span class="link hover">
              <span class="icon"></span>
              <span class="text">{{ t('MAILWEBCLIENT/ACTION_GET_ALL_ATTACHMENTS') }}</span>
            </span>

            <div class="content">
              <span
                v-if="viewer.notInlineAttachments.value.length > 1"
                class="link separately"
                @click="viewer.downloadAllAttachmentsSeparately()"
              >
                <span class="icon"></span>
                <span class="text">
                  {{ t('MAILWEBCLIENT/ACTION_DOWNLOAD_ATTACHMENTS_SEPARATELY') }}
                </span>
              </span>
              <span
                v-for="(method, index) in extraDownloadMethods"
                :key="index"
                class="link"
                data-test-id="mail-attachments-download-method"
                @click="
                  method.handler({
                    accountId: viewer.message.value?.accountId ?? 0,
                    attachments: viewer.notInlineAttachments.value,
                  })
                "
              >
                <span class="icon"></span>
                <span class="text">
                  {{ t(method.labelKey, undefined, method.labelFallback ?? '') }}
                </span>
              </span>
            </div>
          </div>

          <AppFileView
            v-for="file in fileViewItems"
            :key="file.hash || file.id"
            :file="file"
          />
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'MailMessageAttachmentsPanel',
}
</script>
