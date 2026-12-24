import { computed, watch } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'
import { getBoolSetting } from '@/commons/utils/settings'
import { getStaticAssetUrl } from '@/commons/utils/staticAssetUrl'

import {
  revertTabChanges,
  tabHasUnsavedChanges,
} from '@/features/settings/utils/settingsTabLifecycleHelpers'

import CreateAccountShortFormPopup from '../components/settings/accounts/modals/CreateAccountShortFormPopup.vue'
import CreateAliasPopup from '../components/settings/accounts/modals/CreateAliasPopup.vue'
import CreateFetcherPopup from '../components/settings/accounts/modals/CreateFetcherPopup.vue'
import CreateIdentityPopup from '../components/settings/accounts/modals/CreateIdentityPopup.vue'
import { useGetMailServersQuery } from '../queries/getMailServers.query'
import type { MailAccountSettingsTabName, MailOAuthServerOption } from '../types/mailAccountSettings'
import { isUnifiedMailboxTabVisible } from '../utils/mailAccountsSettings'
import { useMailAccountsSectionLifecycleBridge } from './useMailAccountsSectionLifecycleBridge'
import { provideMailAccountsSettings } from './useMailAccountsSettings'

const MAIL_ACCOUNTS_TAB_NAME = 'mail-accounts'

interface SettingsTabConfig {
  name: MailAccountSettingsTabName | string
  titleKey: string
  visible: boolean
}

function getDefaultTabName(
  hasIdentity: boolean,
  hasFetcher: boolean,
  _hasAlias: boolean,
): string {
  if (hasFetcher) {
    return 'incoming'
  }

  if (hasIdentity) {
    return 'properties'
  }

  return 'properties'
}

