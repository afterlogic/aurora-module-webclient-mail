<script setup lang="ts">
import { useComposePopupStore } from '../stores/composePopup.store'

import ComposePopupHost from './ComposePopupHost.vue'

const composePopupStore = useComposePopupStore()
</script>

<template>
  <ComposePopupHost v-if="composePopupStore.isOpen" />
</template>
