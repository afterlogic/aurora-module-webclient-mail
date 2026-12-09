import type { Component } from 'vue'

import {
  useComposePopupStore,
  type MessageViewerMoreMenuCommand,
  type MessageViewerPanePlace,
} from '@/features/mail-compose/stores/composePopup.store'

import type { MailMessageViewerContext } from './composables/useMailMessageViewerContext'

export type { MessageViewerPanePlace } from '@/features/mail-compose/stores/composePopup.store'

export interface MessageViewerMoreMenuCommandRegistration {
  id: string
  labelKey: string
  cssClass: string
  isVisible: (viewer: MailMessageViewerContext) => boolean
  onClick: (viewer: MailMessageViewerContext) => void | Promise<void>
}

export function registerMessageViewerPaneController(
  id: string,
  place: MessageViewerPanePlace,
  component: Component,
): void {
  useComposePopupStore().registerMessageViewerPaneController({
    id,
    place,
    component,
  })
}

export function unregisterMessageViewerPaneController(controllerId: string): void {
  useComposePopupStore().unregisterMessageViewerPaneController(controllerId)
}

export function registerMessageViewerMoreMenuCommand(
  command: MessageViewerMoreMenuCommandRegistration,
): void {
  const storeCommand: MessageViewerMoreMenuCommand = {
    id: command.id,
    labelKey: command.labelKey,
    cssClass: command.cssClass,
    isVisible: (viewer) => command.isVisible(viewer as MailMessageViewerContext),
    onClick: (viewer) => command.onClick(viewer as MailMessageViewerContext),
  }

  useComposePopupStore().registerMessageViewerMoreMenuCommand(storeCommand)
}

export function unregisterMessageViewerMoreMenuCommand(commandId: string): void {
  useComposePopupStore().unregisterMessageViewerMoreMenuCommand(commandId)
}
