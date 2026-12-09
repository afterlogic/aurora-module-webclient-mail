import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

async function postMailMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
): Promise<unknown> {
  const response = await getAjax().post({
    module: 'Mail',
    method,
    parameters,
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new Error('Mail API request failed')
  }

  return response.Result
}

export function useSetEmailSafetyMutation() {
  return useMutation({
    mutationFn: (params: { AccountID: number, Email: string }) =>
      postMailMethod('SetEmailSafety', params),
  })
}

export function useSendReadReceiptMutation() {
  return useMutation({
    mutationFn: (params: {
      AccountID: number
      To: string
      Subject: string
      Text: string
      ConfirmFolder: string
      ConfirmUid: string
    }) => postMailMethod('SendMessage', params),
  })
}

export function useAddEmailToBlockListMutation() {
  return useMutation({
    mutationFn: (params: { AccountID: number, Email: string }) =>
      postMailMethod('AddEmailToBlockList', params),
  })
}

export function useAddEmailToAllowListMutation() {
  return useMutation({
    mutationFn: (params: { AccountID: number, Email: string }) =>
      postMailMethod('AddEmailToAllowList', params),
  })
}

export function useUnsubscribeMutation() {
  return useMutation({
    mutationFn: (params: { AccountID: number, Folder: string, Uid: string }) =>
      postMailMethod('Unsubscribe', params),
  })
}

export function useSendUnsubscribeMessageMutation() {
  return useMutation({
    mutationFn: (params: {
      AccountID: number
      To: string
      Cc?: string
      Bcc?: string
      Subject?: string
      Text?: string
    }) => postMailMethod('SendMessage', params),
  })
}
