import { applyFileViewExpandProviders } from '@/commons/utils/fileViewExpandRegistry'
import type { FileViewItem } from '@/commons/types/fileViewItem'
import { canImportOpenPgpAscFile } from '@/features/openpgp/utils/openPgpAscImport'
import { buildMailEmlExpandContext } from '@/features/mail-eml/utils/buildMailEmlExpandContext'
import type { MailAttachmentMessageContext } from '@/features/mail-eml/utils/buildMailEmlExpandContext'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import type { MailAttachment } from './mailAttachment'

export function mailAttachmentToFileViewItem(
  attachment: MailAttachment,
  messageContext?: MailAttachmentMessageContext,
  replyToMessage?: MailMessageFull,
): FileViewItem {
  const actionsOrder: FileViewItem['actions']['order'] = []

  const canImportAsc = canImportOpenPgpAscFile({
    extension: attachment.extension,
    content: attachment.content,
  })

  if (canImportAsc) {
    actionsOrder.push('import')
  } else if (attachment.viewUrl !== '') {
    actionsOrder.push('view')
  }

  if (attachment.downloadUrl !== '') {
    actionsOrder.push('download')
  }

  const file: FileViewItem = {
    id: attachment.hash || attachment.fileName,
    fileName: attachment.fileName,
    displayName: attachment.fileName,
    tempName: attachment.tempName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    friendlySize: attachment.friendlySize,
    hash: attachment.hash,
    extension: attachment.extension,
    thumbnailUrl: attachment.thumbnailUrl,
    actions: {
      view: attachment.viewUrl,
      download: attachment.downloadUrl,
      expand: '',
      import: '',
      order: actionsOrder,
    },
    uploaded: true,
    uploadError: false,
    statusText: '',
    visibleProgress: false,
    progressPercent: 0,
    downloading: false,
    visibleCancelButton: false,
    allowActions: true,
    iconAction: attachment.downloadUrl !== '' ? 'download' : attachment.viewUrl !== '' ? 'view' : '',
    subFiles: [],
    subFilesExpanded: false,
    expandLoading: false,
    expandLoaded: false,
    content: attachment.content,
    replyToMessage,
  }

  if (messageContext) {
    const expandContext = buildMailEmlExpandContext(attachment, messageContext)

    if (expandContext) {
      file.expandContext = expandContext
    }
  }

  applyFileViewExpandProviders(file)

  return file
}

export function mailAttachmentsToFileViewItems(
  attachments: MailAttachment[],
  messageContext?: MailAttachmentMessageContext,
  replyToMessage?: MailMessageFull,
): FileViewItem[] {
  return attachments.map((attachment) =>
    mailAttachmentToFileViewItem(attachment, messageContext, replyToMessage),
  )
}
