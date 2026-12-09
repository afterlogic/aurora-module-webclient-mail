import type { ComposeAttachment } from './compose'
import type { ComposeUploadedFile } from './uploadedFile'

/** File item from FilesWebclient passed via attachments route or compose-with-attachments API. */
export interface ComposeRouteFileItem {
  fileName?: string
  FileName?: string
  Name?: string
  hash?: string
  Hash?: string
  TempName?: string
  MimeType?: string
  Size?: number
  ThumbnailUrl?: string
  thumbUrlInQueue?: string
}

export type ComposeAttachmentRouteItem = ComposeRouteFileItem | ComposeUploadedFile

/**
 * Prefill payload for the legacy `data` compose route
 * (LinksUtils.getComposeWithData / composeMessageWithData).
 */
export interface ComposeRouteData {
  to?: string
  cc?: string
  bcc?: string
  subject?: string
  body?: string
  isHtml?: boolean
  selectedSenderId?: string
  /** Full message object (legacy CMessageModel shape or parsed MailMessageFull). */
  replyToMessage?: unknown
  attachments?: ComposeAttachment[] | ComposeRouteFileItem[]
}

export interface ComposeOpenPgpTransferState {
  secured: boolean
  encrypted: boolean
  fromDrafts: boolean
}

export type ComposeFocusedField = '' | 'to' | 'cc' | 'bcc' | 'subject' | 'body'
