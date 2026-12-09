<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import AccountAllowBlockListsSettingsForm from './AccountAllowBlockListsSettingsForm.vue'
import AccountAutoresponderSettingsForm from './AccountAutoresponderSettingsForm.vue'
import AccountFiltersSettingsForm from './AccountFiltersSettingsForm.vue'
import AccountFoldersPane from './AccountFoldersPane.vue'
import AccountForwardSettingsForm from './AccountForwardSettingsForm.vue'
import AccountSettingsForm from './AccountSettingsForm.vue'
import AccountSignatureSettingsForm from './AccountSignatureSettingsForm.vue'
import AccountUnifiedMailboxForm from './AccountUnifiedMailboxForm.vue'
import AliasSettingsForm from './AliasSettingsForm.vue'
import FetcherIncomingSettingsForm from './FetcherIncomingSettingsForm.vue'
import FetcherOutgoingSettingsForm from './FetcherOutgoingSettingsForm.vue'
import IdentitySettingsForm from './IdentitySettingsForm.vue'
import {
  getAliasDisplayEmail,
  getFetcherDisplayTitle,
  getIdentityDisplayEmail,
} from '../../../composables/useMailAccountsSettings'
import { useMailAccountsSettingsPane } from '../../../composables/useMailAccountsSettingsPane'
import type { MailAccountListItem } from '../../../types/mailAccountSettings'

const {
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
  editedIdentity,
  editedFetcher,
  editedAlias,
  navigateToAccount,
  navigateToIdentity,
  navigateToFetcher,
  navigateToAlias,
  navigateToTab,
  addAccount,
  addIdentity,
  addFetcher,
  addAlias,
  onIdentityRemoved,
  onFetcherRemoved,
  onAliasRemoved,
  registerLifecycle,
} = useMailAccountsSettingsPane()

function isAccountSelected(accountHash: string): boolean {
  return (
    editedAccountId.value !== 0 &&
    !editedIdentity.value &&
    !editedFetcher.value &&
    !editedAlias.value &&
    accounts.value.find((account: MailAccountListItem) => account.AccountID === editedAccountId.value)
      ?.hash === accountHash
  )
}
</script>

