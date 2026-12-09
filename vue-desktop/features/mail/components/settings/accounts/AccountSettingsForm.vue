<script setup lang="ts">
import { onMounted, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import DefaultAccountHostsSection from './DefaultAccountHostsSection.vue'
import ServerPropertiesFields from './ServerPropertiesFields.vue'
import { useMailAccountsSettings } from '../../../composables/useMailAccountsSettings'
import { useAccountSettingsForm } from '../../../composables/useAccountSettingsForm'

const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: {
      hasUnsavedChanges: () => boolean
      revert: () => void
      onShow: () => void
    },
  ]
}>()

const { editedAccountId } = useMailAccountsSettings()

const {
  account,
  useToAuthorize,
  friendlyName,
  incomingPassword,
  useThreading,
  saveRepliesToCurrFolder,
  isDefaultAccount,
  isServerOwner,
  enableThreading,
  allowChangePassword,
  isDisableAuthorize,
  showFriendlyName,
  showAuthorizeCheckbox,
  showPasswordFields,
  showServerOwnerFields,
  showRemoveAccount,
  isSaving,
  populate,
  hasUnsavedChanges,
  save,
  removeAccount,
  openChangePasswordPopup,
  serverPair,
} = useAccountSettingsForm(() => editedAccountId.value)

const {
  selectedServerId,
  serverOptions,
  incomingServer,
  incomingPort,
  incomingUseSsl,
  outgoingServer,
  outgoingPort,
  outgoingUseSsl,
  outgoingUseAuth,
  areServerFieldsEnabled,
} = serverPair

watch(editedAccountId, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', {
    hasUnsavedChanges,
    revert: populate,
    onShow: populate,
  })
}
</script>

<template>
  <div v-if="account" class="fields">
    <div class="fieldset">
      <div v-if="showAuthorizeCheckbox" class="row">
        <span class="value offset" :class="{ disabled: isDisableAuthorize }">
          <label class="custom_checkbox" :class="{ checked: useToAuthorize, disabled: isDisableAuthorize }">
            <span class="icon"></span>
            <input
              id="account_use_to_authorize"
              v-model="useToAuthorize"
              type="checkbox"
              :disabled="isDisableAuthorize"
            />
          </label> <label for="account_use_to_authorize">{{ t('MAILWEBCLIENT/LABEL_USE_TO_AUTHORIZE') }}</label>
        </span>
      </div>

      <div v-if="showFriendlyName" class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_YOUR_NAME') }}</span>
        <input
          v-model="friendlyName"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="65"
        />
      </div>

      <template v-if="!isDefaultAccount">
        <template v-if="isServerOwner">
          <div class="row server">
            <span class="label required">{{ t('MAILWEBCLIENT/LABEL_SERVER') }}</span>
            <select v-model.number="selectedServerId" class="input">
              <option v-for="option in serverOptions" :key="option.Id" :value="option.Id">
                {{ option.Name }}
              </option>
            </select>
          </div>
          <ServerPropertiesFields
            :label="t('MAILWEBCLIENT/LABEL_IMAP_SERVER')"
            server-id="account_edit_incoming"
            :server="incomingServer"
            :port="incomingPort"
            :use-ssl="incomingUseSsl"
            :disabled="!areServerFieldsEnabled"
            @update:server="incomingServer = $event"
            @update:port="incomingPort = $event"
            @update:use-ssl="incomingUseSsl = $event"
          />
          <ServerPropertiesFields
            :label="t('MAILWEBCLIENT/LABEL_SMTP_SERVER')"
            server-id="account_edit_outgoing"
            :server="outgoingServer"
            :port="outgoingPort"
            :use-ssl="outgoingUseSsl"
            :disabled="!areServerFieldsEnabled"
            @update:server="outgoingServer = $event"
            @update:port="outgoingPort = $event"
            @update:use-ssl="outgoingUseSsl = $event"
          />
          <div class="row smtp_authentication">
            <span class="value offset" :class="{ disabled: !areServerFieldsEnabled }">
              <label
                class="custom_checkbox"
                :class="{ checked: outgoingUseAuth, disabled: !areServerFieldsEnabled }"
              >
                <span class="icon"></span>
                <input
                  id="account_edit_out_auth"
                  v-model="outgoingUseAuth"
                  type="checkbox"
                  :disabled="!areServerFieldsEnabled"
                />
              </label> <label for="account_edit_out_auth" :class="{ disabled: !areServerFieldsEnabled }">{{ t('MAILWEBCLIENT/LABEL_USE_SMTP_AUTHENTICATION') }}</label>
            </span>
          </div>
        </template>
        <div v-if="showPasswordFields" class="row">
          <span class="label required">{{ t('COREWEBCLIENT/LABEL_PASSWORD') }}</span>
          <input
            v-model="incomingPassword"
            class="value input"
            spellcheck="false"
            autocomplete="new-password"
            type="password"
            maxlength="255"
          />
        </div>
        <div v-if="showPasswordFields" class="row hint" style="color: red">
          <span class="value">{{ t('MAILWEBCLIENT/LABEL_HINT_SPECIFY_PASSWORD') }}</span>
        </div>
        <div class="row" style="display: none"></div>
      </template>

      <div v-if="enableThreading" class="row">
        <span class="value" :class="{ offset: showServerOwnerFields }">
          <label class="custom_checkbox" :class="{ checked: useThreading }">
            <span class="icon"></span>
            <input id="useThreading" v-model="useThreading" type="checkbox" />
          </label> <label for="useThreading">{{ t('MAILWEBCLIENT/LABEL_USE_THREADING') }}</label>
        </span>
      </div>

      <div class="row">
        <span class="value" :class="{ offset: showServerOwnerFields }">
          <label class="custom_checkbox" :class="{ checked: saveRepliesToCurrFolder }">
            <span class="icon"></span>
            <input id="saveRepliesToCurrFolder" v-model="saveRepliesToCurrFolder" type="checkbox" />
          </label> <label for="saveRepliesToCurrFolder">{{ t('MAILWEBCLIENT/LABEL_SAVE_REPLIED_TO_CURR_FOLDER') }}</label>
        </span>
      </div>

      <div class="hint row">
        <span class="value" :class="{ offset: showServerOwnerFields }">
          {{ t('MAILWEBCLIENT/INFO_SAVE_REPLIED_TO_CURR_FOLDER') }}
        </span>
      </div>

      <div v-if="showRemoveAccount">
        <div class="row remove_account">
          <span
            :id="`selenium_settings_delete_account_${account.Email}`"
            class="link"
            :class="{ disabled: isDisableAuthorize }"
            @click="removeAccount()"
          >
            {{ t('COREWEBCLIENT/ACTION_REMOVE_ACCOUNT') }}
          </span>
        </div>
        <div class="hint">
          <span>{{ t('MAILWEBCLIENT/INFO_REMOVE_ACCOUNT') }}</span>
        </div>
      </div>

      <DefaultAccountHostsSection v-if="isDefaultAccount" :server="account.Server" />
    </div>

    <div class="buttons">
      <span
        v-if="allowChangePassword"
        class="button"
        style="float: left"
        @click="openChangePasswordPopup()"
      >
        {{ t('COREWEBCLIENT/ACTION_CHANGE_PASSWORD') }}
      </span>
      <span v-if="!isSaving" class="button" @click="save()">
        {{ t('COREWEBCLIENT/ACTION_SAVE') }}
      </span>
      <span v-else class="button">
        {{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}
      </span>
    </div>
  </div>
</template>
