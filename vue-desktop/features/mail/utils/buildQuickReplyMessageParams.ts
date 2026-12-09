import type { ComposeSenderOption } from '@/features/mail-compose/types/sender'
import { COMPOSE_IMPORTANCE } from '@/features/mail-compose/config/importance'
import { ReplyType } from '@/features/mail-compose/config/replyTypes'
import type { SaveMessageParams } from '@/features/mail-compose/queries/saveMessage.mutation'
import type { SendMessageParams } from '@/features/mail-compose/queries/sendMessage.mutation'
import { convertAttachmentsForSending } from '@/features/mail-compose/utils/composeAttachments'
import {
  getReplyDataFromMessage,
  type ComposeReplyData,
} from '@/features/mail-compose/utils/composeReplyData'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'
import { buildQuickReplyHtmlText } from '@/features/mail/utils/quickReplyHtml'

function mapSenderIds(
  sender: ComposeSenderOption | null,
): Pick<SendMessageParams, 'IdentityID' | 'AliasID' | 'FetcherID'> {
  if (!sender) {
    return {}
  }

  switch (sender.kind) {
    case 'identity':
      return { IdentityID: sender.entityId }
    case 'alias':
      return { AliasID: sender.entityId }
    case 'fetcher':
      return { FetcherID: sender.entityId }
    default:
      return {}
  }
}

export interface BuildQuickReplyParamsOptions {
  message: MailMessageFull
  plainText: string
  draftUid: string
  accountEmail: string
  sender: ComposeSenderOption | null
  joinReplyPrefixes: boolean
  use24Hour: boolean
  dateFormat: string
  defaultFontName: string
  draftsFolder: string
  sentFolder: string
}

export function buildQuickReplyReplyData(
  options: BuildQuickReplyParamsOptions,
): ComposeReplyData {
  const replyHtmlText = buildQuickReplyHtmlText(options.plainText, options.defaultFontName)

  return getReplyDataFromMessage(options.message, ReplyType.ReplyAll, options.sender, {
    accountEmail: options.accountEmail,
    joinReplyPrefixes: options.joinReplyPrefixes,
    use24Hour: options.use24Hour,
    dateFormat: options.dateFormat,
    prependText: replyHtmlText,
    draftUid: options.draftUid,
  })
}

export function buildQuickReplyMessageParams(
  message: MailMessageFull,
  replyData: ComposeReplyData,
  sender: ComposeSenderOption | null,
  draftsFolder: string,
  sentFolder: string,
): SendMessageParams & SaveMessageParams {
  return {
    AccountID: message.accountId,
    ...mapSenderIds(sender),
    DraftInfo: replyData.draftInfo,
    DraftUid: replyData.draftUid,
    DraftFolder: draftsFolder,
    SentFolder: sentFolder,
    To: replyData.to,
    Cc: replyData.cc,
    Bcc: '',
    Subject: replyData.subject,
    Text: replyData.body,
    IsHtml: true,
    Importance: COMPOSE_IMPORTANCE.Normal,
    SendReadingConfirmation: false,
    IsQuickReply: true,
    Attachments: convertAttachmentsForSending(replyData.attachments),
    InReplyTo: replyData.inReplyTo,
    References: replyData.references,
  }
}
