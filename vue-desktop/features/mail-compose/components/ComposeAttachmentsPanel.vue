<script setup lang="ts">
import { computed, ref } from 'vue'

import AppScrollArea from '@/commons/components/AppScrollArea.vue'
import { t } from '@/commons/i18n/i18n'

import ComposeAttachmentItem from './ComposeAttachmentItem.vue'
import { useComposeForm } from '../composables/useComposeForm'
import { useComposeOpenPgp } from '../composables/useComposeOpenPgp'
import { getComposeUploadAttachmentsControllers } from '../utils/composePluginRegistry'

const uploadAttachmentsControllers = computed(() =>
  getComposeUploadAttachmentsControllers().filter((controller) => controller.component),
)

const {
  notInlineAttachments,
  allowDragNDrop,
  uploaderDragOver,
  allowFiles,
  addFilesFromList,
  removeAttachment,
  onShowFilesPopupClick,
  onDragEnter,
  onDragLeave,
  onDragOver,
  onDrop,
  commitPendingRecipients,
} = useComposeForm()
const { messageSignedOrEncrypted } = useComposeOpenPgp()

const fileInputRef = ref<HTMLInputElement | null>(null)

function onAttachFromComputerClick(): void {
  commitPendingRecipients()
  fileInputRef.value?.click()
}

function onAttachFromFilesClick(): void {
  commitPendingRecipients()
  onShowFilesPopupClick()
}

function onFileInputChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = input.files

  if (files && files.length > 0) {
    addFilesFromList(files)
  }

  input.value = ''
}
</script>

<template>
  <div
    class="panel attachments_panel attachments upload large"
    @dragenter.prevent="onDragEnter"
    @dragleave.prevent="onDragLeave"
    @dragover="onDragOver"
    @drop.prevent="onDrop"
  >
    <div class="panel_content">
      <div class="middle_bar">
        <div class="panel_top">
          <div
            v-if="messageSignedOrEncrypted"
            class="notice compose_pgp_attachments_notice"
          >
            {{ t('MAILWEBCLIENT/INFO_ATTACHMENTS_NOT_SIGNED_ENCRYPTED') }}
          </div>

          <span
            class="uploader_button desktop"
            :title="t('MAILWEBCLIENT/ACTION_ATTACH_FROM_COMPUTER')"
            data-test-id="mail-compose-attach"
            @click.prevent="onAttachFromComputerClick"
          >
            <span class="icon"></span>
            <span class="text">{{ t('MAILWEBCLIENT/ACTION_ATTACH_FROM_COMPUTER') }}</span>
          </span>

          <span
            v-if="allowFiles"
            class="uploader_button files"
            :title="t('MAILWEBCLIENT/ACTION_ATTACH_FROM_FILES')"
            @click.prevent="onAttachFromFilesClick"
          >
            <span class="icon"></span>
            <span class="text">{{ t('MAILWEBCLIENT/ACTION_ATTACH_FROM_FILES') }}</span>
          </span>

          <component
            v-for="controller in uploadAttachmentsControllers"
            :key="controller.id"
            :is="controller.component"
          />

          <input
            ref="fileInputRef"
            type="file"
            multiple
            class="compose_attachment_file_input"
            @change="onFileInputChange"
          />
        </div>

        <AppScrollArea always-show-scrollbar>
          <div class="items_list">
            <span
              v-if="allowDragNDrop && notInlineAttachments.length === 0"
              class="list_notification"
            >
              {{ t('MAILWEBCLIENT/INFO_TO_ATTACH_DRAGNDROP') }}
            </span>

            <div class="attachments_container">
              <ComposeAttachmentItem
                v-for="attachment in notInlineAttachments"
                :key="attachment.uploadUid"
                :attachment="attachment"
                @remove="removeAttachment"
              />
            </div>
          </div>
        </AppScrollArea>
      </div>

      <div
        class="uploader_mask"
        :class="{ over: uploaderDragOver, active: uploaderDragOver }"
      >
        <div class="inner"></div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeAttachmentsPanel',
}
</script>

<style scoped>
.compose_attachment_file_input {
  display: none;
}
</style>
