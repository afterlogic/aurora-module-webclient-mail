<script setup lang="ts">
import { useComposeLifecycle } from '../composables/useComposeLifecycle'
import { useComposePopup } from '../composables/useComposePopup'

defineProps<{
  saveAndCloseTooltip: string
}>()

const { saveAndClose } = useComposeLifecycle()
const { minimize, openInNewTab } = useComposePopup()

function onSaveAndCloseClick(): void {
  void saveAndClose()
}

function onOpenInNewTabClick(): void {
  openInNewTab()
}
</script>

<template>
  <span
    class="item save_and_close"
    :title="saveAndCloseTooltip"
    @click.prevent="onSaveAndCloseClick"
  >
    <span class="icon"></span>
  </span>

  <span
    class="item new_window"
    v-tooltip="'MAILWEBCLIENT/ACTION_OPEN_IN_NEW_WINDOW'"
    @click.prevent="onOpenInNewTabClick"
  >
    <span class="icon"></span>
  </span>

  <span
    class="item minimize"
    v-tooltip="'MAILWEBCLIENT/ACTION_MINIMIZE'"
    @click.prevent="minimize"
  >
    <span class="icon"></span>
  </span>
</template>

<script lang="ts">
export default {
  name: 'ComposePopupButtons',
}
</script>
