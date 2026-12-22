<script setup lang="ts">
import { computed } from 'vue'

import CalendarIcalAttachment from '@/features/calendar/components/CalendarIcalAttachment.vue'
import { findCalendarIcalInExtend } from '@/features/calendar/types/calendarIcal'

import { useMailMessageViewerContext } from '../composables/useMailMessageViewerContext'

const viewer = useMailMessageViewerContext()

const ical = computed(() => {
  const message = viewer.message.value

  if (!message) {
    return null
  }

  return findCalendarIcalInExtend(message.extend)
})
</script>

<template>
  <CalendarIcalAttachment
    v-if="ical"
    :ical="ical"
    :to-addresses="viewer.message.value?.to ?? []"
    :from-email="viewer.message.value?.from[0]?.email ?? ''"
  />
</template>
