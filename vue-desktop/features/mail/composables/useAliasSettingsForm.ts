import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import type { MailAlias } from '../types/mailAccountSettings'

import { parseMailAccountsModuleSettings } from '../utils/mailAccountsSettings'
import { useDeleteAliasesMutation } from '../queries/deleteMailAliases.mutation'
import { useUpdateAliasMutation } from '../queries/updateMailAlias.mutation'

export function useAliasSettingsForm(
  getAlias: MaybeRefOrGetter<MailAlias | null>,
  refetch: () => Promise<unknown>,
) {
  const moduleSettings = parseMailAccountsModuleSettings()
  const updateMutation = useUpdateAliasMutation()
  const deleteMutation = useDeleteAliasesMutation()
  const modal = useModal()
  const { showReport } = useReportPanel()

  const friendlyName = ref('')

  const alias = computed(() => toValue(getAlias))
  const disableRemoveAlias = computed(() => !moduleSettings.allowAliases)
  const isSaving = computed(
    () => updateMutation.isPending.value || deleteMutation.isPending.value,
  )

  function populate(): void {
    const current = alias.value

    if (!current) {
      return
    }

    friendlyName.value = current.FriendlyName
  }

  watch(alias, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    const current = alias.value

    if (!current) {
      return false
    }

    return friendlyName.value !== current.FriendlyName
  }

  async function save(): Promise<void> {
    const current = alias.value

    if (!current || !hasUnsavedChanges()) {
      return
    }

    try {
      await updateMutation.mutateAsync({
        AccountID: current.IdAccount,
        EntityId: current.EntityId,
        FriendlyName: friendlyName.value,
      })

      await refetch()
      populate()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  async function removeAlias(): Promise<void> {
    const current = alias.value

    if (!current || disableRemoveAlias.value) {
      return
    }

    try {
      await modal.confirm({ message: t('MAILWEBCLIENT/CONFIRM_REMOVE_ALIAS') })
    } catch {
      return
    }

    try {
      await deleteMutation.mutateAsync({
        AccountID: current.IdAccount,
        AliasesIds: [current.EntityId],
      })

      await refetch()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return {
    friendlyName,
    disableRemoveAlias,
    isSaving,
    populate,
    hasUnsavedChanges,
    save,
    removeAlias,
  }
}
