import type { InjectionKey, Ref } from 'vue'
import { computed, inject, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getSettingsTabPath, parseSettingsPathSegments } from '@/features/settings/config/hashModuleNames'

import { MAIL_ACCOUNTS_TAB_NAME, type MailAccountsRouteState } from './useMailAccountsSettingsRoute'
import { useGetAliasesQuery } from '../queries/getAliases.query'
import { useGetFetchersQuery } from '../queries/getFetchers.query'
import { useGetIdentitiesQuery } from '../queries/getIdentities.query'
import { getAccountHash } from '../utils/accountHash'
import {
  parseMailAccountsModuleSettings,
  type MailAccountsModuleSettings,
} from '../utils/mailAccountsSettings'
import type {
  MailAccountListItem,
  MailAccountSettings,
  MailAccountsSelectionType,
  MailAccountSettingsTabName,
  MailAlias,
  MailFetcher,
  MailIdentity,
} from '../types/mailAccountSettings'
import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'

export interface MailAccountsSettingsContext {
  settings: Ref<MailAccountsModuleSettings>
  accounts: Ref<MailAccountListItem[]>
  editedAccountId: Ref<number>
  editedAccount: Ref<MailAccountListItem | null>
  editedIdentity: Ref<MailIdentity | null>
  editedFetcher: Ref<MailFetcher | null>
  editedAlias: Ref<MailAlias | null>
  entityType: Ref<MailAccountsSelectionType | null>
  entityHash: Ref<string>
  activeTab: Ref<string>
  isLoadingChildren: Ref<boolean>
  setEditedAccountByHash: (accountHash: string) => void
  navigateToAccount: (accountHash: string, tabName?: string) => Promise<void>
  navigateToIdentity: (identityHash: string, tabName?: string) => Promise<void>
  navigateToFetcher: (fetcherHash: string, tabName?: string) => Promise<void>
  navigateToAlias: (aliasHash: string, tabName?: string) => Promise<void>
  navigateToTab: (tabName: MailAccountSettingsTabName | string) => Promise<void>
  navigateToMailAccountsRoot: () => Promise<void>
  refetchSubEntities: () => Promise<void>
  refetchChildren: () => Promise<void>
}

export const mailAccountsSettingsKey: InjectionKey<MailAccountsSettingsContext> = Symbol(
  'mailAccountsSettings',
)

function parseMailAccountsRouteState(segments: string[]): MailAccountsRouteState {
  if (segments[0] !== MAIL_ACCOUNTS_TAB_NAME) {
    return { entityType: null, entityHash: '', tabName: '' }
  }

  const entityType = segments[1] as MailAccountsSelectionType | undefined
  const entityHash = segments[2] ?? ''
  const tabName = segments[3] ?? ''

  if (
    entityType !== 'account' &&
    entityType !== 'identity' &&
    entityType !== 'fetcher' &&
    entityType !== 'alias'
  ) {
    return { entityType: null, entityHash: '', tabName: '' }
  }

  return { entityType, entityHash, tabName }
}

