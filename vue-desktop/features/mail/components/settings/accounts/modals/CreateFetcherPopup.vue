<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { t } from '@/commons/i18n/i18n'

import { useMailServerPropertiesFields } from '../../../../composables/useMailServerPropertiesFields'
import { useCreateFetcherMutation } from '../../../../queries/createFetcher.mutation'
import { useGetMailFoldersQuery } from '../../../../queries/getFolders.query'
import { buildFolderSelectOptions } from '../../../../utils/accountFolderSettingsHelpers'
import { parseMailFoldersResponse } from '../../../../utils/parseMailFolders'
import CreateFolderPopup from './CreateFolderPopup.vue'
import ServerPropertiesFields from '../ServerPropertiesFields.vue'

const props = defineProps<{
  accountId: number
  refetchChildren: () => Promise<void>
}>()

const { resolve, reject } = useModalInstance()
const modal = useModal()
const { showReport, showError } = useReportPanel()
const settingsStore = useSettingsStore()
const createMutation = useCreateFetcherMutation()

const accountId = computed(() => props.accountId)
const foldersQuery = useGetMailFoldersQuery(accountId)
const { server: incomingServer, port: incomingPort, useSsl: incomingUseSsl, reset: resetIncoming } =
  useMailServerPropertiesFields(110, 995)

const incomingLogin = ref('')
const incomingPassword = ref('')
const folder = ref('')
const leaveMessagesOnServer = ref(true)
const loading = ref(false)
const newFolderCreating = ref(false)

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

onMounted(() => {
  resetIncoming()
  incomingLogin.value = ''
  incomingPassword.value = ''
  folder.value = ''
  leaveMessagesOnServer.value = true
  void foldersQuery.refetch()
})

function isEmptyRequiredFields(): boolean {
  if (incomingServer.value.trim() === '') {
    return true
  }

  if (incomingLogin.value.trim() === '') {
    return true
  }

  return incomingPassword.value.trim() === ''
}

async function save(): Promise<void> {
  if (isEmptyRequiredFields()) {
    showError(t('COREWEBCLIENT/ERROR_REQUIRED_FIELDS_EMPTY'))
    return
  }

  loading.value = true

  try {
    await createMutation.mutateAsync({
      AccountId: props.accountId,
      Folder: folder.value,
      IncomingServer: incomingServer.value.trim(),
      IncomingPort: incomingPort.value,
      IncomingUseSsl: incomingUseSsl.value,
      IncomingLogin: incomingLogin.value.trim(),
      IncomingPassword: incomingPassword.value,
      LeaveMessagesOnServer: leaveMessagesOnServer.value,
    })

    await props.refetchChildren()
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    resolve(true)
  } catch {
    // Error already shown by API wrapper.
  } finally {
    loading.value = false
  }
}

async function cancelPopup(): Promise<void> {
  if (!newFolderCreating.value) {
    reject()
  }
}

async function addNewFolder(): Promise<void> {
  const tree = folderTree.value

  if (!tree) {
    return
  }

  newFolderCreating.value = true

  try {
    await modal.openModal(
      CreateFolderPopup,
      {
        accountId: props.accountId,
        folderOptions: buildFolderSelectOptions(tree.collection, {
          emptyOptionLabel: t('MAILWEBCLIENT/LABEL_NO_PARENT_FOLDER'),
          enableSystem: true,
          ignoreCanBeSelected: true,
        }),
        namespaceFolder: tree.namespaceFolder,
        delimiter: tree.delimiter,
        refetchFolders: () => foldersQuery.refetch(),
      },
      {
        rootClass: 'popup add_folder',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    )

    await foldersQuery.refetch()
  } catch {
    // Modal dismissed.
  } finally {
    newFolderCreating.value = false
  }
}
</script>

<template>
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_ADD_NEW_FETCHER') }}</span>
  <div class="fields">
    <div class="fieldset">
      <ServerPropertiesFields
        :label="t('MAILWEBCLIENT/LABEL_POP3_SERVER')"
        server-id="fetcher_add_incoming"
        :server="incomingServer"
        :port="incomingPort"
        :use-ssl="incomingUseSsl"
        @update:server="incomingServer = $event"
        @update:port="incomingPort = $event"
        @update:use-ssl="incomingUseSsl = $event"
      />

      <div class="row login">
        <span class="label required">{{ t('COREWEBCLIENT/LABEL_LOGIN') }}</span>
        <input
          v-model="incomingLogin"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="255"
          @keydown.enter.prevent="save()"
        />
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
          @keydown.enter.prevent="save()"
        />
      </div>

      <div class="row folder">
        <span class="label required">{{ t('MAILWEBCLIENT/LABEL_TARGET_FOLDER') }}</span>
        <span v-if="!showFolderSelect">{{ t('MAILWEBCLIENT/INFO_WAITING_FOLDER_LIST') }}</span>
        <select v-if="showFolderSelect" v-model="folder" class="value input">
          <option
            v-for="option in folderOptions"
            :key="option.fullName"
            :value="option.fullName"
            :disabled="option.disabled"
          >
            {{ option.translatedDisplayName }}
          </option>
        </select>
        <span v-if="showFolderSelect" class="link" @click="addNewFolder()">
          {{ t('MAILWEBCLIENT/ACTION_ADD_NEW_FOLDER') }}
        </span>
      </div>

      <div class="row hint">
        <span>{{ t('MAILWEBCLIENT/INFO_FETCHER_STORE') }}</span>
      </div>

      <div class="row">
        <label class="custom_checkbox" :class="{ checked: leaveMessagesOnServer }">
          <span class="icon"></span>
          <input id="popup_leave_messages_on_server" v-model="leaveMessagesOnServer" type="checkbox" />
        </label>
        <label for="popup_leave_messages_on_server">{{ t('MAILWEBCLIENT/LABEL_LEAVE_MESSAGES_ON_SERVER') }}</label>
      </div>
    </div>
    <div class="buttons">
      <span v-if="!loading" class="button" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="cancelPopup()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
