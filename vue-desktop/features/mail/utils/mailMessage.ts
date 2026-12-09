import type { ImportanceValue } from '../config/messageTypes'

export interface MailAddress {
  displayName: string
  email: string
}

export interface MailMessage {
  accountId: number
  accountEmail: string
  folder: string
  uid: string
  longUid: string
  unifiedUid: string | null
  subject: string
  from: MailAddress[]
  to: MailAddress[]
  cc: MailAddress[]
  bcc: MailAddress[]
  fromOrToText: string
  timeStampInUtc: number
  date: string
  friendlySize: string
  seen: boolean
  flagged: boolean
  partialFlagged: boolean
  answered: boolean
  forwarded: boolean
  hasAttachments: boolean
  hasIcalAttachment: boolean
  hasVcardAttachment: boolean
  importance: ImportanceValue
  threadUids: string[]
  threadPart: boolean
  threadParentUid: string
  threadOpened: boolean
  threadLoading: boolean
  threadUnreadCount: number
  threadCountForLoad: number
  threadNextLoadingVisible: boolean
  threadNextLoadingLinkVisible: boolean
  threadShowAnimation: boolean
  threadHideAnimation: boolean
  deleted: boolean
  showUnifiedMailboxLabel: boolean
  unifiedMailboxLabelText: string
  unifiedMailboxLabelColor: string
  searchFolderName: string | null
  searchFolderFullName: string | null
}

export interface MailMessageListMeta {
  resultCount: number
  messageCount: number
  messageUnseenCount: number
  uidNext: string
  folderHash: string
  folderName: string
  offset: number
  limit: number
  search: string
  filters: string
}

export interface MailMessageListResult {
  messages: MailMessage[]
  meta: MailMessageListMeta
}

export interface MailMessageListItemView extends MailMessage {
  checked: boolean
  selected: boolean
}
