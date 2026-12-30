import { desktopModules } from '@/commons/desktopModules'
import { isServerModuleAvailable } from '@/commons/utils/settings'
import { registerComposeFilesSelector } from '@/features/mail-compose/utils/composeFilesIntegration'

import { registerMailAttachmentsDownloadMethod } from './utils/mailAttachmentsDownloadMethods'

export function registerFilesMailIntegration(): void {
  const files = desktopModules.find(({ filesMailIntegration }) => filesMailIntegration)
    ?.filesMailIntegration
  if (!files?.isAvailable()) {
    return
  }

  registerComposeFilesSelector((onSelected) => {
    void files.selectFiles().then((items) => {
      if (items.length > 0) {
        onSelected(items)
      }
    })
  })

  if (isServerModuleAvailable('MailSaveAttachmentsToFilesPlugin')) {
    registerMailAttachmentsDownloadMethod({
      labelKey: 'MAILSAVEATTACHMENTSTOFILESPLUGIN/ACTION_SAVE_ATTACHMENTS_TO_FILES',
      labelFallback: 'Save to Files',
      handler: ({ accountId, attachments }) => {
        void files.saveAttachments(accountId, attachments)
      },
    })
  }
}
