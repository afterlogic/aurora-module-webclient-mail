import { registerCalendarMessageViewerPlugin } from '@/features/calendar/registerMessageViewerCalendarPlugin'
import { registerContactsMessageViewerPlugin } from '@/features/contacts/registerMessageViewerContactsPlugin'
import { registerMailSaveMessageAsPdfMessageViewerPlugin } from '@/features/mail-save-message-as-pdf/registerMessageViewerSaveAsPdfPlugin'
import { registerMailScheduledMessagesMessageViewerPlugin } from '@/features/mail-scheduled-messages/registerMessageViewerScheduledPlugin'
import { registerMailSensitivityMessageViewerPlugin } from '@/features/mail-sensitivity/registerMessageViewerSensitivityPlugin'
import { registerOpenPgpMessageViewerPlugin } from '@/features/mail/openpgp/registerMessageViewerOpenPgpPlugin'

let messageViewerPluginsRegistered = false

export function registerMessageViewerPlugins(): void {
  if (messageViewerPluginsRegistered) {
    return
  }

  registerOpenPgpMessageViewerPlugin()
  registerMailSensitivityMessageViewerPlugin()
  registerMailScheduledMessagesMessageViewerPlugin()
  registerContactsMessageViewerPlugin()
  registerCalendarMessageViewerPlugin()
  registerMailSaveMessageAsPdfMessageViewerPlugin()

  messageViewerPluginsRegistered = true
}
