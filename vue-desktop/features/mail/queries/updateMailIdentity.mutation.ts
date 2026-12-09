import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useUpdateIdentityMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('UpdateIdentity', parameters),
  })
}
