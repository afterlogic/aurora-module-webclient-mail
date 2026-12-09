import type { MailAddress } from '@/features/mail/utils/mailMessage'

import type { ComposeSenderOption } from '../types/sender'

export function getFirstSenderByRecipients(
  recipients: MailAddress[],
  senderOptions: ComposeSenderOption[],
): ComposeSenderOption | null {
  let foundSender: ComposeSenderOption | null = null

  for (const recipient of recipients) {
    if (foundSender) {
      break
    }

    const matchingSenders = senderOptions.filter((sender) => sender.email === recipient.email)

    switch (matchingSenders.length) {
      case 0:
        break
      case 1:
        foundSender = matchingSenders[0] ?? null
        break
      default: {
        const exactNameMatch = matchingSenders.find(
          (sender) => sender.friendlyName === recipient.displayName,
        )

        if (exactNameMatch) {
          foundSender = exactNameMatch
          break
        }

        const defaultSender = matchingSenders.find((sender) => sender.isDefault)

        foundSender = defaultSender ?? matchingSenders[0] ?? null
        break
      }
    }
  }

  if (!foundSender) {
    foundSender = senderOptions.find((sender) => sender.isDefault) ?? null
  }

  return foundSender
}
