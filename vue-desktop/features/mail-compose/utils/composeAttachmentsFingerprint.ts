import type { ComposeAttachment } from '../types/compose'

export function getComposeAttachmentsFingerprint(attachments: ComposeAttachment[]): string {
  return attachments
    .map(
      (attachment) =>
        [
          attachment.uploadUid,
          attachment.tempName,
          attachment.fileName,
          attachment.uploaded ? '1' : '0',
          attachment.inline ? '1' : '0',
          attachment.linked ? '1' : '0',
        ].join(':'),
    )
    .join('|')
}
