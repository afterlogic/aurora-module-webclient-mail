import {
  computed,
  onScopeDispose,
  ref,
  watch,
  type Ref,
} from 'vue'
import { useQueryClient } from '@tanstack/vue-query'

import { showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { useComposeSenders } from '@/features/mail-compose/composables/useComposeSenders'
import { useSaveAttachmentsAsTempFilesMutation } from '@/features/mail-compose/queries/saveAttachmentsAsTempFiles.mutation'
import { useSaveMessageMutation } from '@/features/mail-compose/queries/saveMessage.mutation'
import { useSendMessageMutation } from '@/features/mail-compose/queries/sendMessage.mutation'
import type { ComposeAttachment } from '@/features/mail-compose/types/compose'
import {
  hasReplyAllCcAddrs,
} from '@/features/mail-compose/utils/composeReplyData'
import {
  markComposeReplyInMessagesCache,
  refreshComposeDraftFolderCache,
  removeComposeDraftFromMessagesCache,
} from '@/features/mail-compose/utils/composeMessagesQueryCache'
import { getFirstSenderByRecipients } from '@/features/mail-compose/utils/composeSenderSelection'
import { FolderType } from '@/features/mail/config/folderTypes'
import { useMailAccounts } from '@/features/mail/composables/useMailAccounts'
import { useGetMailFoldersQuery } from '@/features/mail/queries/getFolders.query'
import { findFolderByType } from '@/features/mail/utils/mailFolderTree'
import { parseMailFoldersResponse } from '@/features/mail/utils/parseMailFolders'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'
import { buildQuickReplyMessageParams, buildQuickReplyReplyData } from '@/features/mail/utils/buildQuickReplyMessageParams'
import { buildQuickReplyHtmlText } from '@/features/mail/utils/quickReplyHtml'
import {
  getQuickReplyBridge,
  setQuickReplyBridge,
  type QuickReplyBridge,
} from '@/features/mail/utils/quickReplyBridge'
import { setQuickReplyPendingData } from '@/features/mail/utils/quickReplyPendingData'

export interface UseMailMessageQuickReplyOptions {
  message: Ref<MailMessageFull | null>
  isCurrentMessageLoaded: Ref<boolean>
  selectedLongUid: Ref<string>
  openFullReply: () => void
}

async function prepareLinkedAttachments(
  accountId: number,
  attachments: ComposeAttachment[],
  saveAttachmentsAsTempFiles: ReturnType<typeof useSaveAttachmentsAsTempFilesMutation>,
): Promise<void> {
  const hashes = attachments
    .filter((attachment) => attachment.hash !== '')
    .map((attachment) => attachment.hash)

  if (hashes.length === 0) {
    return
  }

  const tempNamesByHash = await saveAttachmentsAsTempFiles.mutateAsync({
    AccountID: accountId,
    Attachments: hashes,
  })

  for (const attachment of attachments) {
    const tempName = tempNamesByHash.get(attachment.hash)

    if (tempName) {
      attachment.tempName = tempName
      attachment.uploaded = true
    }
  }
}

export function useMailMessageQuickReply(options: UseMailMessageQuickReplyOptions) {
  const queryClient = useQueryClient()
  const settingsStore = useSettingsStore()
  const { accounts } = useMailAccounts()

  const replyText = ref('')
  const replyTextFocus = ref(false)
  const replyTextFocusDelayed = ref(false)
  const replyDraftUid = ref('')
  const replySendingStarted = ref(false)
  const replySavingStarted = ref(false)
  const replyAutoSavingStarted = ref(false)
  const requiresPostponedSending = ref(false)
  const hasReplyAllCcAddresses = ref(false)
  const displayedMessageUid = ref('')

  let autosaveTimer: ReturnType<typeof setTimeout> | null = null
  let focusDelayTimer: ReturnType<typeof setTimeout> | null = null
  let postponedSendParameters: ReturnType<typeof buildQuickReplyMessageParams> | null = null

  const messageAccountId = computed(() => options.message.value?.accountId ?? null)
  const { senderOptions } = useComposeSenders(messageAccountId)
  const foldersQuery = useGetMailFoldersQuery(messageAccountId)
  const sendMutation = useSendMessageMutation()
  const saveMutation = useSaveMessageMutation()
  const saveAttachmentsAsTempFilesMutation = useSaveAttachmentsAsTempFilesMutation()

  const folderTree = computed(() => {
    const accountId = messageAccountId.value

    if (accountId == null || foldersQuery.data.value == null) {
      return null
    }

    return parseMailFoldersResponse(accountId, foldersQuery.data.value, settingsStore.mailModuleSettings)
  })

  const draftsFolderFullName = computed(
    () => findFolderByType(folderTree.value, FolderType.Drafts)?.fullName ?? '',
  )

  const sentFolderFullName = computed(
    () => findFolderByType(folderTree.value, FolderType.Sent)?.fullName ?? '',
  )

  const accountEmail = computed(() => {
    const accountId = messageAccountId.value

    if (accountId == null) {
      return ''
    }

    return accounts.value.find((entry) => entry.AccountID === accountId)?.Email ?? ''
  })

  const selectedSender = computed(() => {
    const message = options.message.value

    if (!message) {
      return null
    }

    return getFirstSenderByRecipients(
      [...message.to, ...message.cc],
      senderOptions.value,
    )
  })

  const joinReplyPrefixes = computed(() =>
    settingsStore.getBool('MailWebclient.JoinReplyPrefixes', false),
  )

  const defaultFontName = computed(
    () => settingsStore.mailMessageViewerSettings.defaultFontName,
  )

  const placeholderText = computed(() =>
    hasReplyAllCcAddresses.value
      ? t('MAILWEBCLIENT/LABEL_QUICK_REPLY_ALL')
      : t('MAILWEBCLIENT/LABEL_QUICK_REPLY'),
  )

  const sendButtonText = computed(() =>
    hasReplyAllCcAddresses.value
      ? t('MAILWEBCLIENT/ACTION_SEND_ALL')
      : t('MAILWEBCLIENT/ACTION_SEND'),
  )

  const saveButtonText = computed(() =>
    replyAutoSavingStarted.value
      ? t('MAILWEBCLIENT/ACTION_SAVE_IN_PROGRESS')
      : t('MAILWEBCLIENT/ACTION_SAVE'),
  )

  const replyLoadingText = computed(() => {
    if (replySendingStarted.value) {
      return t('COREWEBCLIENT/INFO_SENDING')
    }

    if (replySavingStarted.value) {
      return t('MAILWEBCLIENT/INFO_SAVING')
    }

    return ''
  })

  const isEnableSendQuickReply = computed(
    () =>
      options.isCurrentMessageLoaded.value &&
      replyText.value !== '' &&
      !replySendingStarted.value,
  )

  const isEnableSaveQuickReply = computed(
    () =>
      isEnableSendQuickReply.value &&
      !replySavingStarted.value &&
      !replyAutoSavingStarted.value,
  )

  const isQuickReplyActive = computed(
    () => replyText.value.length > 0 || replyTextFocusDelayed.value,
  )

  const quickReplyRootClass = computed(() => ({
    active: isQuickReplyActive.value,
    sending: replySendingStarted.value,
    saving: replySavingStarted.value || replyAutoSavingStarted.value,
  }))

  const quickReplyRowClass = computed(() => ({
    focused: replyTextFocus.value,
    filled: replyText.value.length > 0,
  }))

  function stopAutosaveTimer(): void {
    if (autosaveTimer != null) {
      clearTimeout(autosaveTimer)
      autosaveTimer = null
    }
  }

  function startAutosaveTimer(): void {
    if (!isEnableSaveQuickReply.value) {
      return
    }

    stopAutosaveTimer()

    const allowAutosave = settingsStore.composeLifecycleSettings.allowAutosaveInDrafts
    const intervalSeconds = settingsStore.composeLifecycleSettings.autoSaveIntervalSeconds

    if (!allowAutosave || intervalSeconds <= 0) {
      return
    }

    autosaveTimer = setTimeout(() => {
      void saveReplyMessage(true)
    }, intervalSeconds * 1000)
  }

  function getReplyHtmlText(): string {
    return buildQuickReplyHtmlText(replyText.value, defaultFontName.value)
  }

  function clearReplyState(): void {
    replyText.value = ''
    replyDraftUid.value = ''
  }

  function resolveSentFolder(
    parameters: ReturnType<typeof buildQuickReplyMessageParams>,
  ): string {
    const account = accounts.value.find((entry) => entry.AccountID === parameters.AccountID)

    if (
      account?.SaveRepliesToCurrFolder &&
      Array.isArray(parameters.DraftInfo) &&
      parameters.DraftInfo.length === 3
    ) {
      const selfRecipient =
        parameters.To?.includes(account.Email) ||
        parameters.Cc?.includes(account.Email) ||
        parameters.Bcc?.includes(account.Email)

      if (!selfRecipient) {
        return String(parameters.DraftInfo[2])
      }
    }

    return sentFolderFullName.value
  }

  async function buildParameters(): Promise<ReturnType<typeof buildQuickReplyMessageParams> | null> {
    const message = options.message.value

    if (!message || draftsFolderFullName.value === '') {
      return null
    }

    const buildOptions = {
      message,
      plainText: replyText.value,
      draftUid: replyDraftUid.value,
      accountEmail: accountEmail.value,
      sender: selectedSender.value,
      joinReplyPrefixes: joinReplyPrefixes.value,
      use24Hour: settingsStore.mailMessageViewerSettings.use24HourTimeFormat,
      dateFormat: settingsStore.mailMessageViewerSettings.userDateFormat,
      defaultFontName: defaultFontName.value,
      draftsFolder: draftsFolderFullName.value,
      sentFolder: sentFolderFullName.value,
    }

    const replyData = buildQuickReplyReplyData(buildOptions)

    if (replyData.attachments.length > 0) {
      await prepareLinkedAttachments(
        message.accountId,
        replyData.attachments,
        saveAttachmentsAsTempFilesMutation,
      )
    }

    const parameters = buildQuickReplyMessageParams(
      message,
      replyData,
      selectedSender.value,
      draftsFolderFullName.value,
      sentFolderFullName.value,
    )

    parameters.SentFolder = resolveSentFolder(parameters)

    return parameters
  }

  function handleSendSuccess(parameters: ReturnType<typeof buildQuickReplyMessageParams>): void {
    if (Array.isArray(parameters.DraftInfo) && parameters.DraftInfo.length === 3) {
      markComposeReplyInMessagesCache(
        queryClient,
        parameters.AccountID,
        String(parameters.DraftInfo[2]),
        String(parameters.DraftInfo[1]),
        String(parameters.DraftInfo[0]),
      )
    }

    if (parameters.DraftUid && parameters.DraftFolder) {
      removeComposeDraftFromMessagesCache(
        queryClient,
        parameters.AccountID,
        parameters.DraftFolder,
        parameters.DraftUid,
      )
    }
  }

  async function executePostponedSend(): Promise<void> {
    const parameters = postponedSendParameters

    if (!parameters) {
      requiresPostponedSending.value = false
      return
    }

    parameters.DraftUid = replyDraftUid.value
    parameters.DraftFolder = draftsFolderFullName.value
    postponedSendParameters = null
    requiresPostponedSending.value = false

    try {
      await sendMutation.mutateAsync(parameters)
      handleSendSuccess(parameters)
      showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SENT'))
      clearReplyState()
    } catch {
      // Error already shown by mutation.
    } finally {
      replySendingStarted.value = false
    }
  }

  function onSendOrSaveResponse(
    method: 'SendMessage' | 'SaveMessage',
    result: unknown,
    success: boolean,
    parameters: ReturnType<typeof buildQuickReplyMessageParams> | null = null,
  ): void {
    if (method === 'SendMessage') {
      replySendingStarted.value = false

      if (success) {
        clearReplyState()
      }

      return
    }

    if (success && result != null && typeof result === 'object' && 'NewUid' in result) {
      const newUid = (result as { NewUid?: string | number }).NewUid

      if (newUid != null && String(newUid) !== '') {
        replyDraftUid.value = String(newUid)
      }
    }

    replySavingStarted.value = false
    replyAutoSavingStarted.value = false

    if (
      success &&
      parameters?.DraftFolder &&
      !requiresPostponedSending.value
    ) {
      refreshComposeDraftFolderCache(
        queryClient,
        parameters.AccountID,
        parameters.DraftFolder,
      )
    }

    if (requiresPostponedSending.value && !replyAutoSavingStarted.value) {
      void executePostponedSend()
    }
  }

  async function saveReplyMessage(autosave: boolean): Promise<void> {
    if (!isEnableSaveQuickReply.value) {
      return
    }

    const parameters = await buildParameters()

    if (!parameters) {
      return
    }

    if (autosave) {
      replyAutoSavingStarted.value = true
    } else {
      replySavingStarted.value = true
    }

    try {
      const result = await saveMutation.mutateAsync(parameters)
      onSendOrSaveResponse('SaveMessage', result, true, parameters)

      if (!autosave) {
        showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SAVED'))
      }
    } catch {
      onSendOrSaveResponse('SaveMessage', null, false, parameters)
    }
  }

  async function executeSendQuickReply(): Promise<void> {
    if (!isEnableSendQuickReply.value) {
      return
    }

    const parameters = await buildParameters()

    if (!parameters) {
      return
    }

    replySendingStarted.value = true
    requiresPostponedSending.value = replyAutoSavingStarted.value
    replyTextFocus.value = false

    if (requiresPostponedSending.value) {
      postponedSendParameters = parameters
      return
    }

    try {
      await sendMutation.mutateAsync(parameters)
      handleSendSuccess(parameters)
      showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SENT'))
      onSendOrSaveResponse('SendMessage', null, true)
    } catch {
      onSendOrSaveResponse('SendMessage', null, false)
    }
  }

  function executeSaveQuickReply(): void {
    void saveReplyMessage(false)
  }

  function openFullReply(): void {
    setQuickReplyPendingData(getReplyHtmlText(), replyDraftUid.value)
    clearReplyState()
    options.openFullReply()
  }

  function onReplyTextKeydown(event: KeyboardEvent): void {
    const isMac = navigator.platform.toUpperCase().includes('MAC')
    const modifierPressed = isMac ? event.metaKey : event.ctrlKey

    if (modifierPressed && event.key === 'Enter') {
      event.preventDefault()
      void executeSendQuickReply()
    }
  }

  async function saveBeforeSwitch(): Promise<void> {
    if (replyText.value !== '') {
      await saveReplyMessage(false)
    }
  }

  watch(replyTextFocus, (focused) => {
    if (focusDelayTimer != null) {
      clearTimeout(focusDelayTimer)
      focusDelayTimer = null
    }

    if (focused) {
      replyTextFocusDelayed.value = true
      return
    }

    focusDelayTimer = setTimeout(() => {
      replyTextFocusDelayed.value = replyTextFocus.value
    }, 300)
  })

  watch(
    [
      replyTextFocus,
      replyAutoSavingStarted,
      replySavingStarted,
      replySendingStarted,
    ],
    () => {
      if (
        !replyTextFocus.value ||
        replyAutoSavingStarted.value ||
        replySavingStarted.value ||
        replySendingStarted.value
      ) {
        stopAutosaveTimer()
        return
      }

      startAutosaveTimer()
    },
  )

  watch(
    () => options.message.value?.longUid,
    (longUid) => {
      const message = options.message.value
      const senderEmail = selectedSender.value?.email ?? accountEmail.value

      if (message && longUid === message.longUid) {
        hasReplyAllCcAddresses.value = hasReplyAllCcAddrs(
          message,
          accountEmail.value,
          senderEmail,
        )
      }

      if (!message || longUid !== displayedMessageUid.value) {
        clearReplyState()
      }

      if (longUid) {
        displayedMessageUid.value = longUid
      }
    },
  )

  watch(options.selectedLongUid, async (longUid, previousLongUid) => {
    if (previousLongUid && longUid !== previousLongUid && replyText.value !== '') {
      await saveBeforeSwitch()
    }
  })

  const bridge: QuickReplyBridge = {
    getReplyHtmlText,
    getDraftUid: () => replyDraftUid.value,
    clear: clearReplyState,
    saveBeforeSwitch,
  }

  setQuickReplyBridge(bridge)

  onScopeDispose(() => {
    if (getQuickReplyBridge() === bridge) {
      setQuickReplyBridge(null)
    }

    stopAutosaveTimer()

    if (focusDelayTimer != null) {
      clearTimeout(focusDelayTimer)
    }
  })

  return {
    replyText,
    replyTextFocus,
    placeholderText,
    sendButtonText,
    saveButtonText,
    replyLoadingText,
    isEnableSendQuickReply,
    isEnableSaveQuickReply,
    isQuickReplyActive,
    quickReplyRootClass,
    quickReplyRowClass,
    defaultFontName,
    executeSendQuickReply,
    executeSaveQuickReply,
    openFullReply,
    onReplyTextKeydown,
  }
}
