/** Legacy default from modules/MailWebclient/js/Settings.js */
export const DEFAULT_COMPOSE_TOOLBAR_ORDER = [
  'back',
  'send',
  'save',
  'importance',
  'MailSensitivity',
  'confirmation',
  'OpenPgp',
] as const

export type ComposeToolbarItemId =
  | 'back'
  | 'send'
  | 'save'
  | 'save-template'
  | 'importance'
  | 'MailSensitivity'
  | 'confirmation'
  | 'OpenPgp'

export function getComposeToolbarItemOrder(
  itemId: string,
  toolbarOrder: readonly string[],
): number {
  const index = toolbarOrder.indexOf(itemId)

  return index !== -1 ? index : toolbarOrder.length
}

export function sortComposeToolbarItemIds<T extends { id: string }>(
  items: T[],
  toolbarOrder: readonly string[],
): T[] {
  return [...items].sort(
    (left, right) =>
      getComposeToolbarItemOrder(left.id, toolbarOrder) -
      getComposeToolbarItemOrder(right.id, toolbarOrder),
  )
}
