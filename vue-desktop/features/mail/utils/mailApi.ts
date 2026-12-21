import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export const CANNOT_GET_MESSAGE_ERROR_CODE = 4006

export class MailApiError extends Error {
  constructor(readonly errorCode?: number) {
    super('Mail API request failed')
  }
}

export function isCannotGetMessageError(error: unknown): boolean {
  return error instanceof MailApiError && error.errorCode === CANNOT_GET_MESSAGE_ERROR_CODE
}

export async function postMailMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await getAjax().post({
    module: 'Mail',
    method,
    parameters,
    signal,
  })

  if (isFailedApiResult(response.Result)) {
    const viewerHandlesError = method === 'GetMessage' && response.ErrorCode === CANNOT_GET_MESSAGE_ERROR_CODE
    if (!viewerHandlesError && shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new MailApiError(response.ErrorCode)
  }

  return response.Result
}
