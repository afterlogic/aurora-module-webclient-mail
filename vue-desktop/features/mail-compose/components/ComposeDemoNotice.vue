<script setup lang="ts">
import { computed } from 'vue'

import { useSettingsStore } from '@/commons/store'
import { t } from '@/commons/i18n/i18n'

const settingsStore = useSettingsStore()

const visible = computed(() => settingsStore.isDemo)
</script>

<template>
  <div v-if="visible" class="notice">
    {{ t('MAILWEBCLIENT/INFO_SEND_EMAIL_TO_DEMO_ONLY') }}
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeDemoNotice',
}
</script>
