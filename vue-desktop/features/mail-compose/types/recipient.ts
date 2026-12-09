import type { EmailParts } from '@/commons/utils/addressUtils'

export interface ComposeRecipientPgpInfo {
  hasKey?: boolean
  encryptMessage?: boolean
  signMessage?: boolean
  contactUuid?: string
}

export type ComposeRecipient = EmailParts & ComposeRecipientPgpInfo
