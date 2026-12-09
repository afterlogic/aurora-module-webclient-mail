import { defineStore } from 'pinia'

import type { MailFolder } from '../utils/mailFolder'

export type ManageFolderButtonCssClasses =
  | string
  | Record<string, boolean>
  | Array<string | Record<string, boolean>>

/**
 * Legacy: MailWebclient::RegisterManageFolderButton
 * Extra per-folder control buttons in Settings → Manage Folders.
 */
export interface ManageFolderButton {
  id: string
  tooltip: (folder: MailFolder) => string
  cssClasses: (folder: MailFolder) => ManageFolderButtonCssClasses
  handler: (folder: MailFolder) => void
}

export const useManageFolderButtonsStore = defineStore('manageFolderButtons', {
  state: () => ({
    buttons: [] as ManageFolderButton[],
  }),
  actions: {
    registerButton(button: ManageFolderButton): void {
      if (this.buttons.some((entry) => entry.id === button.id)) {
        return
      }

      this.buttons = [...this.buttons, { ...button }]
    },
    unregisterButton(buttonId: string): void {
      this.buttons = this.buttons.filter((entry) => entry.id !== buttonId)
    },
  },
})
