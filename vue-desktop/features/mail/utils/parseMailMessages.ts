import { t } from '@/commons/i18n/i18n'

import { FolderType, type FolderTypeValue } from '../config/folderTypes'
import { Importance, type ImportanceValue } from '../config/messageTypes'
import type { MailFolder } from './mailFolder'
import { formatAddressDisplay, parseAddressCollection } from './mailAddress'
import type { MailMessage, MailMessageListMeta, MailMessageListResult } from './mailMessage'
import { buildMessageLongUid, parseMessageLongUid } from './mailMessageLinks'
import type { UnifiedMailboxLabelInfo } from './unifiedMailboxLabels'
import { getMailAccountEmailById } from './unifiedMailboxLabels'
import { runMailMessageListItemParsedHooks } from './mailMessageListItemHooks'

export interface RawMessageListItem {
  '@Object'?: string
  Folder?: string
  Uid?: number | string
  UnifiedUid?: string
  Subject?: string
  Size?: number
  TimeStampInUTC?: number
  From?: unknown
  To?: unknown
  Cc?: unknown
  Bcc?: unknown
  IsSeen?: boolean
  IsFlagged?: boolean
  IsAnswered?: boolean
  IsForwarded?: boolean
  HasAttachments?: boolean
  HasIcalAttachment?: boolean
  HasVcardAttachment?: boolean
  Importance?: number
  Threads?: Array<number | string>
  Custom?: unknown
}

interface RawMessageCollection {
  '@Object'?: string
  '@Count'?: number
  '@Collection'?: RawMessageListItem[]
  Uids?: string[]
  UidNext?: number | string
  FolderHash?: string
  MessageCount?: number
  MessageUnseenCount?: number
  MessageResultCount?: number
  FolderName?: string
  Offset?: number
  Limit?: number
  Search?: string
  Filters?: string
}

function normalizeImportance(value: unknown): ImportanceValue {
  const importance = typeof value === 'number' ? value : Number(value)

  if (
    importance === Importance.High ||
    importance === Importance.Normal ||
    importance === Importance.Low
  ) {
    return importance
  }

  return Importance.Normal
}

function formatFriendlySize(kilobytes: number): string {
  if (kilobytes < 1024) {
    return `${kilobytes} KB`
  }

  return `${(kilobytes / 1024).toFixed(1)} MB`
}

function buildFromOrToText(
  folderType: FolderTypeValue | null,
  isScheduledFolder: boolean,
  from: ReturnType<typeof parseAddressCollection>,
  to: ReturnType<typeof parseAddressCollection>,
  cc: ReturnType<typeof parseAddressCollection>,
  bcc: ReturnType<typeof parseAddressCollection>,
  accountEmail: string,
  useMeRecipient: boolean,
): string {
  const meSender = useMeRecipient ? t('MAILWEBCLIENT/LABEL_ME_SENDER') : null
  const meRecipient = useMeRecipient ? t('MAILWEBCLIENT/LABEL_ME_RECIPIENT') : null

  if (
    folderType === FolderType.Sent ||
    folderType === FolderType.Drafts ||
    isScheduledFolder
  ) {
    const parts = [
      formatAddressDisplay(to, meRecipient, accountEmail),
      formatAddressDisplay(cc, meRecipient, accountEmail),
      formatAddressDisplay(bcc, meRecipient, accountEmail),
    ].filter((part) => part !== '')

    return parts.join(', ')
  }

  return formatAddressDisplay(from, meSender, accountEmail)
}

