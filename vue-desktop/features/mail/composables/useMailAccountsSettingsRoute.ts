import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getSettingsTabPath, parseSettingsPathSegments } from '@/features/settings/config/hashModuleNames'

import type { MailAccountsSelectionType } from '../types/mailAccountSettings'

export const MAIL_ACCOUNTS_TAB_NAME = 'mail-accounts'

export interface MailAccountsRouteState {
  entityType: MailAccountsSelectionType | null
  entityHash: string
  tabName: string
}

function parseMailAccountsRouteState(segments: string[]): MailAccountsRouteState {
  if (segments[0] !== MAIL_ACCOUNTS_TAB_NAME) {
    return {
      entityType: null,
      entityHash: '',
      tabName: '',
    }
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
    return {
      entityType: null,
      entityHash: '',
      tabName: '',
    }
  }

  return {
    entityType,
    entityHash,
    tabName,
  }
}

export function useMailAccountsSettingsRoute() {
  const route = useRoute()
  const router = useRouter()

  const routeState = computed(() =>
    parseMailAccountsRouteState(parseSettingsPathSegments(route.params.pathMatch)),
  )

  async function navigateToEntity(
    entityType: MailAccountsSelectionType,
    entityHash: string,
    tabName = '',
  ): Promise<void> {
    await router.push(
      getSettingsTabPath(
        MAIL_ACCOUNTS_TAB_NAME,
        entityType,
        entityHash,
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

  async function navigateToMailAccountsRoot(): Promise<void> {
    await router.push(getSettingsTabPath(MAIL_ACCOUNTS_TAB_NAME))
  }

  return {
    routeState,
    navigateToAccount,
    navigateToIdentity,
    navigateToFetcher,
    navigateToAlias,
    navigateToMailAccountsRoot,
  }
}
