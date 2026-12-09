import { getFriendlySize } from '@/commons/utils/friendlySize'
import { applyFileViewExpandProviders } from '@/commons/utils/fileViewExpandRegistry'
import type { FileViewItem } from '@/commons/types/fileViewItem'

import type { ComposeAttachment } from '../types/compose'

export function composeAttachmentToFileViewItem(attachment: ComposeAttachment): FileViewItem {
  const actionsOrder: FileViewItem['actions']['order'] = []

  if (attachment.viewUrl !== '') {
    actionsOrder.push('view')
  }

  if (attachment.downloadUrl !== '') {
    actionsOrder.push('download')
  }

  const file: FileViewItem = {
    id: attachment.uploadUid,
    fileName: attachment.fileName,
    displayName: attachment.fileName,
    tempName: attachment.tempName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    friendlySize: attachment.size > 0 ? getFriendlySize(attachment.size) : '',
    hash: attachment.hash,
    extension: attachment.fileName.includes('.')
      ? attachment.fileName.slice(attachment.fileName.lastIndexOf('.') + 1).toLowerCase()
      : '',
    thumbnailUrl: attachment.thumbnailUrl,
    actions: {
      view: attachment.viewUrl,
      download: attachment.downloadUrl,
      expand: '',
      import: '',
      order: actionsOrder,
    },
    uploaded: attachment.uploaded,
    uploadError: attachment.uploadError,
    statusText: attachment.statusText,
    visibleProgress: attachment.visibleProgress,
    progressPercent: attachment.progressPercent,
    downloading: false,
    visibleCancelButton: true,
    allowActions: true,
    iconAction:
      attachment.downloadUrl !== ''
        ? 'download'
        : attachment.viewUrl !== ''
          ? 'view'
          : '',
    subFiles: [],
    subFilesExpanded: false,
    expandLoading: false,
    expandLoaded: false,
  }

  applyFileViewExpandProviders(file)

  return file
}
