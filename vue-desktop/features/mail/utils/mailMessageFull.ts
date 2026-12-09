import type { ImportanceValue } from '../config/messageTypes'
import type { ComposeSensitivity } from '@/features/mail-compose/config/sensitivity'
import type { MailAddress } from './mailMessage'
import type { MailAttachment } from './mailAttachment'

export interface MailMessageAvatar {
  color: string
  displayName: string
}

export interface MailMessageUnsubscribe {
  OneClick: boolean
  Url: string
  Email: string
}

export interface MailMessageFull {
  accountId: number
  folder: string
  uid: string
  longUid: string
  subject: string
  messageId: string
  inReplyTo: string
  references: string
  draftInfo: unknown[]
  timeStampInUtc: number
  from: MailAddress[]
  replyTo: MailAddress[]
  to: MailAddress[]
  cc: MailAddress[]
  bcc: MailAddress[]
  importance: ImportanceValue
  sensitivity: ComposeSensitivity
  seen: boolean
  flagged: boolean
  answered: boolean
  forwarded: boolean
  hasAttachments: boolean
  html: string
  plain: string
  plainRaw: string
  isPlain: boolean
  rtl: boolean
  truncated: boolean
  hasExternals: boolean
  isExternalsShown: boolean
  isExternalsAlwaysShown: boolean
  foundedCids: string[]
  safety: boolean
  readingConfirmationAddressee: string
  downloadAsEmlUrl: string
  sourceHeaders: string
  attachments: MailAttachment[]
  avatar: MailMessageAvatar | null
  scheduleTimestamp: number
  unsubscribe: MailMessageUnsubscribe
  extend: unknown[]
}
