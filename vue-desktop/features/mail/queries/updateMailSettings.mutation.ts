import { useMutation } from '@tanstack/vue-query'

import type { LayoutModeValue } from '../config/layoutMode'
import type { StarredMessagesSourceValue } from '../config/starredMessagesSource'
import { postMailMethod } from '../utils/mailApi'

export interface UpdateMailSettingsParameters extends Record<string, unknown> {
  MailsPerPage: number
  StarredMessagesSource: StarredMessagesSourceValue
  AllowAutosaveInDrafts: boolean
  AllowChangeInputDirection: boolean
  ShowMessagesCountInFolderList: boolean
  LayoutMode: LayoutModeValue
  LayoutByDefault: LayoutModeValue
}

export function useUpdateMailSettingsMutation() {
  return useMutation({
    mutationFn: (parameters: UpdateMailSettingsParameters) => postMailMethod('UpdateSettings', parameters),
  })
}
