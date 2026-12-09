import type { MailCustomLabel } from '../types/mailCustomLabel'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseMailCustomLabel(value: unknown): MailCustomLabel | null {
  if (!isRecord(value)) {
    return null
  }

  const id = typeof value.id === 'string'
    ? value.id
    : typeof value.Id === 'string'
      ? value.Id
      : ''
  const text = typeof value.text === 'string'
    ? value.text
    : typeof value.Text === 'string'
      ? value.Text
      : ''
  const cssClass = typeof value.cssClass === 'string'
    ? value.cssClass
    : typeof value.CssClass === 'string'
      ? value.CssClass
      : ''

  if (id.trim() === '' || text.trim() === '') {
    return null
  }

  return {
    id,
    text,
    cssClass,
  }
}

/**
 * Reads CustomLabels from a message Custom payload.
 * Returns null when the key is absent so callers can distinguish "no API data"
 * from an explicit empty list.
 */
export function parseMailCustomLabelsFromCustom(
  custom: unknown,
): MailCustomLabel[] | null {
  if (!isRecord(custom)) {
    return null
  }

  if (!('CustomLabels' in custom)) {
    return null
  }

  const rawLabels = custom.CustomLabels

  if (!Array.isArray(rawLabels)) {
    return []
  }

  return rawLabels
    .map((entry) => parseMailCustomLabel(entry))
    .filter((entry): entry is MailCustomLabel => entry !== null)
}
