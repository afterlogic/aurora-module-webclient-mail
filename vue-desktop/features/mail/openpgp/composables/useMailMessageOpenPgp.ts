import { computed, ref, watch, type ComputedRef } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { showError, showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import OpenPgpKeyPasswordModal from '@/features/openpgp/components/OpenPgpKeyPasswordModal.vue'
import { useOpenPgp } from '@/features/openpgp/composables/useOpenPgp'
import type { OpenPgpKeyInfo } from '@/features/openpgp/types/openPgp'
import { detectPgpMessage } from '@/features/openpgp/utils/detectPgpMessage'
import { formatPgpArmoredTextHtml } from '@/features/openpgp/utils/formatPgpArmoredTextHtml'
import { isPgpSupported } from '@/features/openpgp/utils/isPgpSupported'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'
import { getMailMessageRawPlainText } from '@/features/mail/utils/getMailMessageRawPlainText'

interface MailMessageOpenPgpOptions {
  message: ComputedRef<MailMessageFull | null>
  fromEmail: ComputedRef<string>
}

export function useMailMessageOpenPgp(options: MailMessageOpenPgpOptions) {
  const settingsStore = useSettingsStore()
  const { openModal } = useModal()
  const {
    getEncryptionKeyFromArmoredMessage,
    decryptAndVerifyMessage,
    verifySignedMessage,
  } = useOpenPgp()

  const isEncryptedMessage = ref(false)
  const visibleDecryptControl = ref(false)
  const visibleVerifyControl = ref(false)
  const showPgpArmoredBody = ref(false)
  const encryptionKey = ref<OpenPgpKeyInfo | null>(null)
  const decryptedBodyHtml = ref<string | null>(null)
  const rawPlainText = ref('')

  const isEnabled = computed(
    () =>
      isPgpSupported() &&
      settingsStore.openPgpModuleSettings.isAvailable &&
      settingsStore.openPgpModuleSettings.enableOpenPgpInMail,
  )

  openPgpStorage.configure({
    rememberPassphrase: settingsStore.openPgpModuleSettings.rememberPassphrase,
    passwordPromptHandler: async (keyName): Promise<string | null> => {
      try {
        const { promise } = openModal<string>(
          OpenPgpKeyPasswordModal,
          { keyName },
          {
            rootClass: 'popup',
            closeOnBackdropClick: false,
            closeOnEscape: true,
          },
        )

        const password = await promise

        return password ?? null
      } catch {
        return null
      }
    },
  })

  watch(
    () => settingsStore.openPgpModuleSettings.rememberPassphrase,
    (rememberPassphrase) => {
      openPgpStorage.configure({ rememberPassphrase })
    },
  )

  function reset(): void {
    isEncryptedMessage.value = false
    visibleDecryptControl.value = false
    visibleVerifyControl.value = false
    showPgpArmoredBody.value = false
    encryptionKey.value = null
    decryptedBodyHtml.value = null
    rawPlainText.value = ''
  }

  async function analyzeMessage(msg: MailMessageFull): Promise<void> {
    reset()

    if (!isEnabled.value) {
      return
    }

    const plainText = getMailMessageRawPlainText(msg)

    if (plainText === '') {
      return
    }

    const detection = detectPgpMessage(plainText)

    if (!detection.secured) {
      return
    }

    rawPlainText.value = plainText
    showPgpArmoredBody.value = true
    visibleVerifyControl.value = detection.signed && !detection.encrypted

    if (!detection.encrypted) {
      return
    }

    isEncryptedMessage.value = true

    try {
      const key = await getEncryptionKeyFromArmoredMessage(plainText)
      encryptionKey.value = key
      visibleDecryptControl.value = key != null
    } catch {
      encryptionKey.value = null
      visibleDecryptControl.value = false
    }
  }

  watch(
    () => options.message.value,
    (msg) => {
      if (!msg) {
        reset()
        return
      }

      void analyzeMessage(msg)
    },
    { immediate: true },
  )

  const pgpBodyHtmlOverride = computed(() => {
    if (decryptedBodyHtml.value != null) {
      return decryptedBodyHtml.value
    }

    if (!isEnabled.value || !showPgpArmoredBody.value || rawPlainText.value === '') {
      return null
    }

    return formatPgpArmoredTextHtml(rawPlainText.value)
  })

  async function decryptMessage(): Promise<void> {
    const key = encryptionKey.value

    if (!key || rawPlainText.value === '') {
      return
    }

    const result = await decryptAndVerifyMessage({
      data: rawPlainText.value,
      encryptionKey: key,
      fromEmail: options.fromEmail.value,
    })

    if (result.userCanceled) {
      return
    }

    if (!result.result) {
      showError(result.errorMessage ?? t('OPENPGPWEBCLIENT/ERROR_DECRYPT'))
      return
    }

    decryptedBodyHtml.value = formatPgpArmoredTextHtml(result.result)
    isEncryptedMessage.value = false
    visibleDecryptControl.value = false

    if (result.hasVerifyError) {
      showError(t('OPENPGPWEBCLIENT/ERROR_MESSAGE_SUCCESSFULLY_DECRYPTED_BUT_NOT_VERIFIED'))
      return
    }

    if (result.notSigned) {
      showReport(t('OPENPGPWEBCLIENT/REPORT_MESSAGE_SUCCESSFULLY_DECRYPTED_AND_NOT_SIGNED'))
      return
    }

    showReport(t('OPENPGPWEBCLIENT/REPORT_MESSAGE_SUCCESSFULLY_DECRYPTED_AND_VERIFIED'))
  }

  async function verifyMessage(): Promise<void> {
    if (rawPlainText.value === '') {
      return
    }

    const result = await verifySignedMessage(rawPlainText.value, options.fromEmail.value)

    if (!result.result) {
      showError(result.errorMessage ?? t('OPENPGPWEBCLIENT/ERROR_VERIFY'))
      return
    }

    decryptedBodyHtml.value = formatPgpArmoredTextHtml(result.result)
    visibleVerifyControl.value = false
    showReport(t('OPENPGPWEBCLIENT/REPORT_MESSAGE_SUCCESSFULLY_VERIFIED'))
  }

  const visibleEncryptedWithoutKeyNotice = computed(
    () => isEncryptedMessage.value && !visibleDecryptControl.value,
  )

  return {
    isEnabled,
    isEncryptedMessage,
    visibleDecryptControl,
    visibleVerifyControl,
    visibleEncryptedWithoutKeyNotice,
    pgpBodyHtmlOverride,
    decryptMessage,
    verifyMessage,
  }
}

export type MailMessageOpenPgpContext = ReturnType<typeof useMailMessageOpenPgp>
