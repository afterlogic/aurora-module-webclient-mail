export const Importance = {
  High: 1,
  Normal: 3,
  Low: 5,
} as const

export type ImportanceValue = (typeof Importance)[keyof typeof Importance]

export { SortOrder, type SortOrderValue } from '@/commons/config/mailSortOrder'
