<script setup lang="ts">
import { onMounted, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useAccountAllowBlockListsSettingsForm } from '../../../composables/useAccountAllowBlockListsSettingsForm'

const props = defineProps<{ accountId: number }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const { spamScore, allowList, blockList, isSaving, populate, hasUnsavedChanges, save, refetch } =
  useAccountAllowBlockListsSettingsForm(() => props.accountId)

watch(() => props.accountId, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', {
    hasUnsavedChanges,
    revert: populate,
    onShow: () => {
      void refetch()
      populate()
    },
  })
}
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_SPAM_SCORE') }}</span>
        <input v-model="spamScore" class="input spam_score_input" type="text" />
      </div>
      <div class="row message">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_BLOCK_LIST') }}</span>
        <textarea v-model="blockList" class="input"></textarea>
      </div>
      <div class="row message">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_ALLOW_LIST') }}</span>
        <textarea v-model="allowList" class="input"></textarea>
      </div>
      <div class="row hint">
        <span>{{ t('MAILWEBCLIENT/HINT_ALLOW_BLOCK_LIST') }}</span>
      </div>
    </div>
    <div class="buttons">
      <span v-if="!isSaving" class="button" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>

<style scoped>
.spam_score_input {
  width: 100px;
}
</style>
