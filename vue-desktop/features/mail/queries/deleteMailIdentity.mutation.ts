import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useDeleteIdentityMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('DeleteIdentity', parameters),
  })
}
