import {
  inject,
  provide,
  reactive,
  ref,
  watch,
  type InjectionKey,
} from 'vue'
import { useRoute } from 'vue-router'

import { COMPOSE_IMPORTANCE, type ComposeImportance } from '../config/importance'
import { COMPOSE_SENSITIVITY, type ComposeSensitivity } from '../config/sensitivity'
import type { ComposeRecipient } from '../types/recipient'
import type { ComposeAttachment, ComposeToAddr } from '../types/compose'
import type { ComposeFocusedField } from '../types/composeRouteData'
import type { ComposeSenderOption } from '../types/sender'
import {
  applyNewMessageSignatureToBody,
  changeSignatureContent,
  getClearSignature,
  removeSignatureAnchorFromBody,
} from '../utils/composeSignature'
import { htmlToPlain } from '../utils/composeText'
import { parseRecipientsString, serializeRecipients } from '../utils/recipientString'
import type { SummernoteEditorApi } from './useSummernoteEditor'
import { useComposeAttachments, type ComposeAttachmentsApi } from './useComposeAttachments'
import { useComposeRoute } from './useComposeRoute'
import { useComposeSenders } from './useComposeSenders'

export interface ComposeFormState {
  to: string
  cc: string
  bcc: string
  toRecipients: ComposeRecipient[]
  ccRecipients: ComposeRecipient[]
  bccRecipients: ComposeRecipient[]
  subject: string
  body: string
  isHtml: boolean
  visibleCc: boolean
  visibleBcc: boolean
  headersCompressed: boolean
  selectedImportance: ComposeImportance
  selectedSensitivity: ComposeSensitivity
  sendReadingConfirmation: boolean
  selectedSenderId: string
}

export interface ComposeEditorApi {
  getHtml: () => string
  setHtml: (html: string) => void
  focus: () => void
  isEmpty: () => boolean
  isHtmlMode?: () => boolean
  getPlainText?: () => string
  setPlainText?: (text: string) => void
  setPlainTextMode?: () => void
  setHtmlText?: (html: string) => void
  setHtmlTextMode?: () => void
  hasAttachments?: () => boolean
  clearUndoRedo?: () => void
  hasOpenedPopup?: () => boolean
  closeAllPopups?: () => void
}

export interface ComposeFormApi extends ComposeAttachmentsApi {
  state: ComposeFormState
  selectedSender: ReturnType<typeof useComposeSenders>['selectedSender']
  senderOptions: ReturnType<typeof useComposeSenders>['senderOptions']
  showSenderSelector: ReturnType<typeof useComposeSenders>['showSenderSelector']
  fromEmail: ReturnType<typeof useComposeSenders>['fromEmail']
  toggleHeadersCompressed: () => void
  showCc: () => void
  showBcc: () => void
  setSelectedSenderId: (senderId: string) => void
  registerEditor: (api: ComposeEditorApi) => void
  unregisterEditor: () => void
  whenEditorReady: (callback: () => void) => void
  notifyEditorReady: () => void
  onEditorChange: (html: string) => void
  getBodyHtml: (removeSignatureAnchor?: boolean) => string
  getPlainText: () => string
  setPlainText: (text: string) => void
  setPlainTextMode: () => void
  setHtmlText: (html: string) => void
  setHtmlTextMode: () => void
  isHtmlMode: () => boolean
  hasAttachments: () => boolean
  addInlineImageFile: ComposeAttachmentsApi['addInlineImageFile']
  applyLoadedMessage: (payload: ComposeLoadedMessagePayload) => void
  setAttachments: (attachments: ComposeAttachment[]) => void
  setMessageUploadAttachmentsStarted: (started: boolean) => void
  uploadFilesFromStorage: (attachments: ComposeAttachment[]) => Promise<void>
  addUploadedAttachments: ComposeAttachmentsApi['addUploadedAttachments']
  uploadContactVCard: ComposeAttachmentsApi['uploadContactVCard']
  onContactVCardUpload: ComposeAttachmentsApi['onContactVCardUpload']
  focusedField: ReturnType<typeof ref<ComposeFocusedField>>
  commitPendingRecipients: () => void
  syncComposeFieldsForSendSave: () => void
  focusTo: () => void
  focusSubject: () => void
  focusEditor: () => void
  hasEditorOpenedPopup: () => boolean
  closeEditorPopups: () => void
  ccInputRef: ReturnType<typeof ref<ComposeRecipientInputExpose | null>>
  bccInputRef: ReturnType<typeof ref<ComposeRecipientInputExpose | null>>
  toInputRef: ReturnType<typeof ref<ComposeRecipientInputExpose | null>>
  subjectInputRef: ReturnType<typeof ref<HTMLInputElement | null>>
}

