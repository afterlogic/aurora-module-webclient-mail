<script setup lang="ts">
import { watch } from 'vue'
import { useRouter } from 'vue-router'

import ContactCardsHost from '@/commons/components/ContactCardsHost.vue'
import { provideContactCards } from '@/commons/composables/useContactCards'
import { useSettingsStore } from '@/commons/store'

import { useMailCurrentAccountId } from '../composables/useMailCurrentAccountId'
import { useMailMessagePaneHotkeys } from '../composables/useMailMessagePaneHotkeys'
import { useMailMessageViewer } from '../composables/useMailMessageViewer'
import { provideMailMessageViewer } from '../composables/useMailMessageViewerContext'
import { buildMailComposeToHash } from '../utils/mailComposeLinks'
import { navigateToComposePath } from '../utils/composeNavigation'
import MailMessageAttachmentsPanel from './MailMessageAttachmentsPanel.vue'
import MailMessageBody from './MailMessageBody.vue'
import MailMessageHeader from './MailMessageHeader.vue'
import MailMessageQuickReply from './MailMessageQuickReply.vue'
import MailNotesPane from '@/features/mail-notes/components/MailNotesPane.vue'
import { useMailMessageListContext } from '../composables/useMailMessageListContext'

const settingsStore = useSettingsStore()
const viewer = useMailMessageViewer()
const { isNotesFolderCurrent } = useMailMessageListContext()
const router = useRouter()
const { currentAccount } = useMailCurrentAccountId()
provideMailMessageViewer(viewer)

useMailMessagePaneHotkeys({
  isVisibleReplyTool: viewer.isVisibleReplyTool,
  replyPaneVisible: viewer.replyPaneVisible,
  executeReply: viewer.executeReply,
})

const contactCards = provideContactCards({
  searchMessagesByEmail: viewer.searchMessagesInCurrentFolder,
  composeMessageToAddresses: (fullEmail: string) => {
    const account = currentAccount.value

    if (!account) {
      return
    }

    void navigateToComposePath(
      router,
      buildMailComposeToHash(account.AccountID, account.Email, fullEmail).replace(/^#/, '/'),
    )
  },
})

watch(
  viewer.messageAddressEmails,
  (emails) => {
    contactCards.setEmails(emails)
  },
  { immediate: true },
)
</script>

<template>
  <ContactCardsHost />

  <template v-if="isNotesFolderCurrent">
    <MailNotesPane />
  </template>

  <template v-else>
    <MailMessageHeader v-if="viewer.showMessageHeader.value" />

    <div class="panel_center">
      <div
        class="panels"
        :class="{
          has_attachments: viewer.hasNotInlineAttachments.value,
        }"
      >
        <div class="panel message_panel">
          <MailMessageBody />
        </div>

        <MailMessageAttachmentsPanel
          v-if="viewer.hasNotInlineAttachments.value"
        />
      </div>
    </div>

    <div class="panel_bottom">
      <MailMessageQuickReply
        v-if="
          settingsStore.mailMessageViewerSettings.allowQuickReply &&
          viewer.isVisibleReplyTool.value &&
          viewer.replyPaneVisible.value
        "
      />
    </div>
  </template>
</template>

<script lang="ts">
export default {
  name: 'MailMessagePane',
}
</script>
