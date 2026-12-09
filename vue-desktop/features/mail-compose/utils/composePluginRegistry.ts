export interface ComposeAfterPopulatingMessageParams {
  isDraft: boolean
  isPlain: boolean
  rawText: string
  sensitivity: number
}

import type { Component } from 'vue'

export interface ComposeToolbarController {
  id: string
  isSendButton?: boolean
  doAfterPopulatingMessage?: (params: ComposeAfterPopulatingMessageParams) => void
  doAfterApplyingMainTabParameters?: (params: Record<string, unknown>) => void
  doAfterPreparingMainTabParameters?: (params: Record<string, unknown>) => void
  doBeforeSave?: (continueSaving: () => void) => boolean
  doBeforeSend?: () => boolean | Promise<boolean>
}

export interface ComposeSendDropdownController {
  id: string
  labelKey: string
  isVisible: () => boolean
  isEnabled: () => boolean
  onClick: () => void | Promise<void>
}

export interface ComposeMessageRowController {
  id: string
  component?: Component
}

export interface ComposeUploadAttachmentsController {
  id: string
  component?: Component
}

const toolbarControllers: ComposeToolbarController[] = []
const sendDropdownControllers: ComposeSendDropdownController[] = []
const messageRowControllers: ComposeMessageRowController[] = []
const uploadAttachmentsControllers: ComposeUploadAttachmentsController[] = []

export function registerComposeToolbarController(controller: ComposeToolbarController): void {
  const index = toolbarControllers.findIndex((entry) => entry.id === controller.id)

  if (index >= 0) {
    toolbarControllers[index] = controller
    return
  }

  toolbarControllers.push(controller)
}

export function registerComposeMessageRowController(controller: ComposeMessageRowController): void {
  const index = messageRowControllers.findIndex((entry) => entry.id === controller.id)

  if (index >= 0) {
    messageRowControllers[index] = controller
    return
  }

  messageRowControllers.push(controller)
}

export function registerComposeUploadAttachmentsController(
  controller: ComposeUploadAttachmentsController,
): void {
  const index = uploadAttachmentsControllers.findIndex((entry) => entry.id === controller.id)

  if (index >= 0) {
    uploadAttachmentsControllers[index] = controller
    return
  }

  uploadAttachmentsControllers.push(controller)
}

export function registerComposeSendDropdownController(
  controller: ComposeSendDropdownController,
): void {
  const index = sendDropdownControllers.findIndex((entry) => entry.id === controller.id)

  if (index >= 0) {
    sendDropdownControllers[index] = controller
    return
  }

  sendDropdownControllers.push(controller)
}

export function getComposeToolbarControllers(): readonly ComposeToolbarController[] {
  return toolbarControllers
}

export function getComposeSendDropdownControllers(): readonly ComposeSendDropdownController[] {
  return sendDropdownControllers
}

export function getComposeMessageRowControllers(): readonly ComposeMessageRowController[] {
  return messageRowControllers
}

export function getComposeUploadAttachmentsControllers(): readonly ComposeUploadAttachmentsController[] {
  return uploadAttachmentsControllers
}

export function notifyComposeAfterPopulatingMessage(
  params: ComposeAfterPopulatingMessageParams,
): void {
  for (const controller of toolbarControllers) {
    controller.doAfterPopulatingMessage?.(params)
  }
}

export function applyComposeMainTabParameters(params: Record<string, unknown>): void {
  for (const controller of toolbarControllers) {
    controller.doAfterApplyingMainTabParameters?.(params)
  }
}

export function prepareComposeMainTabParameters(params: Record<string, unknown>): void {
  for (const controller of toolbarControllers) {
    controller.doAfterPreparingMainTabParameters?.(params)
  }
}

export async function runComposeBeforeSaveHooks(
  continueSaving: () => void,
): Promise<boolean> {
  for (const controller of toolbarControllers) {
    if (controller.doBeforeSave?.(continueSaving)) {
      return true
    }
  }

  return false
}

export async function runComposeBeforeSendHooks(): Promise<boolean> {
  for (const controller of toolbarControllers) {
    const result = await controller.doBeforeSend?.()

    if (result === true) {
      return true
    }
  }

  return false
}
