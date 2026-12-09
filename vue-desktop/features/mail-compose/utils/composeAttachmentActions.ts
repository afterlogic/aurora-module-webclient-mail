import { resolveComposeAttachmentViewUrl } from './composeAttachmentViewUrl'

interface ComposeAttachmentActionUrls {
  viewUrl: string
  downloadUrl: string
}

function readActionUrl(actions: unknown, actionName: string): string {
  if (!actions || typeof actions !== 'object') {
    return ''
  }

  const action = (actions as Record<string, unknown>)[actionName]

  if (!action || typeof action !== 'object') {
    return ''
  }

  const url = (action as Record<string, unknown>).url

  return typeof url === 'string' ? url : ''
}

export function parseComposeAttachmentActions(raw: unknown): ComposeAttachmentActionUrls {
  if (!raw || typeof raw !== 'object') {
    return { viewUrl: '', downloadUrl: '' }
  }

  const actions = (raw as Record<string, unknown>).Actions
  const viewPath = readActionUrl(actions, 'view')
  const downloadPath = readActionUrl(actions, 'download')

  return {
    viewUrl: viewPath !== '' ? resolveComposeAttachmentViewUrl(viewPath) : '',
    downloadUrl: downloadPath !== '' ? resolveComposeAttachmentViewUrl(downloadPath) : '',
  }
}
