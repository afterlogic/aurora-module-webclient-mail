import type { ComposeRouteTypeValue } from '../config/replyTypes'

export type ComposeMode = 'new' | 'draft' | 'reply' | 'to' | 'data' | 'attachments'

export interface ComposeToAddr {
  to: string
  hasMailto: boolean
  subject: string
  cc: string
  bcc: string
  body: string
}

export interface ComposeRoute {
  accountHash: string
  routeType: ComposeRouteTypeValue
  toAddr: ComposeToAddr | null
  object: unknown | null
  messageFolderName: string
  messageUid: string
  mode: ComposeMode
}

export interface ComposeAttachment {
  uploadUid: string
  tempName: string
  fileName: string
  mimeType: string
  size: number
  hash: string
  cid: string
  contentLocation: string
  uploadStarted: boolean
  uploaded: boolean
  uploadError: boolean
  linked: boolean
  inline: boolean
  statusText: string
  progressPercent: number
  visibleProgress: boolean
  thumbnailUrl: string
  viewUrl: string
  downloadUrl: string
}

/** @deprecated Use ComposeAttachment */
export type ComposeAttachmentDraft = ComposeAttachment

export interface ComposeState {
  accountId: number | null
  mode: ComposeMode
  route: ComposeRoute
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  attachments: ComposeAttachmentDraft[]
  draftUid: string
  draftFolder: string
}
