import {
  computed,
  inject,
  provide,
  ref,
  watch,
  type InjectionKey,
} from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import OpenPgpKeyPasswordModal from '@/features/openpgp/components/OpenPgpKeyPasswordModal.vue'
import { useOpenPgp } from '@/features/openpgp/composables/useOpenPgp'

import ComposeOpenPgpEncryptModal, {
  type ComposeOpenPgpEncryptResult,
} from '../components/ComposeOpenPgpEncryptModal.vue'
import type { ComposeRecipient } from '../types/recipient'
import {
  collectComposeRecipientEmails,
  getMixedRecipientConfirmKey,
  groupComposeRecipients,
  type ComposeRecipientGroup,
} from '../utils/groupComposeRecipients'
import { detectPgpFromPlainText } from '../utils/detectPgpFromPlainText'
import { htmlToPlain } from '../utils/composeText'
import { useComposeForm } from './useComposeForm'

export interface ComposeOpenPgpSendGroup {
  recipients: string[]
  text: string
  addToSentFolder: boolean
  contactUuids?: string[]
  encrypt: boolean
  sign: boolean
}

export interface ComposeOpenPgpPrepareResult {
  cancelled: boolean
  groups: ComposeOpenPgpSendGroup[]
}

const COMPOSE_OPENPGP_KEY: InjectionKey<ReturnType<typeof createComposeOpenPgp>> =
  Symbol('composeOpenPgp')

let activeComposeOpenPgp: ReturnType<typeof createComposeOpenPgp> | null = null

