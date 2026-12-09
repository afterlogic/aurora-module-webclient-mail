<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import AppLeftPanel from '@/commons/components/AppLeftPanel.vue'
import AppPanelBottom from '@/commons/components/AppPanelBottom.vue'
import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { MAIL_NOTES_CREATE_ACTION } from '@/features/mail-notes/composables/useMailNotesEditor'

import { useMailCurrentAccountId } from '../composables/useMailCurrentAccountId'
import { useMailFolderListControllers } from '../composables/useMailFolderListControllers'
import { useMailFolders } from '../composables/useMailFolders'
import { useMailMessageListContext } from '../composables/useMailMessageListContext'
import { buildMailComposeHash } from '../utils/mailComposeLinks'
import { buildMailboxPath } from '../utils/mailFolderLinks'
import { getAccountHash } from '../utils/accountHash'
import { navigateToComposePath } from '../utils/composeNavigation'
import { buildFolderSelectOptions } from '../utils/accountFolderSettingsHelpers'
import { UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { shouldOpenFolderLinkInNewTab } from '../utils/mailFolderNavigation'
import MailFolderTreeItem from './MailFolderTreeItem.vue'
import CreateFolderPopup from './settings/accounts/modals/CreateFolderPopup.vue'

const { underNewMessageButtonControllers, underInboxFolderControllers } =
  useMailFolderListControllers()

const settingsStore = useSettingsStore()
const modal = useModal()

const {
  folderTree,
  unifiedInboxItem,
  unifiedInboxAllowed,
  selectedFolderKey,
  manageFoldersHash,
  showNewFolderButton,
  showQuotaBar,
  showQuotaBarTextAsTooltip,
  quotaState,
  isLoading,
  expandedFolderFullNames,
  refetchFolders,
  onFolderSelect,
  onFolderToggleExpand,
  onUnseenCountClick,
} = useMailFolders()

const router = useRouter()
const { currentAccount, currentAccountId } = useMailCurrentAccountId()
const { isNotesFolderCurrent, separatedMessageOpened, routeState } = useMailMessageListContext()

const bigButtonText = computed(() =>
  isNotesFolderCurrent.value
    ? t('MAILNOTESPLUGIN/ACTION_NEW_NOTE')
    : t('MAILWEBCLIENT/ACTION_NEW_MESSAGE'),
)

function onBigButtonClick(): void {
  if (isNotesFolderCurrent.value) {
    const account = currentAccount.value

    if (!account) {
      return
    }

    separatedMessageOpened.value = true

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        filters: routeState.value.filters,
        sortBy: routeState.value.sortBy,
        sortOrder: routeState.value.sortOrder,
        page: routeState.value.page,
        search: routeState.value.search,
        customAction: MAIL_NOTES_CREATE_ACTION,
      }),
    )
    return
  }

  onComposeClick()
}

const middleBarClass = computed(() => ({
  quota_visible: quotaState.value.proc >= 0,
  quota_has_text_below: !showQuotaBarTextAsTooltip.value,
}))

const unifiedInboxRoutingHash = computed(() => {
  const account = currentAccount.value

  if (!account) {
    return '#'
  }

  return `#${buildMailboxPath(
    getAccountHash(account.AccountID, account.Email),
    UNIFIED_INBOX_FULL_NAME,
  )}`
})

function onUnifiedInboxSelect(event: MouseEvent): void {
  if (shouldOpenFolderLinkInNewTab(event)) {
    return
  }

  event.preventDefault()
  onFolderSelect(UNIFIED_INBOX_FULL_NAME)
}

