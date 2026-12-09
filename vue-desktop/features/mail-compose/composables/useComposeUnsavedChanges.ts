import { computed, ref } from 'vue'

import type { ComposeFormState } from './useComposeForm'
import type { ComposeAttachment } from '../types/compose'
import type { ComposeCommittedSnapshot } from '../types/composeLifecycle'
import { getComposeAttachmentsFingerprint } from '../utils/composeAttachmentsFingerprint'

export interface ComposeUnsavedChangesOptions {
  getState: () => ComposeFormState
  getAttachments: () => ComposeAttachment[]
  getBodyHtml: () => string
  isEnableSaving: () => boolean
}

function createSnapshot(
  state: ComposeFormState,
  attachments: ComposeAttachment[],
  bodyHtml: string,
): ComposeCommittedSnapshot {
  return {
    to: state.to,
    cc: state.cc,
    bcc: state.bcc,
    subject: state.subject,
    body: bodyHtml,
    selectedImportance: state.selectedImportance,
    selectedSensitivity: state.selectedSensitivity,
    sendReadingConfirmation: state.sendReadingConfirmation,
    attachmentsFingerprint: getComposeAttachmentsFingerprint(attachments),
  }
}

function snapshotsEqual(
  current: ComposeCommittedSnapshot,
  committed: ComposeCommittedSnapshot,
): boolean {
  return (
    current.to === committed.to &&
    current.cc === committed.cc &&
    current.bcc === committed.bcc &&
    current.subject === committed.subject &&
    current.body === committed.body &&
    current.selectedImportance === committed.selectedImportance &&
    current.selectedSensitivity === committed.selectedSensitivity &&
    current.sendReadingConfirmation === committed.sendReadingConfirmation &&
    current.attachmentsFingerprint === committed.attachmentsFingerprint
  )
}

export function useComposeUnsavedChanges(options: ComposeUnsavedChangesOptions) {
  const ignoreHasUnsavedChanges = ref(false)
  const committedSnapshot = ref<ComposeCommittedSnapshot | null>(null)

  const currentSnapshot = computed(() =>
    createSnapshot(
      options.getState(),
      options.getAttachments(),
      options.getBodyHtml(),
    ),
  )

  function isChanged(): boolean {
    if (committedSnapshot.value == null) {
      return false
    }

    return !snapshotsEqual(currentSnapshot.value, committedSnapshot.value)
  }

  function hasUnsavedChanges(): boolean {
    return !ignoreHasUnsavedChanges.value && isChanged() && options.isEnableSaving()
  }

  function commit(): void {
    committedSnapshot.value = { ...currentSnapshot.value }
    ignoreHasUnsavedChanges.value = false
  }

  function setIgnoreHasUnsavedChanges(value: boolean): void {
    ignoreHasUnsavedChanges.value = value
  }

  return {
    ignoreHasUnsavedChanges,
    isChanged,
    hasUnsavedChanges,
    commit,
    setIgnoreHasUnsavedChanges,
  }
}
