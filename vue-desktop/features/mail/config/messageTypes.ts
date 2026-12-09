export const Importance = {
  High: 1,
  Normal: 3,
  Low: 5,
} as const

export type ImportanceValue = (typeof Importance)[keyof typeof Importance]

export const SortOrder = {
  Asc: 0,
  Desc: 1,
} as const

export type SortOrderValue = (typeof SortOrder)[keyof typeof SortOrder]
