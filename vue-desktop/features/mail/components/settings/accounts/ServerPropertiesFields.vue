<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

defineProps<{
  label: string
  serverId: string
  server: string
  port: number
  useSsl: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:server': [value: string]
  'update:port': [value: number]
  'update:useSsl': [value: boolean]
}>()
</script>

<template>
  <div class="row incoming">
    <span class="label required" :class="{ disabled }">{{ label }}</span>
    <input
      :id="`${serverId}_server`"
      class="value input server"
      spellcheck="false"
      type="text"
      maxlength="255"
      :disabled="disabled"
      :value="server"
      @input="emit('update:server', ($event.target as HTMLInputElement).value)"
    />
    <span class="label required" style="width: auto; margin-left: 10px" :class="{ disabled }">
      {{ t('MAILWEBCLIENT/LABEL_PORT') }}
    </span>
    <input
      :id="`${serverId}_port`"
      class="value input port"
      spellcheck="false"
      type="number"
      maxlength="5"
      :disabled="disabled"
      :value="port"
      @input="emit('update:port', Number(($event.target as HTMLInputElement).value))"
    />
    <span>
      <label class="custom_checkbox" :class="{ checked: useSsl, disabled }">
        <span class="icon"></span>
        <input
          :id="`${serverId}_ssl`"
          type="checkbox"
          :disabled="disabled"
          :checked="useSsl"
          @change="emit('update:useSsl', ($event.target as HTMLInputElement).checked)"
        />
      </label>
      <label :for="`${serverId}_ssl`" :class="{ disabled }">{{ t('MAILWEBCLIENT/LABEL_SSL') }}</label>
    </span>
  </div>
</template>
