<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useMailMessageViewerContext } from '../composables/useMailMessageViewerContext'
import { useMessageViewerMoreMenuCommands } from '../composables/useMessageViewerControllers'

const viewer = useMailMessageViewerContext()
const { moreMenuCommands } = useMessageViewerMoreMenuCommands()

const moreMenuOpen = ref(false)
const moreRootRef = ref<HTMLElement | null>(null)

const disabledClass = computed(() => ({
  disabled: viewer.toolbarActionsDisabled.value,
}))

let documentClickListener: ((event: MouseEvent) => void) | null = null

function detachDocumentClickListener(): void {
  if (documentClickListener) {
    document.removeEventListener('click', documentClickListener)
    documentClickListener = null
  }
}

function closeMenus(): void {
  moreMenuOpen.value = false
  detachDocumentClickListener()
}

function openMoreMenu(): void {
  if (viewer.toolbarActionsDisabled.value) {
    return
  }

  moreMenuOpen.value = !moreMenuOpen.value

  if (!moreMenuOpen.value) {
    detachDocumentClickListener()
    return
  }

  window.setTimeout(() => {
    documentClickListener = (event: MouseEvent) => {
      if (!moreRootRef.value?.contains(event.target as Node)) {
        closeMenus()
      }
    }

    document.addEventListener('click', documentClickListener)
  }, 0)
}

function handleDownloadEml(): void {
  closeMenus()
  viewer.executeDownloadEml()
}

function handleForwardAsAttachment(): void {
  closeMenus()
  viewer.executeForwardAsAttachment()
}

function handleShowMessageHeaders(): void {
  closeMenus()
  viewer.executeShowMessageHeaders()
}

function handlePrint(): void {
  closeMenus()
  viewer.executePrint()
}

function handleUnsubscribe(): void {
  closeMenus()
  void viewer.executeUnsubscribe()
}

function handleMoreMenuCommand(command: (typeof moreMenuCommands.value)[number]): void {
  if (viewer.toolbarActionsDisabled.value) {
    return
  }

  closeMenus()
  void command.onClick(viewer)
}

function isMoreMenuCommandVisible(command: (typeof moreMenuCommands.value)[number]): boolean {
  return command.isVisible(viewer)
}

onUnmounted(() => {
  detachDocumentClickListener()
})
</script>

