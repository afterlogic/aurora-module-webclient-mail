<script setup lang="ts">
import ComposePanels from './ComposePanels.vue'
import ComposePopup from './ComposePopup.vue'
</script>

<template>
  <ComposePopup>
    <ComposePanels />
  </ComposePopup>
</template>

<script lang="ts">
export default {
  name: 'ComposePopupModal',
}
</script>
