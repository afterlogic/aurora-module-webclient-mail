import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { useGetMailFiltersQuery } from '../queries/getMailFilters.query'
import { useGetMailFoldersQuery } from '../queries/getFolders.query'

import type { MailFilter } from '../types/mailAccountSettings'
import { buildFolderSelectOptions } from '../utils/accountFolderSettingsHelpers'
import { parseMailFilterTemplate } from '../utils/parseMailFilterTemplate'
import { parseMailFoldersResponse } from '../utils/parseMailFolders'
import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'
import { useUpdateMailFiltersMutation } from '../queries/updateMailFilters.mutation'

export function useAccountFiltersSettingsForm(getAccountId: MaybeRefOrGetter<number>) {
  const updateMutation = useUpdateMailFiltersMutation()
  const { showReport, showError } = useReportPanel()
  const settingsStore = useSettingsStore()

  const filters = ref<MailFilter[]>([])

  const accountId = computed(() => toValue(getAccountId))
  const foldersQuery = useGetMailFoldersQuery(accountId)
  const account = computed(
    () => getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId.value) ?? null,
  )
  const filtersQuery = useGetMailFiltersQuery(
    accountId,
    computed(() => account.value?.AllowFilters === true),
  )
  const isSaving = computed(() => updateMutation.isPending.value)
  const isLoading = computed(
    () =>
      account.value?.AllowFilters === true &&
      (filtersQuery.isLoading.value ||
        (filtersQuery.isFetching.value && filtersQuery.data.value == null)),
  )
  const isLoadError = computed(
    () => account.value?.AllowFilters === true && filtersQuery.isError.value,
  )

  const fieldOptions = computed(() => [
    { text: t('MAILWEBCLIENT/LABEL_FROM'), value: 0 },
    { text: t('MAILWEBCLIENT/LABEL_TO'), value: 1 },
    { text: t('MAILWEBCLIENT/LABEL_SUBJECT'), value: 2 },
  ])
  const conditionOptions = computed(() => [
    { text: t('MAILWEBCLIENT/LABEL_CONTAINING'), value: 0 },
    { text: t('MAILWEBCLIENT/LABEL_EQUAL_TO'), value: 1 },
    { text: t('MAILWEBCLIENT/LABEL_NOT_CONTAINING'), value: 2 },
  ])
  const actionOptions = computed(() => [
    { text: t('MAILWEBCLIENT/LABEL_MOVE_FILTER_ACTION'), value: 3 },
    { text: t('MAILWEBCLIENT/LABEL_REDIRECT_FILTER_ACTION'), value: 7 },
    { text: t('MAILWEBCLIENT/LABEL_DELETE_FILTER_ACTION'), value: 1 },
  ])
  const templateParts = computed(() => parseMailFilterTemplate(t('MAILWEBCLIENT/INFO_FILTER')))
  const folderOptions = computed(() => {
    if (foldersQuery.data.value == null || accountId.value <= 0) {
      return []
    }

    const tree = parseMailFoldersResponse(
      accountId.value,
      foldersQuery.data.value,
      settingsStore.mailModuleSettings,
      0,
    )

    if (!tree) {
      return []
    }

    return buildFolderSelectOptions(tree.collection, {
      emptyOptionLabel: t('MAILWEBCLIENT/LABEL_FOLDER_NOT_SELECTED'),
      enableSystem: true,
      hideInbox: false,
      ignoreCanBeSelected: true,
      ignoreUnsubscribed: true,
    })
  })

  function populate(): void {
    // Clone each filter so edits do not mutate the query cache (dirty-check / Enable toggle).
    filters.value = (filtersQuery.data.value ?? []).map((filter) => ({ ...filter }))
  }

  watch(filtersQuery.data, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    return JSON.stringify(filters.value) !== JSON.stringify(filtersQuery.data.value ?? [])
  }

  function addFilter(): void {
    filters.value.push({
      Enable: true,
      Field: 0,
      Filter: '',
      Condition: 0,
      Action: 3,
      FolderFullName: '',
      Email: '',
    })
  }

  function removeFilter(index: number): void {
    filters.value.splice(index, 1)
  }

  function hasEmptyFilterFields(): boolean {
    // Match legacy: require Filter text; require FolderFullName only for Move (Action 3).
    return filters.value.some(
      (filter) =>
        filter.Filter.trim() === '' ||
        (filter.Action === 3 && filter.FolderFullName.trim() === ''),
    )
  }

  async function save(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount || !hasUnsavedChanges()) {
      return
    }

    if (hasEmptyFilterFields()) {
      showError(t('MAILWEBCLIENT/ERROR_FILTER_FIELDS_EMPTY'))
      return
    }

    try {
      await updateMutation.mutateAsync({
        AccountID: currentAccount.AccountID,
        Filters: filters.value.map((filter) => ({
          Enable: filter.Enable ? '1' : '0',
          Field: filter.Field,
          Filter: filter.Filter,
          Condition: filter.Condition,
          Action: filter.Action,
          FolderFullName: filter.FolderFullName,
          Email: filter.Email,
        })),
      })

      await filtersQuery.refetch()
      populate()
      showReport(t('MAILWEBCLIENT/REPORT_FILTERS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return {
    filters,
    fieldOptions,
    conditionOptions,
    actionOptions,
    templateParts,
    folderOptions,
    isSaving,
    isLoading,
    isLoadError,
    populate,
    hasUnsavedChanges,
    addFilter,
    removeFilter,
    save,
    refetch: filtersQuery.refetch,
    refetchFolders: foldersQuery.refetch,
  }
}
