import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useCreateFolderMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('CreateFolder', parameters),
  })
}
