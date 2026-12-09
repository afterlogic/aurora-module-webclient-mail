import { defineStore } from 'pinia'
import { markRaw, ref, type Component } from 'vue'

import { getMailPath } from '@/features/mail/config/hashModuleNames'
import { clearComposeLoadedMessageRouteKey } from '@/features/mail-compose/utils/composeMessageLoadState'

import { useComposeLifecycleStore } from './composeLifecycle.store'

export type MessageViewerPanePlace =
  | 'BeforeMessageHeaders'
  | 'BeforeMessageBody'
  | 'AfterMessageBody'
  | 'OnMessageToolbar'

export interface MessageViewerPaneController {
  id: string
  place: MessageViewerPanePlace
  component: Component
}

export interface MessageViewerMoreMenuCommand {
  id: string
  labelKey: string
  cssClass: string
  isVisible: (viewer: unknown) => boolean
  onClick: (viewer: unknown) => void | Promise<void>
}

export const useComposePopupStore = defineStore('composePopup', () => {
  const isOpen = ref(false)
  const routePath = ref('')
  const hostRedirectPath = ref(getMailPath())
  const openGeneration = ref(0)

  const messageViewerPaneControllers = ref<MessageViewerPaneController[]>([])
  const messageViewerMoreMenuCommands = ref<MessageViewerMoreMenuCommand[]>([])

  function open(path: string, hostPath = getMailPath()): void {
    clearComposeLoadedMessageRouteKey()
    routePath.value = path
    hostRedirectPath.value = hostPath
    isOpen.value = true
    openGeneration.value += 1
  }

  function updatePath(path: string): void {
    routePath.value = path
  }

  function close(): void {
    useComposeLifecycleStore().setSkipSilentSaveOnHide(true)
    isOpen.value = false
    routePath.value = ''
    hostRedirectPath.value = getMailPath()
    clearComposeLoadedMessageRouteKey()
    openGeneration.value += 1
  }

  function registerMessageViewerPaneController(controller: MessageViewerPaneController): void {
    if (messageViewerPaneControllers.value.some((entry) => entry.id === controller.id)) {
      return
    }

    messageViewerPaneControllers.value = [
      ...messageViewerPaneControllers.value,
      {
        ...controller,
        component: markRaw(controller.component),
      },
    ]
  }

  function unregisterMessageViewerPaneController(controllerId: string): void {
    messageViewerPaneControllers.value = messageViewerPaneControllers.value.filter(
      (entry) => entry.id !== controllerId,
    )
  }

  function registerMessageViewerMoreMenuCommand(command: MessageViewerMoreMenuCommand): void {
    if (messageViewerMoreMenuCommands.value.some((entry) => entry.id === command.id)) {
      return
    }

    messageViewerMoreMenuCommands.value = [...messageViewerMoreMenuCommands.value, command]
  }

  function unregisterMessageViewerMoreMenuCommand(commandId: string): void {
    messageViewerMoreMenuCommands.value = messageViewerMoreMenuCommands.value.filter(
      (entry) => entry.id !== commandId,
    )
  }

  return {
    isOpen,
    routePath,
    hostRedirectPath,
    openGeneration,
    messageViewerPaneControllers,
    messageViewerMoreMenuCommands,
    open,
    updatePath,
    close,
    registerMessageViewerPaneController,
    unregisterMessageViewerPaneController,
    registerMessageViewerMoreMenuCommand,
    unregisterMessageViewerMoreMenuCommand,
  }
})
