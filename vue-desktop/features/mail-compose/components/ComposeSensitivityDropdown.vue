<script setup lang="ts">
import { computed } from 'vue'

import { useDropdownExpand } from '@/commons/composables/useDropdownExpand'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { COMPOSE_SENSITIVITY, type ComposeSensitivity } from '../config/sensitivity'
import { useComposeForm } from '../composables/useComposeForm'

const settingsStore = useSettingsStore()
const { state } = useComposeForm()
const { isExpanded, rootRef, setExpanded, toggleExpanded } = useDropdownExpand()

const showDropdown = computed(() => settingsStore.mailSensitivityModuleSettings.isAvailable)

const sensitivityOptions: { value: ComposeSensitivity; labelKey: string }[] = [
  {
    value: COMPOSE_SENSITIVITY.Nothing,
    labelKey: 'MAILSENSITIVITYWEBCLIENTPLUGIN/ACTION_SET_NOTHING',
  },
  {
    value: COMPOSE_SENSITIVITY.Confidential,
    labelKey: 'MAILSENSITIVITYWEBCLIENTPLUGIN/ACTION_SET_CONFIDENTIAL',
  },
  {
    value: COMPOSE_SENSITIVITY.Private,
    labelKey: 'MAILSENSITIVITYWEBCLIENTPLUGIN/ACTION_SET_PRIVATE',
  },
  {
    value: COMPOSE_SENSITIVITY.Personal,
    labelKey: 'MAILSENSITIVITYWEBCLIENTPLUGIN/ACTION_SET_PERSONAL',
  },
]

function selectSensitivity(value: ComposeSensitivity): void {
  state.selectedSensitivity = value
  setExpanded(false)
}
</script>

<template>
  <span
    v-if="showDropdown"
    ref="rootRef"
    class="item sensitivity"
    :class="{ expand: isExpanded }"
    :title="t('MAILSENSITIVITYWEBCLIENTPLUGIN/ACTION_CHANGE_SENSITIVITY')"
    @click.stop="toggleExpanded"
  >
    <span class="icon"></span>
    <span class="text">{{ t('MAILSENSITIVITYWEBCLIENTPLUGIN/ACTION_CHANGE_SENSITIVITY') }}</span>
    <span class="icon arrow"></span>
    <span class="dropdown">
      <span class="dropdown_helper">
        <span class="dropdown_arrow"><span></span></span>
        <span class="dropdown_content">
          <span
            v-for="option in sensitivityOptions"
            :key="option.value"
            class="item"
            :class="{ selected: state.selectedSensitivity === option.value }"
            @click.stop="selectSensitivity(option.value)"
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
  name: 'ComposeSensitivityDropdown',
}
</script>
