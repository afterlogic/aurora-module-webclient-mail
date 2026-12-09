<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import type { FolderSelectOption } from '../../../../utils/accountFolderSettingsHelpers'
import type { MailFolder } from '../../../../utils/mailFolder'
import { useRenameFolderMutation } from '../../../../queries/renameMailFolder.mutation'

const props = defineProps<{
  accountId: number
  folder: MailFolder
  folderOptions: FolderSelectOption[]
  refetchFolders: () => Promise<unknown>
}>()

const { resolve, reject } = useModalInstance()
const { showReport } = useReportPanel()
const renameMutation = useRenameFolderMutation()

const parentFolder = ref(props.folder.parentFullName)
const newFolderName = ref(props.folder.name)
const loading = ref(false)
const folderNameInputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  folderNameInputRef.value?.focus()
})

async function save(): Promise<void> {
  if (loading.value) {
    return
  }

  const trimmedName = newFolderName.value.trim()

  if (trimmedName === '') {
    folderNameInputRef.value?.focus()
    return
  }

  const parentChanged = parentFolder.value !== props.folder.parentFullName
  const nameChanged = trimmedName !== props.folder.name

  if (!parentChanged && !nameChanged) {
    resolve(true)
    return
  }

  loading.value = true

  try {
    const parameters: Record<string, unknown> = {
      AccountID: props.accountId,
      PrevFolderFullNameRaw: props.folder.fullName,
      NewFolderNameInUtf8: trimmedName,
      ChangeParent: parentChanged,
    }

    if (parentChanged) {
      parameters.NewParentFolder = parentFolder.value
    }

    await renameMutation.mutateAsync(parameters)
    await props.refetchFolders()
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    resolve(true)
  } catch {
    // Error already shown by API wrapper.
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_EDIT_FOLDER') }}</span>
  <div class="fields" data-test-id="mail-edit-folder-dialog">
    <div class="fieldset">
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_PARENT_FOLDER') }}</span>
        <select v-model="parentFolder" class="value input" :disabled="loading">
          <option
            v-for="option in folderOptions"
            :key="option.fullName || option.translatedDisplayName"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
      <div class="row">
        <span class="label required">{{ t('MAILWEBCLIENT/LABEL_FOLDER_NAME') }}</span>
        <input
          ref="folderNameInputRef"
          v-model="newFolderName"
          class="value input"
          data-test-id="mail-edit-folder-name"
          spellcheck="false"
          type="text"
          maxlength="30"
          :disabled="loading"
          @keydown.enter.prevent="save()"
        />
      </div>
    </div>
    <div class="buttons">
      <span v-if="!loading" class="button" data-test-id="mail-edit-folder-save" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
