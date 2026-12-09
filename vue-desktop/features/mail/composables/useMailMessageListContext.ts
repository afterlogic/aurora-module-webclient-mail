import { inject, provide, type InjectionKey } from 'vue'

import type { useMailMessages } from './useMailMessages'

export type MailMessageListContext = ReturnType<typeof useMailMessages>

const mailMessageListKey: InjectionKey<MailMessageListContext> = Symbol('mailMessageList')

export { mailMessageListKey }

export function provideMailMessageList(context: MailMessageListContext): void {
  provide(mailMessageListKey, context)
}

export function useMailMessageListContext(): MailMessageListContext {
  const context = inject(mailMessageListKey)

  if (!context) {
    throw new Error('useMailMessageListContext must be used within a provider')
  }

  return context
}
