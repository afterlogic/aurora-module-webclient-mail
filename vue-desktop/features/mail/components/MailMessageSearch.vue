<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

import AppDatePicker from '@/commons/components/AppDatePicker.vue'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { SearchFoldersMode } from '../config/searchFoldersMode'
import { useMailMessageListContext } from '../composables/useMailMessageListContext'
import { useSearchHighlighter } from '../composables/useSearchHighlighter'

const {
  isFocused,
  isAdvancedSearch,
  searchHighlightedInputFormatted,
  searchInput,
  searchInputFrom,
  searchInputTo,
  searchInputSubject,
  searchInputText,
  searchAttachmentsCheckbox,
  searchAttachments,
  searchDateStart,
  searchDateEnd,
  selectedSearchFoldersMode,
  selectedSearchFoldersModeText,
  allowAdvancedSearch,
  isStarredFolder,
  onSearchClick,
  onAdvancedSearchClick,
  selectFolderSearch,
} = useMailMessageListContext()

const settingsStore = useSettingsStore()

const editableRef = ref<HTMLDivElement | null>(null)
const foldersSearchOpen = ref(false)
const foldersSearchSelectRef = ref<HTMLElement | null>(null)
const searchFromFocus = ref(false)
const searchToFocus = ref(false)
const searchSubjectFocus = ref(false)
const searchTextFocus = ref(false)
const searchDateStartFocus = ref(false)
const searchDateEndFocus = ref(false)

const attachmentsPlaceholder = computed(() => t('MAILWEBCLIENT/LABEL_HAS_ATTACHMENTS'))

const searchHighlighter = useSearchHighlighter(
  editableRef,
  searchInput,
  searchHighlightedInputFormatted,
)

function onEditableBlur(): void {
  isFocused.value = false
  searchHighlighter.syncFromExternal()
}

function onEditableKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter') {
    event.preventDefault()
    onSearchClick()
  }
}

function onAttachmentsLabelClick(): void {
  searchAttachmentsCheckbox.value = !searchAttachmentsCheckbox.value
}

function toggleFoldersSearch(event: MouseEvent): void {
  event.stopPropagation()
  setFoldersSearchOpen(!foldersSearchOpen.value)
}

function onFoldersModeSelect(mode: string): void {
  selectFolderSearch(mode)
  setFoldersSearchOpen(false)
}

let documentClickListener: ((event: MouseEvent) => void) | null = null

function detachDocumentClickListener(): void {
  if (documentClickListener) {
    document.removeEventListener('click', documentClickListener)
    documentClickListener = null
  }
}

function setFoldersSearchOpen(value: boolean): void {
  foldersSearchOpen.value = value

  if (!value) {
    detachDocumentClickListener()
    return
  }

  window.setTimeout(() => {
    documentClickListener = (event: MouseEvent) => {
      const root = foldersSearchSelectRef.value

      if (root && !root.contains(event.target as Node)) {
        setFoldersSearchOpen(false)
      }
    }

    document.addEventListener('click', documentClickListener)
  }, 0)
}

onUnmounted(() => {
  detachDocumentClickListener()
})
</script>

