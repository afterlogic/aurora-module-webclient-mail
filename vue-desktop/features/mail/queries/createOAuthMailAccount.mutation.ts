import { useMutation } from '@tanstack/vue-query'

import { postOAuthIntegratorMethod } from '../utils/mailAccountsApi'

export function useCreateOAuthMailAccountMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postOAuthIntegratorMethod('CreateMailAccount', parameters),
  })
}
