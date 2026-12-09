<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import { useServerPairPropertiesForm } from '../../../composables/useServerPairPropertiesForm'
import type { MailServer } from '../../../types/mailAccountSettings'
import ServerPropertiesFields from './ServerPropertiesFields.vue'

const props = defineProps<{
  initialServer?: MailServer | null
  pairId?: string
  loadServers?: boolean
}>()

const {
  pairId,
  selectedServerId,
  serverOptions,
  incomingServer,
  incomingPort,
  incomingUseSsl,
  outgoingServer,
  outgoingPort,
  outgoingUseSsl,
  outgoingUseAuth,
  areServerFieldsEnabled,
  getParametersForSave,
  validateBeforeSave,
  hasUnsavedChanges,
  populate,
  revert,
  captureSavedState,
} = useServerPairPropertiesForm(() => props.initialServer, {
  pairId: props.pairId,
  loadServers: props.loadServers,
})

defineExpose({
  getParametersForSave,
  validateBeforeSave,
  hasUnsavedChanges,
  populate,
  revert,
  captureSavedState,
})
</script>

<template>
  <div class="server_pair_properties">
    <div class="row server">
      <span class="label required">{{ t('MAILWEBCLIENT/LABEL_SERVER') }}</span>
      <select v-model.number="selectedServerId" class="input">
        <option v-for="option in serverOptions" :key="option.Id" :value="option.Id">
          {{ option.Name }}
        </option>
      </select>
    </div>

    <ServerPropertiesFields
      :label="t('MAILWEBCLIENT/LABEL_IMAP_SERVER')"
      :server-id="`${pairId}_incoming`"
      :server="incomingServer"
      :port="incomingPort"
      :use-ssl="incomingUseSsl"
      :disabled="!areServerFieldsEnabled"
      @update:server="incomingServer = $event"
      @update:port="incomingPort = $event"
      @update:use-ssl="incomingUseSsl = $event"
    />

    <ServerPropertiesFields
      :label="t('MAILWEBCLIENT/LABEL_SMTP_SERVER')"
      :server-id="`${pairId}_outgoing`"
      :server="outgoingServer"
      :port="outgoingPort"
      :use-ssl="outgoingUseSsl"
      :disabled="!areServerFieldsEnabled"
      @update:server="outgoingServer = $event"
      @update:port="outgoingPort = $event"
      @update:use-ssl="outgoingUseSsl = $event"
    />

    <div class="row smtp_authentication">
      <span class="value offset" :class="{ disabled: !areServerFieldsEnabled }">
        <label
          class="custom_checkbox"
          :class="{ checked: outgoingUseAuth, disabled: !areServerFieldsEnabled }"
        >
          <span class="icon"></span>
          <input
            :id="`${pairId}_out_auth`"
            v-model="outgoingUseAuth"
            type="checkbox"
            :disabled="!areServerFieldsEnabled"
          />
        </label>
        <label :for="`${pairId}_out_auth`" :class="{ disabled: !areServerFieldsEnabled }">
          {{ t('MAILWEBCLIENT/LABEL_USE_SMTP_AUTHENTICATION') }}
        </label>
      </span>
    </div>
  </div>
</template>
