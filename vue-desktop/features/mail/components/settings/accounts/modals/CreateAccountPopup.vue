<script setup lang="ts">
import { ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useCreateMailAccountMutation } from '../../../../queries/updateMailAccount.mutation'
import ServerPairPropertiesForm from '../ServerPairPropertiesForm.vue'
import { addMailAccountToBootstrap } from '../../../../utils/updateMailAccountsBootstrap'

const props = defineProps<{
  friendlyName?: string
  email?: string
  incomingPassword?: string
}>()

const { resolve, reject } = useModalInstance()
const { showError } = useReportPanel()
const createMutation = useCreateMailAccountMutation()

const friendlyName = ref(props.friendlyName ?? '')
const email = ref(props.email ?? '')
const incomingLogin = ref(props.email ?? '')
const incomingPassword = ref(props.incomingPassword ?? '')
const loading = ref(false)

const serverPairRef = ref<InstanceType<typeof ServerPairPropertiesForm> | null>(null)

async function save(): Promise<void> {
  const trimmedEmail = email.value.trim()
  const trimmedLogin = incomingLogin.value.trim()
  const trimmedPassword = incomingPassword.value.trim()

  if (trimmedEmail === '' || trimmedLogin === '' || trimmedPassword === '') {
    showError(t('COREWEBCLIENT/ERROR_REQUIRED_FIELDS_EMPTY'))
    return
  }

  const serverPair = serverPairRef.value

  if (!serverPair?.validateBeforeSave()) {
    showError(t('COREWEBCLIENT/ERROR_REQUIRED_FIELDS_EMPTY'))
    return
  }

  loading.value = true

  try {
    const rawAccount = await createMutation.mutateAsync({
      FriendlyName: friendlyName.value.trim(),
      Email: trimmedEmail,
      IncomingLogin: trimmedLogin,
      IncomingPassword: trimmedPassword,
      Server: serverPair.getParametersForSave(),
    })

    const account = addMailAccountToBootstrap(rawAccount)

    if (account) {
      resolve(account.AccountID)
    } else {
      resolve(true)
    }
  } catch {
    // Error already shown by API wrapper.
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_ADD_NEW_ACCOUNT') }}</span>

  <div class="fields">
    <div class="fieldset">
      <div class="row name">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_YOUR_NAME') }}</span>
        <input
          v-model="friendlyName"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="65"
        />
      </div>
      <div class="row email">
        <span class="label required">{{ t('COREWEBCLIENT/LABEL_EMAIL') }}</span>
        <input v-model="email" class="value input" spellcheck="false" type="text" maxlength="255" />
      </div>
      <div class="row login">
        <span class="label required">{{ t('COREWEBCLIENT/LABEL_LOGIN') }}</span>
        <input
          v-model="incomingLogin"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="255"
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
        />
      </div>

      <ServerPairPropertiesForm ref="serverPairRef" pair-id="acc_create" :load-servers="true" />
    </div>

    <div class="buttons">
      <span v-if="!loading" class="button" @click="save()">
        {{ t('COREWEBCLIENT/ACTION_SAVE') }}
      </span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
