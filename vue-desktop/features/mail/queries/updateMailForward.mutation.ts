import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useUpdateMailForwardMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('UpdateForward', parameters),
  })
}
