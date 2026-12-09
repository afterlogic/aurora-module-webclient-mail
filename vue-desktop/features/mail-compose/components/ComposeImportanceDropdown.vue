<script setup lang="ts">
import { useDropdownExpand } from '@/commons/composables/useDropdownExpand'
import { t } from '@/commons/i18n/i18n'

import { COMPOSE_IMPORTANCE, type ComposeImportance } from '../config/importance'
import { useComposeForm } from '../composables/useComposeForm'

const { state } = useComposeForm()
const { isExpanded, rootRef, setExpanded, toggleExpanded } = useDropdownExpand()

const importanceOptions: { value: ComposeImportance; labelKey: string }[] = [
  { value: COMPOSE_IMPORTANCE.Low, labelKey: 'MAILWEBCLIENT/ACTION_SET_LOW_IMPORTANCE' },
  { value: COMPOSE_IMPORTANCE.Normal, labelKey: 'MAILWEBCLIENT/ACTION_SET_NORMAL_IMPORTANCE' },
  { value: COMPOSE_IMPORTANCE.High, labelKey: 'MAILWEBCLIENT/ACTION_SET_HIGH_IMPORTANCE' },
]

function selectImportance(value: ComposeImportance): void {
  state.selectedImportance = value
  setExpanded(false)
}
</script>

<template>
  <span
    ref="rootRef"
    class="item importance"
    :class="{ expand: isExpanded }"
    :title="t('MAILWEBCLIENT/ACTION_CHANGE_IMPORTANCE')"
    @click.stop="toggleExpanded"
  >
    <span class="icon"></span>
    <span class="text">{{ t('MAILWEBCLIENT/ACTION_CHANGE_IMPORTANCE') }}</span>
    <span class="icon arrow"></span>
    <span class="dropdown">
      <span class="dropdown_helper">
        <span class="dropdown_arrow"><span></span></span>
        <span class="dropdown_content">
          <span
            v-for="option in importanceOptions"
            :key="option.value"
            class="item"
            :class="{ selected: state.selectedImportance === option.value }"
            @click.stop="selectImportance(option.value)"
          >
            {{ t(option.labelKey) }}
          </span>
        </span>
      </span>
    </span>
  </span>
</template>

<script lang="ts">
export default {
  name: 'ComposeImportanceDropdown',
}
</script>
