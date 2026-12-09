<script setup lang="ts">
import type { MessageViewerPanePlace } from '@/features/mail-compose/stores/composePopup.store'

import { useMessageViewerControllers } from '../composables/useMessageViewerControllers'

const props = defineProps<{
  place: MessageViewerPanePlace
}>()

const { controllers } = useMessageViewerControllers(props.place)
</script>

<template>
  <component
    :is="controller.component"
    v-for="controller in controllers"
    :key="controller.id"
  />
</template>

<script lang="ts">
export default {
  name: 'MessageViewerPaneControllers',
}
</script>
