<script setup lang="ts">
import { computed, onMounted, useId, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useMailAccountsSettings } from '../../../composables/useMailAccountsSettings'
import { useIdentitySettingsForm } from '../../../composables/useIdentitySettingsForm'
import type { MailIdentity } from '../../../types/mailAccountSettings'

const props = defineProps<{ identity: MailIdentity }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
  removed: []
}>()

const { refetchChildren } = useMailAccountsSettings()
const identityRef = computed(() => props.identity)
const defaultCheckboxId = useId()

const {
  isDefault,
  friendlyName,
  email,
  selectedEmail,
  emailList,
  disableRemoveIdentity,
  disableCheckbox,
  disableEditEmail,
  isSaving,
  populate,
  hasUnsavedChanges,
  save,
  removeIdentity,
} = useIdentitySettingsForm(identityRef, refetchChildren)

watch(() => props.identity, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

async function remove(): Promise<void> {
  await removeIdentity()
  emit('removed')
}

function emitLifecycle(): void {
  emit('registerLifecycle', { hasUnsavedChanges, revert: populate, onShow: populate })
}
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <label class="custom_checkbox" :class="{ checked: isDefault, disabled: disableCheckbox }">
          <span class="icon"></span>
          <input :id="defaultCheckboxId" v-model="isDefault" type="checkbox" :disabled="disableCheckbox" />
        </label>
        <label :for="defaultCheckboxId">{{ t('MAILWEBCLIENT/LABEL_IDENTITY_SET_DEFAULT') }}</label>
      </div>
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_YOUR_NAME') }}</span>
        <input
          v-model="friendlyName"
          class="value input"
          data-test-id="settings-identity-name"
          spellcheck="false"
          type="text"
          @keydown.enter.prevent="save()"
        />
      </div>
      <div class="row">
        <span class="label">{{ t('COREWEBCLIENT/LABEL_EMAIL') }}</span>
        <input
          v-if="emailList.length === 0"
          v-model="email"
          class="value input"
          spellcheck="false"
          type="text"
          :disabled="disableEditEmail"
          @keydown.enter.prevent="save()"
        />
        <select
          v-else
          v-model="selectedEmail"
          class="value input"
        >
          <option
            v-for="aliasEmail in emailList"
            :key="aliasEmail"
            :value="aliasEmail"
          >
            {{ aliasEmail }}
          </option>
        </select>
      </div>
      <div v-if="!disableRemoveIdentity" class="row remove_account">
        <span class="link" @click="remove()">{{ t('MAILWEBCLIENT/ACTION_REMOVE_IDENTITY') }}</span>
      </div>
    </div>
    <div class="buttons">
      <span v-if="!isSaving" class="button" data-test-id="settings-identity-save" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>