export function parseMailMessageListItem(
  raw: RawMessageListItem,
  accountId: number,
  accountEmail: string,
  folderType: FolderTypeValue | null,
  useMeRecipient: boolean,
  options: {
    threadPart?: boolean
    threadParentUid?: string
    trustThreadInfo?: boolean
    isScheduledFolder?: boolean
    folderDisplayName?: string | null
    folderFullName?: string | null
    showUnifiedLabel?: boolean
    unifiedLabelText?: string
    unifiedLabelColor?: string
  } = {},
): MailMessage {
  const identifiers = raw.UnifiedUid
    ? parseMessageLongUid(String(raw.UnifiedUid))
    : {
        accountId,
        folder: String(raw.Folder ?? ''),
        uid: String(raw.Uid ?? ''),
      }

  const folder = identifiers.folder
  const uid = identifiers.uid
  const resolvedAccountId = identifiers.accountId
  const longUid = raw.UnifiedUid
    ? String(raw.UnifiedUid)
    : buildMessageLongUid(resolvedAccountId, folder, uid)
  const from = parseAddressCollection(raw.From)
  const to = parseAddressCollection(raw.To)
  const cc = parseAddressCollection(raw.Cc)
  const bcc = parseAddressCollection(raw.Bcc)
  const threadUids =
    options.trustThreadInfo && Array.isArray(raw.Threads)
      ? raw.Threads.map((entry) => String(entry))
      : []

  const message: MailMessage = {
    accountId: resolvedAccountId,
    accountEmail,
    folder,
    uid,
    longUid,
    unifiedUid: raw.UnifiedUid ? String(raw.UnifiedUid) : null,
    subject: typeof raw.Subject === 'string' ? raw.Subject : '',
    from,
    to,
    cc,
    bcc,
    fromOrToText: buildFromOrToText(
      folderType,
      options.isScheduledFolder === true,
      from,
      to,
      cc,
      bcc,
      accountEmail,
      useMeRecipient,
    ),
    timeStampInUtc: Number(raw.TimeStampInUTC) || 0,
    date: '',
    friendlySize: formatFriendlySize(Number(raw.Size) || 0),
    seen: raw.IsSeen === true,
    flagged: raw.IsFlagged === true,
    partialFlagged: false,
    answered: raw.IsAnswered === true,
    forwarded: raw.IsForwarded === true,
    hasAttachments: raw.HasAttachments === true,
    hasIcalAttachment: raw.HasIcalAttachment === true,
    hasVcardAttachment: raw.HasVcardAttachment === true,
    importance: normalizeImportance(raw.Importance),
    threadUids,
    threadPart: options.threadPart === true,
    threadParentUid: options.threadParentUid ?? '',
    threadOpened: false,
    threadLoading: false,
    threadUnreadCount: 0,
    threadCountForLoad: 5,
    threadNextLoadingVisible: false,
    threadNextLoadingLinkVisible: false,
    threadShowAnimation: false,
    threadHideAnimation: false,
    deleted: false,
    showUnifiedMailboxLabel: options.showUnifiedLabel === true,
    unifiedMailboxLabelText: options.unifiedLabelText ?? '',
    unifiedMailboxLabelColor: options.unifiedLabelColor ?? '',
    searchFolderName: options.folderDisplayName ?? null,
    searchFolderFullName: options.folderFullName ?? null,
  }

  runMailMessageListItemParsedHooks(message, raw)

  return message
}

export interface ParseMailMessagesOptions {
  isUnifiedFolder?: boolean
  unifiedLabelsByAccountId?: Record<number, UnifiedMailboxLabelInfo>
  threadingAccountIds?: ReadonlySet<number>
}

export function parseMailMessagesResponse(
  raw: unknown,
  accountId: number,
  accountEmail: string,
  currentFolder: MailFolder | null,
  useMeRecipient: boolean,
  trustThreadInfo: boolean,
  options: ParseMailMessagesOptions = {},
): MailMessageListResult {
  const payload = (raw ?? {}) as RawMessageCollection
  const collection = Array.isArray(payload['@Collection']) ? payload['@Collection'] : []
  const folderType = currentFolder?.type ?? null
  const isScheduledFolder = currentFolder?.isScheduledStorage === true
  const isUnifiedFolder = options.isUnifiedFolder === true
  const unifiedLabelsByAccountId = options.unifiedLabelsByAccountId ?? {}

  const messages = collection.map((item) => {
    const identifiers = item.UnifiedUid
      ? parseMessageLongUid(String(item.UnifiedUid))
      : {
          accountId,
          folder: String(item.Folder ?? ''),
          uid: String(item.Uid ?? ''),
        }
    const resolvedAccountId = identifiers.accountId
    const resolvedAccountEmail =
      isUnifiedFolder && resolvedAccountId !== accountId
        ? getMailAccountEmailById(resolvedAccountId) || accountEmail
        : accountEmail
    const label = unifiedLabelsByAccountId[resolvedAccountId]
    const trustThreadInfoForMessage = options.threadingAccountIds
      ? options.threadingAccountIds.has(resolvedAccountId)
      : trustThreadInfo

    return parseMailMessageListItem(
      item,
      resolvedAccountId,
      resolvedAccountEmail,
      folderType,
      useMeRecipient,
      {
        trustThreadInfo: trustThreadInfoForMessage,
        isScheduledFolder,
        showUnifiedLabel: isUnifiedFolder && label?.showUnifiedMailboxLabel === true,
        unifiedLabelText: label?.unifiedMailboxLabelText ?? '',
        unifiedLabelColor: label?.unifiedMailboxLabelColor ?? '',
      },
    )
  })

  const meta: MailMessageListMeta = {
    resultCount: Number(payload.MessageResultCount ?? payload['@Count'] ?? messages.length) || 0,
    messageCount: Number(payload.MessageCount) || 0,
    messageUnseenCount: Number(payload.MessageUnseenCount) || 0,
    uidNext: String(payload.UidNext ?? ''),
    folderHash: String(payload.FolderHash ?? ''),
    folderName: String(payload.FolderName ?? currentFolder?.fullName ?? ''),
    offset: Number(payload.Offset) || 0,
    limit: Number(payload.Limit) || messages.length,
    search: String(payload.Search ?? ''),
    filters: String(payload.Filters ?? ''),
  }

  return { messages, meta }
}

export function getMessageSubjectForDisplay(subject: string): string {
  return subject.trim() === '' ? t('MAILWEBCLIENT/LABEL_NO_SUBJECT') : subject
}
