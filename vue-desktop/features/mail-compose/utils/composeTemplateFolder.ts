import type { MailModuleSettings } from '@/commons/store'
import { flattenMailFolders, parseMailFoldersResponse } from '@/features/mail/utils/parseMailFolders'

export function findComposeTemplateFolderFullName(
  accountId: number | null,
  allowTemplateFolders: boolean,
  foldersData: unknown,
  moduleSettings: MailModuleSettings,
): string {
  if (!allowTemplateFolders || accountId == null || foldersData == null) {
    return ''
  }

  const tree = parseMailFoldersResponse(accountId, foldersData, moduleSettings)
  const templateFolder = flattenMailFolders(tree.collection).find((folder) => folder.isTemplateStorage)

  return templateFolder?.fullName ?? ''
}
