import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { isCorrectEmail } from '@/commons/utils/emailAddress'
import { t } from '@/commons/i18n/i18n'

import { useGetMailForwardQuery } from '../queries/getMailForward.query'

import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'
import { useUpdateMailForwardMutation } from '../queries/updateMailForward.mutation'

export function useAccountForwardSettingsForm(getAccountId: MaybeRefOrGetter<number>) {
  const updateMutation = useUpdateMailForwardMutation()
  const { showReport } = useReportPanel()
  const modal = useModal()

  const enable = ref(false)
  // Match legacy AccountForwardSettingsFormView: keepcopy starts as true.
  const keepcopy = ref(true)
  const email = ref('')

  const accountId = computed(() => toValue(getAccountId))
  const account = computed(
    () => getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId.value) ?? null,
  )
  const forwardQuery = useGetMailForwardQuery(
    accountId,
    computed(() => account.value?.AllowForward === true),
  )
  const isSaving = computed(() => updateMutation.isPending.value)
  const isLoading = computed(
    () =>
      account.value?.AllowForward === true &&
      (forwardQuery.isLoading.value ||
        (forwardQuery.isFetching.value && forwardQuery.data.value == null)),
  )
  const isLoadError = computed(
    () => account.value?.AllowForward === true && forwardQuery.isError.value,
  )

  function populate(): void {
    const data = forwardQuery.data.value

    if (!data) {
      return
    }

    enable.value = data.Enable
    keepcopy.value = data.KeepMessageCopy
    email.value = data.Email
  }

  watch(forwardQuery.data, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    const data = forwardQuery.data.value

    if (!data) {
      return false
    }

    return (
      enable.value !== data.Enable ||
      keepcopy.value !== data.KeepMessageCopy ||
      email.value !== data.Email
    )
  }

  async function save(focusEmail?: () => void): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount || !hasUnsavedChanges()) {
      return
    }

    const trimmedEmail = email.value.trim()

    if (enable.value && trimmedEmail === '') {
      focusEmail?.()
      return
    }

    if (enable.value && !isCorrectEmail(trimmedEmail)) {
      await modal.alert({
        message: `${t('MAILWEBCLIENT/ERROR_INPUT_CORRECT_EMAILS')} ${trimmedEmail}`,
      })

      return
    }

    try {
      await updateMutation.mutateAsync({
        AccountID: currentAccount.AccountID,
        Enable: enable.value,
        Email: trimmedEmail,
        KeepMessageCopy: keepcopy.value,
      })

      await forwardQuery.refetch()
      populate()
      showReport(t('MAILWEBCLIENT/REPORT_FORWARD_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return {
    enable,
    keepcopy,
    email,
    isSaving,
    isLoading,
    isLoadError,
    populate,
    hasUnsavedChanges,
    save,
    refetch: forwardQuery.refetch,
  }
}
