import { useMutation } from '@tanstack/vue-query'

import { postCpanelIntegratorMethod } from '../utils/mailAccountsApi'

export function useUpdateAliasSignatureMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCpanelIntegratorMethod('UpdateSignature', parameters),
  })
}
