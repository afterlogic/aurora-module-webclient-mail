import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

export interface GetComposeMessageParams {
  AccountID: number
  Folder: string
  Uid: string
  MessageBodyTruncationThreshold?: number
}

export function useGetComposeMessageQuery(params: Ref<GetComposeMessageParams | null>) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetMessage', params.value]),
    enabled: computed(() => {
      const value = params.value

      return value != null && value.Folder !== '' && value.Uid !== ''
    }),
  })
}
