import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useUpdateMailAccountUnifiedMailboxMutation } from '../queries/updateMailAccount.mutation'
import { UNIFIED_MAILBOX_COLORS } from '../types/mailAccountSettings'
import {
  getMailAccountsFromBootstrap,
  replaceMailAccountInBootstrap,
} from '../utils/updateMailAccountsBootstrap'

export function useAccountUnifiedMailboxForm(getAccountId: MaybeRefOrGetter<number>) {
  const updateMutation = useUpdateMailAccountUnifiedMailboxMutation()
  const { showReport } = useReportPanel()

  const includeInUnifiedMailbox = ref(false)
  const showUnifiedMailboxLabel = ref(false)
  const unifiedMailboxLabelText = ref('')
  const unifiedMailboxLabelColor = ref('')

  const account = computed(() => {
    const accountId = toValue(getAccountId)

    return getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId) ?? null
  })

  const colors = UNIFIED_MAILBOX_COLORS
  const isSaving = computed(() => updateMutation.isPending.value)

  function populate(): void {
    const currentAccount = account.value

    if (!currentAccount) {
      return
    }

    includeInUnifiedMailbox.value = currentAccount.IncludeInUnifiedMailbox
    showUnifiedMailboxLabel.value = currentAccount.ShowUnifiedMailboxLabel
    unifiedMailboxLabelText.value = currentAccount.UnifiedMailboxLabelText
    unifiedMailboxLabelColor.value = currentAccount.UnifiedMailboxLabelColor
  }

  watch(account, populate, { immediate: true })

  watch(showUnifiedMailboxLabel, (checked) => {
    if (!checked || !account.value) {
      return
    }

    if (unifiedMailboxLabelText.value === '') {
      unifiedMailboxLabelText.value = account.value.Email
    }

    if (unifiedMailboxLabelColor.value === '') {
      unifiedMailboxLabelColor.value = colors[0]
    }
  })

  function hasUnsavedChanges(): boolean {
    const currentAccount = account.value

    if (!currentAccount) {
      return false
    }

    return (
      includeInUnifiedMailbox.value !== currentAccount.IncludeInUnifiedMailbox ||
      showUnifiedMailboxLabel.value !== currentAccount.ShowUnifiedMailboxLabel ||
      unifiedMailboxLabelText.value !== currentAccount.UnifiedMailboxLabelText ||
      unifiedMailboxLabelColor.value !== currentAccount.UnifiedMailboxLabelColor
    )
  }

  function setColor(color: string): void {
    if (showUnifiedMailboxLabel.value && includeInUnifiedMailbox.value) {
      unifiedMailboxLabelColor.value = color
    }
  }

  async function save(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount || !hasUnsavedChanges()) {
      return
    }

    try {
      const result = await updateMutation.mutateAsync({
        AccountID: currentAccount.AccountID,
        IncludeInUnifiedMailbox: includeInUnifiedMailbox.value,
        ShowUnifiedMailboxLabel: showUnifiedMailboxLabel.value,
        UnifiedMailboxLabelText: unifiedMailboxLabelText.value.trim(),
        UnifiedMailboxLabelColor: unifiedMailboxLabelColor.value.trim(),
      })

      replaceMailAccountInBootstrap(result)
      populate()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return {
    includeInUnifiedMailbox,
    showUnifiedMailboxLabel,
    unifiedMailboxLabelText,
    unifiedMailboxLabelColor,
    colors,
    isSaving,
    populate,
    hasUnsavedChanges,
    setColor,
    save,
  }
}
