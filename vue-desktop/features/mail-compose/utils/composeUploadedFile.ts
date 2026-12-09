import { t } from '@/commons/i18n/i18n'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

import type { ComposeAttachment } from '../types/compose'
import type { ComposeRouteFileItem } from '../types/composeRouteData'
import type { ComposeUploadedFile } from '../types/uploadedFile'
import { parseComposeAttachmentActions } from './composeAttachmentActions'
import { resolveComposeAttachmentViewUrl } from './composeAttachmentViewUrl'
import { createUploadUid } from './composeAttachments'

function resolveViewUrlFromActions(data: ComposeUploadedFile): string {
  return parseComposeAttachmentActions(data).viewUrl
}

function resolveDownloadUrlFromActions(data: ComposeUploadedFile): string {
  return parseComposeAttachmentActions(data).downloadUrl
}

export function getUploadedFileName(data: ComposeUploadedFile | ComposeRouteFileItem): string {
  if ('fileName' in data && typeof data.fileName === 'string' && data.fileName !== '') {
    return data.fileName
  }

  if ('FileName' in data && typeof data.FileName === 'string' && data.FileName !== '') {
    return data.FileName
  }

  if ('Name' in data && typeof data.Name === 'string' && data.Name !== '') {
    return data.Name
  }

  return ''
}

export function getUploadedFileHash(data: ComposeUploadedFile | ComposeRouteFileItem): string {
  if ('hash' in data && typeof data.hash === 'string' && data.hash !== '') {
    return data.hash
  }

  if ('Hash' in data && typeof data.Hash === 'string' && data.Hash !== '') {
    return data.Hash
  }

  return ''
}

export function isComposeUploadedFile(
  data: ComposeUploadedFile | ComposeRouteFileItem,
): data is ComposeUploadedFile {
  return typeof data.TempName === 'string' && data.TempName !== ''
}

export function parseUploadedFileToComposeAttachment(
  data: ComposeUploadedFile,
): ComposeAttachment {
  const fileName = getUploadedFileName(data)
  const hash = getUploadedFileHash(data)
  const uploadUid = hash !== '' ? hash : createUploadUid()

  return {
    uploadUid,
    tempName: data.TempName ?? fileName,
    fileName,
    mimeType: data.MimeType ?? '',
    size: typeof data.Size === 'number' ? data.Size : 0,
    hash,
    cid: uploadUid,
    contentLocation: '',
    uploadStarted: false,
    uploaded: true,
    uploadError: false,
    linked: false,
    inline: false,
    statusText: t('COREWEBCLIENT/REPORT_UPLOAD_COMPLETE'),
    progressPercent: 0,
    visibleProgress: false,
    thumbnailUrl: resolveWebclientActionUrl(data.ThumbnailUrl ?? ''),
    viewUrl: resolveViewUrlFromActions(data),
    downloadUrl: resolveDownloadUrlFromActions(data),
  }
}

export function createPendingContactVCardAttachment(fileName: string): ComposeAttachment {
  const uploadUid = createUploadUid()

  return {
    uploadUid,
    tempName: '',
    fileName,
    mimeType: '',
    size: 0,
    hash: '',
    cid: uploadUid,
    contentLocation: '',
    uploadStarted: true,
    uploaded: false,
    uploadError: false,
    linked: false,
    inline: false,
    statusText: '',
    progressPercent: 20,
    visibleProgress: true,
    thumbnailUrl: '',
    viewUrl: '',
    downloadUrl: '',
  }
}

export function applyUploadedFileToComposeAttachment(
  attachment: ComposeAttachment,
  data: ComposeUploadedFile,
): void {
  const parsed = parseUploadedFileToComposeAttachment(data)

  attachment.tempName = parsed.tempName
  attachment.fileName = parsed.fileName
  attachment.mimeType = parsed.mimeType
  attachment.size = parsed.size
  attachment.hash = parsed.hash
  attachment.uploadUid = parsed.uploadUid
  attachment.cid = parsed.cid
  attachment.thumbnailUrl = parsed.thumbnailUrl
  attachment.viewUrl = parsed.viewUrl
  attachment.downloadUrl = parsed.downloadUrl
  attachment.uploadStarted = false
  attachment.uploaded = true
  attachment.uploadError = false
  attachment.progressPercent = 0
  attachment.visibleProgress = false
  attachment.statusText = parsed.statusText

  window.setTimeout(() => {
    if (attachment.statusText === t('COREWEBCLIENT/REPORT_UPLOAD_COMPLETE')) {
      attachment.statusText = ''
    }
  }, 3000)
}

export function markContactVCardUploadError(attachment: ComposeAttachment): void {
  attachment.uploadStarted = false
  attachment.uploaded = true
  attachment.uploadError = true
  attachment.progressPercent = 0
  attachment.visibleProgress = false
  attachment.statusText = t('COREWEBCLIENT/ERROR_UPLOAD_UNKNOWN')
}
