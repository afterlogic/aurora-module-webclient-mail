import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useUpdateMailFiltersMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('UpdateFilters', parameters),
  })
}
