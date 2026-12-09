<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import { useMailSettingsForm } from '../../composables/useMailSettingsForm'

const {
  mailsPerPage,
  starredMessagesSource,
  allowAutosaveInDrafts,
  allowChangeInputDirection,
  showMessagesCountInFolderList,
  layoutMode,
  allowChangeLayout,
  allowChangeStarredMessagesSource,
  allowShowMessagesCountInFolderList,
  isRtl,
  allowMailto,
  mailsPerPageValues,
  layoutModeValues,
  starredMessagesSourceValues,
  isSaving,
  save,
  onRegisterMailto,
} = useMailSettingsForm()
</script>

<template>
  <div class="panel_top">
    <h2 class="settings_heading">
      {{ t('MAILWEBCLIENT/HEADING_SETTINGS_TAB') }}
    </h2>
  </div>
  <div class="panel_center">
    <div class="fields">
      <div class="fieldset">
        <div v-if="allowChangeLayout" class="row">
          <span class="label">{{ t('MAILWEBCLIENT/LABEL_LAYOUT') }}</span>
          <select v-model="layoutMode" class="value input" data-test-id="settings-mail-layout">
            <option
              v-for="option in layoutModeValues"
              :key="option.value"
              :value="option.value"
            >
              {{ option.text }}
            </option>
          </select>
        </div>
        <div class="row">
          <span class="label">{{ t('MAILWEBCLIENT/LABEL_MESSAGES_PER_PAGE') }}</span>
          <select v-model.number="mailsPerPage" class="value input">
            <option
              v-for="value in mailsPerPageValues"
              :key="value"
              :value="value"
            >
              {{ value }}
            </option>
          </select>
        </div>
        <div v-if="allowChangeStarredMessagesSource" class="row">
          <span class="label">{{ t('MAILWEBCLIENT/LABEL_STARRED_MESSAGES_SOURCE') }}</span>
          <select v-model="starredMessagesSource" class="value input">
            <option
              v-for="option in starredMessagesSourceValues"
              :key="option.value"
              :value="option.value"
            >
              {{ option.text }}
            </option>
          </select>
        </div>
        <div class="row">
          <span class="value offset">
            <label class="custom_checkbox" :class="{ checked: allowAutosaveInDrafts }">
              <span class="icon"></span>
              <input
                id="allowAutosaveInDrafts"
                v-model="allowAutosaveInDrafts"
                type="checkbox"
              />
            </label>{{ ' ' }}<label for="allowAutosaveInDrafts">
              {{ t('MAILWEBCLIENT/LABEL_ALLOW_AUTOSAVE') }}
            </label>
          </span>
        </div>
        <div v-if="allowShowMessagesCountInFolderList" class="row">
          <span class="value offset">
            <label class="custom_checkbox" :class="{ checked: showMessagesCountInFolderList }">
              <span class="icon"></span>
              <input
                id="showMessagesCountInFolderList"
                v-model="showMessagesCountInFolderList"
                type="checkbox"
              />
            </label>{{ ' ' }}<label for="showMessagesCountInFolderList">
              {{ t('MAILWEBCLIENT/LABEL_SHOW_MESSAGES_COUNT_IN_FOLDER_LIST') }}
            </label>
          </span>
        </div>
        <div v-if="isRtl" class="row">
          <span class="value offset">
            <label class="custom_checkbox" :class="{ checked: allowChangeInputDirection }">
              <span class="icon"></span>
              <input
                id="allowChangeInputDirection"
                v-model="allowChangeInputDirection"
                type="checkbox"
              />
            </label>{{ ' ' }}<label for="allowChangeInputDirection">
              {{ t('MAILWEBCLIENT/LABEL_SHOW_INPUT_DIRECTION_BUTTONS') }}
            </label>
          </span>
        </div>
        <div v-if="isRtl" class="hint row">
          <span class="value offset">
            {{ t('MAILWEBCLIENT/INFO_SHOW_INPUT_DIRECTION_BUTTONS') }}
          </span>
        </div>
        <div v-if="allowMailto" class="row">
          <span class="value offset">
            <a class="link" href="javascript:void(0);" @click.prevent="onRegisterMailto()">
              {{ t('MAILWEBCLIENT/ACTION_REGISTER_MAILTO') }}
            </a>
          </span>
        </div>
        <div v-if="allowMailto" class="hint row">
          <span
            class="value offset"
            v-html="t('MAILWEBCLIENT/INFO_REGISTER_MAILTO', { type: 'html' })"
          />
        </div>
      </div>
      <div class="buttons">
        <span v-if="!isSaving" class="button" data-test-id="settings-mail-save" @click="save()">
          {{ t('COREWEBCLIENT/ACTION_SAVE') }}
        </span>
        <span v-else class="button">
          {{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}
        </span>
      </div>
    </div>
  </div>
</template>
