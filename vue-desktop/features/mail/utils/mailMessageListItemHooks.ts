import type { MailMessage } from './mailMessage'
import type { RawMessageListItem } from './parseMailMessages'

export type MailMessageListItemParsedHook = (
  message: MailMessage,
  raw: RawMessageListItem,
) => void

const parsedHooks: MailMessageListItemParsedHook[] = []

export function registerMailMessageListItemParsedHook(
  hook: MailMessageListItemParsedHook,
): void {
  if (parsedHooks.includes(hook)) {
    return
  }

  parsedHooks.push(hook)
}

export function unregisterMailMessageListItemParsedHook(
  hook: MailMessageListItemParsedHook,
): void {
  const index = parsedHooks.indexOf(hook)

  if (index >= 0) {
    parsedHooks.splice(index, 1)
  }
}

export function runMailMessageListItemParsedHooks(
  message: MailMessage,
  raw: RawMessageListItem,
): void {
  for (const hook of parsedHooks) {
    hook(message, raw)
  }
}
