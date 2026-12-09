<script setup lang="ts">
import { toRef } from 'vue'

import { useMailCustomLabelsForMessage } from '../stores/mailCustomLabels.store'

const props = defineProps<{
  messageLongUid: string
}>()

const customLabels = useMailCustomLabelsForMessage(toRef(props, 'messageLongUid'))
</script>

<template>
  <span
    v-for="label in customLabels"
    :key="label.id"
    class="custom_marker"
    :class="label.cssClass"
  >
    {{ label.text }}
  </span>
</template>
