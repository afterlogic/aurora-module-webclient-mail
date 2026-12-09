import type { ComposeFormApi } from '../composables/useComposeForm'

export interface ComposeOpenPgpBridgeApi {
  applyFromPopulatedMessage: (params: {
    isDraft: boolean
    isPlain: boolean
    rawText: string
  }) => void
  applyOpenPgpTransferState: (state: {
    secured: boolean
    encrypted: boolean
    fromDrafts: boolean
  }) => void
  getOpenPgpTransferState: () => {
    secured: boolean
    encrypted: boolean
    fromDrafts: boolean
  }
  confirmSaveEncryptedDraft: () => Promise<boolean>
  pgpSecured: { value: boolean }
}

export interface ComposeScheduledSendBridgeApi {
  canScheduleSend: { value: boolean }
  openSchedulePopup: () => Promise<void>
}

export interface ComposeSelfDestructBridgeApi {
  showSelfDestructButton: { value: boolean }
  canOpenSelfDestruct: { value: boolean }
  openSelfDestructPopup: () => Promise<void>
}

export interface ComposeActiveBridge {
  getForm: () => ComposeFormApi | null
  getOpenPgp: () => ComposeOpenPgpBridgeApi | null
  getScheduledSend: () => ComposeScheduledSendBridgeApi | null
  getSelfDestruct: () => ComposeSelfDestructBridgeApi | null
  addUploadedAttachments?: (files: Parameters<ComposeFormApi['addUploadedAttachments']>[0]) => void
  uploadContactVCard?: (
    params: Parameters<ComposeFormApi['uploadContactVCard']>[0],
  ) => Promise<void>
  onContactVCardUpload?: (
    result: Parameters<ComposeFormApi['onContactVCardUpload']>[0],
    fileName: string,
  ) => void
}

let activeBridge: ComposeActiveBridge | null = null

export function setComposeActiveBridge(bridge: ComposeActiveBridge | null): void {
  activeBridge = bridge
}

export function getComposeActiveBridge(): ComposeActiveBridge | null {
  return activeBridge
}
