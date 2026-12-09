<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError, showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useOpenPgp } from '@/features/openpgp/composables/useOpenPgp'

export interface ComposeOpenPgpEncryptResult {
  text: string
  encrypt: boolean
  sign: boolean
}

const props = defineProps<{
  plainText: string
  fromEmail: string
  recipientEmails: string[]
  contactUuids?: string[]
}>()

const { resolve, reject, registerEnterHandler } = useModalInstance()
const { encryptSign } = useOpenPgp()

const needToSign = ref(true)
const needToEncrypt = ref(true)
const isProcessing = ref(false)

const signEncryptButtonText = computed(() => {
  if (needToSign.value && !needToEncrypt.value) {
    return t('OPENPGPWEBCLIENT/ACTION_SIGN')
  }

  if (!needToSign.value && needToEncrypt.value) {
    return t('OPENPGPWEBCLIENT/ACTION_ENCRYPT')
  }

  return t('OPENPGPWEBCLIENT/ACTION_SIGN_ENCRYPT')
})

const canSubmit = computed(
  () => !isProcessing.value && (needToSign.value || needToEncrypt.value),
)

async function submit(): Promise<void> {
  if (!canSubmit.value) {
    return
  }

  isProcessing.value = true

  try {
    const result = await encryptSign({
      encrypt: needToEncrypt.value,
      sign: needToSign.value,
      data: props.plainText,
      fromEmail: props.fromEmail,
      principalEmails: props.recipientEmails,
      contactUuids: props.contactUuids ?? [],
    })

    if (result.userCanceled) {
      return
    }

    if (!result.result) {
      if (result.errorMessage) {
        showError(result.errorMessage)
      }

      return
    }

    if (needToSign.value && needToEncrypt.value) {
      showReport(t('OPENPGPWEBCLIENT/REPORT_MESSAGE_SIGNED_ENCRYPTED_SUCCSESSFULLY'))
    } else if (needToEncrypt.value) {
      showReport(t('OPENPGPWEBCLIENT/REPORT_MESSAGE_ENCRYPTED_SUCCSESSFULLY'))
    } else if (needToSign.value) {
      showReport(t('OPENPGPWEBCLIENT/REPORT_MESSAGE_SIGNED_SUCCSESSFULLY'))
    }

    resolve({
      text: result.result,
      encrypt: needToEncrypt.value,
      sign: needToSign.value,
    })
  } finally {
    isProcessing.value = false
  }
}

function cancel(): void {
  if (isProcessing.value) {
    return
  }

  reject(new Error('cancelled'))
}

onMounted(() => {
  registerEnterHandler(() => {
    void submit()
  })
})
</script>

<template>
  <span class="text">{{ t('OPENPGPWEBCLIENT/HEADING_SIGN_ENCRYPT') }}</span>
  <div class="fields">
    <div class="row">
      <label class="custom_checkbox" :class="{ checked: needToSign }">
        <span class="icon"></span>
        <input v-model="needToSign" type="checkbox" :disabled="isProcessing" />
      </label>
      <label>{{ t('OPENPGPWEBCLIENT/LABEL_SIGN') }}</label>
    </div>
    <div class="row">
      <label class="custom_checkbox" :class="{ checked: needToEncrypt }">
        <span class="icon"></span>
        <input v-model="needToEncrypt" type="checkbox" :disabled="isProcessing" />
      </label>
      <label>{{ t('OPENPGPWEBCLIENT/LABEL_ENCRYPT') }}</label>
    </div>
    <div class="buttons">
      <span
        class="button success"
        :class="{ compose_shell_disabled: !canSubmit }"
        @click="submit()"
      >
        {{ signEncryptButtonText }}
      </span>
      <span
        class="button secondary_button"
        :class="{ compose_shell_disabled: isProcessing }"
        @click="cancel"
      >
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeOpenPgpEncryptModal',
}
</script>

<style scoped>
.compose_shell_disabled {
  cursor: default;
  opacity: 0.55;
  pointer-events: none;
}
</style>