<template>
  <div class="toolbar">
    <span class="content">
      <span
        v-if="viewer.isSeparatedLayout.value"
        class="item back"
        data-test-id="mail-message-back"
        v-tooltip="'COREWEBCLIENT/ACTION_BACK'"
        @click="viewer.navigateBack()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('COREWEBCLIENT/ACTION_BACK') }}</span>
      </span>

      <span
        v-if="viewer.isNewTab.value"
        class="item delete"
        data-test-id="mail-action-delete"
        :class="disabledClass"
        v-tooltip="'COREWEBCLIENT/ACTION_DELETE'"
        @click="viewer.executeDeleteMessage()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('COREWEBCLIENT/ACTION_DELETE') }}</span>
      </span>

      <span
        v-if="viewer.isNewTab.value"
        class="item prev"
        data-test-id="mail-message-prev"
        :class="{ disabled: !viewer.canNavigatePrev.value }"
        v-tooltip="'MAILWEBCLIENT/ACTION_OPEN_PREV_MESSAGE'"
        @click="viewer.navigateToPrevMessage()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_OPEN_PREV_MESSAGE') }}</span>
      </span>

      <span
        v-if="viewer.isNewTab.value"
        class="item next"
        data-test-id="mail-message-next"
        :class="{ disabled: !viewer.canNavigateNext.value }"
        v-tooltip="'MAILWEBCLIENT/ACTION_OPEN_NEXT_MESSAGE'"
        @click="viewer.navigateToNextMessage()"
      >
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_OPEN_NEXT_MESSAGE') }}</span>
        <span class="icon"></span>
      </span>

      <span
        v-if="viewer.isVisibleReplyTool.value"
        class="item reply"
        data-test-id="mail-action-reply"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_REPLY'"
        @click="viewer.executeReply()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_REPLY') }}</span>
      </span>

      <span
        v-if="viewer.isVisibleReplyTool.value"
        class="item replyall"
        data-test-id="mail-action-replyAll"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_REPLY_TO_ALL'"
        @click="viewer.executeReplyAll()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_REPLY_TO_ALL') }}</span>
      </span>

      <span
        v-if="viewer.isVisibleResendTool.value"
        class="item resend"
        data-test-id="mail-action-resend"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_RESEND'"
        @click="viewer.executeResend()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_RESEND') }}</span>
      </span>

      <span
        v-if="viewer.isVisibleForwardTool.value"
        class="item forward"
        data-test-id="mail-action-forward"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_FORWARD'"
        @click="viewer.executeForward()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_FORWARD') }}</span>
      </span>

      <span
        v-if="viewer.showAllowBlockLists.value"
        class="item never-spam"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_NEVER_SPAM'"
        @click="viewer.executeNeverSpam()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_NEVER_SPAM') }}</span>
      </span>

      <span
        v-if="viewer.showAllowBlockLists.value"
        class="item always-spam"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_ALWAYS_SPAM'"
        @click="viewer.executeAlwaysSpam()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_ALWAYS_SPAM') }}</span>
      </span>

      <a
        v-if="!viewer.isNewTab.value"
        class="item new_window"
        data-test-id="mail-open-new-window"
        href="javascript: void(0);"
        :class="disabledClass"
        v-tooltip="'MAILWEBCLIENT/ACTION_OPEN_IN_NEW_WINDOW'"
        @click.prevent="viewer.executeOpenInNewWindow()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_OPEN_IN_NEW_WINDOW') }}</span>
      </a>

      <span
        ref="moreRootRef"
        class="item more"
        data-test-id="mail-message-more"
        :class="[disabledClass, { expand: moreMenuOpen }]"
        v-tooltip="'MAILWEBCLIENT/ACTION_SHOW_MORE_ACTIONS'"
        @click.stop="openMoreMenu()"
      >
        <span class="icon"></span>
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_SHOW_MORE_ACTIONS') }}</span>
        <span class="dropdown dropdown_right">
          <span class="dropdown_helper">
            <span class="dropdown_arrow"><span></span></span>
            <span class="dropdown_content">
              <span
                class="item print"
                :class="disabledClass"
                @click.stop="handlePrint()"
              >
                <span class="icon"></span>
                <span class="text">{{ t('MAILWEBCLIENT/ACTION_PRINT') }}</span>
              </span>

              <span
                class="item save"
                data-test-id="mail-menu-download-eml"
                @click.stop="handleDownloadEml()"
              >
                <span class="icon"></span>
                <span class="text">{{ t('MAILWEBCLIENT/ACTION_DOWNLOAD_EML') }}</span>
              </span>

              <span
                v-if="viewer.isVisibleForwardTool.value"
                class="item forward"
                data-test-id="mail-menu-forwardAsAttachment"
                @click.stop="handleForwardAsAttachment()"
              >
                <span class="icon"></span>
                <span class="text">{{ t('MAILWEBCLIENT/ACTION_FORWARD_AS_ATTACHMENT') }}</span>
              </span>

              <span
                v-if="viewer.isCurrentMessageLoaded.value"
                class="item headers"
                data-test-id="mail-menu-viewHeaders"
                @click.stop="handleShowMessageHeaders()"
              >
                <span class="icon"></span>
                <span class="text">{{ t('MAILWEBCLIENT/ACTION_OPEN_MESSAGE_HEADERS') }}</span>
              </span>

              <span
                v-if="viewer.allowUnsubscribe.value"
                class="item unsubscribe"
                @click.stop="handleUnsubscribe()"
              >
                <span class="icon"></span>
                <span class="text">{{ t('MAILWEBCLIENT/ACTION_UNSUBSCRIBE_MESSAGE') }}</span>
              </span>

              <span
                v-for="command in moreMenuCommands"
                v-show="isMoreMenuCommandVisible(command)"
                :key="command.id"
                class="item"
                :class="[command.cssClass, disabledClass]"
                @click.stop="handleMoreMenuCommand(command)"
              >
                <span class="icon"></span>
                <span class="text">{{ t(command.labelKey) }}</span>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  </div>
</template>

<script lang="ts">
export default {
  name: 'MailMessageToolbar',
}
</script>

<style scoped>
.toolbar .item.disabled {
  cursor: default;
  opacity: 0.45;
  pointer-events: none;
}
</style>
