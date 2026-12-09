<script setup lang="ts">
import { computed } from 'vue'

import AddressCapsule from '@/commons/components/AddressCapsule.vue'
import { t } from '@/commons/i18n/i18n'

import { useMailMessageViewerContext } from '../composables/useMailMessageViewerContext'
import { useMailViewerLayout } from '../composables/useMailViewerLayout'
import MailMessageToolbar from './MailMessageToolbar.vue'
import MessageViewerPaneControllers from './MessageViewerPaneControllers.vue'

const viewer = useMailMessageViewerContext()
const layout = useMailViewerLayout()

const detailsTooltip = computed(() =>
  viewer.detailsVisible.value
    ? t('COREWEBCLIENT/ACTION_HIDE_DETAILS')
    : t('COREWEBCLIENT/ACTION_SHOW_DETAILS'),
)

const headerClass = computed(() => ({
  message_header_detailed: viewer.detailsVisible.value,
}))

function onHeaderDblClick(event: MouseEvent): void {
  const target = event.target

  if (!(target instanceof HTMLElement)) {
    return
  }

  const className = typeof target.className === 'string' ? target.className : ''

  // Don't expand when double-clicking interactive elements (e.g. toolbar buttons,
  // address capsules, links, labels) — matches legacy behavior where expand only
  // triggers on non-interactive header areas.
  const actionClassNameRegex = /^(add_contact|icon|link|title|subject|date|from)/
  if (className === '' || actionClassNameRegex.test(className)) {
    return
  }

  event.preventDefault()
  window.getSelection()?.removeAllRanges()
  layout.onHeaderDblClick?.(event)
}
</script>

<template>
  <div
    class="panel_top message_header"
    :class="headerClass"
    @dblclick="onHeaderDblClick"
  >
    <span
      class="table-compressor"
      data-test-id="mail-message-toggle-details"
      :class="{ compressed: !viewer.detailsVisible.value }"
      @click="viewer.switchDetailsVisibility()"
    >
      <span
        v-tooltip="detailsTooltip"
        class="arrow"
      ></span>
    </span>

    <div v-if="viewer.visiblePicturesControl.value" class="notice">
      <span class="item">
        <span>{{ t('MAILWEBCLIENT/INFO_MESSAGE_BLOCKED') }}</span>
        <span
          v-if="viewer.visibleShowPicturesLink.value"
          class="link"
          @click="viewer.showPictures()"
        >
          {{ t('MAILWEBCLIENT/ACTION_SHOW_PICTURES') }}
        </span>
      </span>
      <span class="item">
        <span
          class="link"
          @click="viewer.alwaysShowPictures()"
        >
          {{ t('MAILWEBCLIENT/ACTION_ALWAYS_SHOW_PICTURE_THIS_SENDER') }}
        </span>
      </span>
    </div>

    <div v-if="viewer.visibleConfirmationControl.value" class="notice">
      <span>{{ t('MAILWEBCLIENT/INFO_SENDER_ASKED_NOTIFY') }}</span>
      <span class="link" @click="viewer.notifySender()">
        {{ t('MAILWEBCLIENT/ACTION_NOTIFY_SENDER') }}
      </span>
    </div>

    <MessageViewerPaneControllers place="BeforeMessageHeaders" />

    <div class="header_content clearfix">
      <div class="header_row">
        <MailMessageToolbar />

        <div v-if="!viewer.detailsVisible.value" class="message_info">
          <div class="message_info_line">
            <span
              v-if="viewer.message.value?.avatar"
              class="avatar"
              :style="{ background: viewer.message.value.avatar.color }"
            >
              {{ viewer.message.value.avatar.displayName }}
            </span>
            <AddressCapsule
              data-test-id="mail-message-sender"
              wrapper-class="from"
              address-class="control address"
              :email="viewer.senderAddress.value?.email ?? ''"
              :display-name="viewer.senderAddress.value?.displayName ?? ''"
              :display-text="viewer.fromDisplay.value"
            />
            <span
              v-if="viewer.allRecipientsDisplay.value.length > 0"
              class="to_arrow"
            >
              &#8594;
            </span>
            <AddressCapsule
              v-for="recipient in viewer.allRecipientsDisplay.value"
              :key="recipient.email"
              :email="recipient.email"
              :display-name="recipient.displayName"
              :display-text="recipient.display"
            />
          </div>
        </div>

        <div
          v-if="viewer.detailsVisible.value"
          class="message_info message_detail_info"
          data-test-id="mail-message-details"
        >
          <div class="message_info_line">
            <span class="title">{{ t('MAILWEBCLIENT/LABEL_FROM') }}:</span>
            <AddressCapsule
              :email="viewer.senderAddress.value?.email ?? ''"
              :display-name="viewer.senderAddress.value?.displayName ?? ''"
              :display-text="viewer.fullFrom.value"
            />
          </div>

          <div
            v-if="viewer.toAddressesDisplay.value.length > 0"
            class="message_info_line"
          >
            <span class="title">{{ t('MAILWEBCLIENT/LABEL_TO') }}:</span>
            <AddressCapsule
              v-for="address in viewer.toAddressesDisplay.value"
              :key="`to-${address.email}`"
              :email="address.email"
              :display-name="address.displayName"
              :display-text="address.full"
            />
          </div>

          <div
            v-if="viewer.ccAddressesDisplay.value.length > 0"
            class="message_info_line"
          >
            <span class="title">{{ t('COREWEBCLIENT/LABEL_CC') }}:</span>
            <AddressCapsule
              v-for="address in viewer.ccAddressesDisplay.value"
              :key="`cc-${address.email}`"
              :email="address.email"
              :display-name="address.displayName"
              :display-text="address.full"
            />
          </div>

          <div
            v-if="viewer.bccAddressesDisplay.value.length > 0"
            class="message_info_line"
          >
            <span class="title">{{ t('COREWEBCLIENT/LABEL_BCC') }}:</span>
            <AddressCapsule
              v-for="address in viewer.bccAddressesDisplay.value"
              :key="`bcc-${address.email}`"
              :email="address.email"
              :display-name="address.displayName"
              :display-text="address.full"
            />
          </div>

          <div class="message_info_line">
            <span class="title">{{ t('MAILWEBCLIENT/LABEL_DATE') }}:</span>
            <span>{{ viewer.fullDate.value }}</span>
          </div>
        </div>
      </div>

      <div
        class="header_row"
        :class="{ nosubject: viewer.emptySubject.value }"
      >
        <span
          v-if="!viewer.detailsVisible.value"
          class="date"
        >
          {{ viewer.midDate.value }}
        </span>
        <span
          v-if="viewer.headerImportance.value === viewer.importanceHigh"
          class="icon importance"
        ></span>
        <h2
          v-if="!viewer.allowSearchMessagesBySubject.value"
          class="subject"
          data-test-id="mail-message-subject"
        >
          {{ viewer.subjectForDisplay.value }}
        </h2>
        <h2
          v-else
          v-tooltip="'MAILWEBCLIENT/ACTION_SEARCH_MESSAGES_CONTAINING_SUBJECT'"
          class="subject"
          data-test-id="mail-message-subject"
          style="cursor: pointer"
          @click="viewer.searchBySubject()"
        >
          {{ viewer.subjectForDisplay.value }}
        </h2>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'MailMessageHeader',
}
</script>
