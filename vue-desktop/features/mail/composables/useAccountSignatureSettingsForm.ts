import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { MAIL_IDENTITIES_QUERY_KEY } from '../queries/getIdentities.query'
import { patchMailAccountInBootstrap } from '../utils/updateMailAccountsBootstrap'
import { useUpdateAliasSignatureMutation } from '../queries/updateMailAliasSignature.mutation'
import { useUpdateFetcherSignatureMutation } from '../queries/updateFetcherSignature.mutation'
import { useUpdateMailSignatureMutation } from '../queries/updateMailSignature.mutation'

export type SignatureEntityType = 'account' | 'identity' | 'fetcher' | 'alias'

export interface SignatureFormOptions {
  entityType: SignatureEntityType
  getUseSignature: () => boolean
  getSignature: () => string
  getAllowEditSignature: () => boolean
  buildSaveParameters: (useSignature: boolean, signature: string) => Record<string, unknown>
}

export function useAccountSignatureSettingsForm(
  getOptions: MaybeRefOrGetter<SignatureFormOptions>,
) {
  const queryClient = useQueryClient()
  const accountUpdateMutation = useUpdateMailSignatureMutation()
  const fetcherUpdateMutation = useUpdateFetcherSignatureMutation()
  const aliasUpdateMutation = useUpdateAliasSignatureMutation()
  const { showReport } = useReportPanel()

  const useSignature = ref(false)
  const signature = ref('')

  const options = computed(() => toValue(getOptions))
  const allowEditSignature = computed(() => options.value.getAllowEditSignature())
  const isSaving = computed(
    () =>
      accountUpdateMutation.isPending.value ||
      fetcherUpdateMutation.isPending.value ||
      aliasUpdateMutation.isPending.value,
  )

  function populate(): void {
    useSignature.value = options.value.getUseSignature()
    signature.value = options.value.getSignature()
  }

  watch(options, populate, { immediate: true, deep: true })

  function hasUnsavedChanges(): boolean {
    return (
      useSignature.value !== options.value.getUseSignature() ||
      signature.value !== options.value.getSignature()
    )
  }

  async function save(): Promise<void> {
    if (!hasUnsavedChanges()) {
      return
    }

    try {
      const parameters = options.value.buildSaveParameters(useSignature.value, signature.value)
      const entityType = options.value.entityType

      if (entityType === 'fetcher') {
        await fetcherUpdateMutation.mutateAsync(parameters)
      } else if (entityType === 'alias') {
        await aliasUpdateMutation.mutateAsync(parameters)
      } else {
        await accountUpdateMutation.mutateAsync(parameters)

        const accountId = parameters.AccountID
        const identityId = parameters.IdentityId

        if (
          typeof accountId === 'number' &&
          (entityType === 'account' || identityId === undefined)
        ) {
          patchMailAccountInBootstrap(accountId, {
            UseSignature: parameters.UseSignature,
            Signature: parameters.Signature,
          })
        } else if (entityType === 'identity' && typeof identityId === 'number') {
          void queryClient.invalidateQueries({ queryKey: MAIL_IDENTITIES_QUERY_KEY })
        }
      }

      populate()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return { useSignature, signature, allowEditSignature, isSaving, populate, hasUnsavedChanges, save }
}
