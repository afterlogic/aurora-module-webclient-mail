import { registerFileViewExpandProvider } from '@/commons/utils/fileViewExpandRegistry'
import type { FileViewItem } from '@/commons/types/fileViewItem'

import { expandMailEmlFile } from './queries/expandMailEmlFile.mutation'
import { isMailEmlFile } from './utils/isMailEmlFile'

export function registerMailEmlFileViewExpand(): () => void {
  return registerFileViewExpandProvider({
    id: 'mail-eml',
    matches: (file: FileViewItem) =>
      isMailEmlFile(file) && file.expandContext?.type === 'mail-eml',
    expand: (file: FileViewItem) => {
      const context = file.expandContext

      if (!context || context.type !== 'mail-eml') {
        throw new Error('Missing EML expand context')
      }

      return expandMailEmlFile(context)
    },
  })
}
