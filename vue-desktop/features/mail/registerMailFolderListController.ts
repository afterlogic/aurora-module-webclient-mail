import type { Component } from 'vue'

import {
  useMailFolderListControllersStore,
  type MailFolderListControllerPlace,
} from './stores/mailFolderListControllers.store'

export function registerMailFolderListController(
  id: string,
  place: MailFolderListControllerPlace,
  component: Component,
): void {
  const store = useMailFolderListControllersStore()

  store.registerController({
    id,
    place,
    component,
  })
}

export function unregisterMailFolderListController(controllerId: string): void {
  const store = useMailFolderListControllersStore()

  store.unregisterController(controllerId)
}
