import { getAccountHash } from './accountHash'

export function getIdentityHash(accountId: number, identityId: number): string {
  return getAccountHash(accountId, `identity${identityId}`)
}

export function getFetcherHash(accountId: number, fetcherId: number): string {
  return getAccountHash(accountId, `fetcher${fetcherId}`)
}

export function getAliasHash(accountId: number, aliasId: number): string {
  return getAccountHash(accountId, `alias${aliasId}`)
}
