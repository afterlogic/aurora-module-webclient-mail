export const MAIL_ROUTE_NAME = 'mail'

const DEFAULT_MAIL_HASH_MODULE_NAME = 'mail'

/** Vue Router path (leading slash, no hash). */
export function getMailPath(): string {
  return `/${DEFAULT_MAIL_HASH_MODULE_NAME}`
}

/** Legacy hash href (no slash after `#`). */
export function getMailHash(): string {
  return `#${DEFAULT_MAIL_HASH_MODULE_NAME}`
}
