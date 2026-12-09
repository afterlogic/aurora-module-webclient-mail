<script setup lang="ts">
import { onMounted, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useAccountFiltersSettingsForm } from '../../../composables/useAccountFiltersSettingsForm'
import type { MailFilter } from '../../../types/mailAccountSettings'
import {
  getFilterDependedFieldName,
  getFilterDependedText,
} from '../../../utils/parseMailFilterTemplate'
import FilterPartFolderSelect from './FilterPartFolderSelect.vue'
import FilterPartSelect from './FilterPartSelect.vue'

const props = defineProps<{ accountId: number }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const {
  filters,
  fieldOptions,
  conditionOptions,
  actionOptions,
  templateParts,
  folderOptions,
  isSaving,
  isLoading,
  isLoadError,
  populate,
  hasUnsavedChanges,
  addFilter,
  removeFilter,
  save,
  refetch,
  refetchFolders,
} = useAccountFiltersSettingsForm(() => props.accountId)

watch(() => props.accountId, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', {
    hasUnsavedChanges,
    revert: populate,
    onShow: () => {
      void refetch()
      void refetchFolders()
      populate()
    },
  })
}

function isDependedPartVisible(part: string, filter: MailFilter): boolean {
  const fieldName = getFilterDependedFieldName(part)

  if (fieldName === 'action') {
    return filter.Action !== 1
  }

  return false
}

function isTemplatePartVisible(part: string, filter: MailFilter): boolean {
  if (part === '%FOLDER%') {
    return filter.Action === 3
  }

  if (part === '%EMAIL%') {
    return filter.Action === 7
  }

  if (part.startsWith('%DEPENDED')) {
    return isDependedPartVisible(part, filter)
  }

  return true
}
</script>

<template>
  <div class="fields" data-test-id="settings-mail-filters">
    <span v-if="isLoadError" class="list_notification">
      <span class="description">{{ t('COREWEBCLIENT/ERROR_UNKNOWN') }}</span>
    </span>
    <template v-else>
      <div class="fieldset">
        <div>
          <div v-if="filters.length === 0 && !isLoading" class="hint">
            {{ t('MAILWEBCLIENT/INFO_NO_FILTERS_SPECIFIED') }}
          </div>
          <div v-if="filters.length === 0 && isLoading" class="hint">
            {{ t('MAILWEBCLIENT/INFO_LOADING_FILTERS') }}
          </div>
          <div
            v-for="(filter, index) in filters"
            :key="index"
            class="row filter"
            data-test-id="settings-mail-filter-row"
          >
            <div class="value">
              <span class="buttons">
                <span class="button" @click="removeFilter(index)">
                  {{ t('COREWEBCLIENT/ACTION_REMOVE') }}
                </span>
              </span>
              <div>
                <label class="custom_checkbox" :class="{ checked: filter.Enable }">
                  <span class="icon"></span>
                  <input v-model="filter.Enable" type="checkbox" />
                </label>
                <template v-for="(part, partIndex) in templateParts" :key="partIndex">
                  <FilterPartSelect
                    v-if="part === '%FIELD%'"
                    v-model.number="filter.Field"
                    :options="fieldOptions"
                  />
                  <FilterPartSelect
                    v-else-if="part === '%CONDITION%'"
                    v-model.number="filter.Condition"
                    :options="conditionOptions"
                  />
                  <input
                    v-else-if="part === '%STRING%'"
                    v-model="filter.Filter"
                    class="part input"
                    data-test-id="settings-mail-filter-value"
                    type="text"
                    spellcheck="false"
                  />
                  <FilterPartSelect
                    v-else-if="part === '%ACTION%'"
                    v-model.number="filter.Action"
                    :options="actionOptions"
                  />
                  <FilterPartFolderSelect
                    v-else-if="part === '%FOLDER%' && filter.Action === 3"
                    v-model="filter.FolderFullName"
                    :options="folderOptions"
                  />
                  <span v-else-if="part === '%EMAIL%' && filter.Action === 7" class="part field">
                    <input v-model="filter.Email" class="part input" type="text" spellcheck="false" />
                  </span>
                  <span
                    v-else-if="part.startsWith('%DEPENDED') && isDependedPartVisible(part, filter)"
                    class="part"
                  >
                    {{ getFilterDependedText(part) }}
                  </span>
                  <span v-else-if="isTemplatePartVisible(part, filter)" class="part">{{ part }}</span>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="!isLoading" class="buttons">
        <span class="button addlink" data-test-id="settings-mail-filter-add" @click="addFilter()">{{ t('MAILWEBCLIENT/ACTION_ADD_FILTER') }}</span>
        {{ ' ' }}
        <span v-if="!isSaving" class="button" data-test-id="settings-mail-filter-save" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
        <span v-else class="button">{{ t('MAILWEBCLIENT/INFO_SAVING') }}</span>
      </div>
    </template>
  </div>
</template>
