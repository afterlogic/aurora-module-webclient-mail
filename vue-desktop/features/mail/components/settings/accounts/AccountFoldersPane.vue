<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useSettingsStore } from '@/commons/store'
import { isClientModuleAvailable } from '@/commons/utils/settings'
import { t } from '@/commons/i18n/i18n'

import { useGetMailFoldersQuery } from '../../../queries/getFolders.query'
import { useGetRelevantFoldersInformationQuery } from '../../../queries/getRelevantFoldersInformation.query'

import { parseMailAccountsModuleSettings } from '../../../utils/mailAccountsSettings'
import {
  buildFolderSelectOptions,
  buildSystemFolderSelectOptions,
  flattenFolderFullNames,
  getAssignedSystemFolderFullNames,
  reorderFolderAmongSiblings,
} from '../../../utils/accountFolderSettingsHelpers'
import {
  applyFolderCounts,
  flattenMailFolders,
  getFoldersWithoutCountInfo,
  parseMailFoldersResponse,
} from '../../../utils/parseMailFolders'
import { mergeFolderCounts, type FolderCountsMap } from '../../../utils/folderCountsCache'
import type { MailFolder } from '../../../utils/mailFolder'
import AccountFolderSettingsItem from './AccountFolderSettingsItem.vue'
import CreateFolderPopup from './modals/CreateFolderPopup.vue'
import ImportExportMailPopup from './modals/ImportExportMailPopup.vue'
import SetSystemFoldersPopup from './modals/SetSystemFoldersPopup.vue'
import { useUpdateFoldersOrderMutation } from '../../../queries/updateFoldersOrder.mutation'

const props = defineProps<{ accountId: number }>()

const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const settingsStore = useSettingsStore()
const modal = useModal()
const accountIdRef = computed(() => props.accountId)
const foldersQuery = useGetMailFoldersQuery(accountIdRef)
const updateOrderMutation = useUpdateFoldersOrderMutation()

const highlighted = ref(false)
const draggedFolder = ref<MailFolder | null>(null)
const orderedRootFolders = ref<MailFolder[]>([])
let orderUpdateTimer: number | undefined

const folderTree = computed(() => {
  if (foldersQuery.data.value == null || props.accountId <= 0) {
    return null
  }

  return parseMailFoldersResponse(
    props.accountId,
    foldersQuery.data.value,
    settingsStore.mailModuleSettings,
    0,
  )
})

/**
 * Legacy reads message counts off `MailCache.editedFolderList()`, an
 * app-wide cache that's normally already warm by the time Settings is
 * opened. Next has no such cache here, so this pane fetches counts for its
 * own account the same way the main Mail sidebar does
 * (useMailFolders.ts -> useGetRelevantFoldersInformationQuery), just as a
 * one-shot full-list request instead of tracking a missing-only subset.
 */
const folderCounts = ref<FolderCountsMap>({})

watch(accountIdRef, () => {
  folderCounts.value = {}
})

const countsParams = computed(() => {
  const collection = folderTree.value?.collection

  if (!collection || props.accountId <= 0) {
    return null
  }

  const folders = getFoldersWithoutCountInfo(collection)

  if (folders.length === 0) {
    return null
  }

  return { AccountID: props.accountId, Folders: folders, UseListStatusIfPossible: true }
})

const countsQuery = useGetRelevantFoldersInformationQuery(countsParams)

watch(
  () => countsQuery.data.value,
  (result) => {
    const payload = result as { Counts?: FolderCountsMap } | undefined

    if (payload?.Counts) {
      folderCounts.value = mergeFolderCounts(folderCounts.value, payload.Counts)
    }
  },
  { immediate: true },
)

const countedCollection = computed(() => {
  const collection = folderTree.value?.collection

  if (!collection) {
    return null
  }

  return Object.keys(folderCounts.value).length > 0
    ? applyFolderCounts(collection, folderCounts.value)
    : collection
})

watch(
  countedCollection,
  (collection) => {
    orderedRootFolders.value = collection ? [...collection] : []
  },
  { immediate: true },
)

const rootFolders = computed(() => orderedRootFolders.value)

const totalMessageCount = computed(() => {
  const folders = flattenMailFolders(rootFolders.value)

  return folders.reduce((sum, folder) => sum + folder.messageCount, 0)
})

const allowTemplateFolders = computed(() => parseMailAccountsModuleSettings().allowTemplateFolders)
const allowImportExport = computed(() => isClientModuleAvailable('ImportExportMailPlugin'))
const moduleSettings = computed(() => parseMailAccountsModuleSettings())
const foldersReady = computed(
  () =>
    !foldersQuery.isLoading.value &&
    !foldersQuery.isFetching.value &&
    foldersQuery.data.value != null,
)
const foldersLoading = computed(
  () => foldersQuery.isLoading.value || (foldersQuery.isFetching.value && !foldersReady.value),
)
const foldersLoadError = computed(() => foldersQuery.isError.value)

function refetchFolders(): Promise<unknown> {
  return foldersQuery.refetch()
}

function getCreateFolderOptions() {
  return buildFolderSelectOptions(rootFolders.value, {
    emptyOptionLabel: t('MAILWEBCLIENT/LABEL_NO_PARENT_FOLDER'),
    enableSystem: true,
    ignoreCanBeSelected: true,
  })
}

