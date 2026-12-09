import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useUpdateFoldersOrderMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('UpdateFoldersOrder', parameters),
  })
}
