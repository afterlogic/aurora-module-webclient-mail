<script setup lang="ts">
import { isAppModuleConfigured } from '@/commons/utils/appModules'

import MailUnseenCountHost from './MailUnseenCountHost.vue'
</script>

<template>
  <MailUnseenCountHost v-if="isAppModuleConfigured('mail')" />
</template>
