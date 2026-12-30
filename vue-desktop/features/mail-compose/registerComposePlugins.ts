import { registerMailScheduledMessagesIntegration } from '@/features/mail-scheduled-messages/registerMailScheduledMessagesIntegration'
import { registerMailSensitivityComposePlugin } from '@/features/mail-sensitivity/registerComposeSensitivityPlugin'
import { registerOpenPgpFilesComposePlugin } from '@/features/mail/openpgp/registerComposeSelfDestructPlugin'
import { registerOpenPgpComposePlugin } from '@/features/mail/openpgp/registerComposeOpenPgpPlugin'
import { registerParanoidEncryptionComposeIntegration } from '@/features/paranoid-encryption/registerComposeIntegration'

import { registerFilesSendToComposeHandler } from './utils/composeFilesSendToMailIntegration'
import { sendStorageFilesToCompose } from './utils/composeFilesSendToMail'

let composePluginsRegistered = false

export function registerComposePlugins(): void {
  if (composePluginsRegistered) {
    return
  }

  registerOpenPgpComposePlugin()
  registerMailSensitivityComposePlugin()
  registerMailScheduledMessagesIntegration()
  registerOpenPgpFilesComposePlugin()

  registerFilesSendToComposeHandler(async (context, files) =>
    sendStorageFilesToCompose(context.router, files, context.accountId),
  )
  registerParanoidEncryptionComposeIntegration()

  composePluginsRegistered = true
}
