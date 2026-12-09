import { getArrayRecipients } from '@/commons/utils/addressUtils'

import type { ComposeRecipient } from '../types/recipient'

export function serializeRecipients(recipients: ComposeRecipient[]): string {
  return recipients.map((recipient) => recipient.fullEmail).join(', ')
}

export function parseRecipientsString(value: string): ComposeRecipient[] {
  if (value.trim() === '') {
    return []
  }

  return getArrayRecipients(value, false)
}
