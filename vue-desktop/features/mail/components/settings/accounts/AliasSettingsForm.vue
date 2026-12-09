<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useMailAccountsSettings } from '../../../composables/useMailAccountsSettings'
import { useAliasSettingsForm } from '../../../composables/useAliasSettingsForm'
import type { MailAlias } from '../../../types/mailAccountSettings'

const props = defineProps<{ alias: MailAlias }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
  removed: []
}>()

const { refetchChildren } = useMailAccountsSettings()
const aliasRef = computed(() => props.alias)

const {
  friendlyName,
  disableRemoveAlias,
  isSaving,
  populate,
  hasUnsavedChanges,
  save,
  removeAlias,
} = useAliasSettingsForm(aliasRef, refetchChildren)

watch(() => props.alias, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

async function remove(): Promise<void> {
  await removeAlias()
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
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_YOUR_NAME') }}</span>
        <input v-model="friendlyName" class="value input" spellcheck="false" type="text" />
      </div>
      <div v-if="!disableRemoveAlias" class="row remove_account">
        <span class="link" @click="remove()">{{ t('MAILWEBCLIENT/ACTION_REMOVE_ALIAS') }}</span>
      </div>
    </div>
    <div class="buttons">
      <span v-if="!isSaving" class="button" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>
