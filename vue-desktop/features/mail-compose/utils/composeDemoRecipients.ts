import { getArrayRecipients } from '@/commons/utils/addressUtils'

const EMAIL_DOMAIN_REGEX = /^.+@(localhost|.+?\..+)$/i

export function getEmailDomain(email: string): string {
  const normalizedEmail = email.trim().toLowerCase()
  const match = normalizedEmail.match(EMAIL_DOMAIN_REGEX)

  return match?.[1] ?? ''
}

export function getDemoDomainFromLogin(demoLogin: string): string {
  return getEmailDomain(demoLogin)
}

export function isDemoRecipientEmail(email: string, demoDomain: string): boolean {
  const normalizedDemoDomain = demoDomain.trim().toLowerCase()

  if (normalizedDemoDomain === '') {
    return false
  }

  return getEmailDomain(email) === normalizedDemoDomain
}

export function getNonDemoRecipientEmails(
  recipientFields: string[],
  demoDomain: string,
): string[] {
  const normalizedDemoDomain = demoDomain.trim().toLowerCase()

  if (normalizedDemoDomain === '') {
    return []
  }

  const nonDemoEmails: string[] = []

  for (const field of recipientFields) {
    for (const recipient of getArrayRecipients(field, true)) {
      const email = recipient.email.trim()

      if (email === '' || isDemoRecipientEmail(email, normalizedDemoDomain)) {
        continue
      }

      if (!nonDemoEmails.includes(email)) {
        nonDemoEmails.push(email)
      }
    }
  }

  return nonDemoEmails
}