function createMailAccountsSettings(): MailAccountsSettingsContext {
  const route = useRoute()
  const router = useRouter()

  const settings = computed(() => parseMailAccountsModuleSettings())
  const rawAccounts = computed(() => getMailAccountsFromBootstrap())
  const editedAccountId = ref(rawAccounts.value[0]?.AccountID ?? 0)
  const defaultAccountId = computed(() => {
    const accounts = rawAccounts.value

    return accounts.find((account) => account.IsDefault)?.AccountID ?? accounts[0]?.AccountID ?? 0
  })

  const routeState = computed(() =>
    parseMailAccountsRouteState(parseSettingsPathSegments(route.params.pathMatch)),
  )

  const entityType = computed(() => routeState.value.entityType)
  const entityHash = computed(() => routeState.value.entityHash)
  const activeTab = computed(() => routeState.value.tabName)

  watch(
    rawAccounts,
    (accounts) => {
      if (accounts.length === 0) {
        editedAccountId.value = 0
        return
      }

      if (!accounts.some((account) => account.AccountID === editedAccountId.value)) {
        editedAccountId.value = accounts[0]?.AccountID ?? 0
      }
    },
    { immediate: true },
  )

  const identitiesQuery = useGetIdentitiesQuery()
  const fetchersQuery = useGetFetchersQuery(defaultAccountId)
  const aliasesQuery = useGetAliasesQuery(defaultAccountId)

  const accounts = computed((): MailAccountListItem[] => {
    const identities = identitiesQuery.data.value ?? []
    const fetchers = fetchersQuery.data.value ?? []
    const aliases = aliasesQuery.data.value ?? []

    return rawAccounts.value.map((account) => ({
      ...account,
      Identities: buildAccountIdentities(account, identities, settings.value),
      Fetchers: fetchers.filter((fetcher) => fetcher.IdAccount === account.AccountID),
      Aliases: aliases.filter((alias) => alias.IdAccount === account.AccountID),
    }))
  })

  const editedAccount = computed(
    () => accounts.value.find((account) => account.AccountID === editedAccountId.value) ?? null,
  )

  const editedIdentity = computed(() => {
    if (entityType.value !== 'identity' || entityHash.value === '') {
      return null
    }

    return findIdentityByHash(accounts.value, entityHash.value)
  })

  const editedFetcher = computed(() => {
    if (entityType.value !== 'fetcher' || entityHash.value === '') {
      return null
    }

    return findFetcherByHash(accounts.value, entityHash.value)
  })

  const editedAlias = computed(() => {
    if (entityType.value !== 'alias' || entityHash.value === '') {
      return null
    }

    return findAliasByHash(accounts.value, entityHash.value)
  })

  watch(
    [routeState, accounts],
    () => {
      syncEditedAccountFromRoute()
    },
    { immediate: true },
  )

  function syncEditedAccountFromRoute(): void {
    const state = routeState.value

    if (state.entityType === 'identity' && state.entityHash !== '') {
      const identity = findIdentityByHash(accounts.value, state.entityHash)
      const account = identity
        ? accounts.value.find((entry) => entry.AccountID === identity.IdAccount)
        : null

      if (account) {
        editedAccountId.value = account.AccountID
      }
      return
    }

    if (state.entityType === 'fetcher' && state.entityHash !== '') {
      const fetcher = findFetcherByHash(accounts.value, state.entityHash)
      const account = fetcher
        ? accounts.value.find((entry) => entry.AccountID === fetcher.IdAccount)
        : null

      if (account) {
        editedAccountId.value = account.AccountID
      }
      return
    }

    if (state.entityType === 'alias' && state.entityHash !== '') {
      const alias = findAliasByHash(accounts.value, state.entityHash)
      const account = alias
        ? accounts.value.find((entry) => entry.AccountID === alias.IdAccount)
        : null

      if (account) {
        editedAccountId.value = account.AccountID
      }
      return
    }

    if (state.entityType === 'account' && state.entityHash !== '') {
      const account = accounts.value.find((entry) => entry.hash === state.entityHash)

      if (account) {
        editedAccountId.value = account.AccountID
      }
    }
  }

  function setEditedAccountByHash(accountHash: string): void {
    const account = accounts.value.find((entry) => entry.hash === accountHash)

    if (account) {
      editedAccountId.value = account.AccountID
    }
  }

  async function navigateToEntity(
    nextEntityType: MailAccountsSelectionType,
    hash: string,
    tabName = '',
  ): Promise<void> {
    await router.push(
      getSettingsTabPath(
        MAIL_ACCOUNTS_TAB_NAME,
        nextEntityType,
        hash,
        ...(tabName !== '' ? [tabName] : []),
      ),
    )
  }

  async function navigateToAccount(accountHash: string, tabName = ''): Promise<void> {
    await navigateToEntity('account', accountHash, tabName)
  }

  async function navigateToIdentity(identityHash: string, tabName = 'properties'): Promise<void> {
    await navigateToEntity('identity', identityHash, tabName)
  }

  async function navigateToFetcher(fetcherHash: string, tabName = 'incoming'): Promise<void> {
    await navigateToEntity('fetcher', fetcherHash, tabName)
  }

  async function navigateToAlias(aliasHash: string, tabName = 'properties'): Promise<void> {
    await navigateToEntity('alias', aliasHash, tabName)
  }

  async function navigateToTab(tabName: string): Promise<void> {
    if (editedIdentity.value) {
      await navigateToIdentity(editedIdentity.value.hash, tabName)
      return
    }

    if (editedFetcher.value) {
      await navigateToFetcher(editedFetcher.value.hash, tabName)
      return
    }

    if (editedAlias.value) {
      await navigateToAlias(editedAlias.value.hash, tabName)
      return
    }

    if (editedAccount.value) {
      await navigateToAccount(editedAccount.value.hash, tabName)
    }
  }

  async function navigateToMailAccountsRoot(): Promise<void> {
    await router.push(getSettingsTabPath(MAIL_ACCOUNTS_TAB_NAME))
  }

  async function refetchSubEntities(): Promise<void> {
    await Promise.all([
      identitiesQuery.refetch(),
      fetchersQuery.refetch(),
      aliasesQuery.refetch(),
    ])
  }

  const isLoadingChildren = computed(
    () =>
      identitiesQuery.isFetching.value ||
      fetchersQuery.isFetching.value ||
      aliasesQuery.isFetching.value,
  )

  return {
    settings,
    accounts,
    editedAccountId,
    editedAccount,
    editedIdentity,
    editedFetcher,
    editedAlias,
    entityType,
    entityHash,
    activeTab,
    isLoadingChildren,
    setEditedAccountByHash,
    navigateToAccount,
    navigateToIdentity,
    navigateToFetcher,
    navigateToAlias,
    navigateToTab,
    navigateToMailAccountsRoot,
    refetchSubEntities,
    refetchChildren: refetchSubEntities,
  }
}

