import type { MailAddress } from './mailMessage'

interface RawAddressCollection {
  '@Collection'?: Array<Record<string, unknown>>
}

export function parseAddressCollection(raw: unknown): MailAddress[] {
  if (!raw || typeof raw !== 'object') {
    return []
  }

  const collection = (raw as RawAddressCollection)['@Collection']

  if (!Array.isArray(collection)) {
    return []
  }

  return collection
    .map((entry) => {
      const displayName = typeof entry.DisplayName === 'string' ? entry.DisplayName : ''
      const email = typeof entry.Email === 'string' ? entry.Email : ''

      if (email === '') {
        return null
      }

      return { displayName, email }
    })
    .filter((address): address is MailAddress => address != null)
}

export function formatAddressDisplay(
  addresses: MailAddress[],
  meReplacement: string | null,
  accountEmail: string,
): string {
  return addresses
    .map((address) => {
      if (meReplacement && address.email === accountEmail) {
        return meReplacement
      }

      if (address.displayName !== '') {
        return address.displayName
      }

      return address.email
    })
    .join(', ')
}

export function formatMailAddress(friendlyName: string, email: string): string {
  if (friendlyName !== '') {
    return `${friendlyName} <${email}>`
  }

  return email
}
