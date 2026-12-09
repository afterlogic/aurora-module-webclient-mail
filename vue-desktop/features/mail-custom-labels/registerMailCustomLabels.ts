import type { MailMessage } from '@/features/mail/utils/mailMessage'
import {
  registerMailMessageListItemParsedHook,
  type MailMessageListItemParsedHook,
} from '@/features/mail/utils/mailMessageListItemHooks'
import type { RawMessageListItem } from '@/features/mail/utils/parseMailMessages'

import { useMailCustomLabelsStore } from './stores/mailCustomLabels.store'
import { parseMailCustomLabelsFromCustom } from './utils/parseMailCustomLabels'

let mailCustomLabelsRegistered = false

const syncCustomLabelsFromApiHook: MailMessageListItemParsedHook = (
  message: MailMessage,
  raw: RawMessageListItem,
) => {
  const labels = parseMailCustomLabelsFromCustom(raw.Custom)

  if (labels === null) {
    return
  }

  useMailCustomLabelsStore().replaceCustomLabels(message.longUid, labels)
}

export function registerMailCustomLabels(): void {
  if (mailCustomLabelsRegistered) {
    return
  }

  mailCustomLabelsRegistered = true
  registerMailMessageListItemParsedHook(syncCustomLabelsFromApiHook)
}

export { registerMailMessageListItemParsedHook } from '@/features/mail/utils/mailMessageListItemHooks'
export { useMailCustomLabels } from './composables/useMailCustomLabels'
export {
  useMailCustomLabelsForMessage,
  useMailCustomLabelsStore,
} from './stores/mailCustomLabels.store'
export type { MailCustomLabel, MailCustomLabelInput } from './types/mailCustomLabel'
