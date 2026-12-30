import { registerMessageViewerPaneController } from '@/features/mail/registerMessageViewerController'
import { isPgpSupported } from '@/features/openpgp/utils/isPgpSupported'

import MessageViewerOpenPgpPaneController from './components/MessageViewerOpenPgpPaneController.vue'

export function registerOpenPgpMessageViewerPlugin(): void {
  if (!isPgpSupported()) {
    return
  }

  registerMessageViewerPaneController(
    'OpenPgp',
    'BeforeMessageHeaders',
    MessageViewerOpenPgpPaneController,
  )
}