export interface ComposeLoadedMessagePayload {
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  isHtml: boolean
  attachments: ComposeAttachment[]
  visibleCc: boolean
  visibleBcc: boolean
}

interface ComposeRecipientInputExpose {
  focus: () => void
  resizeInput: () => void
  commitPending: () => void
}

interface ComposeSubjectInputExpose {
  focus: () => void
}

const COMPOSE_FORM_KEY: InjectionKey<ComposeFormApi> = Symbol('composeForm')

/** Fallback for provide/inject within the same ComposeView setup (before child tree exists). */
let activeComposeForm: ComposeFormApi | null = null

function syncRecipientsToStrings(state: ComposeFormState): void {
  state.to = serializeRecipients(state.toRecipients)
  state.cc = serializeRecipients(state.ccRecipients)
  state.bcc = serializeRecipients(state.bccRecipients)
}

function applySignatureChange(
  state: ComposeFormState,
  getCurrentBodyHtml: () => string,
  syncBodyToEditor: (body: string) => void,
  newSender: ComposeSenderOption | null,
  previousClearSignature: string,
  signatureInitialized: boolean,
  mode: string,
): string {
  const newClearSignature = getClearSignature(newSender)
  const currentBody = getCurrentBodyHtml()

  if (mode === 'new') {
    const applied = applyNewMessageSignatureToBody(currentBody, newSender)

    if (applied) {
      state.body = applied.body
      syncBodyToEditor(applied.body)
      return applied.clearSignature
    }
  }

  if (!signatureInitialized) {
    return newClearSignature
  }

  if (newClearSignature === previousClearSignature) {
    return previousClearSignature
  }

  const updatedBody = changeSignatureContent(
    currentBody,
    newClearSignature,
    previousClearSignature,
  )
  state.body = updatedBody
  syncBodyToEditor(updatedBody)

  return newClearSignature
}