<template>
  <span class="search_block" data-test-id="mail-search">
    <span
      class="input"
      :class="{ focus: isFocused, search_block_expand: isAdvancedSearch }"
    >
      <span class="icon search"></span>
      <input class="field hide" spellcheck="false" type="text" :value="searchHighlightedInputFormatted" />
      <div
        ref="editableRef"
        class="field"
        data-test-id="mail-search-input"
        contenteditable="true"
        spellcheck="false"
        @focus="isFocused = true"
        @blur="onEditableBlur"
        @keyup="searchHighlighter.onKeyup"
        @keydown="onEditableKeydown"
        @paste="searchHighlighter.onPaste"
      ></div>
      <div class="fields extended" data-test-id="mail-advanced-search">
        <span class="search_fieldset">
          <span class="section">
            <span
              class="row text"
              :class="{ focused: searchFromFocus, filled: searchInputFrom.length > 0 }"
            >
              <label for="search_from" class="label placeholder">{{ t('MAILWEBCLIENT/LABEL_FROM') }}</label>
              <input
                id="search_from"
                v-model="searchInputFrom"
                class="value input"
                spellcheck="false"
                type="text"
                @blur="searchFromFocus = false"
                @focus="searchFromFocus = true"
                @keydown.enter.prevent="onSearchClick"
              />
            </span>
            <span
              class="row text"
              :class="{ focused: searchSubjectFocus, filled: searchInputSubject.length > 0 }"
            >
              <label for="search_subject" class="label placeholder">{{ t('MAILWEBCLIENT/LABEL_SUBJECT') }}</label>
              <input
                id="search_subject"
                v-model="searchInputSubject"
                class="value input"
                data-test-id="mail-adv-subject"
                spellcheck="false"
                type="text"
                @blur="searchSubjectFocus = false"
                @focus="searchSubjectFocus = true"
                @keydown.enter.prevent="onSearchClick"
              />
            </span>
            <span class="row text">
              <span
                class="row date since"
                :class="{ focused: searchDateStartFocus, filled: searchDateStart.length > 0 }"
              >
                <label for="search_date_start" class="label placeholder">{{ t('MAILWEBCLIENT/LABEL_SINCE') }}</label>
                <AppDatePicker
                  v-model="searchDateStart"
                  input-id="search_date_start"
                  input-variant="plain"
                  :date-format="settingsStore.mailMessageListSettings.userDateFormat"
                  @blur="searchDateStartFocus = false"
                  @enter="onSearchClick"
                  @focus="searchDateStartFocus = true"
                />
              </span>
            </span>
          </span>
          <span class="section">
            <span
              class="row text"
              :class="{ focused: searchToFocus, filled: searchInputTo.length > 0 }"
            >
              <label for="search_to" class="label placeholder">{{ t('MAILWEBCLIENT/LABEL_TO') }}</label>
              <input
                id="search_to"
                v-model="searchInputTo"
                class="value input"
                spellcheck="false"
                type="text"
                @blur="searchToFocus = false"
                @focus="searchToFocus = true"
                @keydown.enter.prevent="onSearchClick"
              />
            </span>
            <span
              class="row text"
              :class="{ focused: searchTextFocus, filled: searchInputText.length > 0 }"
            >
              <label for="search_text" class="label placeholder">{{ t('MAILWEBCLIENT/LABEL_TEXT') }}</label>
              <input
                id="search_text"
                v-model="searchInputText"
                class="value input"
                spellcheck="false"
                type="text"
                @blur="searchTextFocus = false"
                @focus="searchTextFocus = true"
                @keydown.enter.prevent="onSearchClick"
              />
            </span>
            <span class="row text">
              <span
                class="row date till"
                :class="{ focused: searchDateEndFocus, filled: searchDateEnd.length > 0 }"
              >
                <label for="search_date_end" class="label placeholder">{{ t('MAILWEBCLIENT/LABEL_TILL') }}</label>
                <AppDatePicker
                  v-model="searchDateEnd"
                  input-id="search_date_end"
                  input-variant="plain"
                  :date-format="settingsStore.mailMessageListSettings.userDateFormat"
                  @blur="searchDateEndFocus = false"
                  @enter="onSearchClick"
                  @focus="searchDateEndFocus = true"
                />
              </span>
            </span>
          </span>
          <span class="section attachments">
            <span class="row attachments" :class="{ filled: searchAttachments.length > 0 }">
              <label class="custom_checkbox" :class="{ checked: searchAttachmentsCheckbox }">
                <span class="icon"></span>
                <input id="attachments" v-model="searchAttachmentsCheckbox" type="checkbox" />
              </label>
              <span class="attachment_name">
                <label
                  for="search_attachments"
                  class="label placeholder"
                  style="cursor: pointer"
                  @click="onAttachmentsLabelClick"
                >
                  {{ attachmentsPlaceholder }}
                </label>
                <input
                  id="search_attachments"
                  v-model="searchAttachments"
                  disabled
                  class="value input"
                  spellcheck="false"
                  type="text"
                  @keydown.enter.prevent="onSearchClick"
                />
              </span>
            </span>
          </span>
          <div class="buttons">
            <div
              v-if="!isStarredFolder"
              class="folders_search"
              :class="{ folders_search_expand: isAdvancedSearch }"
            >
              <span class="folders_search_label">{{ t('MAILWEBCLIENT/LABEL_SEARCH_IN') }}</span>
              <span
                ref="foldersSearchSelectRef"
                class="folders_search_select"
                :class="{ expand: foldersSearchOpen }"
                v-tooltip="'MAILWEBCLIENT/LABEL_SEARCH_IN'"
              >
                <span class="link control" @click="toggleFoldersSearch">{{ selectedSearchFoldersModeText }}</span>
                <span class="dropdown">
                  <span class="dropdown_helper">
                    <span class="dropdown_arrow"><span></span></span>
                    <span class="dropdown_content">
                      <span
                        class="item"
                        :class="{ selected: selectedSearchFoldersMode === SearchFoldersMode.Current }"
                        @click="onFoldersModeSelect(SearchFoldersMode.Current)"
                      >
                        {{ t('MAILWEBCLIENT/LABEL_SEARCH_CURRENT_FOLDER') }}
                      </span>
                      <span
                        class="item"
                        :class="{ selected: selectedSearchFoldersMode === SearchFoldersMode.Sub }"
                        @click="onFoldersModeSelect(SearchFoldersMode.Sub)"
                      >
                        {{ t('MAILWEBCLIENT/LABEL_SEARCH_CURRENT_FOLDER_AND_SUBFOLDERS') }}
                      </span>
                      <span
                        class="item"
                        :class="{ selected: selectedSearchFoldersMode === SearchFoldersMode.All }"
                        @click="onFoldersModeSelect(SearchFoldersMode.All)"
                      >
                        {{ t('MAILWEBCLIENT/LABEL_SEARCH_ALL_FOLDERS') }}
                      </span>
                    </span>
                  </span>
                </span>
              </span>
            </div>
            <div style="flex-grow: 1"></div>
            <span class="button" data-test-id="mail-adv-search-submit" @click="onSearchClick">{{ t('COREWEBCLIENT/ACTION_SEARCH') }}</span>
          </div>
        </span>
      </div>
    </span>

    <span v-if="allowAdvancedSearch" class="control">
      <span
        class="icon"
        data-test-id="mail-search-advanced"
        :class="{ search_block_expand: isAdvancedSearch }"
        v-tooltip="'MAILWEBCLIENT/ACTION_OPEN_ADVANCED_SEARCH'"
        @click="onAdvancedSearchClick"
      ></span>
    </span>
  </span>
</template>
