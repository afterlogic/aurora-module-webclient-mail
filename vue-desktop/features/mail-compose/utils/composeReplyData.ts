import { t } from '@/commons/i18n/i18n'
import type { MailAttachment } from '@/features/mail/utils/mailAttachment'
import {
  formatAddressFull,
  formatAddressListFull,
  formatMailViewerFullDate,
  formatMailViewerMidDate,
} from '@/features/mail/utils/formatMailViewerDate'
import { buildMessageBodyHtml } from '@/features/mail/utils/mailMessageBodyHtml'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import { ReplyType, type ReplyTypeValue } from '../config/replyTypes'
import type { ComposeAttachment } from '../types/compose'
import type { ComposeSenderOption } from '../types/sender'
import {
  buildForwardBodyWithSignature,
  buildReplyBodyWithSignature,
  getClearSignature,
} from './composeSignature'
import { joinReplyPrefixesInSubject } from './joinReplyPrefixes'

export interface ComposeReplyData {
  draftInfo: unknown[]
  draftUid: string
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  isHtml: boolean
  attachments: ComposeAttachment[]
  inReplyTo: string
  references: string
}

function encodeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function getReplyToAddresses(message: MailMessageFull): MailMessageFull['from'] {
  if (message.replyTo.length > 0) {
    const replyTo = message.replyTo[0]
    const from = message.from[0]

    if (
      replyTo &&
      from &&
      from.email === replyTo.email &&
      replyTo.displayName === ''
    ) {
      return message.from
    }

    return message.replyTo
  }

  return message.from
}

export function getReplyReferences(message: MailMessageFull): string {
  const messageId = message.messageId
  let references = message.references

  if (messageId !== '' && !references.includes(messageId)) {
    references = references === '' ? messageId : `${references} ${messageId}`
  }

  return references
}

export function getReplySubject(
  subject: string,
  isReply: boolean,
  joinReplyPrefixes: boolean,
): string {
  const rePrefix = t('MAILWEBCLIENT/TEXT_REPLY_PREFIX')
  const fwdPrefix = t('MAILWEBCLIENT/TEXT_FORWARD_PREFIX')
  const prefix = isReply ? rePrefix : fwdPrefix
  let replySubject = `${prefix}: ${subject}`

  if (joinReplyPrefixes) {
    replySubject = joinReplyPrefixesInSubject(replySubject, rePrefix, fwdPrefix)
  }

  return replySubject
}

export function hasReplyAllCcAddrs(
  message: MailMessageFull,
  accountEmail: string,
  senderEmail: string,
): boolean {
  return getReplyAllCcAddr(message, accountEmail, senderEmail) !== ''
}

export function getReplyAllCcAddr(
  message: MailMessageFull,
  accountEmail: string,
  senderEmail: string,
): string {
  const replyToAddresses = getReplyToAddresses(message)
  const replyToEmails = new Set(replyToAddresses.map((address) => address.email))
  const excludedEmails = new Set([accountEmail, senderEmail, ...replyToEmails])
  const allRecipients = [...message.to, ...message.cc, ...message.bcc]
  const ccAddresses: MailMessageFull['to'] = []

  for (const address of allRecipients) {
    if (!excludedEmails.has(address.email)) {
      ccAddresses.push(address)
      excludedEmails.add(address.email)
    }
  }

  return formatAddressListFull(ccAddresses)
}

function buildReplyTitleHtml(message: MailMessageFull, use24Hour: boolean, dateFormat: string): string {
  const dateOptions = { use24Hour, dateFormat }

  return t('MAILWEBCLIENT/TEXT_REPLY_MESSAGE', {
    DATE: formatMailViewerMidDate(message.timeStampInUtc, dateOptions),
    TIME: formatMailViewerFullDate(message.timeStampInUtc, dateOptions),
    SENDER: encodeHtml(formatAddressListFull(message.from)),
  })
}

function buildForwardTitleHtml(message: MailMessageFull, use24Hour: boolean, dateFormat: string): string {
  const ccAddr = formatAddressListFull(message.cc)
  const ccPart =
    ccAddr !== ''
      ? t('MAILWEBCLIENT/TEXT_FORWARD_MESSAGE_CCPART', { CCADDR: encodeHtml(ccAddr) })
      : ''

  return t('MAILWEBCLIENT/TEXT_FORWARD_MESSAGE', {
    FROMADDR: encodeHtml(formatAddressListFull(message.from)),
    TOADDR: encodeHtml(formatAddressListFull(message.to)),
    CCPART: ccPart,
    FULLDATE: formatMailViewerFullDate(message.timeStampInUtc, {
      use24Hour,
      dateFormat,
    }),
    SUBJECT: encodeHtml(message.subject),
  })
}

