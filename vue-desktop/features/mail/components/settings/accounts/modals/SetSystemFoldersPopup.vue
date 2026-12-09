<script setup lang="ts">
import { ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import type { FolderSelectOption } from '../../../../utils/accountFolderSettingsHelpers'
import { useSetupSystemFoldersMutation } from '../../../../queries/setupSystemFolders.mutation'

const props = defineProps<{
  accountId: number
  folderOptions: FolderSelectOption[]
  initialSent: string
  initialDrafts: string
  initialTrash: string
  initialSpam: string
  allowSpamFolder: boolean
  refetchFolders: () => Promise<unknown>
}>()

const { resolve, reject } = useModalInstance()
const { showReport } = useReportPanel()
const setupMutation = useSetupSystemFoldersMutation()

const sent = ref(props.initialSent)
const drafts = ref(props.initialDrafts)
const trash = ref(props.initialTrash)
const spam = ref(props.initialSpam)
const loading = ref(false)

function hasChanges(): boolean {
  return (
    sent.value !== props.initialSent ||
    drafts.value !== props.initialDrafts ||
    trash.value !== props.initialTrash ||
    spam.value !== props.initialSpam
  )
}

async function apply(): Promise<void> {
  if (loading.value) {
    return
  }

  if (!hasChanges()) {
    resolve(true)
    return
  }

  loading.value = true

  try {
    await setupMutation.mutateAsync({
      AccountID: props.accountId,
      Sent: sent.value,
      Drafts: drafts.value,
      Trash: trash.value,
      Spam: spam.value,
    })

    await props.refetchFolders()
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    resolve(true)
  } catch {
    await props.refetchFolders()
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_SETUP_SPECIAL_FOLDERS') }}</span>
  <div class="fields">
    <div class="fieldset">
      <div class="hint">{{ t('MAILWEBCLIENT/INFO_SPECIAL_FOLDERS') }}</div>
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_FOLDER_SENT') }}</span>
        <select v-model="sent" class="value input" :disabled="loading">
          <option
            v-for="option in folderOptions"
            :key="`sent-${option.fullName || option.translatedDisplayName}`"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_FOLDER_DRAFTS') }}</span>
        <select v-model="drafts" class="value input" :disabled="loading">
          <option
            v-for="option in folderOptions"
            :key="`drafts-${option.fullName || option.translatedDisplayName}`"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_FOLDER_TRASH') }}</span>
        <select v-model="trash" class="value input" :disabled="loading">
          <option
            v-for="option in folderOptions"
            :key="`trash-${option.fullName || option.translatedDisplayName}`"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
      <div v-if="allowSpamFolder" class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_FOLDER_SPAM') }}</span>
        <select v-model="spam" class="value input" :disabled="loading">
          <option
            v-for="option in folderOptions"
            :key="`spam-${option.fullName || option.translatedDisplayName}`"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
    </div>
    <div class="buttons">
      <span v-if="!loading" class="button" @click="apply()">{{ t('COREWEBCLIENT/ACTION_OK') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
