import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useSetTemplateFolderTypeMutation() {
  return useMutation({
    mutationFn: (parameters: { AccountID: number; FolderFullName: string; SetTemplate: boolean }) => postMailMethod('SetTemplateFolderType', parameters),
  })
}
