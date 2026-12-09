import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import type { MailEmlExpandContext } from '@/commons/types/fileViewItem'

import { mailAttachmentsToFileViewItems } from '@/features/mail/utils/mailAttachmentToFileViewItem'
import {
  getNotInlineAttachments,
  parseMailAttachments,
} from '@/features/mail/utils/mailAttachment'
import { parseMailMessageResponse } from '@/features/mail/utils/parseMailMessage'
import { postMailMethod } from '@/features/mail/utils/mailApi'

import type { MailAttachmentMessageContext } from '../utils/buildMailEmlExpandContext'

async function expandMailEmlFileByContext(
  context: MailEmlExpandContext,
  messageContext: MailAttachmentMessageContext,
): Promise<ReturnType<typeof mailAttachmentsToFileViewItems>> {
  if (context.rfc822MimeIndex !== '') {
    const result = await postMailMethod('GetMessage', {
      AccountID: context.accountId,
      Folder: context.folder,
      Uid: context.uid,
      Rfc822MimeIndex: context.rfc822MimeIndex,
      MessageBodyTruncationThreshold: 1,
    })

    const message = parseMailMessageResponse(result, context.accountId)
    const attachments = getNotInlineAttachments(message?.attachments ?? [])

    return mailAttachmentsToFileViewItems(attachments, messageContext)
  }

  const response = await getAjax().post({
    module: 'Mail',
    method: 'ExpandAttachment',
    parameters: {
      Hash: context.hash,
    },
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new Error('Expand EML attachment request failed')
  }

  const attachments = getNotInlineAttachments(parseMailAttachments(response.Result))

  return mailAttachmentsToFileViewItems(attachments, messageContext)
}

export async function expandMailEmlFile(
  context: MailEmlExpandContext,
): Promise<ReturnType<typeof mailAttachmentsToFileViewItems>> {
  const messageContext: MailAttachmentMessageContext = {
    accountId: context.accountId,
    folder: context.folder,
    uid: context.uid,
  }

  return expandMailEmlFileByContext(context, messageContext)
}
