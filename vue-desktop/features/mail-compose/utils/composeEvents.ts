export interface ComposeMessageLoadedParams {
  accountId: number
  folderFullName: string
  messageUid: string
  saveDraft: () => Promise<void>
}

type ComposeMessageLoadedHandler = (params: ComposeMessageLoadedParams) => void

const composeMessageLoadedHandlers = new Set<ComposeMessageLoadedHandler>()

export function onComposeMessageLoaded(handler: ComposeMessageLoadedHandler): () => void {
  composeMessageLoadedHandlers.add(handler)

  return () => {
    composeMessageLoadedHandlers.delete(handler)
  }
}

export function emitComposeMessageLoaded(params: ComposeMessageLoadedParams): void {
  for (const handler of composeMessageLoadedHandlers) {
    handler(params)
  }
}
