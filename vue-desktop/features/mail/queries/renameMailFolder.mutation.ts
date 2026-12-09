import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useRenameFolderMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('RenameFolder', parameters),
  })
}
