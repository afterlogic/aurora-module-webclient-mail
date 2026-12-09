import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import { useMailFolderListControllersStore } from '../stores/mailFolderListControllers.store'

export type { MailFolderListController, MailFolderListControllerPlace } from '../stores/mailFolderListControllers.store'

export function useMailFolderListControllers() {
  const store = useMailFolderListControllersStore()
  const { underNewMessageButtonControllers, underInboxFolderControllers } = storeToRefs(store)

  return {
    registerController: store.registerController,
    unregisterController: store.unregisterController,
    underNewMessageButtonControllers,
    underInboxFolderControllers,
  }
}

export function provideMailFolderListControllers() {
  return useMailFolderListControllers()
}
