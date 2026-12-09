import { getContactsPath } from '@/features/contacts/config/hashModuleNames'
import { getMailPath } from '@/features/mail/config/hashModuleNames'

export function isContactsHostPath(path: string): boolean {
  const contactsPath = getContactsPath()

  return path === contactsPath || path.startsWith(`${contactsPath}/`)
}

export function isMailHostPath(path: string): boolean {
  const mailPath = getMailPath()

  return path === mailPath || path.startsWith(`${mailPath}/`)
}

export function resolveComposeHostPath(currentPath: string): string {
  if (isContactsHostPath(currentPath)) {
    return getContactsPath()
  }

  return getMailPath()
}
