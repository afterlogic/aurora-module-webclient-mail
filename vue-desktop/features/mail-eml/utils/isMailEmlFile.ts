import type { FileViewItem } from '@/commons/types/fileViewItem'

export function isMailEmlFile(file: FileViewItem): boolean {
  return file.mimeType === 'message/rfc822' || file.extension === 'eml'
}
