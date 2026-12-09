import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useCreateIdentityMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('CreateIdentity', parameters),
  })
}
