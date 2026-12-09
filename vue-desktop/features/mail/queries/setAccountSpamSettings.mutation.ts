import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useSetAccountSpamSettingsMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('SetAccountSpamSettings', parameters),
  })
}
