import type { ComposeAttachment } from '@/commons/types/composeAttachment'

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

export type { ComposeAttachment } from '@/commons/types/composeAttachment'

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
