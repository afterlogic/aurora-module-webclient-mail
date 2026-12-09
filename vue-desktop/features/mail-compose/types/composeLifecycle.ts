export const AnotherMessageComposedAnswer = {
  Discard: 'discard',
  SaveAsDraft: 'saveAsDraft',
  Cancel: 'cancel',
} as const

export type AnotherMessageComposedAnswerValue =
  (typeof AnotherMessageComposedAnswer)[keyof typeof AnotherMessageComposedAnswer]

export interface ComposeCommittedSnapshot {
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  selectedImportance: number
  selectedSensitivity: number
  sendReadingConfirmation: boolean
  attachmentsFingerprint: string
}