export function mailAttachmentToComposeAttachment(
  attachment: MailAttachment,
  uploadUid: string,
): ComposeAttachment {
  return {
    uploadUid,
    tempName: attachment.tempName,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    hash: attachment.hash,
    cid: attachment.cid,
    contentLocation: attachment.contentLocation,
    uploadStarted: false,
    uploaded: attachment.hash === '' ? false : true,
    uploadError: false,
    linked: attachment.linked,
    inline: attachment.inline,
    statusText: '',
    progressPercent: 0,
    visibleProgress: false,
    thumbnailUrl: attachment.thumbnailUrl,
    viewUrl: attachment.viewUrl,
    downloadUrl: attachment.downloadUrl ?? '',
  }
}

export function getReplyDataFromMessage(
  message: MailMessageFull,
  replyType: ReplyTypeValue,
  sender: ComposeSenderOption | null,
  options: {
    accountEmail: string
    joinReplyPrefixes: boolean
    use24Hour: boolean
    dateFormat: string
    prependText?: string
    draftUid?: string
  },
): ComposeReplyData {
  const clearSignature = getClearSignature(sender)
  const quotedHtml = message.html
  const prependText = options.prependText ?? ''

  const replyData: ComposeReplyData = {
    draftInfo: [],
    draftUid: options.draftUid ?? '',
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    body: '',
    isHtml: true,
    attachments: [],
    inReplyTo: message.messageId,
    references: getReplyReferences(message),
  }

  if (replyType === ReplyType.Forward) {
    replyData.body =
      prependText +
      buildForwardBodyWithSignature(
        clearSignature,
        buildForwardTitleHtml(message, options.use24Hour, options.dateFormat),
        quotedHtml,
      )
  } else if (replyType === ReplyType.Resend) {
    replyData.body = message.html
    replyData.cc = formatAddressListFull(message.cc)
    replyData.bcc = formatAddressListFull(message.bcc)
  } else {
    replyData.body =
      prependText +
      buildReplyBodyWithSignature(
        clearSignature,
        buildReplyTitleHtml(message, options.use24Hour, options.dateFormat),
        quotedHtml,
        true,
      )
  }

  const replyToAddresses = getReplyToAddresses(message)
  const toAddr = formatAddressListFull(replyToAddresses)
  const senderEmail = sender?.email ?? options.accountEmail

  let attachmentsToLink: MailAttachment[] = []

  switch (replyType) {
    case ReplyType.Reply:
      replyData.draftInfo = [ReplyType.Reply, message.uid, message.folder]
      replyData.to = toAddr
      replyData.subject = getReplySubject(message.subject, true, options.joinReplyPrefixes)
      attachmentsToLink = message.attachments.filter((attachment) => attachment.linked)
      break
    case ReplyType.ReplyAll:
      replyData.draftInfo = [ReplyType.ReplyAll, message.uid, message.folder]
      replyData.to = toAddr
      replyData.cc = getReplyAllCcAddr(message, options.accountEmail, senderEmail)
      replyData.subject = getReplySubject(message.subject, true, options.joinReplyPrefixes)
      attachmentsToLink = message.attachments.filter((attachment) => attachment.linked)
      break
    case ReplyType.Resend:
      replyData.draftInfo = [
        ReplyType.Resend,
        message.uid,
        message.folder,
        replyData.cc,
        replyData.bcc,
      ]
      replyData.to = formatAddressListFull(message.to)
      replyData.subject = message.subject
      attachmentsToLink = message.attachments
      break
    case ReplyType.Forward:
    case ReplyType.ForwardAsAttach:
      replyData.draftInfo = [ReplyType.Forward, message.uid, message.folder]
      replyData.subject = getReplySubject(message.subject, false, options.joinReplyPrefixes)
      attachmentsToLink = message.attachments
      break
    default:
      break
  }

  replyData.attachments = attachmentsToLink.map((attachment, index) =>
    mailAttachmentToComposeAttachment(attachment, `linked-${attachment.hash || index}`),
  )

  return replyData
}

export function getDraftDataFromMessage(message: MailMessageFull): ComposeReplyData {
  return {
    draftInfo: message.draftInfo,
    draftUid: message.uid,
    to: formatAddressListFull(message.to),
    cc: formatAddressListFull(message.cc),
    bcc: formatAddressListFull(message.bcc),
    subject: message.subject,
    body: buildMessageBodyHtml({ ...message, showExternals: false, inlineOnly: true }),
    isHtml: !message.isPlain,
    attachments: message.attachments.map((attachment, index) =>
      mailAttachmentToComposeAttachment(attachment, `draft-${attachment.hash || index}`),
    ),
    inReplyTo: message.inReplyTo,
    references: message.references,
  }
}

export function formatAddressForReply(address: MailMessageFull['from'][number]): string {
  return formatAddressFull(address)
}
