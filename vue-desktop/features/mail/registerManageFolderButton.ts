import {
  useManageFolderButtonsStore,
  type ManageFolderButton,
} from './stores/manageFolderButtons.store'

export type { ManageFolderButton, ManageFolderButtonCssClasses } from './stores/manageFolderButtons.store'

/**
 * Legacy: App.broadcastEvent('MailWebclient::RegisterManageFolderButton', …)
 */
export function registerManageFolderButton(
  id: string,
  button: Omit<ManageFolderButton, 'id'>,
): void {
  const store = useManageFolderButtonsStore()

  store.registerButton({
    id,
    ...button,
  })
}

export function unregisterManageFolderButton(buttonId: string): void {
  const store = useManageFolderButtonsStore()

  store.unregisterButton(buttonId)
}
