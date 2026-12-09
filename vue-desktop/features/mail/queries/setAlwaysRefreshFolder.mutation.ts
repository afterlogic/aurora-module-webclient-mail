import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useSetAlwaysRefreshFolderMutation() {
  return useMutation({
    mutationFn: (parameters: { AccountID: number; FolderFullName: string; AlwaysRefresh: boolean }) => postMailMethod('SetAlwaysRefreshFolder', parameters),
  })
}
