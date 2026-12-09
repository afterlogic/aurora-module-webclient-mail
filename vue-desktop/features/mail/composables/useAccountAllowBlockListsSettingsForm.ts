import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useGetAccountSpamSettingsQuery } from '../queries/getAccountSpamSettings.query'

import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'
import { useSetAccountSpamSettingsMutation } from '../queries/setAccountSpamSettings.mutation'

export function useAccountAllowBlockListsSettingsForm(getAccountId: MaybeRefOrGetter<number>) {
  const updateMutation = useSetAccountSpamSettingsMutation()
  const { showReport } = useReportPanel()

  const spamScore = ref('')
  const allowList = ref('')
  const blockList = ref('')

  const accountId = computed(() => toValue(getAccountId))
  const account = computed(
    () => getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId.value) ?? null,
  )
  const spamQuery = useGetAccountSpamSettingsQuery(
    accountId,
    computed(() => account.value?.EnableAllowBlockLists === true),
  )
  const isSaving = computed(() => updateMutation.isPending.value || spamQuery.isFetching.value)

  function populate(): void {
    const data = spamQuery.data.value

    if (!data) {
      return
    }

    spamScore.value = String(data.SpamScore)
    allowList.value = data.AllowList.join('\n')
    blockList.value = data.BlockList.join('\n')
  }

  watch(spamQuery.data, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    const data = spamQuery.data.value

    if (!data) {
      return false
    }

    return (
      spamScore.value !== String(data.SpamScore) ||
      allowList.value !== data.AllowList.join('\n') ||
      blockList.value !== data.BlockList.join('\n')
    )
  }

  async function save(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount || !hasUnsavedChanges()) {
      return
    }

    try {
      await updateMutation.mutateAsync({
        AccountID: currentAccount.AccountID,
        SpamScore: Number(spamScore.value) || 0,
        AllowList: allowList.value !== '' ? allowList.value.split('\n') : [],
        BlockList: blockList.value !== '' ? blockList.value.split('\n') : [],
      })

      await spamQuery.refetch()
      populate()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return { spamScore, allowList, blockList, isSaving, populate, hasUnsavedChanges, save, refetch: spamQuery.refetch }
}
