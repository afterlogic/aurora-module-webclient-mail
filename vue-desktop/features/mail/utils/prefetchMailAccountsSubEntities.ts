import { queryClient } from '@/api-client'

import { prefetchMailIdentities } from '../queries/getIdentities.query'
import { getMailFetchersQueryKey, fetchMailFetchers } from '../queries/getFetchers.query'
import { getMailAliasesQueryKey, fetchMailAliases } from '../queries/getAliases.query'
import { parseMailAccountsModuleSettings } from './mailAccountsSettings'
import { getMailAccountsFromBootstrap } from './updateMailAccountsBootstrap'

function getDefaultAccountId(): number {
  const accounts = getMailAccountsFromBootstrap()

  return accounts.find((account) => account.IsDefault)?.AccountID ?? accounts[0]?.AccountID ?? 0
}

export async function prefetchMailAccountsSubEntities(): Promise<void> {
  const settings = parseMailAccountsModuleSettings()
  const tasks: Promise<void>[] = []

  if (settings.allowIdentities) {
    tasks.push(prefetchMailIdentities())
  }

  const defaultAccountId = getDefaultAccountId()

  if (settings.allowFetchers && defaultAccountId > 0) {
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: getMailFetchersQueryKey(defaultAccountId),
        queryFn: ({ signal }) => fetchMailFetchers(defaultAccountId, signal),
      }),
    )
  }

  if (settings.allowAliases && defaultAccountId > 0) {
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: getMailAliasesQueryKey(defaultAccountId),
        queryFn: ({ signal }) => fetchMailAliases(defaultAccountId, signal),
      }),
    )
  }

  await Promise.all(tasks)
}
