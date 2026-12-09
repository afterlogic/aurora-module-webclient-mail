import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'

export interface ComposeMessageMeta {
  draftInfo: Ref<unknown[]>
  inReplyTo: Ref<string>
  references: Ref<string>
  isLoadingMessage: Ref<boolean>
}

const COMPOSE_MESSAGE_META_KEY: InjectionKey<ComposeMessageMeta> = Symbol('composeMessageMeta')

let activeComposeMessageMeta: ComposeMessageMeta | null = null

export function provideComposeMessageMeta(): ComposeMessageMeta {
  const meta: ComposeMessageMeta = {
    draftInfo: ref<unknown[]>([]),
    inReplyTo: ref(''),
    references: ref(''),
    isLoadingMessage: ref(false),
  }

  activeComposeMessageMeta = meta
  provide(COMPOSE_MESSAGE_META_KEY, meta)

  return meta
}

export function useComposeMessageMeta(): ComposeMessageMeta {
  const meta = inject(COMPOSE_MESSAGE_META_KEY, activeComposeMessageMeta)

  if (!meta) {
    throw new Error('useComposeMessageMeta must be used within ComposeView')
  }

  return meta
}