export function useMailAccountsSettingsPane() {
  const modal = useModal()
  const settingsContext = provideMailAccountsSettings()
  const mailServersQuery = useGetMailServersQuery()

  const {
    settings: moduleSettings,
    accounts,
    editedAccountId,
    editedAccount,
    editedIdentity,
    editedFetcher,
    editedAlias,
    activeTab,
    navigateToAccount,
    navigateToIdentity,
    navigateToFetcher,
    navigateToAlias,
    navigateToTab,
    navigateToMailAccountsRoot,
    refetchSubEntities,
  } = settingsContext

  async function confirmDiscardChanges(): Promise<boolean> {
    if (!tabHasUnsavedChanges(MAIL_ACCOUNTS_TAB_NAME)) {
      return true
    }

    try {
      await modal.confirm({ message: t('COREWEBCLIENT/CONFIRM_DISCARD_CHANGES') })
      revertTabChanges(MAIL_ACCOUNTS_TAB_NAME)
      return true
    } catch {
      return false
    }
  }

  async function guardedNavigate(action: () => Promise<void>): Promise<void> {
    if (!(await confirmDiscardChanges())) {
      return
    }

    await action()
  }

  const headingKey = computed(() =>
    moduleSettings.value.allowMultiAccounts
      ? 'MAILWEBCLIENT/HEADING_ACCOUNTS_SETTINGS'
      : 'MAILWEBCLIENT/HEADING_ACCOUNT_SETTINGS',
  )

  const showAddAccountButton = computed(
    () =>
      moduleSettings.value.allowAddAccounts &&
      (moduleSettings.value.allowMultiAccounts || accounts.value.length === 0),
  )

  const showEmptyHint = computed(
    () => moduleSettings.value.allowAddAccounts && accounts.value.length === 0,
  )

  const showAccountsContent = computed(() => accounts.value.length > 0)

  const showTabs = computed(() => editedAccountId.value !== 0)

  const accountTabConfigs = computed((): SettingsTabConfig[] => {
    const account = editedAccount.value
    const settings = moduleSettings.value

    return [
      { name: 'properties', titleKey: 'MAILWEBCLIENT/LABEL_PROPERTIES_TAB', visible: true },
      {
        name: 'unified',
        titleKey: 'MAILWEBCLIENT/LABEL_UNIFIED_MAILBOX_TAB',
        visible: isUnifiedMailboxTabVisible(accounts.value.length),
      },
      {
        name: 'folders',
        titleKey: 'MAILWEBCLIENT/LABEL_MANAGE_FOLDERS_TAB',
        visible: account?.AllowManageFolders === true,
      },
      {
        name: 'forward',
        titleKey: 'MAILWEBCLIENT/LABEL_FORWARD_TAB',
        visible: account?.AllowForward === true,
      },
      {
        name: 'autoresponder',
        titleKey: 'MAILWEBCLIENT/LABEL_AUTORESPONDER_TAB',
        visible: account?.AllowAutoresponder === true,
      },
      {
        name: 'filters',
        titleKey: 'MAILWEBCLIENT/LABEL_FILTERS_TAB',
        visible: account?.AllowFilters === true,
      },
      {
        name: 'signature',
        titleKey: 'MAILWEBCLIENT/LABEL_SIGNATURE_TAB',
        visible: !settings.allowIdentities,
      },
      {
        name: 'allow-block-lists',
        titleKey: 'MAILWEBCLIENT/LABEL_ACCOUNT_SPAM_TAB',
        visible: account?.EnableAllowBlockLists === true,
      },
    ]
  })

  const identityTabConfigs = computed((): SettingsTabConfig[] => [
    { name: 'properties', titleKey: 'MAILWEBCLIENT/LABEL_PROPERTIES_TAB', visible: true },
    { name: 'signature', titleKey: 'MAILWEBCLIENT/LABEL_SIGNATURE_TAB', visible: true },
  ])

  const fetcherTabConfigs = computed((): SettingsTabConfig[] => [
    { name: 'incoming', titleKey: 'MAILWEBCLIENT/LABEL_POP3_SETTINGS_TAB', visible: true },
    { name: 'outgoing', titleKey: 'MAILWEBCLIENT/LABEL_SMTP_SETTINGS_TAB', visible: true },
    { name: 'signature', titleKey: 'MAILWEBCLIENT/LABEL_SIGNATURE_TAB', visible: true },
  ])

  const aliasTabConfigs = computed((): SettingsTabConfig[] => [
    { name: 'properties', titleKey: 'MAILWEBCLIENT/LABEL_PROPERTIES_TAB', visible: true },
    { name: 'signature', titleKey: 'MAILWEBCLIENT/LABEL_SIGNATURE_TAB', visible: true },
  ])

  const visibleTabs = computed(() => {
    if (editedIdentity.value) {
      return identityTabConfigs.value.filter((tab) => tab.visible)
    }

    if (editedFetcher.value) {
      return fetcherTabConfigs.value.filter((tab) => tab.visible)
    }

    if (editedAlias.value) {
      return aliasTabConfigs.value.filter((tab) => tab.visible)
    }

    return accountTabConfigs.value.filter((tab) => tab.visible)
  })

  const currentTabName = computed(() => {
    const tabFromRoute = activeTab.value
    const tabs = visibleTabs.value

    if (tabFromRoute !== '' && tabs.some((tab) => tab.name === tabFromRoute)) {
      return tabFromRoute
    }

    return (
      tabs[0]?.name ??
      getDefaultTabName(!!editedIdentity.value, !!editedFetcher.value, !!editedAlias.value)
    )
  })

  const activeSectionId = computed(() => {
    if (editedIdentity.value) {
      return `identity-${editedIdentity.value.hash}-${currentTabName.value}`
    }

    if (editedFetcher.value) {
      return `fetcher-${editedFetcher.value.hash}-${currentTabName.value}`
    }

    if (editedAlias.value) {
      return `alias-${editedAlias.value.hash}-${currentTabName.value}`
    }

    if (editedAccount.value) {
      return `account-${editedAccount.value.hash}-${currentTabName.value}`
    }

    return 'mail-accounts-empty'
  })

  const { registerLifecycle } = useMailAccountsSectionLifecycleBridge(activeSectionId)

  watch(
    [visibleTabs, activeTab, editedIdentity, editedFetcher, editedAlias, editedAccount],
    async () => {
      const tabs = visibleTabs.value
      const tabFromRoute = activeTab.value

      if (tabs.length === 0 || editedAccountId.value === 0) {
        return
      }

      const isValidTab = tabFromRoute !== '' && tabs.some((tab) => tab.name === tabFromRoute)

      if (!isValidTab && editedAccount.value) {
        const defaultTab = tabs[0]?.name ?? 'properties'

        if (editedIdentity.value) {
          await navigateToIdentity(editedIdentity.value.hash, defaultTab)
        } else if (editedFetcher.value) {
          await navigateToFetcher(editedFetcher.value.hash, defaultTab)
        } else if (editedAlias.value) {
          await navigateToAlias(editedAlias.value.hash, defaultTab)
        } else {
          await navigateToAccount(editedAccount.value.hash, defaultTab)
        }
      }
    },
    { flush: 'post' },
  )

  function buildOAuthOptions(): MailOAuthServerOption[] {
    const servers = mailServersQuery.data.value ?? []
    const options: MailOAuthServerOption[] = []
    const gmailConnectorConfigured = getBoolSetting('GMailConnector.Configured', false)

    for (const server of servers) {
      if (server.OAuthEnable && (server.OAuthType !== 'gmail' || gmailConnectorConfigured)) {
        options.push({
          Name: server.OAuthName,
          Type: server.OAuthType,
          IconUrl: resolveWebclientActionUrl(server.OAuthIconUrl),
        })
      }
    }

    if (options.length > 0) {
      options.push({
        Name: 'Other',
        Type: '',
        IconUrl: getStaticAssetUrl('static/styles/images/modules/MailWebclient/logo_other.png'),
      })
    }

    return options
  }

  async function addAccount(): Promise<void> {
    if (!moduleSettings.value.allowAddAccounts) {
      return
    }

    await mailServersQuery.refetch()

    try {
      const accountId = await modal.openModal(
        CreateAccountShortFormPopup,
        { oauthOptions: buildOAuthOptions() },
        {
          rootClass: 'popup add_account',
          closeOnBackdropClick: true,
          closeOnEscape: true,
        },
      )

      if (typeof accountId === 'number' && accountId > 0) {
        const account = accounts.value.find((entry) => entry.AccountID === accountId)

        if (account) {
          await navigateToAccount(account.hash)
        }
      }
    } catch {
      // Modal dismissed.
    }
  }

  async function addIdentity(
    accountId: number,
    accountEmail: string,
    event: MouseEvent,
  ): Promise<void> {
    event.stopPropagation()

    try {
      await modal.openModal(
        CreateIdentityPopup,
        { accountId, accountEmail, refetchChildren: refetchSubEntities },
        {
          rootClass: 'popup add_account',
          closeOnBackdropClick: true,
          closeOnEscape: true,
        },
      )

      await refetchSubEntities()
    } catch {
      // Modal dismissed.
    }
  }

  async function addFetcher(accountId: number, event: MouseEvent): Promise<void> {
    event.stopPropagation()

    try {
      await modal.openModal(
        CreateFetcherPopup,
        { accountId, refetchChildren: refetchSubEntities },
        {
          rootClass: 'popup add_fetcher',
          closeOnBackdropClick: true,
          closeOnEscape: true,
        },
      )

      await refetchSubEntities()
    } catch {
      // Modal dismissed.
    }
  }

  async function addAlias(accountId: number, event: MouseEvent): Promise<void> {
    event.stopPropagation()

    try {
      await modal.openModal(
        CreateAliasPopup,
        { accountId, refetchChildren: refetchSubEntities },
        {
          rootClass: 'popup add_account',
          closeOnBackdropClick: true,
          closeOnEscape: true,
        },
      )

      await refetchSubEntities()
    } catch {
      // Modal dismissed.
    }
  }

  async function onIdentityRemoved(): Promise<void> {
    if (editedAccount.value) {
      await navigateToAccount(editedAccount.value.hash)
    } else {
      await navigateToMailAccountsRoot()
    }

    await refetchSubEntities()
  }

  async function onFetcherRemoved(): Promise<void> {
    if (editedAccount.value) {
      await navigateToAccount(editedAccount.value.hash)
    } else {
      await navigateToMailAccountsRoot()
    }

    await refetchSubEntities()
  }

  async function onAliasRemoved(): Promise<void> {
    if (editedAccount.value) {
      await navigateToAccount(editedAccount.value.hash)
    } else {
      await navigateToMailAccountsRoot()
    }

    await refetchSubEntities()
  }

  return {
    moduleSettings,
    headingKey,
    showAddAccountButton,
    showEmptyHint,
    showAccountsContent,
    showTabs,
    visibleTabs,
    currentTabName,
    accounts,
    editedAccountId,
    editedAccount,
    editedIdentity,
    editedFetcher,
    editedAlias,
    navigateToAccount: (accountHash: string, tabName = '') =>
      guardedNavigate(() => navigateToAccount(accountHash, tabName)),
    navigateToIdentity: (identityHash: string, tabName = 'properties') =>
      guardedNavigate(() => navigateToIdentity(identityHash, tabName)),
    navigateToFetcher: (fetcherHash: string, tabName = 'incoming') =>
      guardedNavigate(() => navigateToFetcher(fetcherHash, tabName)),
    navigateToAlias: (aliasHash: string, tabName = 'properties') =>
      guardedNavigate(() => navigateToAlias(aliasHash, tabName)),
    navigateToTab: (tabName: string) => guardedNavigate(() => navigateToTab(tabName)),
    registerLifecycle,
    addAccount,
    addIdentity,
    addFetcher,
    addAlias,
    onIdentityRemoved,
    onFetcherRemoved,
    onAliasRemoved,
  }
}
