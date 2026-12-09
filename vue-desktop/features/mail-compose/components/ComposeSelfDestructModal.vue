<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { getEmailParts } from '@/commons/utils/addressUtils'
import { t } from '@/commons/i18n/i18n'
import { EncryptionBasedOn, type EncryptionBasedOnValue } from '@/features/openpgp-files/config/enums'

import type { ComposeRecipient } from '../types/recipient'

const props = defineProps<{
  subject: string
  plainText: string
  recipientInfo: ComposeRecipient | null
  fromEmail: string
  isPrivateKeyAvailable: boolean
}>()

const { resolve, reject, registerEnterHandler } = useModalInstance()

const recipientValue = ref('')
const recipientInfo = ref<ComposeRecipient | null>(props.recipientInfo)
const encryptionMode = ref<EncryptionBasedOnValue | ''>('')
const sign = ref(false)
const selectedLifetimeHrs = ref(24)

const lifetimeOptions = [
  {
    label: `24 ${t('OPENPGPFILESWEBCLIENT/OPTION_LIFE_TIME_HOURS')}`,
    value: 24,
  },
  {
    label: `72 ${t('OPENPGPFILESWEBCLIENT/OPTION_LIFE_TIME_HOURS')}`,
    value: 72,
  },
  {
    label: `7 ${t('OPENPGPFILESWEBCLIENT/OPTION_LIFE_TIME_DAYS')}`,
    value: 7 * 24,
  },
]

const keyBasedEncryptionDisabled = computed(() => !recipientInfo.value?.hasKey)
const passwordBasedEncryptionDisabled = computed(() => !recipientInfo.value)
const encryptionAvailable = computed(() => !!recipientInfo.value)
const isSigningAvailable = computed(
  () =>
    encryptionMode.value === EncryptionBasedOn.Key &&
    props.isPrivateKeyAvailable &&
    !!recipientInfo.value?.hasKey,
)

const recipientHintText = computed(() => {
  if (!recipientInfo.value) {
    return t('OPENPGPFILESWEBCLIENT/HINT_SELECT_RECIPIENT')
  }

  if (recipientInfo.value.hasKey) {
    return t('OPENPGPFILESWEBCLIENT/HINT_SELF_DESTRUCT_LINK_KEY_RECIPIENT')
  }

  return t('OPENPGPFILESWEBCLIENT/HINT_NO_KEY_RECIPIENT')
})

const encryptionModeHintText = computed(() => {
  if (encryptionMode.value === EncryptionBasedOn.Password) {
    return t('OPENPGPFILESWEBCLIENT/HINT_PASSWORD_BASED_ENCRYPTION')
  }

  if (encryptionMode.value === EncryptionBasedOn.Key) {
    return t('OPENPGPFILESWEBCLIENT/HINT_KEY_BASED_ENCRYPTION')
  }

  return ''
})

watch(
  recipientInfo,
  (info) => {
    if (!info) {
      encryptionMode.value = ''
      sign.value = false
      return
    }

    encryptionMode.value = info.hasKey ? EncryptionBasedOn.Key : EncryptionBasedOn.Password
    sign.value = !!info.hasKey && props.isPrivateKeyAvailable
  },
  { immediate: true },
)

watch(encryptionMode, (mode) => {
  if (mode === EncryptionBasedOn.Password) {
    sign.value = false
    return
  }

  if (mode === EncryptionBasedOn.Key && props.isPrivateKeyAvailable) {
    sign.value = true
  }
})

function syncRecipientFromInput(): void {
  const trimmed = recipientValue.value.trim()

  if (trimmed === '') {
    recipientInfo.value = null
    return
  }

  const parts = getEmailParts(trimmed)

  if (!parts?.email) {
    recipientInfo.value = null
    return
  }

  if (recipientInfo.value?.email === parts.email) {
    return
  }

  recipientInfo.value = {
    ...parts,
    hasKey: false,
    contactUuid: '',
  }
}

function submit(): void {
  if (!recipientInfo.value || encryptionMode.value === '') {
    return
  }

  resolve({
    recipient: recipientInfo.value,
    encryptionMode: encryptionMode.value,
    sign: sign.value,
    lifetimeHrs: selectedLifetimeHrs.value,
  })
}

function cancel(): void {
  reject(new Error('cancelled'))
}

