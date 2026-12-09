export const StarredMessagesSource = {
  InboxOnly: 'inbox_only',
  AllFolders: 'all_folders',
} as const

export type StarredMessagesSourceValue =
  (typeof StarredMessagesSource)[keyof typeof StarredMessagesSource]

const STARRED_MESSAGES_SOURCE_VALUES = new Set<string>(Object.values(StarredMessagesSource))

export function parseStarredMessagesSource(
  value: unknown,
  defaultValue: StarredMessagesSourceValue,
): StarredMessagesSourceValue {
  if (typeof value === 'string' && STARRED_MESSAGES_SOURCE_VALUES.has(value)) {
    return value as StarredMessagesSourceValue
  }

  return defaultValue
}
