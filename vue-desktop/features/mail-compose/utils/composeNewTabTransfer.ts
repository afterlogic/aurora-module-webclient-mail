import type { ComposeFormState } from '../composables/useComposeForm'
import type { ComposeAttachment } from '../types/compose'
import type {
  ComposeFocusedField,
  ComposeOpenPgpTransferState,
} from '../types/composeRouteData'
import type { ComposeNewTabAttachment, ComposeNewTabTransferData } from '../types/composeNewTab'
import type { ComposeSenderOption } from '../types/sender'
import {
  applyComposeMainTabParameters,
  prepareComposeMainTabParameters,
} from './composePluginRegistry'

const SESSION_STORAGE_PREFIX = 'aurora-compose-newtab:'

const composedMessages = new Map<string, ComposeNewTabTransferData>()

export interface MainTabMailMethods {
  getComposedMessage: (windowName: string) => ComposeNewTabTransferData | null
}

declare global {
  interface Window {
    MainTabMailMethods?: MainTabMailMethods
  }
}

function mapAttachmentForTransfer(attachment: ComposeAttachment): ComposeNewTabAttachment {
  return {
    fileName: attachment.fileName,
    tempName: attachment.tempName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    hash: attachment.hash,
    cid: attachment.cid,
    contentLocation: attachment.contentLocation,
    inline: attachment.inline,
    linked: attachment.linked,
  }
}

function mapAttachmentFromTransfer(attachment: ComposeNewTabAttachment): ComposeAttachment {
  return {
    uploadUid: attachment.hash || attachment.cid || attachment.tempName,
    tempName: attachment.tempName,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    hash: attachment.hash,
    cid: attachment.cid,
    contentLocation: attachment.contentLocation,
    uploadStarted: false,
    uploaded: attachment.tempName !== '',
    uploadError: false,
    linked: attachment.linked,
    inline: attachment.inline,
    statusText: '',
    progressPercent: 0,
    visibleProgress: false,
    thumbnailUrl: '',
    viewUrl: '',
    downloadUrl: '',
  }
}

export function buildComposeNewTabTransferData(options: {
  accountId: number
  selectedSender: ComposeSenderOption | null
  selectedSenderId: string
  state: ComposeFormState
  bodyHtml: string
  plainTextMode: boolean
  attachments: ComposeAttachment[]
  draftInfo: unknown[]
  draftUid: string
  draftFolder: string
  templateUid: string
  templateFolderName: string
  inReplyTo: string
  references: string
  openPgp: ComposeOpenPgpTransferState | null
  focusedField: ComposeFocusedField
  isChanged: boolean
}): ComposeNewTabTransferData {
  const transferData: ComposeNewTabTransferData = {
    accountId: options.selectedSender?.accountId ?? options.accountId,
    selectedSenderId: options.selectedSenderId,
    templateUid: options.templateUid,
    templateFolderName: options.templateFolderName,
    draftInfo: options.draftInfo,
    draftUid: options.draftUid,
    draftFolder: options.draftFolder,
    inReplyTo: options.inReplyTo,
    references: options.references,
    to: options.state.to,
    cc: options.state.cc,
    bcc: options.state.bcc,
    subject: options.state.subject,
    body: options.bodyHtml,
    isHtml: options.state.isHtml,
    plainTextMode: options.plainTextMode,
    selectedImportance: options.state.selectedImportance,
    selectedSensitivity: options.state.selectedSensitivity,
    sendReadingConfirmation: options.state.sendReadingConfirmation,
    openPgp: options.openPgp,
    focusedField: options.focusedField,
    attachments: options.attachments.map(mapAttachmentForTransfer),
    changedInPreviousWindow: options.isChanged,
  }

  prepareComposeMainTabParameters(transferData as unknown as Record<string, unknown>)

  return transferData
}

export function storeComposedMessageForNewTab(
  windowName: string,
  data: ComposeNewTabTransferData,
): void {
  composedMessages.set(windowName, data)

  try {
    sessionStorage.setItem(`${SESSION_STORAGE_PREFIX}${windowName}`, JSON.stringify(data))
  } catch {
    // sessionStorage may be unavailable in some environments
  }

  if (!window.MainTabMailMethods) {
    window.MainTabMailMethods = {
      getComposedMessage: (name: string) => {
        const stored = composedMessages.get(name) ?? null
        clearComposedMessageForNewTab(name)
        return stored
      },
    }
  }
}

export function clearComposedMessageForNewTab(windowName: string): void {
  composedMessages.delete(windowName)
  try {
    sessionStorage.removeItem(SESSION_STORAGE_PREFIX + windowName)
  } catch {
    // sessionStorage may be unavailable in some environments
  }
}

function readComposedMessageFromSessionStorage(
  windowName: string,
): ComposeNewTabTransferData | null {
  try {
    const raw = sessionStorage.getItem(`${SESSION_STORAGE_PREFIX}${windowName}`)

    if (!raw) {
      return null
    }

    sessionStorage.removeItem(`${SESSION_STORAGE_PREFIX}${windowName}`)

    return JSON.parse(raw) as ComposeNewTabTransferData
  } catch {
    return null
  }
}

export function consumeComposedMessageForNewTab(
  windowName: string,
): ComposeNewTabTransferData | null {
  const openerMethods =
    window.opener &&
    typeof window.opener === 'object' &&
    'MainTabMailMethods' in window.opener
      ? (window.opener as Window).MainTabMailMethods
      : null

  if (openerMethods?.getComposedMessage) {
    const fromOpener = openerMethods.getComposedMessage(windowName)

    if (fromOpener) {
      clearComposedMessageForNewTab(windowName)
      applyComposeMainTabParameters(fromOpener as unknown as Record<string, unknown>)
      return fromOpener
    }
  }

  const fromStorage = readComposedMessageFromSessionStorage(windowName)

  if (fromStorage) {
    applyComposeMainTabParameters(fromStorage as unknown as Record<string, unknown>)
  }

  return fromStorage
}

export function mapTransferAttachments(
  attachments: ComposeNewTabAttachment[],
): ComposeAttachment[] {
  return attachments.map(mapAttachmentFromTransfer)
}