async function openCreateFolderPopup(): Promise<void> {
  const tree = folderTree.value

  if (!tree || !foldersReady.value) {
    return
  }

  try {
    await modal.openModal(
      CreateFolderPopup,
      {
        accountId: props.accountId,
        folderOptions: getCreateFolderOptions(),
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

async function openSetSystemFoldersPopup(): Promise<void> {
  const tree = folderTree.value

  if (!tree || !foldersReady.value) {
    return
  }

  const systemFolders = getAssignedSystemFolderFullNames(rootFolders.value)

  try {
    await modal.openModal(
      SetSystemFoldersPopup,
      {
        accountId: props.accountId,
        folderOptions: buildSystemFolderSelectOptions(rootFolders.value),
        initialSent: systemFolders.sent,
        initialDrafts: systemFolders.drafts,
        initialTrash: systemFolders.trash,
        initialSpam: systemFolders.spam,
        allowSpamFolder: moduleSettings.value.allowSpamFolder,
        refetchFolders,
      },
      {
        rootClass: 'popup folders_setup',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    )
  } catch {
    // Modal dismissed.
  }
}

async function openImportExportPopup(): Promise<void> {
  if (!foldersReady.value) {
    return
  }

  const folderOptions = buildFolderSelectOptions(rootFolders.value, {
    enableSystem: true,
    ignoreCanBeSelected: true,
  })

  try {
    await modal.openModal(
      ImportExportMailPopup,
      {
        accountId: props.accountId,
        folderOptions,
      },
      {
        rootClass: 'popup import_export',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    )

    await foldersQuery.refetch()
  } catch {
    // Modal dismissed.
  }
}

async function onFolderChanged(): Promise<void> {
  await foldersQuery.refetch()
}

function onAttemptDeleteNonempty(): void {
  highlighted.value = true
  window.setTimeout(() => {
    highlighted.value = false
  }, 500)
}

function onDragStart(folder: MailFolder): void {
  draggedFolder.value = folder
}

function onDragEnd(): void {
  draggedFolder.value = null
}

async function scheduleFoldersOrderUpdate(): Promise<void> {
  if (orderUpdateTimer != null) {
    window.clearTimeout(orderUpdateTimer)
  }

  // Legacy: AccountFoldersPaneView.afterMove = _.debounce(folderListOrderUpdate, 3000)
  orderUpdateTimer = window.setTimeout(async () => {
    const folderList = flattenFolderFullNames(rootFolders.value)

    try {
      await updateOrderMutation.mutateAsync({
        AccountID: props.accountId,
        FolderList: folderList,
      })
    } catch {
      await foldersQuery.refetch()
    }
  }, 3000)
}

function onDropOn(payload: { folder: MailFolder; placeAfter: boolean }): void {
  if (!draggedFolder.value) {
    return
  }

  const reordered = reorderFolderAmongSiblings(
    orderedRootFolders.value,
    draggedFolder.value.fullName,
    payload.folder.fullName,
    payload.placeAfter,
  )

  if (reordered) {
    orderedRootFolders.value = reordered
    void scheduleFoldersOrderUpdate()
  }

  draggedFolder.value = null
}

function hasUnsavedChanges(): boolean {
  return false
}

function populate(): void {
  void foldersQuery.refetch()
}

watch(() => props.accountId, populate, { immediate: true })
onMounted(() => emit('registerLifecycle', { hasUnsavedChanges, revert: populate, onShow: populate }))
onBeforeUnmount(() => {
  if (orderUpdateTimer != null) {
    window.clearTimeout(orderUpdateTimer)
  }
})
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <span v-if="foldersLoading" class="list_notification">
        <span class="description">{{ t('COREWEBCLIENT/INFO_LOADING') }}</span>
      </span>
      <span v-else-if="foldersLoadError" class="list_notification">
        <span class="description">{{ t('COREWEBCLIENT/ERROR_UNKNOWN') }}</span>
      </span>
      <div v-else class="folders items_list">
        <AccountFolderSettingsItem
          v-for="folder in rootFolders"
          :key="folder.fullNameHash"
          :folder="folder"
          :account-id="accountId"
          :tree-folders="rootFolders"
          :sibling-count="rootFolders.length"
          :draggable="true"
          :refetch-folders="refetchFolders"
          @changed="onFolderChanged()"
          @attempt-delete-nonempty="onAttemptDeleteNonempty()"
          @drag-start="onDragStart($event)"
          @drag-end="onDragEnd()"
          @drop-on="onDropOn($event)"
        />

        <div class="item canSelect total">
          <span class="title">
            <span class="count" :class="{ 'allow-template-folders': allowTemplateFolders }">
              {{ totalMessageCount }}
            </span>
            <span class="name">
              <span class="text">{{ t('MAILWEBCLIENT/LABEL_TOTAL') }}</span>
            </span>
          </span>
        </div>
      </div>

      <div class="hint" :class="{ highlight: highlighted }">
        {{ t('MAILWEBCLIENT/INFO_DELETING_NONEMPTY_FOLDERS') }}
      </div>
      <div class="hint">{{ t('MAILWEBCLIENT/INFO_SETUP_SPECIAL_FOLDERS') }}</div>

      <div class="buttons">
        <span
          class="button"
          data-test-id="settings-mail-add-folder"
          :class="{ disabled: !foldersReady }"
          @click="openCreateFolderPopup()"
        >
          {{ t('MAILWEBCLIENT/ACTION_ADD_NEW_FOLDER') }}
        </span>
        {{ ' ' }}
        <span
          class="button"
          :class="{ disabled: !foldersReady }"
          @click="openSetSystemFoldersPopup()"
        >
          {{ t('MAILWEBCLIENT/ACTION_SETUP_SPECIAL_FOLDERS') }}
        </span>
      </div>
      <div v-if="allowImportExport" class="buttons">
        <span
          class="button"
          :class="{ disabled: !foldersReady }"
          @click="openImportExportPopup()"
        >
          {{ t('IMPORTEXPORTMAILPLUGIN/IMPORT_EXPORT_BUTTON') }}
        </span>
      </div>
    </div>
  </div>
</template>
