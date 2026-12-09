import { ref } from 'vue'

import { patchAppDataSection } from '@/commons/utils/storages/storages'

import type { LayoutModeValue } from '../config/layoutMode'
import type { StarredMessagesSourceValue } from '../config/starredMessagesSource'

const mailSettingsRevision = ref(0)

export function notifyMailBootstrapSettingsChanged(): void {
  mailSettingsRevision.value += 1
}

export function getMailBootstrapSettingsRevision(): typeof mailSettingsRevision {
  return mailSettingsRevision
}

export interface MailBootstrapSettingsPatch {
  mailsPerPage?: number
  starredMessagesSource?: StarredMessagesSourceValue
  allowAutosaveInDrafts?: boolean
  allowChangeInputDirection?: boolean
  showMessagesCountInFolderList?: boolean
  layoutMode?: LayoutModeValue
  layoutByDefault?: LayoutModeValue
}

export function updateMailBootstrapSettings(patch: MailBootstrapSettingsPatch): void {
  const mailPatch: Record<string, unknown> = {}
  const mailWebclientPatch: Record<string, unknown> = {}

  if (patch.allowAutosaveInDrafts !== undefined) {
    mailPatch.AllowAutosaveInDrafts = patch.allowAutosaveInDrafts
  }

  if (patch.mailsPerPage !== undefined) {
    mailWebclientPatch.MailsPerPage = patch.mailsPerPage
  }

  if (patch.starredMessagesSource !== undefined) {
    mailWebclientPatch.StarredMessagesSource = patch.starredMessagesSource
  }

  if (patch.allowChangeInputDirection !== undefined) {
    mailWebclientPatch.AllowChangeInputDirection = patch.allowChangeInputDirection
  }

  if (patch.showMessagesCountInFolderList !== undefined) {
    mailWebclientPatch.ShowMessagesCountInFolderList = patch.showMessagesCountInFolderList
  }

  if (patch.layoutMode !== undefined) {
    mailWebclientPatch.LayoutMode = patch.layoutMode
  }

  if (patch.layoutByDefault !== undefined) {
    mailWebclientPatch.LayoutByDefault = patch.layoutByDefault
  }

  if (Object.keys(mailPatch).length > 0) {
    patchAppDataSection('Mail', mailPatch)
  }

  if (Object.keys(mailWebclientPatch).length > 0) {
    patchAppDataSection('MailWebclient', mailWebclientPatch)
  }

  notifyMailBootstrapSettingsChanged()
}
