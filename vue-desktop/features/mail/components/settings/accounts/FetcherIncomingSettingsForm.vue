<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { t } from '@/commons/i18n/i18n'

import { useMailAccountsSettings } from '../../../composables/useMailAccountsSettings'
import { useGetMailFoldersQuery } from '../../../queries/getFolders.query'

import type { MailFetcher } from '../../../types/mailAccountSettings'
import { FAKE_PASSWORD } from '../../../types/mailAccountSettings'
import { buildFolderSelectOptions } from '../../../utils/accountFolderSettingsHelpers'
import { parseMailFoldersResponse } from '../../../utils/parseMailFolders'
import { useMailServerPropertiesFields } from '../../../composables/useMailServerPropertiesFields'
import { useDeleteFetcherMutation } from '../../../queries/deleteFetcher.mutation'
import { useUpdateFetcherMutation } from '../../../queries/updateFetcher.mutation'
import ServerPropertiesFields from './ServerPropertiesFields.vue'

const props = defineProps<{ fetcher: MailFetcher }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
  removed: []
}>()

const { refetchChildren } = useMailAccountsSettings()
const settingsStore = useSettingsStore()
const updateMutation = useUpdateFetcherMutation()
const deleteMutation = useDeleteFetcherMutation()
const modal = useModal()
const { showReport } = useReportPanel()

const isEnabled = ref(false)
const {
  server: incomingServer,
  port: incomingPort,
  useSsl: incomingUseSsl,
} = useMailServerPropertiesFields(110, 995)
const incomingPassword = ref(FAKE_PASSWORD)
const folder = ref('')
const leaveMessagesOnServer = ref(false)

const accountId = computed(() => props.fetcher.IdAccount)
const foldersQuery = useGetMailFoldersQuery(accountId)
const folderTree = computed(() => {
  if (foldersQuery.data.value == null) {
    return null
  }

  return parseMailFoldersResponse(
    props.fetcher.IdAccount,
    foldersQuery.data.value,
    settingsStore.mailModuleSettings,
    0,
  )
})
const folderOptions = computed(() => {
  if (!folderTree.value) {
    return []
  }

  return buildFolderSelectOptions(folderTree.value.collection, {
    enableSystem: true,
    ignoreCanBeSelected: true,
  })
})
const showFolderSelect = computed(() => folderOptions.value.length > 1)
const fetcherIntervalHint = computed(() => {
  const interval = props.fetcher.CheckInterval

  if (interval <= 0) {
    return ''
  }

  return t('MAILWEBCLIENT/INFO_POP3_FETCHER_PLURAL', { INTERVAL: String(interval) }, undefined, interval)
})
const isSaving = computed(
  () => updateMutation.isPending.value || deleteMutation.isPending.value,
)

function populate(): void {
  isEnabled.value = props.fetcher.IsEnabled
  incomingServer.value = props.fetcher.IncomingServer
  incomingPort.value = props.fetcher.IncomingPort
  incomingUseSsl.value = props.fetcher.IncomingUseSsl
  incomingPassword.value = FAKE_PASSWORD
  folder.value = props.fetcher.Folder
  leaveMessagesOnServer.value = props.fetcher.LeaveMessagesOnServer
}

watch(() => props.fetcher, populate, { immediate: true })

function hasUnsavedChanges(): boolean {
  return (
    isEnabled.value !== props.fetcher.IsEnabled ||
    incomingServer.value !== props.fetcher.IncomingServer ||
    incomingPort.value !== props.fetcher.IncomingPort ||
    incomingUseSsl.value !== props.fetcher.IncomingUseSsl ||
    incomingPassword.value !== FAKE_PASSWORD ||
    folder.value !== props.fetcher.Folder ||
    leaveMessagesOnServer.value !== props.fetcher.LeaveMessagesOnServer
  )
}

