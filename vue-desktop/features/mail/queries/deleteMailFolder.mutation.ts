import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useDeleteFolderMutation() {
  return useMutation({
    mutationFn: (parameters: { AccountID: number; Folder: string }) => postMailMethod('DeleteFolder', parameters),
  })
}