onMounted(() => {
  recipientValue.value = props.recipientInfo?.fullEmail ?? ''
  registerEnterHandler(submit)
})
</script>

<template>
  <span class="popup_heading">{{ t('OPENPGPFILESWEBCLIENT/HEADING_SEND_SELF_DESTRUCT') }}</span>
  <div class="fields encrypt-popup">
    <div class="fieldset">
      <span class="hint">{{ t('OPENPGPFILESWEBCLIENT/HINT_SELF_DESTRUCT') }}</span>
      <br />
      <br />
      <div class="row" style="display: flex; align-items: center">
        <span class="label">{{ t('OPENPGPFILESWEBCLIENT/LABEL_RECIPIENT') }}</span>
        <span class="input select-recipient">
          <input
            v-model="recipientValue"
            class="value"
            spellcheck="false"
            type="text"
            autocomplete="on"
            @blur="syncRecipientFromInput"
            @input="syncRecipientFromInput"
          />
        </span>
      </div>

      <div>
        <div class="row">
          <br />
          <span class="hint">{{ recipientHintText }}</span>
        </div>
        <br />
        <div class="row">
          <span class="label">{{ t('OPENPGPFILESWEBCLIENT/LABEL_MESSAGE_LIFETIME') }}</span>
          <span class="value">
            <select v-model="selectedLifetimeHrs" class="value input">
              <option
                v-for="option in lifetimeOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </option>
            </select>
          </span>
        </div>
        <br />
        <br />
        <div class="row">
          <span class="label">{{ t('OPENPGPFILESWEBCLIENT/LABEL_ENCRYPTION_TYPE') }}</span>
          <span class="value">
            <label
              class="custom_radio pgp-encrypt-radio"
              :class="{
                checked: encryptionMode === EncryptionBasedOn.Key,
                disabled: keyBasedEncryptionDisabled,
              }"
            >
              <span class="icon"></span>
              <input
                v-model="encryptionMode"
                type="radio"
                :value="EncryptionBasedOn.Key"
                :disabled="keyBasedEncryptionDisabled"
              />
            </label>
            <label
              :class="{ hint: keyBasedEncryptionDisabled }"
              @click="!keyBasedEncryptionDisabled && (encryptionMode = EncryptionBasedOn.Key)"
            >
              {{ t('OPENPGPFILESWEBCLIENT/LABEL_KEY_BASED_ENCRYPTION') }}
            </label>

            <label
              class="custom_radio pgp-encrypt-radio"
              :class="{
                checked: encryptionMode === EncryptionBasedOn.Password,
                disabled: passwordBasedEncryptionDisabled,
              }"
            >
              <span class="icon"></span>
              <input
                v-model="encryptionMode"
                type="radio"
                :value="EncryptionBasedOn.Password"
                :disabled="passwordBasedEncryptionDisabled"
              />
            </label>
            <label
              :class="{ hint: passwordBasedEncryptionDisabled }"
              @click="
                !passwordBasedEncryptionDisabled &&
                  (encryptionMode = EncryptionBasedOn.Password)
              "
            >
              {{ t('OPENPGPFILESWEBCLIENT/LABEL_PASSWORD_BASED_ENCRYPTION') }}
            </label>
          </span>
        </div>
        <br />
        <div v-if="encryptionMode" class="row">
          <span class="hint">{{ encryptionModeHintText }}</span>
        </div>
        <div class="row" :class="{ disabled: !isSigningAvailable }">
          <label
            class="custom_checkbox"
            :class="{ checked: sign, disabled: !isSigningAvailable }"
          >
            <span class="icon"></span>
            <input v-model="sign" type="checkbox" :disabled="!isSigningAvailable" />
          </label>
          <label>{{ t('OPENPGPFILESWEBCLIENT/LABEL_SIGN') }}</label>
        </div>
      </div>
    </div>

    <div class="buttons">
      <span
        class="button"
        :class="{
          compose_shell_disabled:
            !recipientInfo || encryptionMode === '' || !encryptionAvailable,
        }"
        @click="submit"
      >
        {{ t('OPENPGPFILESWEBCLIENT/ACTION_ENCRYPT') }}
      </span>
      <span class="button secondary_button" @click="cancel">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeSelfDestructModal',
}
</script>

<style scoped>
.compose_shell_disabled {
  cursor: default;
  opacity: 0.55;
  pointer-events: none;
}
</style>