async function save(): Promise<void> {
  if (!hasUnsavedChanges()) {
    return
  }

  const parameters: Record<string, unknown> = {
    FetcherId: props.fetcher.EntityId,
    IsEnabled: isEnabled.value,
    Folder: folder.value,
    IncomingServer: incomingServer.value,
    IncomingPort: incomingPort.value,
    IncomingUseSsl: incomingUseSsl.value,
    LeaveMessagesOnServer: leaveMessagesOnServer.value,
  }

  if (incomingPassword.value !== FAKE_PASSWORD) {
    parameters.IncomingPassword = incomingPassword.value
  }

  try {
    await updateMutation.mutateAsync(parameters)
    await refetchChildren()
    populate()
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
  } catch {
    // Error already shown by API wrapper.
  }
}

async function removeFetcher(): Promise<void> {
  try {
    await modal.confirm({ message: t('MAILWEBCLIENT/CONFIRM_REMOVE_FETCHER') })
  } catch {
    return
  }

  try {
    await deleteMutation.mutateAsync({ FetcherId: props.fetcher.EntityId })
    await refetchChildren()
    emit('removed')
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
  } catch {
    // Error already shown by API wrapper.
  }
}

onMounted(emitLifecycle)
watch(() => props.fetcher, emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', {
    hasUnsavedChanges,
    revert: populate,
    onShow: () => {
      void foldersQuery.refetch()
      populate()
    },
  })
}
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <label class="custom_checkbox" :class="{ checked: isEnabled }">
          <span class="icon"></span>
          <input id="incoming_mail_enabled" v-model="isEnabled" type="checkbox" />
        </label>
        <label for="incoming_mail_enabled">{{ t('MAILWEBCLIENT/LABEL_ENABLED') }}</label>
      </div>
      <div v-if="fetcherIntervalHint" class="row hint">
        <span>{{ fetcherIntervalHint }}</span>
      </div>
      <ServerPropertiesFields
        :label="t('MAILWEBCLIENT/LABEL_POP3_SERVER')"
        server-id="fetcher_edit_incoming"
        :server="incomingServer"
        :port="incomingPort"
        :use-ssl="incomingUseSsl"
        :disabled="!isEnabled"
        @update:server="incomingServer = $event"
        @update:port="incomingPort = $event"
        @update:use-ssl="incomingUseSsl = $event"
      />
      <div class="row login">
        <span class="label">{{ t('COREWEBCLIENT/LABEL_LOGIN') }}</span>
        <span class="value text">{{ fetcher.IncomingLogin }}</span>
      </div>
      <div class="row password">
        <span class="label required">{{ t('COREWEBCLIENT/LABEL_PASSWORD') }}</span>
        <input
          v-model="incomingPassword"
          class="value input"
          spellcheck="false"
          autocomplete="new-password"
          type="password"
          maxlength="255"
          :disabled="!isEnabled"
        />
      </div>
      <div class="row folder">
        <span class="label required">{{ t('MAILWEBCLIENT/LABEL_TARGET_FOLDER') }}</span>
        <span v-if="!showFolderSelect">{{ t('MAILWEBCLIENT/INFO_WAITING_FOLDER_LIST') }}</span>
        <select v-if="showFolderSelect" v-model="folder" class="value input" :disabled="!isEnabled">
          <option
            v-for="option in folderOptions"
            :key="option.fullName"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
      </div>
      <div class="row hint">
        <span>{{ t('MAILWEBCLIENT/INFO_FETCHER_STORE') }}</span>
      </div>
      <div class="row">
        <label class="custom_checkbox" :class="{ checked: leaveMessagesOnServer }">
          <span class="icon"></span>
          <input v-model="leaveMessagesOnServer" type="checkbox" :disabled="!isEnabled" />
        </label>
        <label>{{ t('MAILWEBCLIENT/LABEL_LEAVE_MESSAGES_ON_SERVER') }}</label>
      </div>
      <div class="row">
        <span class="link" @click="removeFetcher()">{{ t('MAILWEBCLIENT/ACTION_REMOVE_FETCHER') }}</span>
      </div>
    </div>
    <div class="buttons">
      <span v-if="!isSaving" class="button" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>
