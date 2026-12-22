import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { postMailMethod } from '../utils/mailApi'

export interface GetMailMessageParams {
  AccountID: number
  Folder: string
  Uid: string
  MessageBodyTruncationThreshold: number
}

export function getMailMessageQueryKey(params: GetMailMessageParams | null) {
  return ['Mail', 'GetMessage', params] as const
}

export function useGetMailMessageQuery(params: Ref<GetMailMessageParams | null>) {
  return useQuery({
    queryKey: computed(() => getMailMessageQueryKey(params.value)),
    enabled: computed(() => {
      const value = params.value

      return value != null && value.Folder !== '' && value.Uid !== ''
    }),
    retry: false,
    queryFn: async ({ queryKey, signal }) => {
      const queryParams = queryKey[2] as GetMailMessageParams

      return postMailMethod(
        'GetMessage',
        queryParams as unknown as Record<string, unknown>,
        signal,
      )
    },
  })
}
