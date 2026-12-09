import { defineStore } from 'pinia'
import type { Component } from 'vue'

export type MailFolderListControllerPlace = 'UnderNewMessageButton' | 'UnderInboxFolder'

export interface MailFolderListController {
  id: string
  place: MailFolderListControllerPlace
  component: Component
}

export const useMailFolderListControllersStore = defineStore('mailFolderListControllers', {
  state: () => ({
    controllers: [] as MailFolderListController[],
  }),
  getters: {
    underNewMessageButtonControllers(state): MailFolderListController[] {
      return state.controllers.filter(
        (controller) => controller.place === 'UnderNewMessageButton',
      )
    },
    underInboxFolderControllers(state): MailFolderListController[] {
      return state.controllers.filter((controller) => controller.place === 'UnderInboxFolder')
    },
  },
  actions: {
    registerController(controller: MailFolderListController): void {
      if (this.controllers.some((entry) => entry.id === controller.id)) {
        return
      }

      this.controllers = [...this.controllers, controller]
    },
    unregisterController(controllerId: string): void {
      this.controllers = this.controllers.filter((entry) => entry.id !== controllerId)
    },
  },
})
