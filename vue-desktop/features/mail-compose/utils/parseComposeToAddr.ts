import type { ComposeToAddr } from '../types/compose'

/**
 * Port of legacy LinksUtils.parseToAddr from modules/MailWebclient/js/utils/Links.js
 */
export function parseComposeToAddr(rawToAddr: string): ComposeToAddr {
  const hasMailto = rawToAddr.includes('mailto:')
  let to = rawToAddr
  let subject = ''
  let cc = ''
  let bcc = ''
  let body = ''

  if (hasMailto) {
    const mailtoParts = rawToAddr.replace(/^mailto:/, '').split('?')
    to = mailtoParts[0] ?? ''

    if (mailtoParts.length === 2) {
      const messageParts = mailtoParts[1]?.split('&') ?? []

      for (const part of messageParts) {
        const keyValue = part.split('=')

        if (keyValue.length !== 2) {
          continue
        }

        const key = keyValue[0]?.toLowerCase() ?? ''
        const value = decodeURIComponent(keyValue[1] ?? '')

        switch (key) {
          case 'subject':
            subject = value
            break
          case 'cc':
            cc = value
            break
          case 'bcc':
            bcc = value
            break
          case 'body':
            body = value
            break
          default:
            break
        }
      }
    }
  }

  return {
    to,
    hasMailto,
    subject,
    cc,
    bcc,
    body,
  }
}
