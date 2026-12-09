export type ComposeSenderKind = 'identity' | 'fetcher' | 'alias'

export interface ComposeSenderOption {
  id: string
  fullEmail: string
  kind: ComposeSenderKind
  entityId: number
  accountId: number
  email: string
  friendlyName: string
  signature: string
  useSignature: boolean
  isDefault: boolean
}
