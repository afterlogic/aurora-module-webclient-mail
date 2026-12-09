export const COMPOSE_IMPORTANCE = {
  Low: 5,
  Normal: 3,
  High: 1,
} as const

export type ComposeImportance =
  (typeof COMPOSE_IMPORTANCE)[keyof typeof COMPOSE_IMPORTANCE]
