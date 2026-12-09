import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

export function resolveComposeAttachmentViewUrl(viewPath: string): string {
  return resolveWebclientActionUrl(viewPath)
}