<template>
  <div class="panel_top">
    <div v-if="showAddAccountButton" class="buttons">
      <span
        id="selenium_settings_create_account_button"
        class="button add_account_button"
        data-test-id="settings-add-account"
        @click="addAccount()"
      >
        {{ t('MAILWEBCLIENT/ACTION_ADD_NEW_ACCOUNT') }}
      </span>
    </div>
    <h2 class="settings_heading">{{ t(headingKey) }}</h2>
  </div>

  <div class="panel_center">
    <div v-if="showEmptyHint" class="fields">
      <div class="fieldset">
        <div class="hint hint_no_margin">{{ t('MAILWEBCLIENT/INFO_NO_ACCOUNTS') }}</div>
      </div>
    </div>

    <div v-if="showAccountsContent">
      <div class="items_list simple_list">
        <template v-for="account in accounts" :key="account.AccountID">
          <div
            class="item account"
            :class="{ selected: isAccountSelected(account.hash) }"
            @click="navigateToAccount(account.hash)"
          >
            <span
              v-if="moduleSettings.allowIdentities && account.AllowUseIdentities"
              class="link fetcher"
              data-test-id="settings-add-identity"
              @click="addIdentity(account.AccountID, account.Email, $event)"
            >
              {{ t('MAILWEBCLIENT/ACTION_ADD_IDENTITY') }}
            </span>
            <span
              v-if="account.IsDefault && moduleSettings.allowFetchers"
              class="link fetcher"
              @click="addFetcher(account.AccountID, $event)"
            >
              {{ t('MAILWEBCLIENT/ACTION_ADD_FETCHER') }}
            </span>
            <span
              v-if="account.IsDefault && moduleSettings.allowAliases"
              class="link fetcher"
              @click="addAlias(account.AccountID, $event)"
            >
              {{ t('MAILWEBCLIENT/ACTION_ADD_ALIAS') }}
            </span>
            <span class="title">{{ account.Email }}</span> <span
              v-show="account.IncludeInUnifiedMailbox && account.ShowUnifiedMailboxLabel"
              class="unified_marker"
              :style="{ background: account.UnifiedMailboxLabelColor || undefined }"
              >{{ account.UnifiedMailboxLabelText || account.Email }}</span>
          </div>

          <div
            v-for="identity in account.Identities"
            :key="identity.hash"
            class="item fetcher"
            data-test-id="settings-identity-item"
            :class="{ selected: editedIdentity?.hash === identity.hash }"
            @click="navigateToIdentity(identity.hash)"
          >
            <span class="icon fetcher"></span> <span class="label">{{ t('MAILWEBCLIENT/LABEL_IDENTITY') }}</span> <span class="title">{{ getIdentityDisplayEmail(identity) }}</span> <span
              v-if="identity.Default && account.Identities.length > 1"
              class="icon default-identity"
              >√</span>
          </div>

          <div
            v-for="fetcher in account.Fetchers"
            :key="fetcher.hash"
            class="item fetcher"
            :class="{ selected: editedFetcher?.hash === fetcher.hash }"
            @click="navigateToFetcher(fetcher.hash)"
          >
            <span class="icon fetcher"></span> <span class="label">{{ t('MAILWEBCLIENT/LABEL_FETCH_FROM') }}</span> <span class="title">{{ getFetcherDisplayTitle(fetcher) }}</span> <span v-if="fetcher.IsLocked" class="info">{{ t('MAILWEBCLIENT/INFO_FETCHING') }}</span>
          </div>

          <div
            v-for="alias in account.Aliases"
            :key="alias.hash"
            class="item fetcher"
            :class="{ selected: editedAlias?.hash === alias.hash }"
            @click="navigateToAlias(alias.hash)"
          >
            <span class="icon fetcher"></span> <span class="label">{{ t('MAILWEBCLIENT/LABEL_ALIAS') }}</span> <span class="title">{{ getAliasDisplayEmail(alias) }}</span>
          </div>
        </template>
      </div>

      <div v-if="showTabs" class="tabs">
        <div class="shortcuts">
          <span
            v-for="tab in visibleTabs"
            :key="tab.name"
            class="item"
            :class="[tab.name, { selected: currentTabName === tab.name }]"
          >
            <a
              :id="`selenium_settings_account_${tab.name}_button`"
              href="javascript:void(0);"
              @click.prevent="navigateToTab(tab.name)"
            >
              {{ t(tab.titleKey) }}
            </a>
          </span>
        </div>

        <div class="tabs_container">
          <div class="tab" :class="currentTabName">
            <template v-if="editedIdentity">
              <IdentitySettingsForm
                v-if="currentTabName === 'properties'"
                :identity="editedIdentity"
                @register-lifecycle="registerLifecycle"
                @removed="onIdentityRemoved()"
              />
              <AccountSignatureSettingsForm
                v-else-if="currentTabName === 'signature'"
                :account-id="editedAccountId"
                :identity="editedIdentity"
                @register-lifecycle="registerLifecycle"
              />
            </template>

            <template v-else-if="editedFetcher">
              <FetcherIncomingSettingsForm
                v-if="currentTabName === 'incoming'"
                :fetcher="editedFetcher"
                @register-lifecycle="registerLifecycle"
                @removed="onFetcherRemoved()"
              />
              <FetcherOutgoingSettingsForm
                v-else-if="currentTabName === 'outgoing'"
                :fetcher="editedFetcher"
                @register-lifecycle="registerLifecycle"
              />
              <AccountSignatureSettingsForm
                v-else-if="currentTabName === 'signature'"
                :account-id="editedAccountId"
                :fetcher="editedFetcher"
                @register-lifecycle="registerLifecycle"
              />
            </template>

            <template v-else-if="editedAlias">
              <AliasSettingsForm
                v-if="currentTabName === 'properties'"
                :alias="editedAlias"
                @register-lifecycle="registerLifecycle"
                @removed="onAliasRemoved()"
              />
              <AccountSignatureSettingsForm
                v-else-if="currentTabName === 'signature'"
                :account-id="editedAccountId"
                :alias="editedAlias"
                @register-lifecycle="registerLifecycle"
              />
            </template>

            <template v-else>
              <AccountSettingsForm
                v-if="currentTabName === 'properties'"
                @register-lifecycle="registerLifecycle"
              />
              <AccountUnifiedMailboxForm
                v-else-if="currentTabName === 'unified'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
              <AccountFoldersPane
                v-else-if="currentTabName === 'folders'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
              <AccountForwardSettingsForm
                v-else-if="currentTabName === 'forward'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
              <AccountAutoresponderSettingsForm
                v-else-if="currentTabName === 'autoresponder'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
              <AccountFiltersSettingsForm
                v-else-if="currentTabName === 'filters'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
              <AccountSignatureSettingsForm
                v-else-if="currentTabName === 'signature'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
              <AccountAllowBlockListsSettingsForm
                v-else-if="currentTabName === 'allow-block-lists'"
                :account-id="editedAccountId"
                @register-lifecycle="registerLifecycle"
              />
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
