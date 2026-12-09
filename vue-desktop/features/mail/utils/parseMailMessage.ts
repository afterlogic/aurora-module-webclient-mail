import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'
import { parseScheduleTimestamp } from '@/features/mail-scheduled-messages/utils/parseScheduleTimestamp'
import { normalizeSensitivity } from '@/features/mail-compose/config/sensitivity'

import { Importance } from '../config/messageTypes'
import type { ImportanceValue } from '../config/messageTypes'
import { parseAddressCollection } from './mailAddress'
import { parseMailAttachments } from './mailAttachment'
import { buildMessageLongUid, parseMessageLongUid } from './mailMessageLinks'
import type { MailMessageAvatar, MailMessageFull, MailMessageUnsubscribe } from './mailMessageFull'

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

function parseUnsubscribe(raw: unknown): MailMessageUnsubscribe {
  if (!raw || typeof raw !== 'object') {
    return { OneClick: false, Url: '', Email: '' }
  }

  const data = raw as Record<string, unknown>

  return {
    OneClick: data.OneClick === true,
    Url: typeof data.Url === 'string' ? data.Url : '',
    Email: typeof data.Email === 'string' ? data.Email : '',
  }
}

function parseAvatar(raw: unknown): MailMessageAvatar | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const custom = raw as Record<string, unknown>
  const avatarRaw = custom.Avatar

  if (!avatarRaw || typeof avatarRaw !== 'object') {
    return null
  }

  const avatar = avatarRaw as Record<string, unknown>
  const color = typeof avatar.Color === 'string' ? avatar.Color : ''
  const displayName = typeof avatar.DisplayName === 'string' ? avatar.DisplayName : ''

  if (color === '' && displayName === '') {
    return null
  }

  return { color, displayName }
}

export function parseMailMessageResponse(
  raw: unknown,
  fallbackAccountId: number,
): MailMessageFull | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const data = raw as Record<string, unknown>

  if (data['@Object'] !== 'Object/Message') {
    return null
  }

  let accountId = fallbackAccountId
  const folder = typeof data.Folder === 'string' ? data.Folder : ''
  const uid = data.Uid != null ? String(data.Uid) : ''

  let longUid = buildMessageLongUid(accountId, folder, uid)

  if (typeof data.UnifiedUid === 'string' && data.UnifiedUid !== '') {
    longUid = data.UnifiedUid
    const identifiers = parseMessageLongUid(longUid)
    accountId = identifiers.accountId
  }

  const html = typeof data.Html === 'string' ? data.Html : ''
  const plain = typeof data.Plain === 'string' ? data.Plain : ''
  const plainRaw = typeof data.PlainRaw === 'string' ? data.PlainRaw : ''
  const isPlain = html === '' && (plain !== '' || plainRaw !== '')
  // Legacy stores plain as '<div>' + Plain + '</div>' (see CMessageModel.parse).
  const textBody = isPlain
    ? plain !== ''
      ? `<div>${plain}</div>`
      : plainRaw !== ''
        ? `<div>${plainRaw}</div>`
        : ''
    : html

  return {
    accountId,
    folder,
    uid,
    longUid,
    subject: typeof data.Subject === 'string' ? data.Subject : '',
    messageId: typeof data.MessageId === 'string' ? data.MessageId : '',
    inReplyTo: typeof data.InReplyTo === 'string' ? data.InReplyTo : '',
    references: typeof data.References === 'string' ? data.References : '',
    draftInfo: Array.isArray(data.DraftInfo) ? data.DraftInfo : [],
    timeStampInUtc: typeof data.TimeStampInUTC === 'number' ? data.TimeStampInUTC : Number(data.TimeStampInUTC ?? 0),
    from: parseAddressCollection(data.From),
    replyTo: parseAddressCollection(data.ReplyTo),
    to: parseAddressCollection(data.To),
    cc: parseAddressCollection(data.Cc),
    bcc: parseAddressCollection(data.Bcc),
    importance: normalizeImportance(data.Importance),
    sensitivity: normalizeSensitivity(data.Sensitivity),
    seen: data.IsSeen === true,
    flagged: data.IsFlagged === true,
    answered: data.IsAnswered === true,
    forwarded: data.IsForwarded === true,
    hasAttachments: data.HasAttachments === true,
    html: textBody,
    plain,
    plainRaw,
    isPlain,
    rtl: data.Rtl === true,
    truncated: data.Truncated === true,
    hasExternals: data.HasExternals === true,
    isExternalsShown: false,
    isExternalsAlwaysShown: data.Safety === true,
    foundedCids: Array.isArray(data.FoundedCIDs)
      ? data.FoundedCIDs.filter((cid): cid is string => typeof cid === 'string')
      : [],
    safety: data.Safety === true,
    readingConfirmationAddressee:
      typeof data.ReadingConfirmationAddressee === 'string'
        ? data.ReadingConfirmationAddressee
        : '',
    downloadAsEmlUrl:
      typeof data.DownloadAsEmlUrl === 'string'
        ? resolveWebclientActionUrl(data.DownloadAsEmlUrl)
        : '',
    sourceHeaders: typeof data.Headers === 'string' ? data.Headers : '',
    attachments: parseMailAttachments(data.Attachments),
    avatar: parseAvatar(data.Custom),
    unsubscribe: parseUnsubscribe(data.Unsubscribe),
    scheduleTimestamp: parseScheduleTimestamp(data.Extend),
    extend: Array.isArray(data.Extend) ? data.Extend : [],
  }
}
