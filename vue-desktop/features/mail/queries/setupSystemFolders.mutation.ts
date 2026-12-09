import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useSetupSystemFoldersMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('SetupSystemFolders', parameters),
  })
}
