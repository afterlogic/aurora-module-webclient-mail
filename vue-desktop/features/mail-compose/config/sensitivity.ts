/** Matches MailSo\Mime\Enumerations\Sensitivity and legacy Enums.Sensitivity */
export const COMPOSE_SENSITIVITY = {
  Nothing: 0,
  Confidential: 1,
  Private: 2,
  Personal: 3,
} as const

export type ComposeSensitivity =
  (typeof COMPOSE_SENSITIVITY)[keyof typeof COMPOSE_SENSITIVITY]

const VALID_SENSITIVITY = new Set<number>(Object.values(COMPOSE_SENSITIVITY))

export function normalizeSensitivity(value: unknown): ComposeSensitivity {
  const parsed = typeof value === 'number' ? value : Number(value)

  if (VALID_SENSITIVITY.has(parsed)) {
    return parsed as ComposeSensitivity
  }

  return COMPOSE_SENSITIVITY.Nothing
}
