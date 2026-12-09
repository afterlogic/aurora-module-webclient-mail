<script setup lang="ts">
import { computed, ref } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'

import { useManageFolderButtons } from '../../../composables/useManageFolderButtons'
import { FolderType } from '../../../config/folderTypes'

import { parseMailAccountsModuleSettings } from '../../../utils/mailAccountsSettings'
import {
  buildFolderSelectOptionsForEdit,
  canDeleteSettingsFolder,
  canRenameSettingsFolder,
  canSubscribeSettingsFolder,
  getFolderUsedAsLabel,
  isSettingsSystemFolder,
  isTemplateFolderTriggerVisible,
} from '../../../utils/accountFolderSettingsHelpers'
import type { MailFolder } from '../../../utils/mailFolder'
import EditFolderPopup from './modals/EditFolderPopup.vue'
import { useDeleteFolderMutation } from '../../../queries/deleteMailFolder.mutation'
import { useRenameFolderMutation } from '../../../queries/renameMailFolder.mutation'
import { useSetAlwaysRefreshFolderMutation } from '../../../queries/setAlwaysRefreshFolder.mutation'
import { useSetTemplateFolderTypeMutation } from '../../../queries/setTemplateFolderType.mutation'
import { useSubscribeFolderMutation } from '../../../queries/subscribeFolder.mutation'

const props = defineProps<{
  folder: MailFolder
  accountId: number
  treeFolders: MailFolder[]
  refetchFolders: () => Promise<unknown>
  draggable?: boolean
  /** Number of siblings in this folder's sortable list (legacy connectClass group). */
  siblingCount?: number
}>()

const emit = defineEmits<{
  changed: []
  attemptDeleteNonempty: []
  dragStart: [folder: MailFolder]
  dragEnd: []
  dropOn: [payload: { folder: MailFolder; placeAfter: boolean }]
}>()

const moduleSettings = computed(() => parseMailAccountsModuleSettings())
const modal = useModal()
const { manageFolderButtons } = useManageFolderButtons()

const subscribed = ref(props.folder.subscribed)
const alwaysRefresh = ref(props.folder.alwaysRefresh)
const isTemplateStorage = ref(props.folder.isTemplateStorage)
const folderType = ref(props.folder.type)
const edited = ref(false)
const nameForEdit = ref(props.folder.name)
const dropPlaceAfter = ref(false)

const deleteMutation = useDeleteFolderMutation()
const subscribeMutation = useSubscribeFolderMutation()
const alwaysRefreshMutation = useSetAlwaysRefreshFolderMutation()
const templateMutation = useSetTemplateFolderTypeMutation()
const renameMutation = useRenameFolderMutation()

const levelClass = computed(() => `folder-level${props.folder.displayedLevel + 1}`)
const isSystemFolder = computed(() => isSettingsSystemFolder(props.folder))
const canRename = computed(() => canRenameSettingsFolder(props.folder))
const canSubscribe = computed(() =>
  canSubscribeSettingsFolder(props.folder, moduleSettings.value.ignoreImapSubscription),
)
const canDelete = computed(() => canDeleteSettingsFolder(props.folder))
const showTemplateTrigger = computed(() =>
  isTemplateFolderTriggerVisible(props.folder, moduleSettings.value.allowTemplateFolders),
)
const usedAsLabel = computed(() => getFolderUsedAsLabel(props.folder))
const showMovedWithMouse = computed(() => props.draggable !== false)
/**
 * Legacy AccountFolderItemMovedWithMouse: cannotDrag when parent.subfolders().length === 1.
 * Root list never sets this (parent view has no subfolders) — only nested only-children.
 */
const showCannotDrag = computed(
  () =>
    (props.siblingCount ?? 0) === 1 &&
    props.folder.parentFullName !== '',
)

function syncFromFolder(): void {
  subscribed.value = props.folder.subscribed
  alwaysRefresh.value = props.folder.alwaysRefresh
  isTemplateStorage.value = props.folder.isTemplateStorage
  folderType.value = props.folder.type
  nameForEdit.value = props.folder.name
}

syncFromFolder()

function openEditFolderPopup(): void {
  if (!props.folder.selectable || isSystemFolder.value) {
    return
  }

  modal.openModalWithoutPromise(
    EditFolderPopup,
    {
      accountId: props.accountId,
      folder: props.folder,
      folderOptions: buildFolderSelectOptionsForEdit(props.treeFolders, props.folder.fullName),
      refetchFolders: props.refetchFolders,
    },
    {
      rootClass: 'popup add_folder',
      closeOnBackdropClick: true,
      closeOnEscape: true,
    },
  )
}

