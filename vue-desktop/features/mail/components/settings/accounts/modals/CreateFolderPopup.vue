<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import type { FolderSelectOption } from '../../../../utils/accountFolderSettingsHelpers'
import { useCreateFolderMutation } from '../../../../queries/createMailFolder.mutation'

const props = defineProps<{
  accountId: number
  folderOptions: FolderSelectOption[]
  namespaceFolder: string
  delimiter: string
  refetchFolders: () => Promise<unknown>
}>()

const { resolve, reject } = useModalInstance()
const { showReport } = useReportPanel()
const createMutation = useCreateFolderMutation()

const folderName = ref('')
const parentFolder = ref('')
const loading = ref(false)
const folderNameInputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  folderNameInputRef.value?.focus()
})

function getParentFolderForSave(): string {
  const trimmedParent = parentFolder.value.trim()

  if (trimmedParent !== '') {
    return trimmedParent
  }

  return props.namespaceFolder
}

async function save(): Promise<void> {
  if (loading.value) {
    return
  }

  const trimmedName = folderName.value.trim()

  if (trimmedName === '') {
    folderNameInputRef.value?.focus()
    return
  }

  loading.value = true

  try {
    await createMutation.mutateAsync({
      AccountID: props.accountId,
      FolderNameInUtf8: trimmedName,
      FolderParentFullNameRaw: getParentFolderForSave(),
      Delimiter: props.delimiter,
    })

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
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_NEW_FOLDER') }}</span>
  <div class="fields" data-test-id="mail-create-folder-dialog">
    <div class="fieldset">
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_PARENT_FOLDER') }}</span>
        <select v-model="parentFolder" class="value input">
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
          v-model="folderName"
          class="value input"
          data-test-id="mail-create-folder-name"
          spellcheck="false"
          type="text"
          maxlength="30"
          @keydown.enter.prevent="save()"
        />
      </div>
    </div>
    <div class="buttons">
      <span v-if="!loading" class="button" data-test-id="mail-create-folder-ok" @click="save()">{{ t('COREWEBCLIENT/ACTION_OK') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
