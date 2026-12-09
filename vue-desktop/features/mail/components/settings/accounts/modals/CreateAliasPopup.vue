<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { getNumberSetting } from '@/commons/utils/settings'

import { useAddAliasMutation } from '../../../../queries/addMailAlias.mutation'
import { useGetServerDomainsMutation } from '../../../../queries/updateMailAccount.mutation'
import { getMailAccountsFromBootstrap } from '../../../../utils/updateMailAccountsBootstrap'

const props = defineProps<{
  accountId: number
  refetchChildren: () => Promise<void>
}>()

const { resolve, reject } = useModalInstance()
const { showReport, showError } = useReportPanel()
const addMutation = useAddAliasMutation()
const getServerDomainsMutation = useGetServerDomainsMutation()

const aliasName = ref('')
const selectedDomain = ref('')
const domainList = ref<string[]>([])
const loading = ref(false)

onMounted(() => {
  void loadDomainList()
})

async function loadDomainList(): Promise<void> {
  const account = getMailAccountsFromBootstrap().find(
    (entry) => entry.AccountID === props.accountId,
  )

  if (!account) {
    return
  }

  try {
    const result = await getServerDomainsMutation.mutateAsync({
      ServerId: account.ServerId,
      TenantId: getNumberSetting('User.IdTenant', getNumberSetting('Core.TenantId', 0)),
    })

    const domains = Array.isArray(result)
      ? result.filter((domain): domain is string => typeof domain === 'string')
      : []

    domainList.value = domains
    selectedDomain.value = domains[0] ?? ''
  } catch {
    // Error already shown by API wrapper.
  }
}

async function save(): Promise<void> {
  if (aliasName.value.trim() === '') {
    showError(t('COREWEBCLIENT/ERROR_REQUIRED_FIELDS_EMPTY'))
    return
  }

  loading.value = true

  try {
    await addMutation.mutateAsync({
      AliasName: aliasName.value.trim(),
      AliasDomain: selectedDomain.value,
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
  <span class="popup_heading">{{ t('MAILWEBCLIENT/HEADING_CREATE_ALIAS') }}</span>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_ALIAS_NAME') }}</span>
        <input
          v-model="aliasName"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="255"
          style="width: 200px"
          @keydown.enter.prevent="save()"
        />
        <span style="margin-right: 15px">@</span>
        <select v-model="selectedDomain" class="value input" style="width: 150px">
          <option v-for="domain in domainList" :key="domain" :value="domain">
            {{ domain }}
          </option>
        </select>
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
