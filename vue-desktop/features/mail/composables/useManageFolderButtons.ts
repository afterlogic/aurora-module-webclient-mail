import { storeToRefs } from 'pinia'

import { useManageFolderButtonsStore } from '../stores/manageFolderButtons.store'

export type {
  ManageFolderButton,
  ManageFolderButtonCssClasses,
} from '../stores/manageFolderButtons.store'

export function useManageFolderButtons() {
  const store = useManageFolderButtonsStore()
  const { buttons: manageFolderButtons } = storeToRefs(store)

  return {
    manageFolderButtons,
    registerButton: store.registerButton,
    unregisterButton: store.unregisterButton,
  }
}
