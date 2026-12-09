import type { ComposeAttachment } from '../types/compose'

export type SendingAttachmentValue = [string, string, string, string, string]

export function createUploadUid(): string {
  return `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')

  if (dotIndex <= 0) {
    return ''
  }

  return fileName.slice(dotIndex + 1).toLowerCase()
}

export function getNotInlineComposeAttachments(
  attachments: ComposeAttachment[],
): ComposeAttachment[] {
  return attachments.filter((attachment) => !attachment.linked)
}

function getComposeAttachmentIdentity(attachment: ComposeAttachment): string[] {
  const identities: string[] = []

  if (attachment.tempName !== '') {
    identities.push(`temp:${attachment.tempName}`)
  }

  if (attachment.hash !== '') {
    identities.push(`hash:${attachment.hash}`)
  }

  if (attachment.uploadUid !== '') {
    identities.push(`uid:${attachment.uploadUid}`)
  }

  if (attachment.fileName !== '') {
    identities.push(`name:${attachment.fileName}`)
  }

  return identities
}

/**
 * Keeps local uploads that are not represented in a freshly loaded message yet.
 * Prevents a racing GetMessage response from wiping attachments that were just
 * uploaded or saved locally.
 */
export function mergeComposeAttachmentsOnLoad(
  current: ComposeAttachment[],
  loaded: ComposeAttachment[],
): ComposeAttachment[] {
  if (current.length === 0) {
    return loaded
  }

  const loadedIdentities = new Set<string>()

  for (const attachment of loaded) {
    for (const identity of getComposeAttachmentIdentity(attachment)) {
      loadedIdentities.add(identity)
    }
  }

  const localOnly = current.filter((attachment) => {
    const identities = getComposeAttachmentIdentity(attachment)

    if (identities.some((identity) => loadedIdentities.has(identity))) {
      return false
    }

    return attachment.uploadStarted || attachment.uploaded
  })

  if (localOnly.length === 0) {
    return loaded
  }

  return [...loaded, ...localOnly]
}

export function convertAttachmentsForSending(
  attachments: ComposeAttachment[],
): Record<string, SendingAttachmentValue> {
  const result: Record<string, SendingAttachmentValue> = {}

  for (const attachment of attachments) {
    if (!attachment.uploaded || attachment.uploadError) {
      continue
    }

    result[attachment.tempName] = [
      attachment.fileName,
      attachment.linked ? attachment.cid : '',
      attachment.inline ? '1' : '0',
      attachment.linked ? '1' : '0',
      attachment.contentLocation,
    ]
  }

  return result
}
