import { computed, nextTick, watch } from 'vue'

import { showError, showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'
import { useMailAccounts } from '@/features/mail/composables/useMailAccounts'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'
import { parseMailMessageResponse } from '@/features/mail/utils/parseMailMessage'

import { COMPOSE_IMPORTANCE, type ComposeImportance } from '../config/importance'
import { normalizeSensitivity } from '../config/sensitivity'
import {
  ComposeRouteType,
  MESSAGE_COMPOSE_ROUTE_TYPES,
  ReplyType,
  type ReplyTypeValue,
} from '../config/replyTypes'
import { useGetComposeMessageQuery } from '../queries/getComposeMessage.query'
import { useSaveAttachmentsAsTempFilesMutation } from '../queries/saveAttachmentsAsTempFiles.mutation'
import { useSaveMessageAsTempFileMutation } from '../queries/saveMessageAsTempFile.mutation'
import { useComposeRouteObjectStore } from '../stores/composeRouteObject.store'
import type {
  ComposeAttachmentRouteItem,
  ComposeRouteData,
  ComposeRouteFileItem,
} from '../types/composeRouteData'
import type { ComposeUploadedFile } from '../types/uploadedFile'
import type { ComposeAttachment } from '../types/compose'
import { consumeQuickReplyPendingData } from '@/features/mail/utils/quickReplyPendingData'
import { emitComposeMessageLoaded } from '../utils/composeEvents'
import { getComposeActiveBridge } from '../utils/composeActiveBridge'
import { notifyComposeAfterPopulatingMessage } from '../utils/composePluginRegistry'
import { findComposeTemplateFolderFullName } from '../utils/composeTemplateFolder'
import { getFirstSenderByRecipients } from '../utils/composeSenderSelection'
import {
  getDraftDataFromMessage,
  getReplyDataFromMessage,
  type ComposeReplyData,
} from '../utils/composeReplyData'
import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { useComposePopupStore } from '../stores/composePopup.store'
import type { ComposeFormApi } from './useComposeForm'
import { useComposeMessageMeta } from './useComposeMessageMeta'
import { useComposeRoute } from './useComposeRoute'
import { useComposeSendSave } from './useComposeSendSave'
import { useGetMailFoldersQuery } from '@/features/mail/queries/getFolders.query'
import {
  buildComposeMessageRouteKey,
  clearComposeLoadedMessageRouteKey,
  isComposeMessageRouteLoaded,
  setComposeLoadedMessageRouteKey,
} from '../utils/composeMessageLoadState'
import {
  getUploadedFileHash,
  getUploadedFileName,
  isComposeUploadedFile,
} from '../utils/composeUploadedFile'
import { createUploadUid, mergeComposeAttachmentsOnLoad } from '../utils/composeAttachments'

function isReplyRouteType(routeType: string): routeType is ReplyTypeValue {
  return (
    routeType === ReplyType.Reply ||
    routeType === ReplyType.ReplyAll ||
    routeType === ReplyType.Resend ||
    routeType === ReplyType.Forward ||
    routeType === ReplyType.ForwardAsAttach
  )
}

function mapImportance(value: number): ComposeImportance {
  if (value === COMPOSE_IMPORTANCE.High) {
    return COMPOSE_IMPORTANCE.High
  }

  if (value === COMPOSE_IMPORTANCE.Low) {
    return COMPOSE_IMPORTANCE.Low
  }

  return COMPOSE_IMPORTANCE.Normal
}

function isMailMessageFull(value: unknown): value is MailMessageFull {
  return (
    value != null &&
    typeof value === 'object' &&
    'uid' in value &&
    'folder' in value &&
    'subject' in value
  )
}

function mapRouteFileToAttachment(file: ComposeRouteFileItem): ComposeAttachment {
  const hash = getUploadedFileHash(file)
  const fileName = getUploadedFileName(file)
  const uploadUid = hash !== '' ? hash : createUploadUid()

  return {
    uploadUid,
    tempName: '',
    fileName,
    mimeType: '',
    size: 0,
    hash,
    cid: uploadUid,
    contentLocation: '',
    uploadStarted: true,
    uploaded: false,
    uploadError: false,
    linked: false,
    inline: false,
    statusText: '',
    progressPercent: 0,
    visibleProgress: true,
    thumbnailUrl: resolveWebclientActionUrl(file.thumbUrlInQueue ?? file.ThumbnailUrl ?? ''),
    viewUrl: '',
    downloadUrl: '',
  }
}

async function applyAttachmentRouteItems(
  form: ComposeFormApi,
  files: ComposeAttachmentRouteItem[],
): Promise<void> {
  if (files.length === 0) {
    return
  }

  const uploadedFiles = files.filter(isComposeUploadedFile) as ComposeUploadedFile[]
  const storageFiles = files.filter((file) => !isComposeUploadedFile(file)) as ComposeRouteFileItem[]

  if (uploadedFiles.length > 0) {
    form.addUploadedAttachments(uploadedFiles)
  }

  if (storageFiles.length > 0) {
    const attachments = storageFiles.map(mapRouteFileToAttachment)
    form.setAttachments([...form.attachments.value, ...attachments])
    await form.uploadFilesFromStorage(attachments)
  }
}

export function useComposeMessageLoad(form: ComposeFormApi): void {
  const settingsStore = useSettingsStore()
  const lifecycleStore = useComposeLifecycleStore()
  const composePopupStore = useComposePopupStore()
  const routeObjectStore = useComposeRouteObjectStore()
  const { composeRoute, accountId } = useComposeRoute()
  const { accounts } = useMailAccounts()
  const meta = useComposeMessageMeta()
  const sendSave = useComposeSendSave()
  const saveAttachmentsAsTempFilesMutation = useSaveAttachmentsAsTempFilesMutation()
  const saveMessageAsTempFileMutation = useSaveMessageAsTempFileMutation()

  const foldersQuery = useGetMailFoldersQuery(accountId)

  const joinReplyPrefixes = computed(() =>
    settingsStore.getBool('MailWebclient.JoinReplyPrefixes', false),
  )

  const templateFolderFullName = computed(() =>
    findComposeTemplateFolderFullName(
      accountId.value,
      settingsStore.mailModuleSettings.allowTemplateFolders,
      foldersQuery.data.value,
      settingsStore.mailModuleSettings,
    ),
  )

  const messageQueryParams = computed(() => {
    const route = composeRoute.value
    const resolvedAccountId = accountId.value

    if (
      resolvedAccountId == null ||
      !MESSAGE_COMPOSE_ROUTE_TYPES.has(route.routeType) ||
      route.messageFolderName === '' ||
      route.messageUid === ''
    ) {
      return null
    }

    return {
      AccountID: resolvedAccountId,
      Folder: route.messageFolderName,
      Uid: route.messageUid,
      MessageBodyTruncationThreshold:
        settingsStore.mailMessageViewerSettings.messageBodyTruncationThreshold,
    }
  })

  const messageQuery = useGetComposeMessageQuery(messageQueryParams)
  const loadedObjectRouteKey = { value: '' }

  const isLoadingMessage = computed(
    () =>
      messageQueryParams.value != null &&
      (messageQuery.isLoading.value || messageQuery.isFetching.value),
  )

  watch(
    isLoadingMessage,
    (loading) => {
      meta.isLoadingMessage.value = loading
    },
    { immediate: true },
  )

  function focusAfterFilling(defaultField: 'to' | 'body' = 'to'): void {
    void nextTick(() => {
      switch (form.focusedField.value || defaultField) {
        case 'cc':
          form.showCc()
          break
        case 'bcc':
          form.showBcc()
          break
        case 'subject':
          form.focusSubject()
          break
        case 'body':
          form.focusEditor()
          break
        case 'to':
        default:
          form.focusTo()
          break
      }
    })
  }

  watch(
    [() => composePopupStore.openGeneration, () => composeRoute.value.mode],
    ([, mode]) => {
      if (mode === 'new') {
        focusAfterFilling()
      }
    },
    { immediate: true },
  )

  function notifyAfterPopulatingMessage(
    isDraft: boolean,
    isPlain: boolean,
    rawText: string,
    sensitivity: number,
  ): void {
    notifyComposeAfterPopulatingMessage({
      isDraft,
      isPlain,
      rawText,
      sensitivity,
    })
  }

  function emitMessageLoadedEvent(
    resolvedAccountId: number,
    folder: string,
    uid: string,
  ): void {
    const emit = (): void => {
      emitComposeMessageLoaded({
        accountId: resolvedAccountId,
        folderFullName: folder,
        messageUid: uid,
        saveDraft: async () => {
          await sendSave.saveMessage({ autosave: true, waitResponse: true, showReport: false })
        },
      })
    }

    if (form.allAttachmentsUploaded.value) {
      emit()
      return
    }

    const stop = watch(
      () => form.allAttachmentsUploaded.value,
      (uploaded) => {
        if (uploaded) {
          stop()
          emit()
        }
      },
    )
  }

  function setAttachmentsFromServer(attachments: ComposeAttachment[]): void {
    form.setAttachments(
      mergeComposeAttachmentsOnLoad(form.attachments.value, attachments),
    )
  }

  async function requestAttachmentTempNames(
    resolvedAccountId: number,
    attachments: ComposeReplyData['attachments'],
  ): Promise<void> {
    const hashes = attachments
      .filter((attachment) => attachment.hash !== '')
      .map((attachment) => attachment.hash)

    if (hashes.length === 0) {
      return
    }

    let loadingNoticeTimer: ReturnType<typeof setTimeout> | null = null

    for (const attachment of attachments) {
      if (attachment.hash !== '') {
        attachment.uploadStarted = true
        attachment.uploadUid = attachment.hash
      }
    }

    form.setMessageUploadAttachmentsStarted(true)

    loadingNoticeTimer = setTimeout(() => {
      showReport(t('MAILWEBCLIENT/INFO_ATTACHMENTS_LOADING'))
    }, 4000)

    try {
      const tempNamesByHash = await saveAttachmentsAsTempFilesMutation.mutateAsync({
        AccountID: resolvedAccountId,
        Attachments: hashes,
      })

      for (const attachment of attachments) {
        const tempName = tempNamesByHash.get(attachment.hash)

        if (tempName) {
          attachment.tempName = tempName
          attachment.uploaded = true
          attachment.uploadStarted = false
        } else if (attachment.hash !== '') {
          attachment.uploadError = true
          attachment.uploadStarted = false
        }
      }
    } catch {
      showError(t('MAILWEBCLIENT/ERROR_UPLOAD_FORWARD_ATTACHMENTS'))
    } finally {
      if (loadingNoticeTimer != null) {
        clearTimeout(loadingNoticeTimer)
      }

      form.setMessageUploadAttachmentsStarted(false)
    }
  }

  async function addMessageAsEmlAttachment(
    resolvedAccountId: number,
    folder: string,
    uid: string,
    subject: string,
  ): Promise<void> {
    const fileName = `${subject}.eml`
    const uploadUid = `eml-${uid}`
    const pendingAttachment = {
      uploadUid,
      tempName: '',
      fileName,
      mimeType: 'message/rfc822',
      size: 0,
      hash: '',
      cid: uploadUid,
      contentLocation: '',
      uploadStarted: true,
      uploaded: false,
      uploadError: false,
      linked: false,
      inline: false,
      statusText: '',
      progressPercent: 0,
      visibleProgress: true,
      thumbnailUrl: '',
      viewUrl: '',
      downloadUrl: '',
    }

    form.setAttachments([pendingAttachment])
    form.setMessageUploadAttachmentsStarted(true)

    try {
      const result = await saveMessageAsTempFileMutation.mutateAsync({
        AccountID: resolvedAccountId,
        MessageFolder: folder,
        MessageUid: uid,
        FileName: fileName,
      })

      if (!result?.TempName) {
        pendingAttachment.uploadError = true
        pendingAttachment.uploadStarted = false
        pendingAttachment.visibleProgress = false
        form.setAttachments([{ ...pendingAttachment }])
        return
      }

      pendingAttachment.tempName = result.TempName
      pendingAttachment.fileName = result.Name ?? fileName
      pendingAttachment.mimeType = result.MimeType ?? pendingAttachment.mimeType
      pendingAttachment.size = result.Size ?? 0
      pendingAttachment.hash = result.Hash ?? ''
      pendingAttachment.uploaded = true
      pendingAttachment.uploadStarted = false
      pendingAttachment.visibleProgress = false
      form.setAttachments([{ ...pendingAttachment }])
    } catch {
      pendingAttachment.uploadError = true
      pendingAttachment.uploadStarted = false
      pendingAttachment.visibleProgress = false
      form.setAttachments([{ ...pendingAttachment }])
    } finally {
      form.setMessageUploadAttachmentsStarted(false)
    }
  }

  function commitLoadedSnapshot(): void {
    form.whenEditorReady(() => {
      void nextTick(() => {
        lifecycleStore.commit()
        lifecycleStore.setDisableAutosave(
          getComposeActiveBridge()?.getOpenPgp()?.pgpSecured.value ?? false,
        )
      })
    })
  }

  function applyLoadedData(data: ComposeReplyData, isDraft = false): void {
    lifecycleStore.setDisableAutosave(true)

    form.applyLoadedMessage({
      to: data.to,
      cc: data.cc,
      bcc: data.bcc,
      subject: data.subject,
      body: data.body,
      isHtml: data.isHtml,
      attachments: data.attachments,
      visibleCc: data.cc !== '',
      visibleBcc: data.bcc !== '',
    })

    if (isDraft) {
      form.state.sendReadingConfirmation = false
    }

    meta.draftInfo.value = data.draftInfo
    meta.inReplyTo.value = data.inReplyTo
    meta.references.value = data.references
  }

  async function applyRouteData(data: ComposeRouteData): Promise<void> {
    lifecycleStore.setDisableAutosave(true)

    const resolvedAccountId = accountId.value

    if (resolvedAccountId == null) {
      return
    }

    if (data.selectedSenderId) {
      form.setSelectedSenderId(data.selectedSenderId)
    }

    let bodyText = '<div></div>'
    let isPlain = data.isHtml === false

    if (data.body) {
      bodyText = data.isHtml ? `<div>${data.body}</div>` : data.body
    }

    if (data.to) {
      form.applyLoadedMessage({
        to: data.to,
        cc: data.cc ?? '',
        bcc: data.bcc ?? '',
        subject: data.subject ?? '',
        body: bodyText,
        isHtml: !isPlain,
        attachments: [],
        visibleCc: Boolean(data.cc),
        visibleBcc: Boolean(data.bcc),
      })
    } else if (data.subject) {
      form.state.subject = data.subject
    }

    if (data.replyToMessage && isMailMessageFull(data.replyToMessage)) {
      const message = data.replyToMessage
      const sender = getFirstSenderByRecipients(message.from, form.senderOptions.value)
      const accountEmail =
        accounts.value.find((entry) => entry.AccountID === resolvedAccountId)?.Email ?? ''

      const replyData = getReplyDataFromMessage(message, ReplyType.Reply, sender, {
        accountEmail,
        joinReplyPrefixes: joinReplyPrefixes.value,
        use24Hour: settingsStore.mailMessageViewerSettings.use24HourTimeFormat,
        dateFormat: settingsStore.mailMessageViewerSettings.userDateFormat,
      })

      applyLoadedData(replyData)
      isPlain = false
      bodyText = replyData.body

      if (replyData.attachments.length > 0) {
        await requestAttachmentTempNames(resolvedAccountId, replyData.attachments)
        setAttachmentsFromServer(replyData.attachments)
      }
    } else if (data.body) {
      if (isPlain) {
        form.setPlainText(bodyText)
      } else {
        form.setHtmlText(bodyText)
      }
    }

    if (data.attachments && data.attachments.length > 0) {
      await applyAttachmentRouteItems(form, data.attachments as ComposeAttachmentRouteItem[])
    }

    notifyAfterPopulatingMessage(false, isPlain, isPlain ? bodyText : '', 0)
    commitLoadedSnapshot()
    focusAfterFilling()
  }

  async function applyRouteAttachments(files: ComposeAttachmentRouteItem[]): Promise<void> {
    if (files.length === 0) {
      return
    }

    lifecycleStore.setDisableAutosave(true)
    await applyAttachmentRouteItems(form, files)
    commitLoadedSnapshot()
    focusAfterFilling()
  }

  watch(messageQueryParams, (params) => {
    if (!params) {
      clearComposeLoadedMessageRouteKey()
      loadedObjectRouteKey.value = ''
    }
  })

  async function applyForwardAsAttachFromMessage(
    loadedMessage: MailMessageFull,
    resolvedAccountId: number,
  ): Promise<void> {
    const recipientAddresses = [...loadedMessage.to, ...loadedMessage.cc]
    const sender = getFirstSenderByRecipients(recipientAddresses, form.senderOptions.value)

    if (sender) {
      form.setSelectedSenderId(sender.id)
    }

    const accountEmail =
      accounts.value.find((entry) => entry.AccountID === resolvedAccountId)?.Email ?? ''

    const replyData = getReplyDataFromMessage(loadedMessage, ReplyType.ForwardAsAttach, sender, {
      accountEmail,
      joinReplyPrefixes: joinReplyPrefixes.value,
      use24Hour: settingsStore.mailMessageViewerSettings.use24HourTimeFormat,
      dateFormat: settingsStore.mailMessageViewerSettings.userDateFormat,
    })

    lifecycleStore.setDisableAutosave(true)
    meta.draftInfo.value = replyData.draftInfo
    meta.inReplyTo.value = replyData.inReplyTo
    meta.references.value = replyData.references

    await addMessageAsEmlAttachment(
      resolvedAccountId,
      loadedMessage.folder,
      loadedMessage.uid,
      loadedMessage.subject,
    )

    commitLoadedSnapshot()
    focusAfterFilling()
    emitMessageLoadedEvent(resolvedAccountId, loadedMessage.folder, loadedMessage.uid)
  }

  watch(
    () => composeRoute.value,
    async (route) => {
      const objectRouteKey = `${route.routeType}:${route.accountHash}`

      if (loadedObjectRouteKey.value === objectRouteKey) {
        return
      }

      if (route.routeType === ComposeRouteType.Data) {
        const data = routeObjectStore.consumePendingData()

        if (!data) {
          return
        }

        loadedObjectRouteKey.value = objectRouteKey
        await applyRouteData(data)
        return
      }

      if (route.routeType === ComposeRouteType.Attachments) {
        const files = routeObjectStore.consumePendingAttachments()

        if (!files) {
          return
        }

        loadedObjectRouteKey.value = objectRouteKey
        await applyRouteAttachments(files)
        return
      }

      if (route.routeType === ReplyType.ForwardAsAttach) {
        const pendingMessage = routeObjectStore.consumePendingEmlMessage()

        if (!pendingMessage) {
          return
        }

        const emlRouteKey = buildComposeMessageRouteKey(
          route.routeType,
          route.messageFolderName,
          route.messageUid,
        )

        if (loadedObjectRouteKey.value === emlRouteKey) {
          return
        }

        const resolvedAccountId = accountId.value ?? pendingMessage.accountId

        if (resolvedAccountId == null) {
          return
        }

        loadedObjectRouteKey.value = emlRouteKey
        setComposeLoadedMessageRouteKey(emlRouteKey)
        await applyForwardAsAttachFromMessage(pendingMessage, resolvedAccountId)
      }
    },
    { immediate: true },
  )

  watch(
    [
      () => messageQuery.data.value,
      () => composeRoute.value.routeType,
      () => composeRoute.value.messageUid,
      () => composePopupStore.openGeneration,
    ],
    async () => {
      const route = composeRoute.value
      const raw = messageQuery.data.value
      const resolvedAccountId = accountId.value
      const routeKey = buildComposeMessageRouteKey(
        route.routeType,
        route.messageFolderName,
        route.messageUid,
      )

      if (
        raw == null ||
        resolvedAccountId == null ||
        !MESSAGE_COMPOSE_ROUTE_TYPES.has(route.routeType)
      ) {
        return
      }

      if (
        route.routeType === ComposeRouteType.Drafts &&
        isComposeMessageRouteLoaded(routeKey)
      ) {
        return
      }

      const message = parseMailMessageResponse(raw, resolvedAccountId)

      if (!message) {
        return
      }

      if (
        message.truncated &&
        route.routeType !== ComposeRouteType.Drafts &&
        !messageQuery.isFetching.value
      ) {
        void messageQuery.refetch()
        return
      }

      if (route.routeType === ComposeRouteType.Drafts) {
        setComposeLoadedMessageRouteKey(routeKey)

        const sender = getFirstSenderByRecipients(message.from, form.senderOptions.value)

        if (sender) {
          form.setSelectedSenderId(sender.id)
        }

        const draftData = getDraftDataFromMessage(message)

        applyLoadedData(draftData, true)
        form.state.selectedImportance = mapImportance(message.importance)
        form.state.selectedSensitivity = normalizeSensitivity(message.sensitivity)
        form.state.sendReadingConfirmation = message.readingConfirmationAddressee !== ''

        if (templateFolderFullName.value !== '' && message.folder === templateFolderFullName.value) {
          sendSave.templateUid.value = message.uid
        } else {
          sendSave.draftUid.value = message.uid
          sendSave.draftFolder.value = message.folder
        }

        await requestAttachmentTempNames(resolvedAccountId, draftData.attachments)
        setAttachmentsFromServer(draftData.attachments)

        const rawText = message.isPlain ? message.plain : ''
        notifyAfterPopulatingMessage(
          true,
          message.isPlain,
          rawText,
          message.sensitivity,
        )
        commitLoadedSnapshot()
        focusAfterFilling()
        emitMessageLoadedEvent(resolvedAccountId, message.folder, message.uid)

        return
      }

      if (!isReplyRouteType(route.routeType)) {
        return
      }

      const recipientAddresses =
        route.routeType === ReplyType.Resend
          ? message.from
          : [...message.to, ...message.cc]

      const sender = getFirstSenderByRecipients(recipientAddresses, form.senderOptions.value)

      if (sender) {
        form.setSelectedSenderId(sender.id)
      }

      const accountEmail =
        accounts.value.find((entry) => entry.AccountID === resolvedAccountId)?.Email ?? ''

      const pendingQuickReply = consumeQuickReplyPendingData()

      const replyData = getReplyDataFromMessage(message, route.routeType, sender, {
        accountEmail,
        joinReplyPrefixes: joinReplyPrefixes.value,
        use24Hour: settingsStore.mailMessageViewerSettings.use24HourTimeFormat,
        dateFormat: settingsStore.mailMessageViewerSettings.userDateFormat,
        prependText: pendingQuickReply.text,
        draftUid: pendingQuickReply.draftUid,
      })

      if (route.routeType === ReplyType.ForwardAsAttach) {
        await applyForwardAsAttachFromMessage(message, resolvedAccountId)
        return
      }

      applyLoadedData(replyData)

      if (pendingQuickReply.draftUid !== '') {
        sendSave.draftUid.value = pendingQuickReply.draftUid
        sendSave.draftFolder.value = sendSave.draftsFolderFullName.value
      }

      if (route.routeType === ReplyType.Resend) {
        form.state.selectedImportance = mapImportance(message.importance)
        form.state.selectedSensitivity = normalizeSensitivity(message.sensitivity)
      }

      if (replyData.attachments.length > 0) {
        await requestAttachmentTempNames(resolvedAccountId, replyData.attachments)
        setAttachmentsFromServer(replyData.attachments)
      }

      notifyAfterPopulatingMessage(
        false,
        !replyData.isHtml,
        replyData.isHtml ? '' : replyData.body,
        route.routeType === ReplyType.Resend ? message.sensitivity : 0,
      )
      commitLoadedSnapshot()
      const isReply = route.routeType === ReplyType.Reply || route.routeType === ReplyType.ReplyAll
      focusAfterFilling(isReply ? 'body' : 'to')
      emitMessageLoadedEvent(resolvedAccountId, message.folder, message.uid)
    },
    { immediate: true },
  )
}
