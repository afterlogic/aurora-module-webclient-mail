import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'

import { getAppEntry, isNewTabAppEntry } from '@/commons/utils/appEntry'
import { t } from '@/commons/i18n/i18n'
import { showReport } from '@/commons/composables/useReportPanel'
import { useModal } from '@/commons/composables/useModal'
import { useSettingsStore } from '@/commons/store'
import { downloadByUrl } from '@/commons/utils/downloadByUrl'
import { escapeHtml } from '@/commons/utils/escapeHtml'
import { localStorage } from '@/commons/utils/storages'

import { FolderType } from '../config/folderTypes'
import { Importance } from '../config/messageTypes'
import { useDeleteMessagesMutation } from '../queries/deleteMailMessages.mutation'
import { useMoveMessagesMutation } from '../queries/moveMailMessages.mutation'
import {
  useAddEmailToAllowListMutation,
  useAddEmailToBlockListMutation,
} from '../queries/addEmailToAllowBlockList.mutation'
import { useGetMailMessageQuery } from '../queries/getMessage.query'
import { useGenerateMessagePdfMutation } from '../queries/generateMessagePdf.mutation'
import {
  useSendReadReceiptMutation,
  useSetEmailSafetyMutation,
  useUnsubscribeMutation,
  useSendUnsubscribeMessageMutation,
} from '../queries/mailMessageViewer.mutation'

import { getAccountHash } from '../utils/accountHash'
import { formatAddressDisplay, formatMailAddress } from '../utils/mailAddress'
import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'
import {
  formatAddressFull,
  formatAddressListFull,
  formatMailViewerFullDate,
  formatMailViewerMidDate,
} from '../utils/formatMailViewerDate'
import { buildMailboxPath } from '../utils/mailFolderLinks'
import { notifyTabsOfRemovedMessage, openMessageInNewTab } from '../utils/openMessageInNewTab'
import { isUnifiedInboxFolder } from '../utils/unifiedMailboxLabels'
import { findFolderByType } from '../utils/mailFolderTree'
import {
  buildMessageBodyHtml,
  collectBlockquoteStates,
  htmlStartsWithBlockquote,
  setupBlockquoteToggles,
  type BlockquoteToggleState,
} from '../utils/mailMessageBodyHtml'
import {
  getPrintBodyHtmlForPdf,
  wrapMessageBodyHtmlLikeLegacyPrint,
} from '../utils/getMessageBodyHtmlForPdf'
import { buildPdfDocumentHtml, buildPrintDocumentHtml } from '../utils/mailPrintDocumentHtml'
import { isCannotGetMessageError } from '../utils/mailApi'
import { getNotInlineAttachments } from '../utils/mailAttachment'
import { parseMessageLongUid } from '../utils/mailMessageLinks'
import { getMessageSubjectForDisplay } from '../utils/parseMailMessages'
import { parseMailMessageResponse } from '../utils/parseMailMessage'
import {
  applyFolderTransferCountsDelta,
  collectRawMessagesForTransfer,
  getMailMessagesQueryKey,
  invalidateFolderQueries,
  invalidateMailMessagesAfterFolderTransfer,
  optimisticallyAddMessagesToDestinationFolderCache,
  restoreOptimisticMoveDestinationCache,
  setMessagesSeenInMailMessagesCache,
} from '../utils/mailMessagesQueryCache'
import { beginOptimisticFolderCountChange, finishOptimisticFolderCountChange, patchFolderCountsDelta } from '../utils/folderCountsCache'
import { shouldRemoveSeenMessagesFromList } from '../utils/mailUnseenFilterState'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'
import { useMailMessageListContext } from './useMailMessageListContext'
import { useMailLayoutMode } from './useMailLayoutMode'
import { composeMessageToAddresses, composeMessageWithEml } from '@/features/mail-compose/utils/composePublicApi'
import { navigateToComposeReply, ReplyType } from '../utils/composeNavigation'
import { getQuickReplyBridge } from '../utils/quickReplyBridge'
import { setQuickReplyPendingData } from '../utils/quickReplyPendingData'
import { useMailMessageSensitivity } from '@/features/mail-sensitivity/composables/useMailMessageSensitivity'
import { useMailMessageOpenPgp } from '@/features/mail/openpgp/composables/useMailMessageOpenPgp'
import { useSetMessagesSeenMutation } from '../queries/setMessagesSeen.mutation'

const DETAILS_VISIBLE_STORAGE_KEY = 'aurora_mail_is-message-details-visible'

function readDetailsVisible(): boolean {
  return localStorage.getItem(DETAILS_VISIBLE_STORAGE_KEY) === 'true'
}

function writeDetailsVisible(value: boolean): void {
  localStorage.setItem(DETAILS_VISIBLE_STORAGE_KEY, String(value))
}

