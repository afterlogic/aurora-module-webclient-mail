import type { ComposeImportance } from '../config/importance'
import type { ComposeSensitivity } from '../config/sensitivity'
import type { ComposeAttachment } from './compose'
import type { ComposeFocusedField, ComposeOpenPgpTransferState } from './composeRouteData'

export interface ComposeNewTabAttachment {
  fileName: string
  tempName: string
  mimeType: string
  size: number
  hash: string
  cid: string
  contentLocation: string
  inline: boolean
  linked: boolean
}

export interface ComposeNewTabTransferData {
  accountId: number
  selectedSenderId: string
  templateUid: string
  templateFolderName: string
  draftInfo: unknown[]
  draftUid: string
  draftFolder: string
  inReplyTo: string
  references: string
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  isHtml: boolean
  plainTextMode: boolean
  selectedImportance: ComposeImportance
  selectedSensitivity: ComposeSensitivity
  sendReadingConfirmation: boolean
  openPgp: ComposeOpenPgpTransferState | null
  focusedField: ComposeFocusedField
  attachments: ComposeNewTabAttachment[]
  changedInPreviousWindow: boolean
}
