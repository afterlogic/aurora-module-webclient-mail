<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import SignatureHtmlEditor from './SignatureHtmlEditor.vue'
import {
  getAliasDisplayEmail,
  getIdentityDisplayEmail,
  useMailAccountsSettings,
} from '../../../composables/useMailAccountsSettings'
import { useAccountSignatureSettingsForm } from '../../../composables/useAccountSignatureSettingsForm'
import type { MailAlias, MailFetcher, MailIdentity } from '../../../types/mailAccountSettings'
import { getMailAccountsFromBootstrap } from '../../../utils/updateMailAccountsBootstrap'

const props = defineProps<{
  accountId: number
  identity?: MailIdentity | null
  fetcher?: MailFetcher | null
  alias?: MailAlias | null
}>()

const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const { refetchChildren } = useMailAccountsSettings()

const signatureOptions = computed(() => {
  if (props.identity) {
    const account = getMailAccountsFromBootstrap().find(
      (entry) => entry.AccountID === props.accountId,
    )

    return {
      entityType: 'identity' as const,
      getUseSignature: () => props.identity?.UseSignature ?? false,
      getSignature: () => props.identity?.Signature ?? '',
      getAllowEditSignature: (): boolean =>
        (account?.AllowEditSignature ?? true) || !(props.identity?.AccountPart ?? false),
      buildSaveParameters: (useSignature: boolean, signature: string) => {
        const parameters: Record<string, unknown> = {
          AccountID: props.accountId,
          UseSignature: useSignature,
          Signature: signature,
        }

        if (!props.identity?.AccountPart) {
          parameters.IdentityId = props.identity?.EntityId
        }

        return parameters
      },
    }
  }

  if (props.fetcher) {
    return {
      entityType: 'fetcher' as const,
      getUseSignature: () => props.fetcher?.UseSignature ?? false,
      getSignature: () => props.fetcher?.Signature ?? '',
      getAllowEditSignature: (): boolean => true,
      buildSaveParameters: (useSignature: boolean, signature: string) => ({
        AccountID: props.accountId,
        FetcherId: props.fetcher?.EntityId,
        UseSignature: useSignature,
        Signature: signature,
      }),
    }
  }

  if (props.alias) {
    return {
      entityType: 'alias' as const,
      getUseSignature: () => props.alias?.UseSignature ?? false,
      getSignature: () => props.alias?.Signature ?? '',
      getAllowEditSignature: (): boolean => true,
      buildSaveParameters: (useSignature: boolean, signature: string) => ({
        AccountID: props.accountId,
        AliasId: props.alias?.EntityId,
        UseSignature: useSignature,
        Signature: signature,
      }),
    }
  }

  const account = getMailAccountsFromBootstrap().find((entry) => entry.AccountID === props.accountId)

  return {
    entityType: 'account' as const,
    getUseSignature: () => account?.UseSignature ?? false,
    getSignature: () => account?.Signature ?? '',
    getAllowEditSignature: (): boolean => account?.AllowEditSignature ?? true,
    buildSaveParameters: (useSignature: boolean, signature: string) => ({
      AccountID: props.accountId,
      UseSignature: useSignature,
      Signature: signature,
    }),
  }
})

const { useSignature, signature, allowEditSignature, isSaving, populate, hasUnsavedChanges, save } =
  useAccountSignatureSettingsForm(signatureOptions)

const signatureHeading = computed(() => {
  if (props.identity) {
    return getIdentityDisplayEmail(props.identity)
  }

  if (props.alias) {
    return getAliasDisplayEmail(props.alias)
  }

  return ''
})

watch([() => props.accountId, () => props.identity, () => props.fetcher, () => props.alias], emitLifecycle, {
  immediate: true,
})
onMounted(emitLifecycle)

async function saveSignature(): Promise<void> {
  await save()
  await refetchChildren()
}

function emitLifecycle(): void {
  emit('registerLifecycle', { hasUnsavedChanges, revert: populate, onShow: populate })
}
</script>

<template>
  <div class="fields" data-test-id="settings-mail-signature">
    <div class="fieldset">
      <div v-if="signatureHeading" class="row hint">
        <span class="value">{{ signatureHeading }}</span>
      </div>
      <div class="row">
        <label
          class="custom_radio"
          data-test-id="settings-mail-signature-off"
          :class="{ checked: !useSignature, disabled: !allowEditSignature }"
        >
          <span class="icon"></span>
          <input v-model="useSignature" type="radio" :value="false" :disabled="!allowEditSignature" />
        </label>
        <label :class="{ disabled: !allowEditSignature }">{{ t('COREWEBCLIENT/LABEL_NO_SIGNATURE') }}</label>
      </div>
      <div class="row editor_row">
        <label
          class="custom_radio"
          data-test-id="settings-mail-signature-on"
          :class="{ checked: useSignature, disabled: !allowEditSignature }"
        >
          <span class="icon"></span>
          <input v-model="useSignature" type="radio" :value="true" :disabled="!allowEditSignature" />
        </label>
        <SignatureHtmlEditor
          v-model="signature"
          :disabled="!allowEditSignature || !useSignature"
        />
      </div>
      <div v-if="allowEditSignature" class="hint">
        {{ t('MAILWEBCLIENT/INFO_IMAGE_DRAGNDROP') }}
      </div>
    </div>
    <div class="buttons">
      <span v-if="!isSaving" class="button" data-test-id="settings-mail-signature-save" @click="saveSignature()">
        {{ t('COREWEBCLIENT/ACTION_SAVE') }}
      </span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>

<style scoped>
.editor_row {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
</style>
