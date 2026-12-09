import { inject, provide, type InjectionKey } from 'vue'

import type { useMailMessageViewer } from './useMailMessageViewer'

export type MailMessageViewerContext = ReturnType<typeof useMailMessageViewer>

const mailMessageViewerKey: InjectionKey<MailMessageViewerContext> = Symbol('mailMessageViewer')

export { mailMessageViewerKey }

export function provideMailMessageViewer(context: MailMessageViewerContext): void {
  provide(mailMessageViewerKey, context)
}

export function useMailMessageViewerContext(): MailMessageViewerContext {
  const context = inject(mailMessageViewerKey)

  if (!context) {
    throw new Error('useMailMessageViewerContext must be used within MailMessagePane')
  }

  return context
}
