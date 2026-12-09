<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import AppDatePicker from '@/commons/components/AppDatePicker.vue'
import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useSettingsStore } from '@/commons/store'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { t } from '@/commons/i18n/i18n'
import type { PredefinedScheduleOption } from '@/features/mail-scheduled-messages/utils/predefinedSchedule'
import {
  buildHalfHourTimeOptions,
  resolveScheduleUnix,
} from '@/features/mail-scheduled-messages/utils/predefinedSchedule'

const props = defineProps<{
  predefinedOptions: PredefinedScheduleOption[]
}>()

const { resolve, reject, registerEnterHandler } = useModalInstance()
const settingsStore = useSettingsStore()

const selectedUnix = ref(0)
const selectedDate = ref('')
const selectedTime = ref('')
const scheduleInProcess = ref(false)
const timeExpanded = ref(false)
const timeSelectorRef = ref<HTMLElement | null>(null)
const timeDropdownContentRef = ref<HTMLElement | null>(null)

const use24Hour = computed(() => is24HourTimeFormat())

const dateFormat = computed(() =>
  settingsStore.getString('CoreWebclient.DateFormat', 'MM/DD/YYYY'),
)

const timeOptions = computed(() => buildHalfHourTimeOptions(use24Hour.value))

const canSchedule = computed(
  () => selectedUnix.value > 0 && !scheduleInProcess.value,
)

let documentClickListener: ((event: MouseEvent) => void) | null = null

watch([selectedDate, selectedTime], () => {
  if (selectedDate.value === '' && selectedTime.value === '') {
    return
  }

  const unix = resolveScheduleUnix(
    selectedDate.value,
    selectedTime.value,
    dateFormat.value,
    use24Hour.value,
  )

  if (unix > 0) {
    selectedUnix.value = unix
  }
})

function detachDocumentClickListener(): void {
  if (documentClickListener) {
    document.removeEventListener('click', documentClickListener)
    documentClickListener = null
  }
}

function setTimeExpanded(value: boolean): void {
  timeExpanded.value = value

  if (!value) {
    detachDocumentClickListener()
    return
  }

  window.setTimeout(() => {
    documentClickListener = (event: MouseEvent) => {
      const root = timeSelectorRef.value

      if (root && !root.contains(event.target as Node)) {
        setTimeExpanded(false)
      }
    }

    document.addEventListener('click', documentClickListener)
  }, 0)

  void nextTick(() => {
    const contentEl = timeDropdownContentRef.value
    const selectedEl = contentEl?.querySelector('.item.selected') as HTMLElement | null

    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest' })
    }
  })
}

function toggleTimeDropdown(event: MouseEvent): void {
  event.stopPropagation()
  setTimeExpanded(!timeExpanded.value)
}

function selectTime(time: string): void {
  selectedTime.value = time
  setTimeExpanded(false)
}

function onTimeInput(event: Event): void {
  selectedTime.value = (event.target as HTMLInputElement).value
}

function selectPredefined(unix: number): void {
  if (selectedUnix.value === unix) {
    selectedUnix.value = 0
    selectedDate.value = ''
    selectedTime.value = ''
    return
  }

  selectedUnix.value = unix
  selectedDate.value = ''
  selectedTime.value = ''
}

function submit(): void {
  if (!canSchedule.value) {
    return
  }

  if (selectedUnix.value < Math.floor(Date.now() / 1000)) {
    return
  }

  scheduleInProcess.value = true
  resolve(selectedUnix.value)
}

function cancel(): void {
  if (scheduleInProcess.value) {
    return
  }

  reject(new Error('cancelled'))
}

onMounted(() => {
  registerEnterHandler(submit)
})

onUnmounted(() => {
  detachDocumentClickListener()
})
</script>

<template>
  <span class="popup_heading">{{ t('MAILSCHEDULEDMESSAGES/HEADING_POPUP_SCHEDULE_SENDING') }}</span>
  <div class="fields">
    <div class="row">
      <div class="items_list simple_list">
        <div
          v-for="option in props.predefinedOptions"
          :key="option.unix"
          class="item account"
          :class="{ selected: selectedUnix === option.unix }"
          @click="selectPredefined(option.unix)"
        >
          <span class="title">{{ option.leftLabel }}</span>
          <span class="title title_right">{{ option.rightLabel }}</span>
        </div>
      </div>
    </div>

    <div class="row row_select_datetime row_select_datetime_hint">
      <span>{{ t('MAILSCHEDULEDMESSAGES/LABEL_SELECT_DATE_AND_TIME') }}</span>
    </div>

    <div class="row row_select_datetime" style="display: flex;">
      <div style="white-space: nowrap; flex-grow: 1;">
        <AppDatePicker
          v-model="selectedDate"
          :date-format="dateFormat"
          input-variant="plain"
          input-class="input input_date"
          readonly
        />
      </div>
      <div
        ref="timeSelectorRef"
        class="custom_selector"
        style="max-width: 100px;"
        :class="{ expand: timeExpanded }"
        @click="toggleTimeDropdown"
      >
        <input
          class="input input_time"
          spellcheck="false"
          type="text"
          :value="selectedTime"
          @input="onTimeInput"
        />
        <span class="dropdown">
          <span class="dropdown_helper">
            <span class="dropdown_arrow"><span></span></span>
            <span ref="timeDropdownContentRef" class="dropdown_content">
              <span
                v-for="time in timeOptions"
                :key="time"
                class="item"
                :class="{ selected: selectedTime === time }"
                @click.stop="selectTime(time)"
              >
                {{ time }}
              </span>
            </span>
          </span>
        </span>
      </div>
    </div>

    <div class="buttons">
      <span
        v-if="!scheduleInProcess"
        class="button"
        :class="{ disabled: !canSchedule, unavailable: !canSchedule }"
        @click="submit"
      >
        {{ t('MAILSCHEDULEDMESSAGES/ACTION_SCHEDULE') }}
      </span>
      <span v-if="scheduleInProcess" class="button">
        {{ t('MAILSCHEDULEDMESSAGES/ACTION_SCHEDULE_IN_PROGRESS') }}
      </span>
      <span
        v-if="!scheduleInProcess"
        class="button secondary_button"
        @click="cancel"
      >
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeScheduleSendingModal',
}
</script>
