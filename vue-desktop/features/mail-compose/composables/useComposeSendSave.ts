import {
  computed,
  inject,
  provide,
  ref,
  watch,
  type InjectionKey,
} from 'vue'
import { useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'

import {
  hideLoading,
  showError,
  showLoading,
  showReport,
} from '@/commons/composables/useReportPanel'
import { useModal } from '@/commons/composables/useModal'
import { getIncorrectEmailsFromAddressString } from '@/commons/utils/addressUtils'
import { t } from '@/commons/i18n/i18n'
import { FolderType } from '@/features/mail/config/folderTypes'
import { getMailPath } from '@/features/mail/config/hashModuleNames'
import { useSettingsStore } from '@/commons/store'
import { useMailAccounts } from '@/features/mail/composables/useMailAccounts'
import { useGetMailFoldersQuery } from '@/features/mail/queries/getFolders.query'
import { findFolderByType } from '@/features/mail/utils/mailFolderTree'
import { parseMailFoldersResponse } from '@/features/mail/utils/parseMailFolders'
import type { SaveScheduledMessageParams } from '@/features/mail-scheduled-messages/queries/saveScheduledMessage.mutation'

import type { ComposeSenderOption } from '../types/sender'
import { buildMailComposeDraftHash } from '../utils/buildComposeLinks'
import {
  useSaveMessageMutation,
  type SaveMessageParams,
} from '../queries/saveMessage.mutation'
import {
  useSendMessageMutation,
  type SendMessageParams,
} from '../queries/sendMessage.mutation'
import { convertAttachmentsForSending } from '../utils/composeAttachments'
import { findComposeTemplateFolderFullName } from '../utils/composeTemplateFolder'
import {
  markComposeReplyInMessagesCache,
  refreshComposeDraftFolderCache,
  removeComposeDraftFromMessagesCache,
} from '../utils/composeMessagesQueryCache'
import { runComposeBeforeSaveHooks, runComposeBeforeSendHooks } from '../utils/composePluginRegistry'
import { useComposeForm } from './useComposeForm'
import { useComposeMessageMeta } from './useComposeMessageMeta'
import { useComposeOpenPgp } from './useComposeOpenPgp'
import { useComposeRoute } from './useComposeRoute'
import { useComposePopupStore } from '../stores/composePopup.store'
import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { isComposeNewTab } from '../utils/isComposeNewTab'
import {
  buildComposeDraftRouteKey,
  setComposeLoadedMessageRouteKey,
} from '../utils/composeMessageLoadState'

export interface SendSaveMessageResult {
  NewUid?: string | number
}

type ComposeSendSaveParams = SendMessageParams & SaveMessageParams

export interface SaveMessageOptions {
  autosave?: boolean
  waitResponse?: boolean
  showReport?: boolean
  saveTemplate?: boolean
}

export interface UseComposeSendSaveOptions {
  onCommit?: () => void
}

export { convertAttachmentsForSending } from '../utils/composeAttachments'

function mapSenderIds(
  sender: ComposeSenderOption | null,
): Pick<ComposeSendSaveParams, 'IdentityID' | 'AliasID' | 'FetcherID'> {
  if (!sender) {
    return {}
  }

  switch (sender.kind) {
    case 'identity':
      return { IdentityID: sender.entityId }
    case 'alias':
      return { AliasID: sender.entityId }
    case 'fetcher':
      return { FetcherID: sender.entityId }
    default:
      return {}
  }
}

function parseNewUid(result: unknown): string {
  if (result != null && typeof result === 'object' && 'NewUid' in result) {
    const newUid = (result as SendSaveMessageResult).NewUid

    return newUid == null ? '' : String(newUid)
  }

  return ''
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

type ComposeSendSaveApi = ReturnType<typeof createComposeSendSave>

export type { ComposeSendSaveApi }

const COMPOSE_SEND_SAVE_KEY: InjectionKey<ComposeSendSaveApi> = Symbol('composeSendSave')

/** Fallback for provide/inject within the same ComposeView setup. */
let activeComposeSendSave: ComposeSendSaveApi | null = null

function isSelfRecipient(
  parameters: ComposeSendSaveParams,
  accountEmail: string,
): boolean {
  if (accountEmail === '') {
    return false
  }

  const fields = [parameters.To, parameters.Cc, parameters.Bcc].join(',')

  return fields.includes(accountEmail)
}

function resolveSentFolder(
  parameters: ComposeSendSaveParams,
  defaultSentFolder: string,
  accounts: ReturnType<typeof useMailAccounts>['accounts']['value'],
): string {
  const account = accounts.find((entry) => entry.AccountID === parameters.AccountID)

  if (
    account?.SaveRepliesToCurrFolder &&
    !isSelfRecipient(parameters, account.Email) &&
    Array.isArray(parameters.DraftInfo) &&
    parameters.DraftInfo.length === 3
  ) {
    return String(parameters.DraftInfo[2])
  }

  return defaultSentFolder
}

function createComposeSendSave(options: UseComposeSendSaveOptions = {}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const {
    state,
    selectedSender,
    getBodyHtml,
    attachments,
    allAttachmentsUploaded,
    syncComposeFieldsForSendSave,
  } = useComposeForm()
  const { accountId, composeRoute } = useComposeRoute()
  const { draftInfo, inReplyTo, references } = useComposeMessageMeta()
  const { prepareAutoEncryptSendGroups } = useComposeOpenPgp()
  const { accounts } = useMailAccounts()
  const settingsStore = useSettingsStore()
  const lifecycleStore = useComposeLifecycleStore()

  const draftUid = ref('')
  const draftFolder = ref('')
  const templateUid = ref('')

  const sending = ref(false)
  const saving = ref(false)
  const backToListOnSendOrSave = ref(false)
  const requiresPostponedSending = ref(false)
  const postponedSendParameters = ref<SendMessageParams | null>(null)

  const sendMutation = useSendMessageMutation()
  const saveMutation = useSaveMessageMutation()

  const foldersQuery = useGetMailFoldersQuery(accountId)

  const folderTree = computed(() => {
    const id = accountId.value

    if (id == null || foldersQuery.data.value == null) {
      return null
    }

    return parseMailFoldersResponse(id, foldersQuery.data.value, settingsStore.mailModuleSettings)
  })

  const draftsFolderFullName = computed(
    () => findFolderByType(folderTree.value, FolderType.Drafts)?.fullName ?? '',
  )

  const sentFolderFullName = computed(
    () => findFolderByType(folderTree.value, FolderType.Sent)?.fullName ?? '',
  )

  const foldersLoaded = computed(
    () => folderTree.value != null && folderTree.value.accountId !== 0,
  )

  const draftFolderIsAvailable = computed(() => draftsFolderFullName.value !== '')

  const templateFolderFullName = computed(() =>
    findComposeTemplateFolderFullName(
      accountId.value,
      settingsStore.mailModuleSettings.allowTemplateFolders,
      foldersQuery.data.value,
      settingsStore.mailModuleSettings,
    ),
  )

  const templateFolderIsAvailable = computed(() => templateFolderFullName.value !== '')

  const hasRecipients = computed(
    () => state.to.trim() !== '' || state.cc.trim() !== '' || state.bcc.trim() !== '',
  )

  const allowStartSending = computed(() => !saving.value)

  const canSend = computed(
    () =>
      foldersLoaded.value &&
      !sending.value &&
      hasRecipients.value &&
      allAttachmentsUploaded.value,
  )

  const isEnableSaving = computed(
    () => foldersLoaded.value && !sending.value && !saving.value,
  )

  const canSave = computed(
    () => draftFolderIsAvailable.value && isEnableSaving.value,
  )

  const canSaveTemplate = computed(
    () => templateFolderIsAvailable.value && isEnableSaving.value,
  )

  watch(
    () => composeRoute.value,
    (route) => {
      if (route.mode !== 'draft') {
        return
      }

      draftUid.value = route.messageUid
      draftFolder.value = route.messageFolderName
    },
    { immediate: true },
  )

  watch(allowStartSending, (allowed) => {
    if (allowed && requiresPostponedSending.value) {
      void executePostponedSend()
    }
  })

  watch(allAttachmentsUploaded, (uploaded) => {
    if (uploaded && requiresPostponedSending.value && allowStartSending.value) {
      void executePostponedSend()
    }
  })

  function buildSendSaveParameters(
    removeSignatureAnchor: boolean,
    saveTemplate = false,
  ): ComposeSendSaveParams {
    syncComposeFieldsForSendSave()

    const resolvedAccountId = selectedSender.value?.accountId ?? accountId.value ?? 0
    const resolvedDraftFolder =
      draftFolder.value !== '' ? draftFolder.value : draftsFolderFullName.value

    const parameters: ComposeSendSaveParams = {
      AccountID: resolvedAccountId,
      ...mapSenderIds(selectedSender.value),
      DraftInfo: draftInfo.value,
      DraftUid: draftUid.value,
      DraftFolder: resolvedDraftFolder,
      To: state.to,
      Cc: state.cc,
      Bcc: state.bcc,
      Subject: state.subject,
      Text: getBodyHtml(removeSignatureAnchor),
      IsHtml: state.isHtml,
      Importance: state.selectedImportance,
      Sensitivity: state.selectedSensitivity,
      SendReadingConfirmation: state.sendReadingConfirmation,
      Attachments: convertAttachmentsForSending(attachments.value),
      InReplyTo: inReplyTo.value,
      References: references.value,
    }

    if (saveTemplate && templateFolderFullName.value !== '') {
      parameters.DraftFolder = templateFolderFullName.value
      parameters.DraftUid = templateUid.value
    }

    return parameters
  }

  async function verifyRecipientsForSending(): Promise<boolean> {
    const incorrectEmails = [
      ...getIncorrectEmailsFromAddressString(state.to),
      ...getIncorrectEmailsFromAddressString(state.cc),
      ...getIncorrectEmailsFromAddressString(state.bcc),
    ]

    if (incorrectEmails.length === 0) {
      return true
    }

    const encodedIncorrect = incorrectEmails.map((email) => escapeHtml(email)).join(', ')

    const modal = useModal()
    await modal.alert({
      message: `${t('MAILWEBCLIENT/ERROR_INPUT_CORRECT_EMAILS')}${encodedIncorrect}`,
    })

    return false
  }

  function getMailListPath(): string {
    return getMailPath()
  }

  function navigateBackToMailList(): void {
    const popupStore = useComposePopupStore()

    if (!isComposeNewTab() && popupStore.isOpen) {
      popupStore.close()
      return
    }

    void router.push(getMailListPath())
  }

  function updateDraftRoute(newUid: string, folderFullName: string): void {
    const resolvedAccountId = selectedSender.value?.accountId ?? accountId.value

    if (resolvedAccountId == null || newUid === '') {
      return
    }

    const account = accounts.value.find((entry) => entry.AccountID === resolvedAccountId)

    if (!account) {
      return
    }

    const draftPath = buildMailComposeDraftHash(
      resolvedAccountId,
      account.Email,
      folderFullName,
      newUid,
    ).replace(/^#/, '/')

    const popupStore = useComposePopupStore()

    if (!isComposeNewTab() && popupStore.isOpen) {
      popupStore.updatePath(draftPath)
      return
    }

    void router.replace(draftPath)
  }

  function handleSaveSuccess(
    result: unknown,
    parameters: ComposeSendSaveParams,
    showSavedReport: boolean,
  ): void {
    const newUid = parseNewUid(result)

    if (newUid !== '') {
      draftUid.value = newUid
      draftFolder.value = parameters.DraftFolder ?? draftsFolderFullName.value
      setComposeLoadedMessageRouteKey(
        buildComposeDraftRouteKey(draftFolder.value, newUid),
      )
      updateDraftRoute(newUid, draftFolder.value)
    } else if (draftUid.value !== '') {
      const resolvedDraftFolder =
        parameters.DraftFolder ?? draftFolder.value ?? draftsFolderFullName.value

      if (resolvedDraftFolder !== '') {
        draftFolder.value = resolvedDraftFolder
        setComposeLoadedMessageRouteKey(
          buildComposeDraftRouteKey(resolvedDraftFolder, draftUid.value),
        )
      }

      lifecycleStore.setDisableAutosave(true)
    } else {
      lifecycleStore.setDisableAutosave(true)
    }

    if (!requiresPostponedSending.value) {
      const resolvedDraftFolder =
        parameters.DraftFolder ?? draftFolder.value ?? draftsFolderFullName.value

      if (resolvedDraftFolder !== '') {
        refreshComposeDraftFolderCache(
          queryClient,
          parameters.AccountID,
          resolvedDraftFolder,
        )
      }
    }

    options.onCommit?.()

    if (showSavedReport) {
      showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SAVED'))
    }
  }

  async function executePostponedSend(): Promise<void> {
    const parameters = postponedSendParameters.value

    if (!parameters) {
      requiresPostponedSending.value = false
      return
    }

    parameters.DraftUid = draftUid.value
    parameters.DraftFolder =
      draftFolder.value !== '' ? draftFolder.value : draftsFolderFullName.value

    postponedSendParameters.value = null
    requiresPostponedSending.value = false

    try {
      await sendMutation.mutateAsync(parameters)
      showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SENT'))

      if (backToListOnSendOrSave.value) {
        navigateBackToMailList()
      }
    } catch {
      backToListOnSendOrSave.value = false
    } finally {
      sending.value = false
      hideLoading()
    }
  }

  async function saveMessage(saveOptions: SaveMessageOptions = {}): Promise<void> {
    const autosave = saveOptions.autosave ?? false
    const waitResponse = saveOptions.waitResponse ?? true
    const showSavedReport = saveOptions.showReport ?? !autosave
    const saveTemplate = saveOptions.saveTemplate ?? false

    if (!isEnableSaving.value && !autosave) {
      return
    }

    if (!draftFolderIsAvailable.value && !saveTemplate) {
      return
    }

    if (autosave && !isEnableSaving.value) {
      return
    }

    const runSave = async (): Promise<void> => {
      if (waitResponse) {
        saving.value = true
      }

      if (!autosave) {
        backToListOnSendOrSave.value = true
        showLoading(t('MAILWEBCLIENT/INFO_SAVING'))
      }

      const parameters = buildSendSaveParameters(false, saveTemplate)

      try {
        const result = await saveMutation.mutateAsync(parameters)

        if (waitResponse) {
          handleSaveSuccess(result, parameters, showSavedReport)
        } else {
          handleSaveSuccess(result, parameters, false)
        }
      } catch {
        if (!autosave) {
          backToListOnSendOrSave.value = false
        }
      } finally {
        if (waitResponse) {
          saving.value = false
          if (!autosave) {
            hideLoading()
          }
        }
      }
    }

    if (!autosave) {
      const cancelledByHook = await runComposeBeforeSaveHooks(() => {
        void runSave()
      })

      if (cancelledByHook) {
        return
      }
    }

    await runSave()
  }

  async function saveTemplateMessage(): Promise<void> {
    await saveMessage({ saveTemplate: true })
  }

  async function sendMessage(): Promise<void> {
    if (!hasRecipients.value) {
      return
    }

    if (!(await verifyRecipientsForSending())) {
      return
    }

    if (await runComposeBeforeSendHooks()) {
      return
    }

    const autoEncryptResult = await prepareAutoEncryptSendGroups()

    if (autoEncryptResult.cancelled) {
      return
    }

    if (autoEncryptResult.groups.length > 0) {
      await sendGroupedMessages(autoEncryptResult.groups)
      return
    }

    const parameters: SendMessageParams = {
      ...buildSendSaveParameters(true),
      SentFolder: resolveSentFolder(
        buildSendSaveParameters(true),
        sentFolderFullName.value,
        accounts.value,
      ),
    }

    await executeSend(parameters)
  }

  function handleSendSuccess(parameters: SendMessageParams): void {
    if (Array.isArray(parameters.DraftInfo) && parameters.DraftInfo.length === 3) {
      const replyType = String(parameters.DraftInfo[0])
      const uid = String(parameters.DraftInfo[1])
      const folder = String(parameters.DraftInfo[2])

      markComposeReplyInMessagesCache(queryClient, parameters.AccountID, folder, uid, replyType)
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

  async function executeSend(parameters: SendMessageParams): Promise<void> {
    sending.value = true
    backToListOnSendOrSave.value = true
    showLoading(t('COREWEBCLIENT/INFO_SENDING'))

    if (!allAttachmentsUploaded.value || !allowStartSending.value) {
      requiresPostponedSending.value = true
      postponedSendParameters.value = parameters
      return
    }

    try {
      await sendMutation.mutateAsync(parameters)
      handleSendSuccess(parameters)
      options.onCommit?.()
      showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SENT'))

      if (backToListOnSendOrSave.value) {
        navigateBackToMailList()
      }
    } catch {
      backToListOnSendOrSave.value = false
    } finally {
      sending.value = false
      hideLoading()
    }
  }

  async function sendGroupedMessages(
    groups: Array<{
      recipients: string[]
      text: string
      addToSentFolder: boolean
    }>,
  ): Promise<void> {
    sending.value = true
    backToListOnSendOrSave.value = true
    showLoading(t('COREWEBCLIENT/INFO_SENDING'))

    if (!allAttachmentsUploaded.value || !allowStartSending.value) {
      requiresPostponedSending.value = true
      postponedSendParameters.value = {
        ...buildSendSaveParameters(true),
        SentFolder: sentFolderFullName.value,
      }
      return
    }

    try {
      for (const group of groups) {
        const parameters: SendMessageParams = {
          ...buildSendSaveParameters(true),
          Text: group.text,
          IsHtml: false,
          Recipients: group.recipients,
        }

        if (group.addToSentFolder) {
          parameters.SentFolder = resolveSentFolder(
            parameters,
            sentFolderFullName.value,
            accounts.value,
          )
        }

        await sendMutation.mutateAsync(parameters)
      }

      handleSendSuccess({
        ...buildSendSaveParameters(true),
        SentFolder: sentFolderFullName.value,
        DraftInfo: draftInfo.value,
        DraftUid: draftUid.value,
        DraftFolder: draftFolder.value,
      })

      options.onCommit?.()
      showReport(t('MAILWEBCLIENT/REPORT_MESSAGE_SENT'))

      if (backToListOnSendOrSave.value) {
        navigateBackToMailList()
      }
    } catch {
      backToListOnSendOrSave.value = false
    } finally {
      sending.value = false
      hideLoading()
    }
  }

  function buildScheduleParameters(): SaveScheduledMessageParams {
    // Legacy: getSendSaveParameters() has no DraftFolder; schedule adds it only when DraftUid is set.
    const parameters: SaveScheduledMessageParams = {
      ...buildSendSaveParameters(false),
      ScheduleDateTime: 0,
    }

    if (parameters.DraftUid && parameters.DraftUid !== '') {
      if (!parameters.DraftFolder || parameters.DraftFolder === '') {
        parameters.DraftFolder = draftsFolderFullName.value
      }
    } else {
      parameters.DraftFolder = ''
    }

    return parameters
  }

  function onMessageCommitted(): void {
    options.onCommit?.()
  }

  return {
    sending,
    saving,
    canSend,
    canSave,
    canSaveTemplate,
    isEnableSaving,
    draftFolderIsAvailable,
    templateFolderIsAvailable,
    requiresPostponedSending,
    sendMessage,
    saveMessage,
    saveTemplateMessage,
    buildScheduleParameters,
    onMessageCommitted,
    navigateBackToMailList,
    draftUid,
    draftFolder,
    templateUid,
    templateFolderFullName,
    draftsFolderFullName,
    getMailListPath,
  }
}

export function provideComposeSendSave(
  options: UseComposeSendSaveOptions = {},
): ComposeSendSaveApi {
  const api = createComposeSendSave(options)
  activeComposeSendSave = api
  provide(COMPOSE_SEND_SAVE_KEY, api)

  return api
}

export function useComposeSendSave(): ComposeSendSaveApi {
  const api = inject(COMPOSE_SEND_SAVE_KEY, activeComposeSendSave)

  if (!api) {
    throw new Error('useComposeSendSave must be used within ComposeView')
  }

  return api
}
