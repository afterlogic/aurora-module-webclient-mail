import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useSubscribeFolderMutation() {
  return useMutation({
    mutationFn: (parameters: { AccountID: number; Folder: string; SetAction: boolean }) => postMailMethod('SubscribeFolder', parameters),
  })
}
