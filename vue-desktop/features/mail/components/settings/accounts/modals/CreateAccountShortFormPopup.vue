<script setup lang="ts">
import { ref } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useCreateAccountOAuth } from '../../../../composables/useCreateAccountOAuth'
import {
  useCreateMailAccountMutation,
  useGetMailServerByDomainMutation,
} from '../../../../queries/updateMailAccount.mutation'
import type { MailOAuthServerOption } from '../../../../types/mailAccountSettings'
import {
  addMailAccountToBootstrap,
  getMailAccountsFromBootstrap,
} from '../../../../utils/updateMailAccountsBootstrap'
import CreateAccountPopup from './CreateAccountPopup.vue'

const props = defineProps<{ oauthOptions?: MailOAuthServerOption[] }>()

const { resolve, reject } = useModalInstance()
const modal = useModal()
const { showError } = useReportPanel()
const createMutation = useCreateMailAccountMutation()
const getServerMutation = useGetMailServerByDomainMutation()

const friendlyName = ref('')
const email = ref('')
const password = ref('')
const loading = ref(false)
const showOAuthOptions = ref((props.oauthOptions?.length ?? 0) > 0)

const { startOAuthFlow } = useCreateAccountOAuth((accountId) => {
  resolve(accountId)
})

function selectAuthOption(type: string): void {
  if (type === '') {
    showOAuthOptions.value = false
    return
  }

  startOAuthFlow(type)
}

async function openCreateAccountPopup(): Promise<void> {
  try {
    const accountId = await modal.openModal(
      CreateAccountPopup,
      {
        friendlyName: friendlyName.value,
        email: email.value.trim(),
        incomingPassword: password.value,
      },
      {
        rootClass: 'popup add_account',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    )

    if (typeof accountId === 'number' && accountId > 0) {
      resolve(accountId)
    }
  } catch {
    // Modal dismissed.
  }
}

async function save(): Promise<void> {
  const trimmedEmail = email.value.trim()
  const trimmedPassword = password.value.trim()

  if (trimmedEmail === '' || trimmedPassword === '') {
    showError(t('COREWEBCLIENT/ERROR_REQUIRED_FIELDS_EMPTY'))
    return
  }

  loading.value = true

  try {
    const domain = trimmedEmail.split('@')[1] ?? ''
    const serverResponse = await getServerMutation.mutateAsync({
      Domain: domain,
      AllowWildcardDomain: true,
    })

    const result = serverResponse as {
      Server?: { ServerId?: number }
      FoundWithWildcard?: boolean
    }

    let serverId = result.Server?.ServerId

    if (result.FoundWithWildcard) {
      const defaultAccount = getMailAccountsFromBootstrap().find((account) => account.IsDefault)
      const defaultDomain = defaultAccount?.Email.split('@')[1] ?? ''

      if (domain !== defaultDomain) {
        serverId = undefined
      }
    }

    if (!serverId) {
      loading.value = false
      reject()
      await openCreateAccountPopup()
      return
    }

    const rawAccount = await createMutation.mutateAsync({
      FriendlyName: friendlyName.value.trim(),
      Email: trimmedEmail,
      IncomingLogin: trimmedEmail,
      IncomingPassword: trimmedPassword,
      Server: {
        ServerId: serverId,
      },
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

  <div v-if="showOAuthOptions && oauthOptions?.length" class="fields">
    <div class="fieldset">
      <div class="items_list simple_list" style="margin: 0">
        <div
          v-for="option in oauthOptions"
          :key="option.Type || option.Name"
          class="item account"
          @click="selectAuthOption(option.Type)"
        >
          <img v-if="option.IconUrl" class="icon_oauth" :src="option.IconUrl" :alt="option.Name" />
          <span class="title title_oauth">{{ option.Name }}</span>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="fields">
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
        <input
          v-model="email"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="255"
        />
      </div>
      <div class="row password">
        <span class="label required">{{ t('COREWEBCLIENT/LABEL_PASSWORD') }}</span>
        <input
          v-model="password"
          class="value input"
          spellcheck="false"
          autocomplete="new-password"
          type="password"
          maxlength="255"
        />
      </div>
    </div>

    <div class="buttons">
      <span v-if="!loading" class="button" @click="save()">
        {{ t('MAILWEBCLIENT/ACTION_ADD') }}
      </span>
      <span v-else class="button">{{ t('MAILWEBCLIENT/ACTION_ADD_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