export function useMailMessageViewer() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const settingsStore = useSettingsStore()
  const { currentAccount, currentAccountId } = useMailCurrentAccountId()
  const { isSeparatedLayout } = useMailLayoutMode()
  const {
    routeState,
    folderTree,
    messages,
    baseMessages,
    queryParams,
  } = useMailMessageListContext()

  const detailsVisible = ref(readDetailsVisible())
  const showExternals = ref(false)
  const bodyContainerRef = ref<HTMLElement | null>(null)
  const displayedMessageUid = ref('')
  const blockquoteStates = ref<BlockquoteToggleState[]>([])
  const readReceiptDismissed = ref(false)
  const loadFullMessageBody = ref(false)

  const selectedLongUid = computed(() => routeState.value.uid)
  const hasSelectedMessage = computed(() => selectedLongUid.value.trim() !== '')
  const hasMessagesInList = computed(() => messages.value.length > 0)

  const messageIdentifiers = computed(() => {
    const longUid = selectedLongUid.value

    if (!longUid) {
      return null
    }

    return parseMessageLongUid(longUid)
  })

  const messageQueryParams = computed(() => {
    const identifiers = messageIdentifiers.value
    const accountId = identifiers?.accountId ?? currentAccountId.value

    if (accountId == null || !identifiers || identifiers.uid === '') {
      return null
    }

    return {
      AccountID: accountId,
      Folder: identifiers.folder,
      Uid: identifiers.uid,
      MessageBodyTruncationThreshold: loadFullMessageBody.value
        ? 0
        : settingsStore.mailMessageViewerSettings.messageBodyTruncationThreshold,
    }
  })

  const messageQuery = useGetMailMessageQuery(messageQueryParams)

  const message = computed(() => {
    const raw = messageQuery.data.value
    const accountId = messageQueryParams.value?.AccountID

    if (raw == null || accountId == null) {
      return null
    }

    return parseMailMessageResponse(raw, accountId)
  })

  const selectedListMessage = computed(
    () => messages.value.find((item) => item.longUid === selectedLongUid.value) ?? null,
  )

  const currentMessageBaseIndex = computed(() => {
    if (!hasSelectedMessage.value) {
      return -1
    }
    return baseMessages.value.findIndex((item) => item.longUid === selectedLongUid.value)
  })

  const prevMessageLongUid = computed(() => {
    const idx = currentMessageBaseIndex.value
    if (idx < 0 || idx >= baseMessages.value.length - 1) {
      return ''
    }
    return baseMessages.value[idx + 1]?.longUid ?? ''
  })

  const nextMessageLongUid = computed(() => {
    const idx = currentMessageBaseIndex.value
    if (idx <= 0) {
      return ''
    }
    return baseMessages.value[idx - 1]?.longUid ?? ''
  })

  const canNavigatePrev = computed(() => prevMessageLongUid.value !== '')
  const canNavigateNext = computed(() => nextMessageLongUid.value !== '')

  const isLoading = computed(() => {
    if (!hasSelectedMessage.value || messageQuery.isError.value) {
      return false
    }

    if (message.value == null) {
      return messageQuery.isLoading.value || messageQuery.isFetching.value
    }

    if (loadFullMessageBody.value && message.value.truncated) {
      return messageQuery.isFetching.value
    }

    return false
  })

  const isMessageLoadError = computed(() => {
    const loadedMessage = message.value
    const hasRequestedBody = loadedMessage && (!loadFullMessageBody.value || !loadedMessage.truncated)
    return (
      hasSelectedMessage.value &&
      !messageQuery.isFetching.value &&
      messageQuery.isError.value &&
      !(hasRequestedBody && isCannotGetMessageError(messageQuery.error.value))
    )
  })

  const visibleMessageLoadError = computed(() => isMessageLoadError.value)

  const showMessageHeader = computed(() => hasSelectedMessage.value)

  const headerMessage = computed(() => message.value ?? selectedListMessage.value)

  const headerSubject = computed(
    () => headerMessage.value?.subject ?? '',
  )

  const headerTimeStamp = computed(
    () => headerMessage.value?.timeStampInUtc ?? 0,
  )

  const headerImportance = computed(
    () => headerMessage.value?.importance,
  )

  const isCurrentMessage = computed(() => message.value != null)
  const isCurrentMessageLoaded = computed(() => isCurrentMessage.value && !isLoading.value)

  const visibleNoMessageSelectedText = computed(
    () => hasMessagesInList.value && !hasSelectedMessage.value,
  )

  const currentFolder = computed(() => {
    const tree = folderTree.value
    const folderFullName = message.value?.folder ?? routeState.value.folderFullName

    if (!tree) {
      return null
    }

    return tree.namedCollection[folderFullName] ?? null
  })

  const isCurrentNotDraftOrSent = computed(() => {
    const folder = currentFolder.value

    return (
      folder != null &&
      folder.fullName.length > 0 &&
      folder.type !== FolderType.Drafts &&
      folder.type !== FolderType.Sent
    )
  })

  const isCurrentSentFolder = computed(
    () => currentFolder.value?.type === FolderType.Sent,
  )

  const isCurrentNotDraftFolder = computed(
    () => currentFolder.value?.type !== FolderType.Drafts,
  )

  const isCurrentTemplateFolder = computed(
    () => currentFolder.value?.type === FolderType.Template,
  )

  const isCurrentScheduledFolder = computed(
    () => currentFolder.value?.isScheduledStorage === true,
  )

  const scheduleTimestamp = computed(() => message.value?.scheduleTimestamp ?? 0)

  const disableAllSendTools = computed(
    () =>
      settingsStore.mailScheduledMessagesModuleSettings.isAvailable &&
      isCurrentScheduledFolder.value &&
      scheduleTimestamp.value > 0,
  )

  const isVisibleReplyTool = computed(
    () =>
      isCurrentNotDraftOrSent.value &&
      !isCurrentTemplateFolder.value &&
      !disableAllSendTools.value,
  )

  const replyPaneVisible = computed(() => isCurrentMessageLoaded.value)

  const isVisibleResendTool = computed(
    () =>
      isCurrentSentFolder.value &&
      !isCurrentTemplateFolder.value &&
      !disableAllSendTools.value,
  )

  const isVisibleForwardTool = computed(
    () =>
      isCurrentNotDraftFolder.value &&
      !isCurrentTemplateFolder.value &&
      !disableAllSendTools.value,
  )

  const toolbarActionsDisabled = computed(() => !isCurrentMessageLoaded.value)

  const isNewTab = computed(() => isNewTabAppEntry(getAppEntry()))

  const accountWithSettings = computed(
    () => getMailAccountsFromBootstrap().find((entry) => entry.AccountID === currentAccount.value?.AccountID) ?? null,
  )

  const showAllowBlockLists = computed(
    () =>
      accountWithSettings.value?.EnableAllowBlockLists === true &&
      !isCurrentTemplateFolder.value,
  )

  const meSender = computed(() =>
    settingsStore.mailMessageViewerSettings.useMeRecipientForMessages ? t('MAILWEBCLIENT/LABEL_ME_SENDER') : null,
  )

  const meRecipient = computed(() =>
    settingsStore.mailMessageViewerSettings.useMeRecipientForMessages ? t('MAILWEBCLIENT/LABEL_ME_RECIPIENT') : null,
  )

  const accountEmail = computed(() => currentAccount.value?.Email ?? '')

  const fromEmail = computed(() => message.value?.from[0]?.email ?? '')

  const openPgp = useMailMessageOpenPgp({
    message,
    fromEmail,
  })

  const sensitivity = useMailMessageSensitivity({
    message,
  })

  const senderAddress = computed(() => headerMessage.value?.from[0])

  const fromDisplay = computed(() =>
    formatAddressDisplay(headerMessage.value?.from ?? [], meSender.value, accountEmail.value),
  )

  const fullFrom = computed(() => formatAddressListFull(headerMessage.value?.from ?? []))

  const allRecipients = computed(() => {
    const msg = headerMessage.value

    if (!msg) {
      return []
    }

    return [...msg.to, ...msg.cc, ...msg.bcc]
  })

  const allRecipientsDisplay = computed(() =>
    allRecipients.value.map((address) => ({
      ...address,
      display:
        meRecipient.value && address.email === accountEmail.value
          ? meRecipient.value
          : (address.displayName || address.email),
    })),
  )

  const toAddressesDisplay = computed(() =>
    (headerMessage.value?.to ?? []).map((address) => ({
      ...address,
      full: formatAddressFull(address),
    })),
  )

  const ccAddressesDisplay = computed(() =>
    (headerMessage.value?.cc ?? []).map((address) => ({
      ...address,
      full: formatAddressFull(address),
    })),
  )

  const bccAddressesDisplay = computed(() =>
    (headerMessage.value?.bcc ?? []).map((address) => ({
      ...address,
      full: formatAddressFull(address),
    })),
  )

  const subjectForDisplay = computed(() =>
    getMessageSubjectForDisplay(headerSubject.value),
  )

  const emptySubject = computed(() => headerSubject.value.trim() === '')

  const midDate = computed(() =>
    formatMailViewerMidDate(headerTimeStamp.value, {
      use24Hour: settingsStore.mailMessageViewerSettings.use24HourTimeFormat,
      dateFormat: settingsStore.mailMessageViewerSettings.userDateFormat,
    }),
  )

  const fullDate = computed(() =>
    formatMailViewerFullDate(headerTimeStamp.value, {
      use24Hour: settingsStore.mailMessageViewerSettings.use24HourTimeFormat,
      dateFormat: settingsStore.mailMessageViewerSettings.userDateFormat,
    }),
  )

  const importanceHigh = Importance.High

  const visiblePicturesControl = computed(() => {
    const msg = message.value

    if (!msg || msg.isPlain) {
      return false
    }

    return msg.hasExternals && !msg.isExternalsAlwaysShown && !msg.safety
  })

  const visibleShowPicturesLink = computed(() => visiblePicturesControl.value && !showExternals.value)

  const visibleConfirmationControl = computed(() => {
    const msg = message.value
    const addressee = msg?.readingConfirmationAddressee ?? ''

    return (
      !readReceiptDismissed.value &&
      addressee !== '' &&
      addressee !== accountEmail.value
    )
  })

  const notInlineAttachments = computed(() =>
    getNotInlineAttachments(message.value?.attachments ?? []),
  )

  const hasNotInlineAttachments = computed(() => notInlineAttachments.value.length > 0)

  const hasBodyText = computed(() => {
    if (openPgp.pgpBodyHtmlOverride.value != null) {
      return true
    }

    return (message.value?.html ?? '').length > 0
  })

  const rtlMessage = computed(
    () => !settingsStore.mailMessageViewerSettings.disableRtlRendering && message.value?.rtl === true,
  )

  const messageBodyHtml = computed(() => {
    const pgpOverride = openPgp.pgpBodyHtmlOverride.value

    if (pgpOverride != null) {
      return pgpOverride
    }

    const msg = message.value

    if (!msg) {
      return ''
    }

    return buildMessageBodyHtml({
      html: msg.html,
      isPlain: msg.isPlain,
      attachments: msg.attachments,
      foundedCids: msg.foundedCids,
      hasExternals: msg.hasExternals,
      showExternals: showExternals.value || msg.safety,
      safety: msg.safety,
    })
  })

  const setSeenMutation = useSetMessagesSeenMutation()
  const deleteMessagesMutation = useDeleteMessagesMutation()
  const moveMessagesMutation = useMoveMessagesMutation()
  const setEmailSafetyMutation = useSetEmailSafetyMutation()
  const sendReadReceiptMutation = useSendReadReceiptMutation()
  const generateMessagePdfMutation = useGenerateMessagePdfMutation()
  const addEmailToAllowListMutation = useAddEmailToAllowListMutation()
  const addEmailToBlockListMutation = useAddEmailToBlockListMutation()
  const unsubscribeMutation = useUnsubscribeMutation()
  const sendUnsubscribeMessageMutation = useSendUnsubscribeMessageMutation()

  const modal = useModal()

  const allowUnsubscribe = computed(() => {
    const msg = message.value

    if (!msg) {
      return false
    }

    return msg.unsubscribe.OneClick || msg.unsubscribe.Url !== '' || msg.unsubscribe.Email !== ''
  })

  const unsubscribeOneClick = computed(() => message.value?.unsubscribe.OneClick ?? false)
  const unsubscribeUrl = computed(() => message.value?.unsubscribe.Url ?? '')
  const unsubscribeEmail = computed(() => message.value?.unsubscribe.Email ?? '')

  function switchDetailsVisibility(): void {
    detailsVisible.value = !detailsVisible.value
    writeDetailsVisible(detailsVisible.value)
  }

  function showPictures(): void {
    showExternals.value = true
  }

  async function alwaysShowPictures(): Promise<void> {
    const msg = message.value
    const email = msg?.from[0]?.email ?? ''

    if (msg != null && email !== '') {
      await setEmailSafetyMutation.mutateAsync({
        AccountID: msg.accountId,
        Email: email,
      })
    }

    showExternals.value = true
  }

  async function notifySender(): Promise<void> {
    const msg = message.value

    if (!msg || msg.readingConfirmationAddressee === '') {
      return
    }

    const text = t('MAILWEBCLIENT/LABEL_RETURN_RECEIPT_MAIL_TEXT', {
      EMAIL: accountEmail.value,
      SUBJECT: msg.subject,
    }).replace(/\\r\\n/g, '\n')

    await sendReadReceiptMutation.mutateAsync({
      AccountID: msg.accountId,
      To: msg.readingConfirmationAddressee,
      Subject: t('MAILWEBCLIENT/LABEL_RETURN_RECEIPT_MAIL_SUBJECT'),
      Text: text,
      ConfirmFolder: msg.folder,
      ConfirmUid: msg.longUid,
    })

    readReceiptDismissed.value = true
  }

  function searchBySubject(): void {
    const msg = message.value

    if (!msg || !settingsStore.mailMessageViewerSettings.allowSearchMessagesBySubject) {
      return
    }

    const prefixes = settingsStore.mailMessageViewerSettings.prefixesToRemoveBeforeSearchMessagesBySubject
    const subjectParts = msg.subject.split(':')
    const searchParts: string[] = []

    if (prefixes.length === 0) {
      searchParts.push(...subjectParts)
    } else {
      for (const subjectPart of subjectParts) {
        if (searchParts.length > 0) {
          searchParts.push(subjectPart)
          continue
        }

        const trimmedPart = subjectPart.trim()
        const hasPrefix = prefixes.some((prefix) =>
          new RegExp(`^${prefix}(\\[\\d*\\]){0,1}$`, 'i').test(trimmedPart),
        )

        if (!hasPrefix) {
          searchParts.push(subjectPart)
        }
      }
    }

    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)
    const search = searchParts.join(':').trim()

    void router.push(
      buildMailboxPath(accountHash, msg.folder, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== settingsStore.mailMessageListSettings.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== settingsStore.mailMessageListSettings.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page: 1,
        search,
        uid: msg.longUid,
      }),
    )
  }

  function searchMessagesInCurrentFolder(search: string): void {
    const msg = message.value
    const account = currentAccount.value

    if (!msg || !account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, msg.folder, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== settingsStore.mailMessageListSettings.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== settingsStore.mailMessageListSettings.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page: 1,
        search,
        uid: msg.longUid,
      }),
    )
  }

  const messageAddressEmails = computed(() => {
    const msg = message.value

    if (!msg) {
      return []
    }

    return [
      msg.from[0]?.email ?? '',
      ...msg.to.map((address) => address.email),
      ...msg.cc.map((address) => address.email),
      ...msg.bcc.map((address) => address.email),
    ].filter((email) => email !== '')
  })

  function navigateBack(): void {
    const account = currentAccount.value

    if (!account) {
      return
    }

    const accountHash = getAccountHash(account.AccountID, account.Email)

    void router.push(
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== settingsStore.mailMessageListSettings.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== settingsStore.mailMessageListSettings.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page: routeState.value.page,
        search: routeState.value.search,
      }),
    )
  }

  function navigateToPrevMessage(): void {
    const uid = prevMessageLongUid.value
    if (!uid) {
      return
    }
    const account = currentAccount.value
    if (!account) {
      return
    }
    const accountHash = getAccountHash(account.AccountID, account.Email)
    void router[isNewTab.value ? 'replace' : 'push'](
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== settingsStore.mailMessageListSettings.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== settingsStore.mailMessageListSettings.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page: routeState.value.page,
        search: routeState.value.search,
        uid,
      }),
    )
  }

  function navigateToNextMessage(): void {
    const uid = nextMessageLongUid.value
    if (!uid) {
      return
    }
    const account = currentAccount.value
    if (!account) {
      return
    }
    const accountHash = getAccountHash(account.AccountID, account.Email)
    void router[isNewTab.value ? 'replace' : 'push'](
      buildMailboxPath(accountHash, routeState.value.folderFullName, {
        filters: routeState.value.filters,
        sortBy:
          routeState.value.sortBy !== settingsStore.mailMessageListSettings.defaultSortBy
            ? routeState.value.sortBy
            : undefined,
        sortOrder:
          routeState.value.sortOrder !== settingsStore.mailMessageListSettings.defaultSortOrder
            ? routeState.value.sortOrder
            : undefined,
        page: routeState.value.page,
        search: routeState.value.search,
        uid,
      }),
    )
  }

  function downloadAllAttachmentsSeparately(): void {
    for (const attachment of notInlineAttachments.value) {
      if (attachment.downloadUrl) {
        window.open(attachment.downloadUrl, '_blank')
      }
    }
  }

  function executeReplyOrForward(replyType: (typeof ReplyType)[keyof typeof ReplyType]): void {
    const msg = message.value
    const account = currentAccount.value

    if (!msg || !account) {
      return
    }

    const quickReplyBridge = getQuickReplyBridge()

    if (quickReplyBridge) {
      setQuickReplyPendingData(quickReplyBridge.getReplyHtmlText(), quickReplyBridge.getDraftUid())
      quickReplyBridge.clear()
    }

    navigateToComposeReply(
      router,
      replyType,
      msg.accountId,
      account.Email,
      msg.folder,
      msg.longUid,
    ).catch(() => undefined)
  }

  function executeReply(): void {
    executeReplyOrForward(ReplyType.Reply)
  }

  function executeReplyAll(): void {
    executeReplyOrForward(ReplyType.ReplyAll)
  }

  function executeResend(): void {
    executeReplyOrForward(ReplyType.Resend)
  }

  function executeForward(): void {
    executeReplyOrForward(ReplyType.Forward)
  }

  function executeForwardAsAttachment(): void {
    const msg = message.value
    const account = currentAccount.value

    if (!msg || !account || !isCurrentMessageLoaded.value) {
      return
    }

    composeMessageWithEml(router, msg, account.Email).catch(() => undefined)
  }

  function executeDownloadEml(): void {
    const msg = message.value

    if (!msg || msg.downloadAsEmlUrl === '') {
      return
    }

    downloadByUrl(msg.downloadAsEmlUrl, true)
  }

  function executeShowMessageHeaders(): void {
    const msg = message.value

    if (!msg || !isCurrentMessageLoaded.value || msg.sourceHeaders === '') {
      return
    }

    const headersWindow = window.open('', `${headerSubject.value}-headers`)

    if (!headersWindow) {
      return
    }

    headersWindow.document.body.innerHTML = `<pre>${escapeHtml(msg.sourceHeaders)}</pre>`
  }

  function executeOpenInNewWindow(): void {
    const msg = message.value

    if (!msg || !isCurrentMessageLoaded.value || !msg.longUid) {
      return
    }

    openMessageInNewTab({
      accountId: msg.accountId,
      accountEmail: accountEmail.value,
      folder: msg.folder,
      longUid: msg.longUid,
      useUnifiedInboxFolder: isUnifiedInboxFolder(routeState.value.folderFullName),
    })
  }

  async function executeSaveAsPdf(): Promise<void> {
    const msg = message.value

    if (!msg || !isCurrentMessageLoaded.value) {
      return
    }

    const fallbackBodyHtml = buildMessageBodyHtml({
      html: msg.html,
      isPlain: msg.isPlain,
      attachments: msg.attachments,
      foundedCids: msg.foundedCids,
      hasExternals: msg.hasExternals,
      showExternals: true,
      safety: true,
    })

    const bodyHtmlForPdf = getPrintBodyHtmlForPdf(bodyContainerRef.value, fallbackBodyHtml)

    const attachmentNames = notInlineAttachments.value.map((att) => att.fileName)
    const attachmentsString = attachmentNames.join(', ')

    const printDocument = buildPrintDocumentHtml(
      fullFrom.value,
      formatAddressListFull(msg.to),
      formatAddressListFull(msg.cc),
      formatAddressListFull(msg.bcc),
      fullDate.value,
      subjectForDisplay.value,
      attachmentsString,
      bodyHtmlForPdf,
    )

    try {
      const result = await generateMessagePdfMutation.mutateAsync({
        FileName: msg.subject,
        Html: buildPdfDocumentHtml(printDocument),
      })

      downloadByUrl(result.downloadUrl)
    } catch {
      // Error feedback is handled inside the mutation.
    }
  }

  function executePrint(): void {
    const msg = message.value

    if (!msg || !isCurrentMessageLoaded.value) {
      return
    }

    const printBodyHtml = wrapMessageBodyHtmlLikeLegacyPrint(
      buildMessageBodyHtml({
        html: msg.html,
        isPlain: msg.isPlain,
        attachments: msg.attachments,
        foundedCids: msg.foundedCids,
        hasExternals: msg.hasExternals,
        showExternals: true,
        safety: true,
      }),
    )

    const attachmentNames = notInlineAttachments.value.map((att) => att.fileName)
    const attachmentsString = attachmentNames.join(', ')

    const printDocument = buildPrintDocumentHtml(
      fullFrom.value,
      formatAddressListFull(msg.to),
      formatAddressListFull(msg.cc),
      formatAddressListFull(msg.bcc),
      fullDate.value,
      subjectForDisplay.value,
      attachmentsString,
      printBodyHtml,
    )

    const windowName = `${subjectForDisplay.value}-print`.replace(/\W/g, '')
    const printWindow = window.open('', windowName)

    if (!printWindow) {
      return
    }

    printWindow.document.title = subjectForDisplay.value
    printWindow.document.body.innerHTML = printDocument
    printWindow.print()
  }

  async function executeDeleteMessage(): Promise<void> {
    const msg = message.value
    const accountId = currentAccountId.value
    const folder = currentFolder.value

    if (!msg || accountId == null || !folder) {
      return
    }

    const parsed = parseMessageLongUid(msg.longUid)
    const isTrashOrSpam =
      folder.type === FolderType.Trash || folder.type === FolderType.Spam
    const trashFolder = findFolderByType(folderTree.value, FolderType.Trash)

    if (isTrashOrSpam) {
      try {
        await modal.confirm({
          message: t('MAILWEBCLIENT/CONFIRM_DELETE_MESSAGES_PLURAL', {}, undefined, 1),
          okText: t('COREWEBCLIENT/ACTION_DELETE'),
        })
      } catch {
        return
      }
    } else if (!trashFolder) {
      const account = currentAccount.value

      try {
        await modal.confirm({
          message: t('MAILWEBCLIENT/CONFIRM_MESSAGES_DELETE_NO_TRASH_FOLDER'),
          heading: account
            ? formatMailAddress(account.FriendlyName, account.Email)
            : '',
        })
      } catch {
        return
      }
    }

    if (isTrashOrSpam || !trashFolder) {
      await deleteMessagesMutation.mutateAsync({
        AccountID: accountId,
        Folder: parsed.folder,
        Uids: [parsed.uid],
      })
    } else {
      const rawMessages = collectRawMessagesForTransfer(
        queryClient,
        accountId,
        [msg.longUid],
        [parsed.folder],
        messages.value,
      )
      const destinationSnapshots = optimisticallyAddMessagesToDestinationFolderCache(
        queryClient,
        accountId,
        trashFolder.fullName,
        rawMessages,
      )

      try {
        await moveMessagesMutation.mutateAsync({
          AccountID: accountId,
          Folder: parsed.folder,
          ToFolder: trashFolder.fullName,
          Uids: [parsed.uid],
        })

        applyFolderTransferCountsDelta([msg.longUid], trashFolder.fullName, [
          { longUid: msg.longUid, seen: msg.seen },
        ])
      } catch {
        restoreOptimisticMoveDestinationCache(queryClient, destinationSnapshots)
        return
      }
    }

    const destinationFolder = isTrashOrSpam ? '' : (trashFolder?.fullName ?? '')
    if (isNewTabAppEntry()) {
      notifyTabsOfRemovedMessage({ accountId, folder: parsed.folder, uid: parsed.uid, destinationFolder })
      window.close()
      return
    }

    if (destinationFolder === '') {
      await invalidateFolderQueries(queryClient)
    } else {
      await invalidateMailMessagesAfterFolderTransfer(queryClient, accountId, destinationFolder, [parsed.folder])
    }

    if (nextMessageLongUid.value) {
      navigateToNextMessage()
    } else if (prevMessageLongUid.value) {
      navigateToPrevMessage()
    } else {
      navigateBack()
    }
  }

  async function executeNeverSpam(): Promise<void> {
    const msg = message.value
    const email = msg?.from[0]?.email ?? ''

    if (!msg || email === '') {
      return
    }

    try {
      await addEmailToAllowListMutation.mutateAsync({
        AccountID: msg.accountId,
        Email: email,
      })

      showReport(
        t('MAILWEBCLIENT/REPORT_ADD_EMAIL_TO_ALLOWLIST_SUCCESS', { EMAIL: email }),
      )
    } catch {
      // Error feedback is handled inside postMailMethod.
    }
  }

  async function executeAlwaysSpam(): Promise<void> {
    const msg = message.value
    const email = msg?.from[0]?.email ?? ''

    if (!msg || email === '') {
      return
    }

    try {
      await addEmailToBlockListMutation.mutateAsync({
        AccountID: msg.accountId,
        Email: email,
      })

      showReport(
        t('MAILWEBCLIENT/REPORT_ADD_EMAIL_TO_BLOCKLIST_SUCCESS', { EMAIL: email }),
      )
    } catch {
      // Error feedback is handled inside postMailMethod.
    }
  }

  async function executeUnsubscribe(): Promise<void> {
    const msg = message.value

    if (!msg || !allowUnsubscribe.value) {
      return
    }

    if (unsubscribeOneClick.value) {
      try {
        await unsubscribeMutation.mutateAsync({
          AccountID: msg.accountId,
          Folder: msg.folder,
          Uid: msg.uid,
        })

        showReport(t('MAILWEBCLIENT/REPORT_UNSUBSCRIBE_MESSAGE_SUCCESS'))
      } catch {
        // Error feedback is handled inside postMailMethod.
      }
    } else if (unsubscribeEmail.value !== '') {
      await executeUnsubscribeWithEmail()
    } else if (unsubscribeUrl.value !== '') {
      window.open(unsubscribeUrl.value, '_blank')
    }
  }

  async function executeUnsubscribeWithEmail(): Promise<void> {
    const email = unsubscribeEmail.value

    if (email === '') {
      return
    }

    try {
      await modal.confirm({
        message: t('MAILWEBCLIENT/CONFIRM_UNSUBSCRIBE_WITH_EMAIL', { RECIPIENT: email }),
        okText: t('MAILWEBCLIENT/ACTION_SEND'),
      })

      await sendUnsubscribeMessageMutation.mutateAsync({
        AccountID: message.value!.accountId,
        To: email,
      })

      showReport(t('MAILWEBCLIENT/REPORT_UNSUBSCRIBE_MESSAGE_SUCCESS'))
    } catch {
      // User cancelled the confirmation or the API call failed.
    }
  }

  function applyBlockquoteToggles(): void {
    const container = bodyContainerRef.value

    if (!container || !messageBodyHtml.value) {
      return
    }

    if (htmlStartsWithBlockquote(messageBodyHtml.value)) {
      return
    }

    const initialStates =
      displayedMessageUid.value === message.value?.longUid ? blockquoteStates.value : []

    setupBlockquoteToggles(
      container,
      t('MAILWEBCLIENT/ACTION_SHOW_QUOTED_TEXT'),
      t('MAILWEBCLIENT/ACTION_HIDE_QUOTED_TEXT'),
      initialStates,
    )
  }

  function handleMailtoLinkClick(event: MouseEvent): void {
    if (event.button !== 0) {
      return
    }

    const anchor = (event.target as HTMLElement).closest('a')

    if (!anchor) {
      return
    }

    const href = anchor.getAttribute('href')

    if (!href || !href.toLowerCase().startsWith('mailto:')) {
      return
    }

    event.preventDefault()

    const account = currentAccount.value

    if (!account) {
      return
    }

    void composeMessageToAddresses(router, href, account.AccountID)
  }

  watch(selectedLongUid, () => {
    showExternals.value = false
    readReceiptDismissed.value = false
    loadFullMessageBody.value = false
  })

  function retryLoadMessage(): void {
    void messageQuery.refetch()
  }

  watch(
    () => message.value?.truncated,
    (truncated) => {
      if (truncated && !loadFullMessageBody.value) {
        loadFullMessageBody.value = true
      }
    },
  )

  watch(
    () => message.value?.longUid,
    async (longUid) => {
      if (!longUid || !settingsStore.mailMessageViewerSettings.markMessageSeenWhenViewing) {
        return
      }

      const msg = message.value

      if (!msg || msg.seen) {
        return
      }

      const queryKey = getMailMessagesQueryKey(queryParams.value)

      if (queryKey) {
        setMessagesSeenInMailMessagesCache(
          queryClient,
          queryKey,
          new Set([longUid]),
          true,
          msg.accountId,
          {
            removeWhenUnseenFilter: shouldRemoveSeenMessagesFromList(
              routeState.value.filters,
            ),
          },
        )
      }

      beginOptimisticFolderCountChange()
      patchFolderCountsDelta(msg.folder, { unseen: -1 })

      try {
        await setSeenMutation.mutateAsync({
          AccountID: msg.accountId,
          Folder: msg.folder,
          Uids: [longUid],
          SetAction: true,
        })
      } catch {
        patchFolderCountsDelta(msg.folder, { unseen: 1 })
      } finally {
        if (finishOptimisticFolderCountChange()) {
          await invalidateFolderQueries(queryClient)
        }
      }
    },
    { immediate: true },
  )

  watch(messageBodyHtml, () => {
    if (!message.value) {
      return
    }

    if (displayedMessageUid.value === message.value.longUid) {
      blockquoteStates.value = bodyContainerRef.value
        ? collectBlockquoteStates(bodyContainerRef.value)
        : []
    }

    displayedMessageUid.value = message.value.longUid

    requestAnimationFrame(() => {
      applyBlockquoteToggles()
    })
  }, { immediate: true })

  return {
    isSeparatedLayout,
    detailsVisible,
    bodyContainerRef,
    showMessageHeader,
    selectedLongUid,
    selectedListMessage,
    headerImportance,
    visibleNoMessageSelectedText,
    visibleMessageLoadError,
    isLoading,
    isCurrentMessage,
    isCurrentMessageLoaded,
    message,
    importanceHigh,
    fromDisplay,
    senderAddress,
    fullFrom,
    allRecipientsDisplay,
    toAddressesDisplay,
    ccAddressesDisplay,
    bccAddressesDisplay,
    subjectForDisplay,
    emptySubject,
    midDate,
    fullDate,
    visiblePicturesControl,
    visibleShowPicturesLink,
    visibleConfirmationControl,
    notInlineAttachments,
    hasNotInlineAttachments,
    hasBodyText,
    rtlMessage,
    messageBodyHtml,
    isVisibleReplyTool,
    replyPaneVisible,
    isVisibleResendTool,
    isVisibleForwardTool,
    toolbarActionsDisabled,
    showAllowBlockLists,
    isNewTab,
    scheduleTimestamp,
    disableAllSendTools,
    isCurrentScheduledFolder,
    executeReply,
    executeReplyAll,
    executeResend,
    executeForward,
    executeForwardAsAttachment,
    executeDownloadEml,
    executeShowMessageHeaders,
    executeOpenInNewWindow,
    executeSaveAsPdf,
    executePrint,
    executeDeleteMessage,
    executeNeverSpam,
    executeAlwaysSpam,
    executeUnsubscribe,
    allowUnsubscribe,
    unsubscribeOneClick,
    unsubscribeUrl,
    unsubscribeEmail,
    allowSearchMessagesBySubject: computed(
      () => settingsStore.mailMessageViewerSettings.allowSearchMessagesBySubject,
    ),
    messageAddressEmails,
    searchBySubject,
    searchMessagesInCurrentFolder,
    switchDetailsVisibility,
    retryLoadMessage,
    showPictures,
    alwaysShowPictures,
    notifySender,
    navigateBack,
    prevMessageLongUid,
    nextMessageLongUid,
    canNavigatePrev,
    canNavigateNext,
    navigateToPrevMessage,
    navigateToNextMessage,
    downloadAllAttachmentsSeparately,
    applyBlockquoteToggles,
    handleMailtoLinkClick,
    openPgp,
    sensitivity,
  }
}
