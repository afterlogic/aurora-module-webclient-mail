import type { MailEmlExpandContext } from '@/commons/types/fileViewItem'

import type { MailAttachment } from '@/features/mail/utils/mailAttachment'
import { isMailEmlAttachment } from '@/features/mail/utils/mailAttachment'

export interface MailAttachmentMessageContext {
  accountId: number
  folder: string
  uid: string
}

export function buildMailEmlExpandContext(
  attachment: MailAttachment,
  messageContext: MailAttachmentMessageContext,
): MailEmlExpandContext | undefined {
  if (!isMailEmlAttachment(attachment)) {
    return undefined
  }

  return {
    type: 'mail-eml',
    accountId: messageContext.accountId,
    folder: messageContext.folder,
    uid: messageContext.uid,
    rfc822MimeIndex: attachment.mimePartIndex,
    hash: attachment.hash,
  }
}
