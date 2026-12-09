<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useCreateIdentityMutation } from '../../../../queries/createMailIdentity.mutation'

const props = defineProps<{
  accountId: number
  accountEmail: string
  refetchChildren: () => Promise<void>
}>()

const { resolve, reject } = useModalInstance()
const { showReport, showError } = useReportPanel()
const createMutation = useCreateIdentityMutation()

const friendlyName = ref('')
const email = ref(props.accountEmail)
const isDefault = ref(false)
const loading = ref(false)

const friendlyNameInputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  friendlyNameInputRef.value?.focus()
})

async function save(): Promise<void> {
  if (email.value.trim() === '') {
    showError(t('MAILWEBCLIENT/ERROR_IDENTITY_FIELDS_BLANK'))
    return
  }

  loading.value = true

  try {
    await createMutation.mutateAsync({
      AccountID: props.accountId,
      Default: isDefault.value,
      FriendlyName: friendlyName.value.trim(),
      Email: email.value.trim(),
      AccountPart: false,
    })

    await props.refetchChildren()
    showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    resolve(true)
  } catch {
    // Error already shown by API wrapper.
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_CREATE_IDENTITY') }}</span>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_YOUR_NAME') }}</span>
        <input
          ref="friendlyNameInputRef"
          v-model="friendlyName"
          class="value input"
          spellcheck="false"
          type="text"
          @keydown.enter.prevent="save()"
        />
      </div>
      <div class="row">
        <span class="label">{{ t('COREWEBCLIENT/LABEL_EMAIL') }}</span>
        <input
          v-model="email"
          class="value input"
          spellcheck="false"
          type="text"
          @keydown.enter.prevent="save()"
        />
      </div>
    </div>
    <div class="buttons">
      <span v-if="!loading" class="button" @click="save()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      <span v-if="!loading" class="button secondary_button" @click="reject()">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
