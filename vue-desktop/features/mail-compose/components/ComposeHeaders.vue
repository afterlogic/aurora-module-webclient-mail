<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/commons/i18n/i18n'

import ComposeRecipientInput from './ComposeRecipientInput.vue'
import ComposeAutoEncryptNotice from './ComposeAutoEncryptNotice.vue'
import ComposeDemoNotice from './ComposeDemoNotice.vue'
import { useComposeForm } from '../composables/useComposeForm'
import { useComposeOpenPgp } from '../composables/useComposeOpenPgp'
import { useComposeRoute } from '../composables/useComposeRoute'
import { useMailCurrentAccountId } from '@/features/mail/composables/useMailCurrentAccountId'
import { isComposeNewTab } from '../utils/isComposeNewTab'
import { getComposeMessageRowControllers } from '../utils/composePluginRegistry'
import type { ComposeRecipient } from '../types/recipient'

const messageRowControllers = computed(() =>
  getComposeMessageRowControllers().filter((controller) => controller.component),
)

const {
  state,
  showSenderSelector,
  fromEmail,
  senderOptions,
  selectedSender,
  setSelectedSenderId,
  toggleHeadersCompressed,
  showCc,
  showBcc,
  ccInputRef,
  bccInputRef,
  toInputRef,
  subjectInputRef,
} = useComposeForm()
const { disableHeadersEdit, disableFromEdit } = useComposeOpenPgp()
const { accountId } = useComposeRoute()
const { currentAccountId } = useMailCurrentAccountId()

const isNewTab = isComposeNewTab()

const showFrom = computed(() => {
  if (state.headersCompressed) {
    return false
  }

  return (
    isNewTab ||
    showSenderSelector.value ||
    (selectedSender.value?.accountId ?? accountId.value) !== currentAccountId.value
  )
})
const showCcRow = computed(() => state.visibleCc && !state.headersCompressed)
const showBccRow = computed(() => state.visibleBcc && !state.headersCompressed)
const showSubject = computed(() => !state.headersCompressed)
const showCcSwitcher = computed(() => !state.visibleCc && !disableHeadersEdit.value && !state.headersCompressed)
const showBccSwitcher = computed(() => !state.visibleBcc && !disableHeadersEdit.value && !state.headersCompressed)

function collectEmails(recipients: ComposeRecipient[]): string[] {
  return recipients
    .map((recipient) => recipient.email)
    .filter((email) => email.trim() !== '')
}

const allComposeEmails = computed(() => [
  ...collectEmails(state.toRecipients),
  ...collectEmails(state.ccRecipients),
  ...collectEmails(state.bccRecipients),
])

const toExceptEmails = computed(() => allComposeEmails.value)
const ccExceptEmails = computed(() => allComposeEmails.value)
const bccExceptEmails = computed(() => allComposeEmails.value)

function onSenderChange(event: Event): void {
  const target = event.target

  if (!(target instanceof HTMLSelectElement)) {
    return
  }

  setSelectedSenderId(target.value)
}
</script>

<template>
  <div class="panel_top">
    <span
      class="table-compressor"
      :class="{ compressed: state.headersCompressed }"
      @click="toggleHeadersCompressed"
    >
      <span class="arrow"></span>
    </span>

    <ComposeDemoNotice />

    <ComposeAutoEncryptNotice />

    <table class="fields">
      <tbody>
        <tr v-if="showFrom" class="from">
          <td class="label">
            <span>{{ t('MAILWEBCLIENT/LABEL_FROM') }}</span>:
          </td>
          <td class="value">
            <div class="compose_from_wrapper">
              <div v-if="showSenderSelector && disableFromEdit" class="disable_mask" />
              <select
                v-if="showSenderSelector"
                class="input compose_from_select"
                data-test-id="mail-compose-from"
                tabindex="1"
                :value="state.selectedSenderId"
                :disabled="disableFromEdit"
                @change="onSenderChange"
              >
              <option
                v-for="sender in senderOptions"
                :key="sender.id"
                :value="sender.id"
              >
                {{ sender.fullEmail }}
              </option>
            </select>
            <span v-else class="not_editable">{{ fromEmail }}</span>
            </div>
          </td>
        </tr>

        <tr class="to">
          <td class="label">
            <span>{{ t('MAILWEBCLIENT/LABEL_TO') }}</span>:
          </td>
          <td class="value">
            <table>
              <tbody>
                <tr>
                  <td id="selenium_compose_toaddr" class="value" style="width: 100%" data-test-id="mail-compose-to">
                    <ComposeRecipientInput
                      ref="toInputRef"
                      v-model="state.toRecipients"
                      :tabindex="2"
                      :except-emails="toExceptEmails"
                      :disabled="disableHeadersEdit"
                    />
                  </td>
                  <td class="value">
                    <span
                      v-if="showCcSwitcher"
                      class="link show_cc"
                      data-test-id="mail-compose-show-cc"
                      @click="showCc"
                    >
                      {{ t('MAILWEBCLIENT/ACTION_SHOW_CC') }}
                    </span>
                    <span
                      v-if="showBccSwitcher"
                      class="link show_bcc"
                      data-test-id="mail-compose-show-bcc"
                      @click="showBcc"
                    >
                      {{ t('MAILWEBCLIENT/ACTION_SHOW_BCC') }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>

        <tr v-if="showCcRow" class="cc">
          <td class="label">
            <span>{{ t('COREWEBCLIENT/LABEL_CC') }}</span>:
          </td>
          <td class="value" data-test-id="mail-compose-cc">
            <ComposeRecipientInput
              ref="ccInputRef"
              v-model="state.ccRecipients"
              :tabindex="3"
              :except-emails="ccExceptEmails"
              :disabled="disableHeadersEdit"
            />
          </td>
        </tr>

        <tr v-if="showBccRow" class="bcc">
          <td class="label">
            <span>{{ t('COREWEBCLIENT/LABEL_BCC') }}</span>:
          </td>
          <td class="value" data-test-id="mail-compose-bcc">
            <ComposeRecipientInput
              ref="bccInputRef"
              v-model="state.bccRecipients"
              :tabindex="4"
              :except-emails="bccExceptEmails"
              :disabled="disableHeadersEdit"
            />
          </td>
        </tr>

        <tr v-if="showSubject" class="subject">
          <td class="label">
            <span>{{ t('MAILWEBCLIENT/LABEL_SUBJECT') }}</span>:
          </td>
          <td class="value">
            <input
              id="selenium_compose_subject"
              ref="subjectInputRef"
              v-model="state.subject"
              type="text"
              class="input"
              maxlength="1000"
              tabindex="5"
              data-test-id="mail-compose-subject"
            />
          </td>
        </tr>

        <template v-if="!state.headersCompressed">
          <tr
            v-for="controller in messageRowControllers"
            :key="controller.id"
            class="compose_message_row_plugin"
          >
            <td colspan="2">
              <component :is="controller.component" />
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeHeaders',
}
</script>

<style scoped>
.compose_from_select {
  font-size: 13pt;
  width: 100%;
}

.compose_from_wrapper {
  position: relative;
}

.compose_from_wrapper .disable_mask {
  bottom: 0;
  left: 0;
  position: absolute;
  right: 0;
  top: 0;
  z-index: 1;
}
</style>