function createComposeForm(): ComposeFormApi {
  const route = useRoute()
  const { composeRoute, mode, accountId } = useComposeRoute()

  const ccInputRef = ref<ComposeRecipientInputExpose | null>(null)
  const bccInputRef = ref<ComposeRecipientInputExpose | null>(null)
  const toInputRef = ref<ComposeRecipientInputExpose | null>(null)
  const subjectInputRef = ref<HTMLInputElement | null>(null)
  const focusedField = ref<ComposeFocusedField>('')

  function commitPendingRecipients(): void {
    toInputRef.value?.commitPending()
    ccInputRef.value?.commitPending()
    bccInputRef.value?.commitPending()
  }

  function syncComposeFieldsForSendSave(): void {
    commitPendingRecipients()
    syncRecipientsToStrings(state)

    const subjectValue = subjectInputRef.value?.value

    if (subjectValue != null) {
      state.subject = subjectValue
    }

    const html = editorApi?.getHtml()

    if (html != null) {
      state.body = html
    }
  }

  const attachmentsApi = useComposeAttachments(
    () => accountId.value,
    commitPendingRecipients,
  )
  const {
    senderOptions,
    selectedSenderId,
    selectedSender,
    showSenderSelector,
    fromEmail,
    setSelectedSenderId,
  } = useComposeSenders(accountId)

  const state = reactive<ComposeFormState>({
    to: '',
    cc: '',
    bcc: '',
    toRecipients: [],
    ccRecipients: [],
    bccRecipients: [],
    subject: '',
    body: '',
    isHtml: true,
    visibleCc: false,
    visibleBcc: false,
    headersCompressed: false,
    selectedImportance: COMPOSE_IMPORTANCE.Normal,
    selectedSensitivity: COMPOSE_SENSITIVITY.Nothing,
    sendReadingConfirmation: false,
    selectedSenderId: '',
  })

  let editorApi: ComposeEditorApi | null = null
  let editorReady = false
  const editorReadyCallbacks: Array<() => void> = []
  let syncingFromEditor = false
  let syncingFromState = false
  let previousClearSignature = ''
  let signatureInitialized = false
  let appliedInlineRoutePath = ''

  function getCurrentBodyHtml(): string {
    return editorApi?.getHtml() ?? state.body
  }

  function syncBodyToEditor(body: string): void {
    if (!editorApi) {
      return
    }

    syncingFromState = true
    editorApi.setHtml(body)
    syncingFromState = false
  }

  watch(
    () => state.toRecipients,
    () => {
      state.to = serializeRecipients(state.toRecipients)
    },
    { deep: true },
  )

  watch(
    () => state.ccRecipients,
    () => {
      state.cc = serializeRecipients(state.ccRecipients)
    },
    { deep: true },
  )

  watch(
    () => state.bccRecipients,
    () => {
      state.bcc = serializeRecipients(state.bccRecipients)
    },
    { deep: true },
  )

  function applyToAddrFromRoute(toAddr: ComposeToAddr): void {
    state.toRecipients = parseRecipientsString(toAddr.to)
    state.ccRecipients = parseRecipientsString(toAddr.cc)
    state.bccRecipients = parseRecipientsString(toAddr.bcc)
    state.subject = toAddr.subject

    if (toAddr.cc) {
      state.visibleCc = true
    }

    if (toAddr.bcc) {
      state.visibleBcc = true
    }

    if (toAddr.body !== '') {
      state.body = toAddr.body
      syncBodyToEditor(toAddr.body)
    }

    syncRecipientsToStrings(state)
  }

  watch(
    () => route.path,
    (path) => {
      const routeInfo = composeRoute.value

      if (routeInfo.mode !== 'to' || routeInfo.toAddr == null) {
        return
      }

      if (appliedInlineRoutePath === path) {
        return
      }

      appliedInlineRoutePath = path
      applyToAddrFromRoute(routeInfo.toAddr)
    },
    { immediate: true },
  )

  watch(
    selectedSenderId,
    (senderId) => {
      state.selectedSenderId = senderId
    },
    { immediate: true },
  )

  watch(
    selectedSender,
    (sender, previousSender) => {
      if (!sender) {
        return
      }

      if (previousSender && sender.id !== previousSender.id) {
        // Undo stack is cleared after signature swap so undo does not restore a stale signature.
        queueMicrotask(() => {
          editorApi?.clearUndoRedo?.()
        })
      }

      previousClearSignature = applySignatureChange(
        state,
        getCurrentBodyHtml,
        syncBodyToEditor,
        sender,
        previousClearSignature,
        signatureInitialized,
        mode.value,
      )
      signatureInitialized = true
    },
    { immediate: true },
  )

  function toggleHeadersCompressed(): void {
    state.headersCompressed = !state.headersCompressed
  }

  function showCc(): void {
    state.visibleCc = true
    void Promise.resolve().then(() => {
      ccInputRef.value?.resizeInput()
      ccInputRef.value?.focus()
    })
  }

  function showBcc(): void {
    state.visibleBcc = true
    void Promise.resolve().then(() => {
      bccInputRef.value?.resizeInput()
      bccInputRef.value?.focus()
    })
  }

  function registerEditor(api: ComposeEditorApi): void {
    editorApi = api

    if (mode.value === 'new') {
      const applied = applyNewMessageSignatureToBody(state.body, selectedSender.value)

      if (applied) {
        state.body = applied.body
        previousClearSignature = applied.clearSignature
        api.setHtml(applied.body)
        return
      }
    }

    if (state.body !== '') {
      api.setHtml(state.body)
    }
  }

  function unregisterEditor(): void {
    if (editorApi) {
      state.body = editorApi.getHtml()
    }

    editorApi = null
    editorReady = false
    editorReadyCallbacks.length = 0
  }

  function whenEditorReady(callback: () => void): void {
    if (editorReady) {
      callback()
      return
    }

    editorReadyCallbacks.push(callback)
  }

  function notifyEditorReady(): void {
    editorReady = true

    const callbacks = editorReadyCallbacks.splice(0)

    for (const callback of callbacks) {
      callback()
    }
  }

  function onEditorChange(html: string): void {
    if (syncingFromState) {
      return
    }

    syncingFromEditor = true

    if (mode.value === 'new') {
      const applied = applyNewMessageSignatureToBody(html, selectedSender.value)

      if (applied) {
        state.body = applied.body
        previousClearSignature = applied.clearSignature
        syncBodyToEditor(applied.body)
        syncingFromEditor = false
        return
      }
    }

    state.body = html
    syncingFromEditor = false
  }

  function getBodyHtml(removeSignatureAnchor = false): string {
    const storedBody = state.body
    const html = editorApi?.getHtml() ?? storedBody

    return removeSignatureAnchor ? removeSignatureAnchorFromBody(html) : html
  }

  function getPlainText(): string {
    if (editorApi?.getPlainText) {
      return editorApi.getPlainText()
    }

    return htmlToPlain(getBodyHtml())
  }

  function setPlainText(text: string): void {
    editorApi?.setPlainText?.(text)
    state.body = text
    state.isHtml = false
  }

  function setPlainTextMode(): void {
    editorApi?.setPlainTextMode?.()
    state.isHtml = false
  }

  function setHtmlText(html: string): void {
    editorApi?.setHtmlText?.(html)
    state.body = html
    state.isHtml = true
  }

  function setHtmlTextMode(): void {
    editorApi?.setHtmlTextMode?.()
    state.isHtml = true
  }

  function isHtmlMode(): boolean {
    return editorApi?.isHtmlMode?.() ?? state.isHtml
  }

  function hasAttachments(): boolean {
    return editorApi?.hasAttachments?.() ?? attachmentsApi.attachments.value.some((item) => !item.inline)
  }

  function applyLoadedMessage(payload: ComposeLoadedMessagePayload): void {
    state.toRecipients = parseRecipientsString(payload.to)
    state.ccRecipients = parseRecipientsString(payload.cc)
    state.bccRecipients = parseRecipientsString(payload.bcc)
    state.subject = payload.subject
    state.body = payload.body
    state.isHtml = payload.isHtml
    state.visibleCc = payload.visibleCc
    state.visibleBcc = payload.visibleBcc
    signatureInitialized = true
    previousClearSignature = getClearSignature(selectedSender.value)
    syncRecipientsToStrings(state)

    const bodyToApply = payload.body

    if (bodyToApply === '') {
      return
    }

    syncBodyToEditor(bodyToApply)
    whenEditorReady(() => {
      syncBodyToEditor(bodyToApply)
    })
  }

  function setAttachments(nextAttachments: ComposeAttachment[]): void {
    attachmentsApi.attachments.value = nextAttachments
  }

  function setMessageUploadAttachmentsStarted(started: boolean): void {
    attachmentsApi.setMessageUploadAttachmentsStarted(started)
  }

  async function uploadFilesFromStorage(nextAttachments: ComposeAttachment[]): Promise<void> {
    await attachmentsApi.uploadFilesFromStorage(nextAttachments)
  }

  function addUploadedAttachments(
    files: Parameters<ComposeAttachmentsApi['addUploadedAttachments']>[0],
  ): void {
    attachmentsApi.addUploadedAttachments(files)
  }

  async function uploadContactVCard(
    params: Parameters<ComposeAttachmentsApi['uploadContactVCard']>[0],
  ): Promise<void> {
    await attachmentsApi.uploadContactVCard(params)
  }

  function onContactVCardUpload(
    result: Parameters<ComposeAttachmentsApi['onContactVCardUpload']>[0],
    fileName: string,
  ): void {
    attachmentsApi.onContactVCardUpload(result, fileName)
  }

  function focusTo(): void {
    toInputRef.value?.focus()
  }

  function focusSubject(): void {
    subjectInputRef.value?.focus()
  }

  function focusEditor(): void {
    editorApi?.focus()
  }

  function hasEditorOpenedPopup(): boolean {
    return editorApi?.hasOpenedPopup?.() ?? false
  }

  function closeEditorPopups(): void {
    editorApi?.closeAllPopups?.()
  }

  return {
    ...attachmentsApi,
    state,
    selectedSender,
    senderOptions,
    showSenderSelector,
    fromEmail,
    toggleHeadersCompressed,
    showCc,
    showBcc,
    setSelectedSenderId,
    registerEditor,
    unregisterEditor,
    whenEditorReady,
    notifyEditorReady,
    onEditorChange,
    getBodyHtml,
    getPlainText,
    setPlainText,
    setPlainTextMode,
    setHtmlText,
    setHtmlTextMode,
    isHtmlMode,
    hasAttachments,
    applyLoadedMessage,
    setAttachments,
    setMessageUploadAttachmentsStarted,
    uploadFilesFromStorage,
    addUploadedAttachments,
    uploadContactVCard,
    onContactVCardUpload,
    focusedField,
    commitPendingRecipients,
    syncComposeFieldsForSendSave,
    focusTo,
    focusSubject,
    focusEditor,
    hasEditorOpenedPopup,
    closeEditorPopups,
    addInlineImageFile: attachmentsApi.addInlineImageFile,
    ccInputRef,
    bccInputRef,
    toInputRef,
    subjectInputRef,
  }
}

export function provideComposeForm(): ComposeFormApi {
  const form = createComposeForm()
  activeComposeForm = form
  provide(COMPOSE_FORM_KEY, form)

  return form
}

export function useComposeForm(): ComposeFormApi {
  const form = inject(COMPOSE_FORM_KEY, activeComposeForm)

  if (!form) {
    throw new Error('useComposeForm must be used within ComposeView')
  }

  return form
}