async function onSubscribeClick(): Promise<void> {
  if (!canSubscribe.value) {
    return
  }

  const nextValue = !subscribed.value
  subscribed.value = nextValue

  try {
    await subscribeMutation.mutateAsync({
      AccountID: props.accountId,
      Folder: props.folder.fullName,
      SetAction: nextValue,
    })
  } catch {
    subscribed.value = !nextValue
    emit('changed')
  }
}

async function onDeleteClick(): Promise<void> {
  if (canDelete.value) {
    try {
      await modal.confirm({ message: t('MAILWEBCLIENT/CONFIRM_DELETE_FOLDER') })
    } catch {
      return
    }

    try {
      await deleteMutation.mutateAsync({
        AccountID: props.accountId,
        Folder: props.folder.fullName,
      })
      emit('changed')
    } catch {
      emit('changed')
    }
    return
  }

  emit('attemptDeleteNonempty')
}

async function triggerAlwaysRefreshState(): Promise<void> {
  if (!moduleSettings.value.allowAlwaysRefreshFolders) {
    return
  }

  const nextValue = !alwaysRefresh.value
  alwaysRefresh.value = nextValue

  try {
    await alwaysRefreshMutation.mutateAsync({
      AccountID: props.accountId,
      FolderFullName: props.folder.fullName,
      AlwaysRefresh: nextValue,
    })
  } catch {
    alwaysRefresh.value = !nextValue
    emit('changed')
  }
}

async function triggerTemplateState(): Promise<void> {
  if (!showTemplateTrigger.value) {
    return
  }

  const nextTemplate = !isTemplateStorage.value
  isTemplateStorage.value = nextTemplate
  folderType.value = nextTemplate ? FolderType.Template : FolderType.User

  try {
    await templateMutation.mutateAsync({
      AccountID: props.accountId,
      FolderFullName: props.folder.fullName,
      SetTemplate: nextTemplate,
    })
  } catch {
    isTemplateStorage.value = !nextTemplate
    folderType.value = props.folder.type
    emit('changed')
  }
}

function startNameEdit(): void {
  if (!canRename.value) {
    return
  }

  edited.value = true
  nameForEdit.value = props.folder.name
}

async function applyNameEdit(): Promise<void> {
  if (!edited.value) {
    return
  }

  const trimmedName = nameForEdit.value.trim()

  if (trimmedName !== '' && trimmedName !== props.folder.name) {
    try {
      await renameMutation.mutateAsync({
        AccountID: props.accountId,
        PrevFolderFullNameRaw: props.folder.fullName,
        NewFolderNameInUtf8: trimmedName,
        ChangeParent: false,
      })
      emit('changed')
    } catch {
      emit('changed')
    }
  }

  edited.value = false
}

function cancelNameEdit(): void {
  edited.value = false
  nameForEdit.value = props.folder.name
}

function onDragStart(event: DragEvent): void {
  if (!showMovedWithMouse.value || props.folder.isVirtual || edited.value) {
    event.preventDefault()
    return
  }

  event.stopPropagation()
  event.dataTransfer?.setData('text/plain', props.folder.fullName)
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
  }
  emit('dragStart', props.folder)
}

function onDragEnd(): void {
  dropPlaceAfter.value = false
  emit('dragEnd')
}

function onTitleDragOver(event: DragEvent): void {
  if (!showMovedWithMouse.value) {
    return
  }

  event.preventDefault()
  event.stopPropagation()

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }

  const target = event.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  dropPlaceAfter.value = event.clientY > rect.top + rect.height / 2
}

function onTitleDragLeave(event: DragEvent): void {
  const related = event.relatedTarget as Node | null
  const current = event.currentTarget as HTMLElement

  if (related && current.contains(related)) {
    return
  }

  dropPlaceAfter.value = false
}

function onTitleDrop(event: DragEvent): void {
  event.preventDefault()
  event.stopPropagation()

  const placeAfter = dropPlaceAfter.value
  dropPlaceAfter.value = false
  emit('dropOn', { folder: props.folder, placeAfter })
}
</script>