function onComposeClick(): void {
  const account = currentAccount.value

  if (!account) {
    return
  }

  void navigateToComposePath(
    router,
    buildMailComposeHash(account.AccountID, account.Email).replace(/^#/, '/'),
  )
}

async function onAddFolderClick(): Promise<void> {
  const tree = folderTree.value
  const accountId = currentAccountId.value

  if (!tree || accountId == null) {
    return
  }

  const folderOptions = buildFolderSelectOptions(tree.collection, {
    emptyOptionLabel: t('MAILWEBCLIENT/LABEL_NO_PARENT_FOLDER'),
    enableSystem: true,
    ignoreCanBeSelected: true,
  })

  try {
    await modal.openModal(
      CreateFolderPopup,
      {
        accountId,
        folderOptions,
        namespaceFolder: tree.namespaceFolder,
        delimiter: tree.delimiter,
        refetchFolders,
      },
      {
        rootClass: 'popup add_folder',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    )
  } catch {
    // Modal dismissed.
  }
}
</script>

<template>
  <AppLeftPanel left-panel-class="folders_panel" :middle-bar-class="middleBarClass">
    <template #actions>
      <div class="buttons big_single_button">
        <span id="selenium_new_message_button" class="button" data-test-id="mail-compose-fab" @click="onBigButtonClick">
          <span class="icon"></span>
          <span>{{ bigButtonText }}</span>
        </span>
        <span
          v-if="showNewFolderButton"
          class="button add_new_folder"
          @click="onAddFolderClick"
        >
          <span class="icon"></span>
          <span>{{ t('MAILWEBCLIENT/HEADING_NEW_FOLDER') }}</span>
        </span>
      </div>

      <component
        :is="controller.component"
        v-for="controller in underNewMessageButtonControllers"
        :key="controller.id"
      />
    </template>

    <template #list>
      <div class="items_list collapsible">
        <div
          v-if="unifiedInboxAllowed && unifiedInboxItem"
          class="folders"
          style="margin-bottom: 10px"
        >
          <div
            class="item canSelect"
            :class="{ selected: selectedFolderKey === unifiedInboxItem.id }"
          >
            <a class="title" :href="unifiedInboxRoutingHash" @click="onUnifiedInboxSelect">
              <span
                v-if="unifiedInboxItem.showUnseenCount"
                v-tooltip="'MAILWEBCLIENT/ACTION_SHOW_UNREAD_MESSAGES'"
                class="count unseen"
                @click="onUnseenCountClick(unifiedInboxItem.id, $event)"
              >
                {{ unifiedInboxItem.counts?.unseen }}
              </span>
              <span class="name">
                <span class="icon" :class="unifiedInboxItem.iconClass"></span>
                <span class="text animGoal">{{ unifiedInboxItem.label }}</span>
              </span>
            </a>
          </div>
        </div>

        <div
          v-if="isLoading && !(folderTree?.collection?.length)"
          class="folders"
        ></div>

        <div v-else class="folders">
          <MailFolderTreeItem
            v-for="folder in folderTree?.collection ?? []"
            :key="folder.fullName"
            :folder="folder"
            :settings="settingsStore.mailModuleSettings"
            :selected-folder-key="selectedFolderKey"
            :expanded-folder-full-names="expandedFolderFullNames"
            @select="onFolderSelect"
            @toggle-expand="onFolderToggleExpand"
            @unseen-click="onUnseenCountClick"
          >
            <template #under-inbox>
              <component
                :is="controller.component"
                v-for="controller in underInboxFolderControllers"
                :key="controller.id"
              />
            </template>
          </MailFolderTreeItem>
        </div>
      </div>
    </template>

    <template #bottom>
      <AppPanelBottom>
        <div v-if="manageFoldersHash !== '#'" class="manage_folders">
          <a :href="manageFoldersHash">{{ t('MAILWEBCLIENT/ACTION_MANAGE_FOLDERS') }}</a>
        </div>
        <span v-if="showQuotaBar && quotaState.proc >= 0" class="volumer">
          <span
            class="volumer_container"
            v-tooltip="showQuotaBarTextAsTooltip ? quotaState.description : undefined"
          >
            <span class="used" :style="{ width: `${quotaState.proc}%` }"></span>
          </span>
          <span v-if="!showQuotaBarTextAsTooltip">{{ quotaState.description }}</span>
        </span>
      </AppPanelBottom>
    </template>
  </AppLeftPanel>
</template>
