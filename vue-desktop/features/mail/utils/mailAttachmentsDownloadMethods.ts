import type { MailAttachment } from './mailAttachment'

export interface MailAttachmentsDownloadMethodContext {
  accountId: number
  attachments: MailAttachment[]
}

export interface MailAttachmentsDownloadMethod {
  labelKey: string
  labelFallback?: string
  handler: (context: MailAttachmentsDownloadMethodContext) => void
}

const downloadMethods: MailAttachmentsDownloadMethod[] = []

export function registerMailAttachmentsDownloadMethod(
  method: MailAttachmentsDownloadMethod,
): () => void {
  downloadMethods.push(method)

  return () => {
    const index = downloadMethods.indexOf(method)

    if (index !== -1) {
      downloadMethods.splice(index, 1)
    }
  }
}

export function getMailAttachmentsDownloadMethods(): MailAttachmentsDownloadMethod[] {
  return [...downloadMethods]
}
