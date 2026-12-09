<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { t } from '@/commons/i18n/i18n'

import {
  getImportExportDownloadUrl,
  postImportExportMailMethod,
  uploadImportMailArchive,
} from '../../../../utils/importExportMailApi'
import type { FolderSelectOption } from '../../../../utils/accountFolderSettingsHelpers'

const props = defineProps<{
  accountId: number
  folderOptions: FolderSelectOption[]
}>()

const { reject } = useModalInstance()
const { showError, showReport } = useReportPanel()
const settingsStore = useSettingsStore()

const selectedFolder = ref(props.folderOptions[0]?.fullName ?? '')
const zipFile = ref('')
const status = ref('')
const importButtonText = ref(t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_IMPORT'))
const exportButtonText = ref(t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_EXPORT'))
const fileInput = ref<HTMLInputElement | null>(null)

const uploadSizeLimitMb = computed(() =>
  settingsStore.getNumber('ImportExportMailPlugin.UploadSizeLimitMb', 100),
)

const processing = computed(
  () => status.value !== '' && status.value !== 'ready' && status.value !== 'error',
)

let statusTimer: number | undefined

onMounted(() => {
  if (selectedFolder.value === '' && props.folderOptions.length > 0) {
    selectedFolder.value = props.folderOptions[0]?.fullName ?? ''
  }
})

onBeforeUnmount(() => {
  if (statusTimer != null) {
    window.clearTimeout(statusTimer)
  }
})

function scheduleStatusCheck(): void {
  if (statusTimer != null) {
    window.clearTimeout(statusTimer)
  }

  statusTimer = window.setTimeout(() => {
    void checkExportStatus()
  }, 10_000)
}

async function checkExportStatus(): Promise<void> {
  if (status.value === '' || zipFile.value === '') {
    return
  }

  scheduleStatusCheck()

  try {
    const result = (await postImportExportMailMethod('ExportMailStatus', {
      Zip: zipFile.value,
    })) as { Status?: string }

    if (result.Status) {
      status.value = result.Status

      if (result.Status === 'ready') {
        exportButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_DOWNLOAD_ZIP')

        if (statusTimer != null) {
          window.clearTimeout(statusTimer)
        }
      } else if (result.Status === 'error') {
        showError(t('IMPORTEXPORTMAILPLUGIN/POPUP_ERROR_GENERATE_ZIP'))
        exportButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_EXPORT')

        if (statusTimer != null) {
          window.clearTimeout(statusTimer)
        }
      }
    }
  } catch {
    // Error already shown by API wrapper.
  }
}

async function exportMail(): Promise<void> {
  if (processing.value) {
    return
  }

  if (status.value === '') {
    status.value = 'prepare'

    try {
      const result = (await postImportExportMailMethod('ExportMailPrepare', {})) as {
        Zip?: string
      }

      if (result.Zip) {
        zipFile.value = result.Zip
        exportButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_GENERATING_ZIP')

        await postImportExportMailMethod('ExportMailGenerate', {
          AccountId: props.accountId,
          Folder: selectedFolder.value,
          Zip: zipFile.value,
        })

        scheduleStatusCheck()
      }
    } catch {
      status.value = ''
      exportButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_EXPORT')
    }

    return
  }

  if (status.value === 'ready') {
    window.location.href = getImportExportDownloadUrl(zipFile.value)
    status.value = ''
    zipFile.value = ''
    exportButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_EXPORT')
  }
}

function openFilePicker(): void {
  if (processing.value) {
    return
  }

  fileInput.value?.click()
}

async function onFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  input.value = ''

  if (!file) {
    return
  }

  if (uploadSizeLimitMb.value > 0 && file.size / (1024 * 1024) > uploadSizeLimitMb.value) {
    showError(
      t('IMPORTEXPORTMAILPLUGIN/ERROR_SIZE_LIMIT', { SIZE: String(uploadSizeLimitMb.value) }),
    )
    return
  }

  status.value = 'upload'
  importButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_IMPORTING_ZIP')

  try {
    await uploadImportMailArchive({
      accountId: props.accountId,
      folder: selectedFolder.value,
      file,
    })

    showReport(t('IMPORTEXPORTMAILPLUGIN/INFO_UPLOAD_COMPLETED'))
  } catch {
    // Error already shown by API wrapper.
  } finally {
    status.value = ''
    importButtonText.value = t('IMPORTEXPORTMAILPLUGIN/POPUP_ACTION_IMPORT')
  }
}
</script>

<template>
  <span class="popup_heading">{{ t('IMPORTEXPORTMAILPLUGIN/POPUP_HEADER') }}</span>
  <div class="fields">
    <div class="fieldset">
      <div class="hint" v-html="t('IMPORTEXPORTMAILPLUGIN/POPUP_DESCRIPTION')"></div>
      <div class="row">
        <span class="label">{{ t('IMPORTEXPORTMAILPLUGIN/POPUP_LABLE_FOLDER') }}</span>
        <select v-model="selectedFolder" class="value input">
          <option
            v-for="option in folderOptions"
            :key="option.fullName"
            :value="option.fullName"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
    </div>
    <div class="buttons">
      <input
        ref="fileInput"
        type="file"
        accept=".zip,application/zip"
        class="hidden"
        @change="onFileSelected($event)"
      />
      <span class="button" :class="{ disabled: processing }" @click="openFilePicker()">
        {{ importButtonText }}
      </span>
      <span class="button" :class="{ disabled: processing }" @click="exportMail()">
        {{ exportButtonText }}
      </span>
      <span class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.hidden {
  display: none;
}
</style>
