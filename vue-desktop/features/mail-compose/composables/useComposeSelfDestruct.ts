import {
  computed,
  inject,
  provide,
  ref,
  type InjectionKey,
} from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { resolvePublicAppUrl } from '@/commons/utils/resolvePublicAppUrl'
import { useCreateSelfDestructPublicLinkMutation } from '@/features/openpgp-files/queries/createSelfDestructPublicLink.mutation'
import {
  EncryptionBasedOn,
  type EncryptionBasedOnValue,
} from '@/features/openpgp-files/config/enums'
import { useOpenPgp } from '@/features/openpgp/composables/useOpenPgp'

import ComposeSelfDestructModal from '../components/ComposeSelfDestructModal.vue'
import type { ComposeRecipient } from '../types/recipient'
import { useComposeForm } from './useComposeForm'
import { useComposeOpenPgp } from './useComposeOpenPgp'

const COMPOSE_SELF_DESTRUCT_KEY: InjectionKey<ReturnType<typeof createComposeSelfDestruct>> =
  Symbol('composeSelfDestruct')

let activeComposeSelfDestruct: ReturnType<typeof createComposeSelfDestruct> | null = null

function formatCurrentTimeGmt(): string {
  return new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'shortOffset',
    hour12: false,
  })
}

function createComposeSelfDestruct() {
  const settingsStore = useSettingsStore()
  const {
    state,
    fromEmail,
    getPlainText,
    setPlainText,
    setPlainTextMode,
    setHtmlText,
    setHtmlTextMode,
  } = useComposeForm()
  const { pgpSecured } = useComposeOpenPgp()
  const { openModal } = useModal()
  const createSelfDestructPublicLinkMutation = useCreateSelfDestructPublicLinkMutation()
  const {
    hasPrivateKey,
    encryptSelfDestructData,
    encryptMessageForRecipient,
  } = useOpenPgp()

  const processing = ref(false)
  const isPrivateKeyAvailable = ref(false)

  const showSelfDestructButton = computed(
    () => settingsStore.openPgpFilesModuleSettings.isAvailable && settingsStore.openPgpFilesModuleSettings.enableSelfDestructingMessages,
  )

  const canOpenSelfDestruct = computed(
    () => showSelfDestructButton.value && !pgpSecured.value && !processing.value,
  )

  function getFirstRecipientInfo(): ComposeRecipient | null {
    const recipients: ComposeRecipient[] = [
      ...state.toRecipients,
      ...state.ccRecipients,
      ...state.bccRecipients,
    ]
    const first = recipients.find((recipient) => recipient.email.trim() !== '')

    return first ?? null
  }

  async function ensurePrivateKeyAvailability(): Promise<void> {
    const email = fromEmail.value

    if (!email) {
      isPrivateKeyAvailable.value = false
      return
    }

    isPrivateKeyAvailable.value = await hasPrivateKey(email)
  }

  async function openSelfDestructPopup(): Promise<void> {
    if (!canOpenSelfDestruct.value) {
      return
    }

    await ensurePrivateKeyAvailability()

    try {
      const { promise } = openModal<{
        recipient: ComposeRecipient
        encryptionMode: EncryptionBasedOnValue
        sign: boolean
        lifetimeHrs: number
      }>(
        ComposeSelfDestructModal,
        {
          subject: state.subject,
          plainText: getPlainText(),
          recipientInfo: getFirstRecipientInfo(),
          fromEmail: fromEmail.value,
          isPrivateKeyAvailable: isPrivateKeyAvailable.value,
        },
        {
          rootClass: 'popup',
          closeOnBackdropClick: false,
          closeOnEscape: true,
        },
      )

      const modalResult = await promise

      if (!modalResult) {
        return
      }

      await processSelfDestruct(modalResult)
    } catch {
      // User cancelled the popup.
    }
  }

  async function processSelfDestruct(modalResult: {
    recipient: ComposeRecipient
    encryptionMode: EncryptionBasedOnValue
    sign: boolean
    lifetimeHrs: number
  }): Promise<void> {
    processing.value = true

    try {
      const senderEmail = fromEmail.value
      const plainText = getPlainText()
      const isPasswordBased = modalResult.encryptionMode === EncryptionBasedOn.Password

      const encryptionResult = await encryptSelfDestructData({
        data: plainText,
        fromEmail: senderEmail,
        recipientEmail: modalResult.recipient.email,
        contactUuid: modalResult.recipient.contactUuid,
        isPasswordBased,
        sign: modalResult.sign,
      })

      if (encryptionResult.userCanceled) {
        return
      }

      if (!encryptionResult.result) {
        showError(encryptionResult.errorMessage ?? t('OPENPGPFILESWEBCLIENT/ERROR_CREATE_PUBLIC_LINK'))
        return
      }

      const linkResult = await createSelfDestructPublicLinkMutation.mutateAsync({
        Subject: state.subject,
        Data: encryptionResult.result,
        RecipientEmail: modalResult.recipient.email,
        PgpEncryptionMode: modalResult.encryptionMode,
        LifetimeHrs: modalResult.lifetimeHrs,
      })

      const fullLink = `${resolvePublicAppUrl(linkResult.link)}#${settingsStore.openPgpFilesModuleSettings.selfDestructMessageHash}`
      const currentTime = formatCurrentTimeGmt()
      const subject = t('OPENPGPFILESWEBCLIENT/SELF_DESTRUCT_LINK_MESSAGE_SUBJECT')

      if (modalResult.recipient.hasKey) {
        const bodyTemplateKey = encryptionResult.password
          ? 'OPENPGPFILESWEBCLIENT/SELF_DESTRUCT_LINK_MESSAGE_BODY_WITH_PASSWORD'
          : 'OPENPGPFILESWEBCLIENT/SELF_DESTRUCT_LINK_MESSAGE_BODY'

        const body = t(bodyTemplateKey, {
          URL: fullLink,
          BR: '\r\n',
          EMAIL: senderEmail,
          HOURS: String(modalResult.lifetimeHrs),
          CREATING_TIME_GMT: currentTime,
          PASSWORD: encryptionResult.password ?? '',
        })

        const encryptResult = await encryptMessageForRecipient({
          body,
          recipientEmail: modalResult.recipient.email,
          contactUuid: modalResult.recipient.contactUuid,
          fromEmail: senderEmail,
          sign: modalResult.sign,
          passphrase: encryptionResult.passphrase,
        })

        if (!encryptResult.result) {
          showError(
            encryptResult.errorMessage ?? t('OPENPGPFILESWEBCLIENT/ERROR_CREATE_PUBLIC_LINK'),
          )
          return
        }

        state.to = modalResult.recipient.fullEmail
        state.subject = subject
        setPlainTextMode()
        setPlainText(encryptResult.result)
        return
      }

      if (!encryptionResult.password) {
        showError(t('OPENPGPFILESWEBCLIENT/ERROR_CREATE_PUBLIC_LINK'))
        return
      }

      const body = t('OPENPGPFILESWEBCLIENT/SELF_DESTRUCT_LINK_MESSAGE_BODY_NOT_ENCRYPTED', {
        URL: fullLink,
        EMAIL: senderEmail,
        BR: '<br>',
        HOURS: String(modalResult.lifetimeHrs),
        CREATING_TIME_GMT: currentTime,
        PASSWORD: encryptionResult.password,
      })

      state.to = modalResult.recipient.fullEmail
      state.subject = subject
      setHtmlTextMode()
      setHtmlText(body)
    } catch {
      showError(t('OPENPGPFILESWEBCLIENT/ERROR_CREATE_PUBLIC_LINK'))
    } finally {
      processing.value = false
    }
  }

  return {
    processing,
    showSelfDestructButton,
    canOpenSelfDestruct,
    openSelfDestructPopup,
  }
}

export function provideComposeSelfDestruct() {
  const api = createComposeSelfDestruct()
  activeComposeSelfDestruct = api
  provide(COMPOSE_SELF_DESTRUCT_KEY, api)

  return api
}

export function useComposeSelfDestruct() {
  const api = inject(COMPOSE_SELF_DESTRUCT_KEY, activeComposeSelfDestruct)

  if (!api) {
    throw new Error('useComposeSelfDestruct must be used within ComposeView')
  }

  return api
}