<template>
  <div
    v-if="!folder.isVirtual"
    class="item canSelect"
    data-test-id="settings-mail-folder-item"
    :class="[
      levelClass,
      {
        canDrag: showMovedWithMouse,
        canSubscribe,
        canRename,
        canDelete,
      },
    ]"
    :draggable="showMovedWithMouse && !edited"
    @dragstart="onDragStart($event)"
    @dragend="onDragEnd()"
  >
    <span
      class="title"
      :class="{ cannotDrag: showCannotDrag }"
      @dragover="onTitleDragOver($event)"
      @dragleave="onTitleDragLeave($event)"
      @drop="onTitleDrop($event)"
    >
      <span v-if="showMovedWithMouse" class="controls">
        <!-- Legacy: manageFolderButtons via MailWebclient::RegisterManageFolderButton -->
        <span
          v-for="button in manageFolderButtons"
          :key="button.id"
          class="button"
          :title="button.tooltip(folder)"
          :class="button.cssClasses(folder)"
          @click="button.handler(folder)"
        ></span>
        <span
          class="button"
          data-test-id="settings-mail-folder-edit"
          :title="t('MAILWEBCLIENT/LABEL_EDIT_FOLDER')"
          :class="{ 'edit-folder': !isSystemFolder && folder.selectable }"
          @click="openEditFolderPopup()"
        ></span>
        <span
          v-if="moduleSettings.allowAlwaysRefreshFolders"
          class="button always-refresh"
          :class="{ 'turned-on': alwaysRefresh }"
          :title="
            alwaysRefresh
              ? t('MAILWEBCLIENT/ACTION_TURN_ALWAYS_REFRESH_OFF')
              : t('MAILWEBCLIENT/ACTION_TURN_ALWAYS_REFRESH_ON')
          "
          @click="triggerAlwaysRefreshState()"
        ></span>
        <span
          v-if="moduleSettings.allowTemplateFolders"
          class="button"
          :class="{ 'turned-on': isTemplateStorage, template: showTemplateTrigger }"
          :title="
            isTemplateStorage
              ? t('MAILWEBCLIENT/ACTION_TURN_TEMPLATE_FOLDER_OFF')
              : t('MAILWEBCLIENT/ACTION_TURN_TEMPLATE_FOLDER_ON')
          "
          @click="triggerTemplateState()"
        ></span>
        <span
          v-if="!moduleSettings.ignoreImapSubscription"
          class="button subscribe"
          :class="{ subscribed, disabled: !canSubscribe }"
          :title="
            canSubscribe
              ? subscribed
                ? t('MAILWEBCLIENT/ACTION_HIDE_FOLDER')
                : t('MAILWEBCLIENT/ACTION_SHOW_FOLDER')
              : ''
          "
          @click="onSubscribeClick()"
        ></span>
        <span
          class="button"
          data-test-id="settings-mail-folder-delete"
          :class="{ delete: !isSystemFolder && folder.selectable, disabled: !canDelete }"
          :title="canDelete ? t('MAILWEBCLIENT/ACTION_DELETE_FOLDER') : ''"
          @click="onDeleteClick()"
        ></span>
      </span>

      <span class="count">{{ folder.messageCount }}</span>
      <span class="name">
        <span class="icon" :class="`type${folderType}`"></span> <span
          v-if="!edited"
          class="text"
          data-test-id="settings-mail-folder-name"
          @click="startNameEdit()"
        >
          {{ folder.name }}
        </span> <input
          v-else
          v-model="nameForEdit"
          class="input"
          data-test-id="settings-mail-folder-rename"
          spellcheck="false"
          type="text"
          maxlength="30"
          @keydown.enter="applyNameEdit()"
          @keydown.esc="cancelNameEdit()"
          @blur="applyNameEdit()"
        /> <span v-if="usedAsLabel" class="text">{{ usedAsLabel }}</span>
      </span>
    </span>

    <div v-if="folder.children.length > 0" class="children">
      <AccountFolderSettingsItem
        v-for="child in folder.children"
        :key="child.fullNameHash"
        :folder="child"
        :account-id="accountId"
        :tree-folders="treeFolders"
        :sibling-count="folder.children.length"
        :refetch-folders="refetchFolders"
        :draggable="draggable"
        @changed="emit('changed')"
        @attempt-delete-nonempty="emit('attemptDeleteNonempty')"
        @drag-start="emit('dragStart', $event)"
        @drag-end="emit('dragEnd')"
        @drop-on="emit('dropOn', $event)"
      />
    </div>
  </div>
</template>
