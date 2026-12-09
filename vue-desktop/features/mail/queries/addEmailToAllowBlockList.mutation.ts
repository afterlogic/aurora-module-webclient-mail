import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useAddEmailToAllowListMutation() {
  return useMutation({
    mutationFn: (params: { AccountID: number; Email: string }) =>
      postMailMethod('AddEmailToAllowList', params),
  })
}

export function useAddEmailToBlockListMutation() {
  return useMutation({
    mutationFn: (params: { AccountID: number; Email: string }) =>
      postMailMethod('AddEmailToBlockList', params),
  })
}
