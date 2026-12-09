import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import type { MailIdentity } from '../types/mailAccountSettings'

import { useMailAccountsSettings } from './useMailAccountsSettings'
import { parseMailAccountsModuleSettings } from '../utils/mailAccountsSettings'
import { useDeleteIdentityMutation } from '../queries/deleteMailIdentity.mutation'
import { useUpdateIdentityMutation } from '../queries/updateMailIdentity.mutation'

export function useIdentitySettingsForm(
  getIdentity: MaybeRefOrGetter<MailIdentity | null>,
  refetch: () => Promise<unknown>,
) {
  const moduleSettings = parseMailAccountsModuleSettings()
  const updateMutation = useUpdateIdentityMutation()
  const deleteMutation = useDeleteIdentityMutation()
  const { showReport, showError } = useReportPanel()
  const { accounts } = useMailAccountsSettings()

  const isDefault = ref(false)
  const friendlyName = ref('')
  const email = ref('')
  const selectedEmail = ref('')

  const identity = computed(() => toValue(getIdentity))
  const disableRemoveIdentity = computed(() => identity.value?.AccountPart === true)
  const disableCheckbox = computed(() => identity.value?.Default === true)
  const disableEditEmail = computed(
    () => moduleSettings.onlyUserEmailsInIdentities || identity.value?.AccountPart === true,
  )
  const isSaving = computed(
    () => updateMutation.isPending.value || deleteMutation.isPending.value,
  )

  /**
   * When OnlyUserEmailsInIdentities is on, legacy shows a <select> of
   * Extend.Aliases (email strings) with the identity email prepended.
   */
  const emailList = computed((): string[] => {
    const current = identity.value

    if (!current || !moduleSettings.onlyUserEmailsInIdentities || current.AccountPart) {
      return []
    }

    const account = accounts.value.find((entry) => entry.AccountID === current.IdAccount)
    const aliases = account?.Extend.Aliases ?? []

    if (aliases.length === 0) {
      return []
    }

    return [current.Email, ...aliases.filter((alias) => alias !== current.Email)]
  })

  function populate(): void {
    const current = identity.value

    if (!current) {
      return
    }

    isDefault.value = current.Default
    friendlyName.value = current.FriendlyName
    email.value = current.Email
    selectedEmail.value = current.Email
  }

  watch(identity, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    const current = identity.value

    if (!current) {
      return false
    }

    const currentEmail = emailList.value.length > 0 ? selectedEmail.value : email.value

    return (
      isDefault.value !== current.Default ||
      friendlyName.value !== current.FriendlyName ||
      currentEmail !== current.Email
    )
  }

  async function save(): Promise<void> {
    const current = identity.value

    if (!current || !hasUnsavedChanges()) {
      return
    }

    const saveEmail = emailList.value.length > 0 ? selectedEmail.value.trim() : email.value.trim()

    if (!current.AccountPart && saveEmail === '') {
      showError(t('MAILWEBCLIENT/ERROR_IDENTITY_FIELDS_BLANK'))
      return
    }

    const parameters: Record<string, unknown> = {
      AccountID: current.IdAccount,
      Default: isDefault.value,
      FriendlyName: friendlyName.value,
      AccountPart: current.AccountPart,
    }

    if (!current.AccountPart) {
      parameters.Email = saveEmail
      parameters.EntityId = current.EntityId
    }

    try {
      await updateMutation.mutateAsync(parameters)

      await refetch()
      populate()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  async function removeIdentity(): Promise<void> {
    const current = identity.value

    if (!current || disableRemoveIdentity.value) {
      return
    }

    try {
      await deleteMutation.mutateAsync({
        AccountID: current.IdAccount,
        EntityId: current.EntityId,
      })

      await refetch()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return {
    isDefault,
    friendlyName,
    email,
    selectedEmail,
    emailList,
    disableRemoveIdentity,
    disableCheckbox,
    disableEditEmail,
    isSaving,
    populate,
    hasUnsavedChanges,
    save,
    removeIdentity,
  }
}