export function provideMailAccountsSettings(): MailAccountsSettingsContext {
  const context = createMailAccountsSettings()

  provide(mailAccountsSettingsKey, context)

  return context
}

export function useMailAccountsSettings(): MailAccountsSettingsContext {
  const context = inject(mailAccountsSettingsKey)

  if (!context) {
    throw new Error('useMailAccountsSettings() must be used within MailAccountsSettingsPane')
  }

  return context
}

function buildAccountIdentities(
  account: MailAccountSettings,
  identities: MailIdentity[],
  moduleSettings: MailAccountsModuleSettings,
): MailIdentity[] {
  if (!moduleSettings.allowIdentities || !account.AllowUseIdentities) {
    return []
  }

  const accountIdentities = identities.filter((identity) => identity.IdAccount === account.AccountID)
  const hasDefaultIdentity = accountIdentities.some((identity) => identity.Default)

  const accountPartIdentity: MailIdentity = {
    EntityId: 0,
    IdAccount: account.AccountID,
    Email: account.Email,
    FriendlyName: account.FriendlyName,
    Default: !hasDefaultIdentity,
    AccountPart: true,
    Signature: account.Signature,
    UseSignature: account.UseSignature,
    hash: getAccountHash(account.AccountID, 'identity0'),
  }

  return [accountPartIdentity, ...accountIdentities.filter((identity) => !identity.AccountPart)]
}

function findIdentityByHash(
  accountList: MailAccountListItem[],
  identityHash: string,
): MailIdentity | null {
  for (const account of accountList) {
    const identity = account.Identities.find((entry) => entry.hash === identityHash)

    if (identity) {
      return identity
    }
  }

  return null
}

function findFetcherByHash(
  accountList: MailAccountListItem[],
  fetcherHash: string,
): MailFetcher | null {
  for (const account of accountList) {
    const fetcher = account.Fetchers.find((entry) => entry.hash === fetcherHash)

    if (fetcher) {
      return fetcher
    }
  }

  return null
}

function findAliasByHash(accountList: MailAccountListItem[], aliasHash: string): MailAlias | null {
  for (const account of accountList) {
    const alias = account.Aliases.find((entry) => entry.hash === aliasHash)

    if (alias) {
      return alias
    }
  }

  return null
}

export function getIdentityDisplayEmail(identity: MailIdentity): string {
  return identity.FriendlyName !== ''
    ? `${identity.FriendlyName} <${identity.Email}>`
    : identity.Email
}

export function getFetcherDisplayTitle(fetcher: MailFetcher): string {
  return `${fetcher.IncomingServer} / ${fetcher.IncomingLogin}`
}

export function getAliasDisplayEmail(alias: MailAlias): string {
  return alias.FriendlyName !== '' ? `${alias.FriendlyName} <${alias.Email}>` : alias.Email
}
