import { inject, provide, type InjectionKey } from 'vue'

export interface MailViewerLayoutContext {
  onHeaderDblClick?: (event: MouseEvent) => void
}

const mailViewerLayoutKey: InjectionKey<MailViewerLayoutContext> = Symbol('mailViewerLayout')

export function provideMailViewerLayout(context: MailViewerLayoutContext): void {
  provide(mailViewerLayoutKey, context)
}

export function useMailViewerLayout(): MailViewerLayoutContext {
  return inject(mailViewerLayoutKey, {})
}
