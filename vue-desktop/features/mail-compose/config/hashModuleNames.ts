export const MAIL_COMPOSE_ROUTE_NAME = 'mail-compose'

const DEFAULT_MAIL_COMPOSE_HASH_MODULE_NAME = 'mail-compose'

/** Vue Router path (leading slash, no hash). */
export function getMailComposePath(): string {
  return `/${DEFAULT_MAIL_COMPOSE_HASH_MODULE_NAME}`
}

/** Legacy hash href (no slash after `#`). */
export function getMailComposeHash(): string {
  return `#${DEFAULT_MAIL_COMPOSE_HASH_MODULE_NAME}`
}
