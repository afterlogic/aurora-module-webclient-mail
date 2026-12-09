<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { getBoolSetting } from '@/commons/utils/settings'
import { getMobileCredentialsHintText } from '@/commons/utils/mobileCredentials'

import type { MailServer } from '../../../types/mailAccountSettings'

const props = defineProps<{
  server: MailServer
}>()

const isDemo = computed(() => getBoolSetting('CoreWebclient.IsDemo', false))
const credentialsHintText = computed(() => getMobileCredentialsHintText())
const showExternalAccess = computed(() => props.server.SetExternalAccessServers)
</script>

<template>
  <!--
    v-show (not v-if): the reference (legacy) markup keeps this fieldset in
    the DOM and toggles `display:none` via a Knockout `visible` binding.
    An absent element (v-if) would make the preceding `.hint.row` become the
    fieldset's last DOM child, and `.row:last-child { margin-bottom: 0 }`
    would then strip its 14px bottom margin — a real, pixel-visible parity
    gap, not a load-timing race.
  -->
  <div v-show="showExternalAccess" class="fieldset fieldset_external_access_servers">
    <h2 class="subheading">{{ t('MAILWEBCLIENT/LABEL_EXTERNAL_ACCESS_SERVERS') }}</h2>
    <div class="hint">{{ t('MAILWEBCLIENT/LABEL_HINT_EXTERNAL_ACCESS_SERVERS') }}</div>

    <div class="fieldgroup">
      <div class="row">
        <span class="label" style="width: auto">{{ t('MAILWEBCLIENT/LABEL_IMAP_SERVER') }}</span>
        <span class="value">{{ server.ExternalAccessImapServer }}</span>
        <span class="label" style="width: auto; padding-left: 20px">{{ t('MAILWEBCLIENT/LABEL_PORT') }}</span>
        <span class="value">{{ server.ExternalAccessImapPort }}</span>
        <template v-if="server.ExternalAccessImapAlterPort">
          <span class="label" style="width: auto; padding-left: 20px">
            {{ t('MAILWEBCLIENT/LABEL_ALTERNATIVE_PORT') }}
          </span>
          <span class="value">{{ server.ExternalAccessImapAlterPort }}</span>
        </template>
        <span
          v-if="server.ExternalAccessImapUseSsl"
          class="label"
          style="width: auto; padding-left: 20px"
        >
          {{ t('MAILWEBCLIENT/LABEL_SSL_REQUIRED') }}
        </span>
      </div>

      <div v-if="server.ExternalAccessPop3Server" class="row">
        <span class="label" style="width: auto">{{ t('MAILWEBCLIENT/LABEL_POP3_SERVER') }}</span>
        <span class="value">{{ server.ExternalAccessPop3Server }}</span>
        <span class="label" style="width: auto; padding-left: 20px">{{ t('MAILWEBCLIENT/LABEL_PORT') }}</span>
        <span class="value">{{ server.ExternalAccessPop3Port }}</span>
        <template v-if="server.ExternalAccessPop3AlterPort">
          <span class="label" style="width: auto; padding-left: 20px">
            {{ t('MAILWEBCLIENT/LABEL_ALTERNATIVE_PORT') }}
          </span>
          <span class="value">{{ server.ExternalAccessPop3AlterPort }}</span>
        </template>
        <span
          v-if="server.ExternalAccessPop3UseSsl"
          class="label"
          style="width: auto; padding-left: 20px"
        >
          {{ t('MAILWEBCLIENT/LABEL_SSL_REQUIRED') }}
        </span>
      </div>

      <div class="row">
        <span class="label" style="width: auto">{{ t('MAILWEBCLIENT/LABEL_SMTP_SERVER') }}</span>
        <span class="value">{{ server.ExternalAccessSmtpServer }}</span>
        <span class="label" style="width: auto; padding-left: 20px">{{ t('MAILWEBCLIENT/LABEL_PORT') }}</span>
        <span class="value">{{ server.ExternalAccessSmtpPort }}</span>
        <template v-if="server.ExternalAccessSmtpAlterPort">
          <span class="label" style="width: auto; padding-left: 20px">
            {{ t('MAILWEBCLIENT/LABEL_ALTERNATIVE_PORT') }}
          </span>
          <span class="value">{{ server.ExternalAccessSmtpAlterPort }}</span>
        </template>
        <span
          v-if="server.ExternalAccessSmtpUseSsl"
          class="label"
          style="width: auto; padding-left: 20px"
        >
          {{ t('MAILWEBCLIENT/LABEL_SSL_REQUIRED') }}
        </span>
      </div>
    </div>

    <div class="hint" v-html="credentialsHintText"></div>
    <div v-if="isDemo" class="hint" v-html="t('COREWEBCLIENT/INFO_DEMO_MOBILE_CREDENTIALS_HTML')"></div>
  </div>
</template>