function createComposeOpenPgp() {
  const settingsStore = useSettingsStore()
  const {
    state,
    selectedSender,
    getBodyHtml,
    getPlainText,
    setPlainText,
    setPlainTextMode,
    setHtmlText,
    setHtmlTextMode,
    isHtmlMode,
    hasAttachments,
  } = useComposeForm()
  const { confirm, openModal } = useModal()
  const {
    getPrivateKeyPassword,
    encryptSign,
  } = useOpenPgp()

  const pgpSecured = ref(false)
  const pgpEncrypted = ref(false)
  const fromDrafts = ref(false)
  const autoEncryptSignMessage = ref(false)
  const composeModeChanged = ref(false)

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

  const allRecipients = computed<ComposeRecipient[]>(() => [
    ...state.toRecipients,
    ...state.ccRecipients,
    ...state.bccRecipients,
  ])

  const recipientEmails = computed(() => collectComposeRecipientEmails(allRecipients.value))

  const hasRecipientsWithKey = computed(() =>
    allRecipients.value.some(
      (recipient) =>
        recipient.hasKey === true &&
        (recipient.encryptMessage === true || recipient.signMessage === true),
    ),
  )

  const messageSignedOrEncrypted = computed(() => pgpSecured.value || pgpEncrypted.value)

  const showOpenPgpToolbar = computed(
    () => settingsStore.openPgpModuleSettings.enableOpenPgpInMail,
  )

  const allowAutoEncryptSignMessage = computed(
    () => hasRecipientsWithKey.value && !messageSignedOrEncrypted.value,
  )

  const visibleDoPgpButton = computed(
    () =>
      showOpenPgpToolbar.value &&
      (!pgpSecured.value || (pgpEncrypted.value && fromDrafts.value)),
  )

  const visibleUndoPgpButton = computed(
    () =>
      showOpenPgpToolbar.value &&
      pgpSecured.value &&
      (!pgpEncrypted.value || !fromDrafts.value),
  )

  const canOpenPgpPopup = computed(
    () => showOpenPgpToolbar.value && !pgpSecured.value,
  )

  const disableFromEdit = computed(() => pgpEncrypted.value || pgpSecured.value)

  function applyFromPopulatedMessage(params: {
    isDraft: boolean
    isPlain: boolean
    rawText: string
  }): void {
    composeModeChanged.value = false
    fromDrafts.value = params.isDraft

    if (params.isPlain) {
      const detection = detectPgpFromPlainText(params.rawText)
      pgpSecured.value = detection.secured
      pgpEncrypted.value = detection.encrypted
    } else {
      pgpSecured.value = false
      pgpEncrypted.value = false
    }
  }

  function applyOpenPgpTransferState(state: {
    secured: boolean
    encrypted: boolean
    fromDrafts: boolean
  }): void {
    pgpSecured.value = state.secured
    pgpEncrypted.value = state.encrypted
    fromDrafts.value = state.fromDrafts

    if (state.secured || state.encrypted) {
      fromDrafts.value = true
    }
  }

  function getOpenPgpTransferState(): {
    secured: boolean
    encrypted: boolean
    fromDrafts: boolean
  } {
    return {
      secured: pgpSecured.value,
      encrypted: pgpEncrypted.value,
      fromDrafts: fromDrafts.value,
    }
  }

  async function confirmSaveEncryptedDraft(): Promise<boolean> {
    if (!pgpSecured.value) {
      return true
    }

    try {
      await confirm({
        message: t('OPENPGPWEBCLIENT/CONFIRM_SAVE_ENCRYPTED_DRAFT'),
        okText: t('COREWEBCLIENT/ACTION_SAVE'),
        cancelText: t('COREWEBCLIENT/ACTION_CANCEL'),
      })

      return true
    } catch {
      return false
    }
  }

  const disableHeadersEdit = computed(() => pgpEncrypted.value)
  const disableBodyEdit = computed(() => pgpSecured.value)
  const disableAutosave = computed(() => pgpSecured.value)

  watch(allowAutoEncryptSignMessage, (allowed) => {
    if (allowed) {
      autoEncryptSignMessage.value = true
    }
  })

  function getFromEmail(): string {
    return selectedSender.value?.email ?? ''
  }

  function getRecipientsInfo(): ComposeRecipient[] {
    return allRecipients.value
  }

  async function confirmHtmlToPlain(): Promise<boolean> {
    if (!isHtmlMode()) {
      return true
    }

    let message = t('OPENPGPWEBCLIENT/CONFIRM_HTML_TO_PLAIN_FORMATTING')

    if (hasAttachments()) {
      message = `${message}\n\n${t('OPENPGPWEBCLIENT/CONFIRM_HTML_TO_PLAIN_ATTACHMENTS')}`
    }

    try {
      await confirm({
        message,
        okText: t('COREWEBCLIENT/ACTION_OK'),
        cancelText: t('COREWEBCLIENT/ACTION_CANCEL'),
      })

      return true
    } catch {
      return false
    }
  }

  async function applySignedEncryptedText(text: string, encrypted: boolean): Promise<void> {
    if (isHtmlMode()) {
      setPlainTextMode()
      composeModeChanged.value = true
    }

    setPlainText(text)
    pgpSecured.value = true
    pgpEncrypted.value = encrypted
  }

  async function openPgpPopup(): Promise<void> {
    if (!canOpenPgpPopup.value) {
      return
    }

    if (recipientEmails.value.length === 0) {
      showError(t('OPENPGPWEBCLIENT/ERROR_TO_ENCRYPT_SPECIFY_RECIPIENTS'))
      return
    }

    if (!(await confirmHtmlToPlain())) {
      return
    }

    try {
      const recipientsInfo = getRecipientsInfo()
      const contactUuids = recipientsInfo
        .map((recipient) => recipient.contactUuid)
        .filter((uuid): uuid is string => Boolean(uuid))

      const { promise } = openModal<ComposeOpenPgpEncryptResult>(
        ComposeOpenPgpEncryptModal,
        {
          plainText: getPlainText(),
          fromEmail: getFromEmail(),
          recipientEmails: recipientEmails.value,
          contactUuids,
        },
        {
          rootClass: 'popup',
          closeOnBackdropClick: false,
          closeOnEscape: true,
        },
      )

      const result = await promise

      if (!result) {
        return
      }

      await applySignedEncryptedText(result.text, result.encrypt)
    } catch {
      // Modal dismissed.
    }
  }

  function undoPgp(): void {
    if (!pgpSecured.value) {
      return
    }

    if (composeModeChanged.value) {
      setHtmlTextMode()
      composeModeChanged.value = false
    }

    if (fromDrafts.value && !pgpEncrypted.value) {
      let text = getPlainText()
      const signedParts = text.split('-----BEGIN PGP SIGNED MESSAGE-----')

      if (signedParts.length === 2 && signedParts[1]) {
        text = signedParts[1]
      }

      const signatureParts = text.split('-----BEGIN PGP SIGNATURE-----')

      if (signatureParts.length === 2 && signatureParts[0]) {
        text = signatureParts[0]
      }

      const bodyParts = text.split('\r\n\r\n')

      if (bodyParts.length > 0) {
        bodyParts.shift()
        text = bodyParts.join('\r\n\r\n')
      }

      if (isHtmlMode()) {
        setHtmlText(`<div>${text.replace(/\r\n/gi, '<br />')}</div>`)
      } else {
        setPlainText(text)
      }
    } else {
      setHtmlText(getBodyHtml())
    }

    pgpSecured.value = false
    pgpEncrypted.value = false
  }

  async function confirmMixedRecipientGroups(groups: ComposeRecipientGroup): Promise<boolean> {
    const confirmKey = getMixedRecipientConfirmKey(groups)

    if (!confirmKey) {
      return true
    }

    try {
      await confirm({
        message: t(confirmKey),
        okText: t('MAILWEBCLIENT/ACTION_PROCEED_SENDING'),
        cancelText: t('COREWEBCLIENT/ACTION_CANCEL'),
      })

      return true
    } catch {
      return false
    }
  }

  async function buildAutoEncryptSendGroups(
    groups: ComposeRecipientGroup,
    plainText: string,
    fromEmail: string,
    passphrase: string | null,
  ): Promise<ComposeOpenPgpSendGroup[]> {
    const sendGroups: ComposeOpenPgpSendGroup[] = []
    const lastGroupFlags = {
      simple: groups.signCount === 0 && groups.encryptCount === 0 && groups.signEncryptCount === 0,
      sign: groups.encryptCount === 0 && groups.signEncryptCount === 0,
      encrypt: groups.signEncryptCount === 0,
      signEncrypt: true,
    }

    if (groups.simpleCount > 0) {
      sendGroups.push({
        recipients: groups.simple,
        text: plainText,
        addToSentFolder: lastGroupFlags.simple,
        encrypt: false,
        sign: false,
      })
    }

    if (groups.signCount > 0) {
      const result = await encryptSign({
        encrypt: false,
        sign: true,
        data: plainText,
        fromEmail,
        principalEmails: groups.sign,
        passphrase,
      })

      if (!result.result) {
        throw new Error(result.errorMessage ?? 'Signing failed')
      }

      sendGroups.push({
        recipients: groups.sign,
        text: result.result,
        addToSentFolder: lastGroupFlags.sign,
        encrypt: false,
        sign: true,
      })
    }

    if (groups.encryptCount > 0) {
      const result = await encryptSign({
        encrypt: true,
        sign: false,
        data: plainText,
        fromEmail,
        principalEmails: groups.encrypt,
        contactUuids: groups.encryptContactUuids,
        passphrase,
      })

      if (!result.result) {
        throw new Error(result.errorMessage ?? 'Encryption failed')
      }

      sendGroups.push({
        recipients: groups.encrypt,
        text: result.result,
        addToSentFolder: lastGroupFlags.encrypt,
        encrypt: true,
        sign: false,
        contactUuids: groups.encryptContactUuids,
      })
    }

    if (groups.signEncryptCount > 0) {
      const result = await encryptSign({
        encrypt: true,
        sign: true,
        data: plainText,
        fromEmail,
        principalEmails: groups.signEncrypt,
        contactUuids: groups.signEncryptContactUuids,
        passphrase,
      })

      if (!result.result) {
        throw new Error(result.errorMessage ?? 'Encryption failed')
      }

      sendGroups.push({
        recipients: groups.signEncrypt,
        text: result.result,
        addToSentFolder: lastGroupFlags.signEncrypt,
        encrypt: true,
        sign: true,
        contactUuids: groups.signEncryptContactUuids,
      })
    }

    return sendGroups
  }

  async function prepareAutoEncryptSendGroups(): Promise<ComposeOpenPgpPrepareResult> {
    if (!autoEncryptSignMessage.value || messageSignedOrEncrypted.value) {
      return { cancelled: false, groups: [] }
    }

    const groups = groupComposeRecipients(allRecipients.value)

    if (groups.groupCount === 0) {
      return { cancelled: false, groups: [] }
    }

    if (!(await confirmMixedRecipientGroups(groups))) {
      return { cancelled: true, groups: [] }
    }

    const plainText = isHtmlMode() ? htmlToPlain(getBodyHtml()) : getPlainText()
    const fromEmail = getFromEmail()
    let passphrase: string | null = null

    if (groups.signCount > 0 || groups.signEncryptCount > 0) {
      passphrase = await getPrivateKeyPassword(fromEmail)

      if (passphrase == null) {
        return { cancelled: true, groups: [] }
      }
    }

    try {
      return {
        cancelled: false,
        groups: await buildAutoEncryptSendGroups(groups, plainText, fromEmail, passphrase),
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'OpenPGP operation failed'
      showError(message)
      return { cancelled: true, groups: [] }
    }
  }

  return {
    pgpSecured,
    pgpEncrypted,
    fromDrafts,
    autoEncryptSignMessage,
    showOpenPgpToolbar,
    allowAutoEncryptSignMessage,
    visibleDoPgpButton,
    visibleUndoPgpButton,
    canOpenPgpPopup,
    messageSignedOrEncrypted,
    disableHeadersEdit,
    disableBodyEdit,
    disableFromEdit,
    disableAutosave,
    applyFromPopulatedMessage,
    applyOpenPgpTransferState,
    getOpenPgpTransferState,
    confirmSaveEncryptedDraft,
    openPgpPopup,
    undoPgp,
    prepareAutoEncryptSendGroups,
  }
}

export function provideComposeOpenPgp() {
  const api = createComposeOpenPgp()
  activeComposeOpenPgp = api
  provide(COMPOSE_OPENPGP_KEY, api)

  return api
}

export function useComposeOpenPgp() {
  const api = inject(COMPOSE_OPENPGP_KEY, activeComposeOpenPgp)

  if (!api) {
    throw new Error('useComposeOpenPgp must be used within ComposeView')
  }

  return api
}
