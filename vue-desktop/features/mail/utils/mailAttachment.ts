import { getFriendlySize } from '@/commons/utils/friendlySize'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

export interface MailAttachmentAction {
  url: string
}

export interface MailAttachment {
  fileName: string
  tempName: string
  mimeType: string
  size: number
  friendlySize: string
  hash: string
  extension: string
  cid: string
  contentLocation: string
  inline: boolean
  linked: boolean
  mimePartIndex: string
  thumbnailUrl: string
  content: string
  actions: Record<string, MailAttachmentAction>
  viewUrl: string
  downloadUrl: string
}

interface RawAttachmentCollection {
  '@Collection'?: Array<Record<string, unknown>>
}

function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')

  if (dotIndex <= 0) {
    return ''
  }

  return fileName.slice(dotIndex + 1).toLowerCase()
}

function parseActions(raw: unknown): Record<string, MailAttachmentAction> {
  if (!raw || typeof raw !== 'object') {
    return {}
  }

  const actions: Record<string, MailAttachmentAction> = {}

  for (const [actionName, actionData] of Object.entries(raw as Record<string, unknown>)) {
    if (!actionData || typeof actionData !== 'object') {
      continue
    }

    const url = typeof (actionData as Record<string, unknown>).url === 'string'
      ? (actionData as Record<string, unknown>).url as string
      : ''

    if (url !== '') {
      actions[actionName] = { url: resolveWebclientActionUrl(url) }
    }
  }

  return actions
}

export function parseMailAttachment(raw: Record<string, unknown>): MailAttachment {
  const fileName = typeof raw.FileName === 'string' ? raw.FileName : ''
  const sizeRaw = raw.EstimatedSize ?? raw.SizeInBytes ?? 0
  const size = typeof sizeRaw === 'number' ? sizeRaw : Number(sizeRaw)
  const actions = parseActions(raw.Actions)
  const rawThumbnailUrl = typeof raw.ThumbnailUrl === 'string' ? raw.ThumbnailUrl : ''

  return {
    fileName,
    tempName: typeof raw.TempName === 'string' && raw.TempName !== '' ? raw.TempName : fileName,
    mimeType: typeof raw.MimeType === 'string' ? raw.MimeType : '',
    size: Number.isFinite(size) ? size : 0,
    friendlySize: Number.isFinite(size) && size > 0 ? getFriendlySize(size) : '',
    hash: typeof raw.Hash === 'string' ? raw.Hash : '',
    extension: getFileExtension(fileName),
    cid: typeof raw.CID === 'string' ? raw.CID : '',
    contentLocation: typeof raw.ContentLocation === 'string' ? raw.ContentLocation : '',
    inline: raw.IsInline === true,
    linked: raw.IsLinked === true,
    mimePartIndex: typeof raw.MimePartIndex === 'string' ? raw.MimePartIndex : '',
    thumbnailUrl: resolveWebclientActionUrl(rawThumbnailUrl),
    content: typeof raw.Content === 'string' ? raw.Content : '',
    actions,
    viewUrl: actions.view?.url ?? '',
    downloadUrl: actions.download?.url ?? '',
  }
}

export function parseMailAttachments(raw: unknown): MailAttachment[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
      .map((entry) => parseMailAttachment(entry))
  }

  if (!raw || typeof raw !== 'object') {
    return []
  }

  const collection = (raw as RawAttachmentCollection)['@Collection']

  if (!Array.isArray(collection)) {
    return []
  }

  return collection.map((entry) => parseMailAttachment(entry))
}

export function getNotInlineAttachments(attachments: MailAttachment[]): MailAttachment[] {
  return attachments.filter((attachment) => !attachment.linked)
}

export function isMailEmlAttachment(attachment: MailAttachment): boolean {
  return attachment.mimeType === 'message/rfc822' || attachment.extension === 'eml'
}
