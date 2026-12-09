<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import AppCenterPanel from '@/commons/components/AppCenterPanel.vue'
import AppLayout from '@/commons/components/AppLayout.vue'
import AppSplitPanels from '@/commons/components/AppSplitPanels.vue'
import AppTooltip from '@/commons/components/AppTooltip.vue'
import AppViewerPanel from '@/commons/components/AppViewerPanel.vue'
import ModalPortal from '@/commons/components/modals/ModalPortal.vue'
import ReportPanel from '@/commons/components/ReportPanel.vue'
import { t } from '@/commons/i18n/i18n'
import { isNewTabAppEntry, getAppEntry } from '@/commons/utils/appEntry'
import MailFoldersPanel from '@/features/mail/components/MailFoldersPanel.vue'
import MailMessageListPanel from '@/features/mail/components/MailMessageListPanel.vue'
import MailMessageListToolbar from '@/features/mail/components/MailMessageListToolbar.vue'
import MailMessagePane from '@/features/mail/components/MailMessagePane.vue'
import ComposePopupHost from '@/features/mail-compose/components/ComposePopupHost.vue'
import { registerMailWebclientComposeApi } from '@/features/mail-compose/utils/composePublicApi'
import { useComposePopupStore } from '@/features/mail-compose/stores/composePopup.store'
import { useMailHeaderRegistration } from '@/features/mail/composables/useMailHeaderRegistration'
import { useMailNotesHeaderRegistration } from '@/features/mail-notes/registerHeader'
import { useSettingsStore } from '@/commons/store'
import { useMailCurrentAccountId } from '@/features/mail/composables/useMailCurrentAccountId'
import { useMailLayoutMode } from '@/features/mail/composables/useMailLayoutMode'
import { useMailHotkeys } from '@/features/mail/composables/useMailHotkeys'
import { useMailMessages } from '@/features/mail/composables/useMailMessages'
import { provideMailMessageList } from '@/features/mail/composables/useMailMessageListContext'
import { provideMailViewerLayout } from '@/features/mail/composables/useMailViewerLayout'

const isNewTab = computed(() => isNewTabAppEntry(getAppEntry()))

useMailHeaderRegistration()
useMailNotesHeaderRegistration()

const settingsStore = useSettingsStore()

const { currentAccount } = useMailCurrentAccountId()
const router = useRouter()
registerMailWebclientComposeApi(router)

const composePopupStore = useComposePopupStore()

const expandListPaneWidth = ref(false)
const expandMessagePaneWidth = ref(false)
const messageListContext = useMailMessages()
const { isVerticalLayout, isHorizontalLayout, isSeparatedLayout } = useMailLayoutMode()

provideMailMessageList(messageListContext)

useMailHotkeys()

provideMailViewerLayout({
  onHeaderDblClick: () => {
    if (isVerticalLayout.value) {
      expandMessagePaneWidth.value = !expandMessagePaneWidth.value
    }
  },
})

const centerPanelClass = computed(() => ({
  messages_panel: true,
  unified_messages_panel: messageListContext.isUnifiedFolderCurrent.value,
  search_multi_folders: messageListContext.isSearchMultiFolders.value,
}))

const middleBarClass = computed(() => ({
  advanced_search: messageListContext.isAdvancedSearch.value,
}))

const isOpenedSeparatedMessage = computed(
  () => messageListContext.separatedMessageOpened.value,
)

const separatedPanelsClass = computed(() => ({
  separate_layout_mode: true,
  separate_message_opened: isOpenedSeparatedMessage.value,
}))

const mailScreenClass = computed(() => {
  const classes = ['MailLayout']

  if (messageListContext.isNotesFolderCurrent.value) {
    classes.push('NotesLayout')
  }

  if (
    settingsStore.mailNotesModuleSettings.displayNotesButton &&
    settingsStore.mailNotesModuleSettings.isAvailable
  ) {
    classes.push('NotesLayoutSeparated')
  }

  return classes
})

const browserTitle = computed(() => {
  const email = currentAccount.value?.Email ?? ''

  if (email === '') {
    return t('MAILWEBCLIENT/HEADING_BROWSER_TAB')
  }

  return `${email} - ${t('MAILWEBCLIENT/HEADING_BROWSER_TAB')}`
})

watch(
  browserTitle,
  (title) => {
    document.title = title
  },
  { immediate: true },
)
</script>

<template>
  <template v-if="isNewTab">
    <ReportPanel />
    <AppTooltip />
    <div id="auroraContent">
      <div class="screens">
        <div class="screen MailMessageViewLayout">
          <AppViewerPanel viewer-panel-class="message_viewer">
            <MailMessagePane />
          </AppViewerPanel>
        </div>
      </div>
      <div class="popups">
        <ModalPortal />
      </div>
    </div>
    <div id="pSevenHidden"></div>
    <ComposePopupHost v-if="composePopupStore.isOpen" />
  </template>

  <AppLayout v-else :screen-class="mailScreenClass">
    <AppSplitPanels
      v-if="isVerticalLayout"
      storage-prefix="aurora_mail_"
      :sizes="[20, 30, 50]"
      :expand-second-pane-width="expandListPaneWidth"
      :expand-third-pane-width="expandMessagePaneWidth"
    >
      <template #panel-1>
        <MailFoldersPanel />
      </template>

      <template #panel-2>
        <AppCenterPanel
          :center-panel-class="centerPanelClass"
          :middle-bar-class="middleBarClass"
        >
          <template #toolbar>
            <MailMessageListToolbar
              :on-resize-dbl-click="() => { expandListPaneWidth = !expandListPaneWidth }"
            />
          </template>
          <MailMessageListPanel />
        </AppCenterPanel>
      </template>

      <template #panel-3>
        <AppViewerPanel viewer-panel-class="message_viewer">
          <MailMessagePane />
        </AppViewerPanel>
      </template>
    </AppSplitPanels>

    <AppSplitPanels
      v-else-if="isHorizontalLayout"
      storage-prefix="aurora_mail_hr_folders_"
      :sizes="[20, 80]"
    >
      <template #panel-1>
        <MailFoldersPanel />
      </template>

      <template #panel-2>
        <AppSplitPanels
          storage-prefix="aurora_mail_hr_messages_"
          :sizes="[40, 60]"
          direction="vertical"
          container-class="horiz_split_panel"
        >
          <template #panel-1>
            <AppCenterPanel
              :center-panel-class="centerPanelClass"
              :middle-bar-class="middleBarClass"
            >
              <template #toolbar>
                <MailMessageListToolbar />
              </template>
              <MailMessageListPanel />
            </AppCenterPanel>
          </template>

          <template #panel-2>
            <AppViewerPanel viewer-panel-class="message_viewer">
              <MailMessagePane />
            </AppViewerPanel>
          </template>
        </AppSplitPanels>
      </template>
    </AppSplitPanels>

    <AppSplitPanels
      v-else-if="isSeparatedLayout"
      storage-prefix="aurora_mail_hr_folders_"
      :sizes="[20, 80]"
      :panels-class="separatedPanelsClass"
    >
      <template #panel-1>
        <MailFoldersPanel />
      </template>

      <template #panel-2>
        <div>
          <AppCenterPanel
            :center-panel-class="centerPanelClass"
            :middle-bar-class="middleBarClass"
          >
            <template #toolbar>
              <MailMessageListToolbar />
            </template>
            <MailMessageListPanel />
          </AppCenterPanel>

          <AppViewerPanel viewer-panel-class="message_viewer">
            <MailMessagePane />
          </AppViewerPanel>
        </div>
      </template>
    </AppSplitPanels>
  </AppLayout>
</template>
