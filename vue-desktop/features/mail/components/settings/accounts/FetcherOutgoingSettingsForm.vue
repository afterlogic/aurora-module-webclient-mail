<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useMailAccountsSettings } from '../../../composables/useMailAccountsSettings'

import type { MailFetcher } from '../../../types/mailAccountSettings'
import { useMailServerPropertiesFields } from '../../../composables/useMailServerPropertiesFields'
import { useUpdateFetcherSmtpSettingsMutation } from '../../../queries/updateFetcherSmtpSettings.mutation'
import ServerPropertiesFields from './ServerPropertiesFields.vue'

const props = defineProps<{ fetcher: MailFetcher }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const { refetchChildren } = useMailAccountsSettings()
const updateMutation = useUpdateFetcherSmtpSettingsMutation()
const { showReport, showError } = useReportPanel()

const isOutgoingEnabled = ref(false)
const {
  server: outgoingServer,
  port: outgoingPort,
  useSsl: outgoingUseSsl,
} = useMailServerPropertiesFields(25, 465)
const outgoingUseAuth = ref(false)
const displayName = ref('')
const email = ref('')

const isIncomingEnabled = computed(() => props.fetcher.IsEnabled)
const areOutgoingFieldsEnabled = computed(
  () => isIncomingEnabled.value && isOutgoingEnabled.value,
)
const isSaving = computed(() => updateMutation.isPending.value)

function populate(): void {
  isOutgoingEnabled.value = props.fetcher.IsOutgoingEnabled
  outgoingServer.value = props.fetcher.OutgoingServer
  outgoingPort.value = props.fetcher.OutgoingPort
  outgoingUseSsl.value = props.fetcher.OutgoingUseSsl
  outgoingUseAuth.value = props.fetcher.OutgoingUseAuth
  displayName.value = props.fetcher.Name
  email.value = props.fetcher.Email
}

watch(() => props.fetcher, populate, { immediate: true })

function hasUnsavedChanges(): boolean {
  return (
    isOutgoingEnabled.value !== props.fetcher.IsOutgoingEnabled ||
    outgoingServer.value !== props.fetcher.OutgoingServer ||
    outgoingPort.value !== props.fetcher.OutgoingPort ||
    outgoingUseSsl.value !== props.fetcher.OutgoingUseSsl ||
    outgoingUseAuth.value !== props.fetcher.OutgoingUseAuth ||
    displayName.value !== props.fetcher.Name ||
    email.value !== props.fetcher.Email
  )
}

function isEmptyRequiredFields(): boolean {
  if (!areOutgoingFieldsEnabled.value) {
    return false
  }

  if (outgoingUseAuth.value && outgoingServer.value.trim() === '') {
    return true
  }

  return outgoingUseAuth.value && email.value.trim() === ''
}

async function save(): Promise<void> {
  if (!hasUnsavedChanges()) {
    return
  }

  if (isEmptyRequiredFields()) {
    showError(t('COREWEBCLIENT/ERROR_REQUIRED_FIELDS_EMPTY'))
    return
  }

  try {
    await updateMutation.mutateAsync({
      FetcherId: props.fetcher.EntityId,
      IsOutgoingEnabled: isOutgoingEnabled.value,
      Email: email.value.trim(),
      Name: displayName.value,
      OutgoingServer: outgoingServer.value,
      OutgoingPort: outgoingPort.value,
      OutgoingUseSsl: outgoingUseSsl.value,
      OutgoingUseAuth: outgoingUseAuth.value,
    })

    await refetchChildren()
    populate()
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
  } catch {
    // Error already shown by API wrapper.
  }
}

onMounted(emitLifecycle)
watch(() => props.fetcher, emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', { hasUnsavedChanges, revert: populate, onShow: populate })
}
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <div class="row allow_sending">
        <label
          class="custom_checkbox"
          :class="{ checked: isOutgoingEnabled, disabled: !isIncomingEnabled }"
        >
          <span class="icon"></span>
          <input
            id="sending_from_this_account"
            v-model="isOutgoingEnabled"
            type="checkbox"
            :disabled="!isIncomingEnabled"
          />
        </label>
        <label
          for="sending_from_this_account"
          :class="{ disabled: !isIncomingEnabled }"
        >
          {{ t('MAILWEBCLIENT/LABEL_FETCHER_ALLOW_SENDING') }}
        </label>
      </div>
      <ServerPropertiesFields
        :label="t('MAILWEBCLIENT/LABEL_SMTP_SERVER')"
        server-id="fetcher_edit_outgoing"
        :server="outgoingServer"
        :port="outgoingPort"
        :use-ssl="outgoingUseSsl"
        :disabled="!areOutgoingFieldsEnabled"
        @update:server="outgoingServer = $event"
        @update:port="outgoingPort = $event"
        @update:use-ssl="outgoingUseSsl = $event"
      />
      <div class="row smtp_authentication">
        <label
          class="custom_checkbox"
          :class="{ checked: outgoingUseAuth, disabled: !areOutgoingFieldsEnabled }"
        >
          <span class="icon"></span>
          <input
            id="use_smtp_authentication"
            v-model="outgoingUseAuth"
            type="checkbox"
            :disabled="!areOutgoingFieldsEnabled"
          />
        </label>
        <label for="use_smtp_authentication" :class="{ disabled: !areOutgoingFieldsEnabled }">
          {{ t('MAILWEBCLIENT/LABEL_USE_SMTP_AUTHENTICATION') }}
        </label>
      </div>
      <div class="row name">
        <span class="label" :class="{ disabled: !areOutgoingFieldsEnabled }">
          {{ t('MAILWEBCLIENT/LABEL_YOUR_NAME') }}
        </span>
        <input
          v-model="displayName"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="65"
          :disabled="!areOutgoingFieldsEnabled"
          :class="{ disabled: !areOutgoingFieldsEnabled }"
        />
      </div>
      <div class="row email">
        <span class="label required" :class="{ disabled: !areOutgoingFieldsEnabled }">
          {{ t('COREWEBCLIENT/LABEL_EMAIL') }}
        </span>
        <input
          v-model="email"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="65"
          :disabled="!areOutgoingFieldsEnabled"
          :class="{ disabled: !areOutgoingFieldsEnabled }"
        />
      </div>
      <div class="row hint">
        <span>{{ t('MAILWEBCLIENT/INFO_FETCHER_ON_COMPOSE') }}</span>
      </div>
    </div>
    <div class="buttons">
      <span
        v-if="!isSaving"
        class="button"
        :class="{ disabled: !isIncomingEnabled }"
        @click="save()"
      >
        {{ t('COREWEBCLIENT/ACTION_SAVE') }}
      </span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>
