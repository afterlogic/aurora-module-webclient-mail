import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { t } from '@/commons/i18n/i18n'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

export interface GenerateMessagePdfParams {
  FileName: string
  Html: string
}

export interface GenerateMessagePdfResult {
  downloadUrl: string
}

function parseGenerateMessagePdfResult(result: unknown): GenerateMessagePdfResult | null {
  if (!result || typeof result !== 'object') {
    return null
  }

  const actions = (result as Record<string, unknown>).Actions

  if (!actions || typeof actions !== 'object') {
    return null
  }

  const download = (actions as Record<string, unknown>).download

  if (!download || typeof download !== 'object') {
    return null
  }

  const url = typeof (download as Record<string, unknown>).url === 'string'
    ? (download as Record<string, unknown>).url as string
    : ''

  if (url === '') {
    return null
  }

  return { downloadUrl: resolveWebclientActionUrl(url) }
}

async function generateMessagePdf(
  params: GenerateMessagePdfParams,
): Promise<GenerateMessagePdfResult> {
  const response = await getAjax().post({
    module: 'MailSaveMessageAsPdfPlugin',
    method: 'GeneratePdfFile',
    parameters: params,
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response, t('MAILSAVEMESSAGEASPDFPLUGIN/ERROR_CREATING_PDF'))
    }

    throw new Error('GeneratePdfFile request failed')
  }

  const parsed = parseGenerateMessagePdfResult(response.Result)

  if (!parsed) {
    showErrorByCode(response, t('MAILSAVEMESSAGEASPDFPLUGIN/ERROR_CREATING_PDF'))
    throw new Error('GeneratePdfFile returned invalid result')
  }

  return parsed
}

export function useGenerateMessagePdfMutation() {
  return useMutation({
    mutationFn: (params: GenerateMessagePdfParams) => generateMessagePdf(params),
  })
}
