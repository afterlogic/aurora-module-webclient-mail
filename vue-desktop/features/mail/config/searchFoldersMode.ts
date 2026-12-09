export const SearchFoldersMode = {
  Current: '',
  Sub: 'sub',
  All: 'all',
} as const

export type SearchFoldersModeValue = (typeof SearchFoldersMode)[keyof typeof SearchFoldersMode]
