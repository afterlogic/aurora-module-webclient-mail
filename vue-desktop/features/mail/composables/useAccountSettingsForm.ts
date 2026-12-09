import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import ChangePasswordPopup from '@/features/core-webclient/components/modals/ChangePasswordPopup.vue'

import { useServerPairPropertiesForm } from './useServerPairPropertiesForm'
import { ServerOwnerType } from '../config/serverOwnerTypes'
import { useDeleteMailAccountMutation, useUpdateMailAccountMutation } from '../queries/updateMailAccount.mutation'
import { FAKE_PASSWORD } from '../types/mailAccountSettings'
import {
  isChangePasswordButtonAllowed,
  parseMailAccountsModuleSettings,
} from '../utils/mailAccountsSettings'
import {
  getMailAccountsFromBootstrap,
  removeMailAccountFromBootstrap,
  replaceMailAccountInBootstrap,
} from '../utils/updateMailAccountsBootstrap'

export function useAccountSettingsForm(getAccountId: MaybeRefOrGetter<number>) {
  const settings = computed(() => parseMailAccountsModuleSettings())
  const updateMutation = useUpdateMailAccountMutation()
  const deleteMutation = useDeleteMailAccountMutation()
  const modal = useModal()
  const { showReport, showError } = useReportPanel()

  const useToAuthorize = ref(false)
  const friendlyName = ref('')
  const incomingPassword = ref('')
  const useThreading = ref(false)
  const saveRepliesToCurrFolder = ref(false)

  const account = computed(() => {
    const accountId = toValue(getAccountId)

    return getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId) ?? null
  })

  const isServerOwner = computed(
    () => account.value?.Server.OwnerType === ServerOwnerType.Account,
  )

  const serverPair = useServerPairPropertiesForm(
    () => (isServerOwner.value ? account.value?.Server : null),
    { pairId: 'account_edit', loadServers: true },
  )

  const accountsCount = computed(() => getMailAccountsFromBootstrap().length)
  const isDefaultAccount = computed(() => account.value?.IsDefault === true)
  const enableThreading = computed(() => account.value?.Server.EnableThreading === true)
  const allowChangePassword = computed(() => {
    const currentAccount = account.value

    if (!currentAccount) {
      return false
    }

    return isChangePasswordButtonAllowed(accountsCount.value, currentAccount)
  })
  const isDisableAuthorize = computed(() => (useToAuthorize.value ? accountsCount.value <= 1 : false))
  const showFriendlyName = computed(() => !settings.value.allowIdentities)
  const showAuthorizeCheckbox = computed(
    () =>
      !isDefaultAccount.value &&
      account.value?.CanBeUsedToAuthorize === true &&
      isServerOwner.value,
  )
  const showPasswordFields = computed(
    () =>
      !isDisableAuthorize.value &&
      account.value?.PasswordMightBeIncorrect === true &&
      !isDefaultAccount.value,
  )
  const showServerOwnerFields = computed(() => !isDefaultAccount.value && isServerOwner.value)
  const showRemoveAccount = computed(() => !isDefaultAccount.value)
  const isSaving = computed(
    () => updateMutation.isPending.value || deleteMutation.isPending.value,
  )

  function populate(): void {
    const currentAccount = account.value

    if (!currentAccount) {
      return
    }

    useToAuthorize.value = currentAccount.UseToAuthorize
    friendlyName.value = currentAccount.FriendlyName
    incomingPassword.value = showPasswordFields.value ? FAKE_PASSWORD : ''
    useThreading.value = currentAccount.UseThreading
    saveRepliesToCurrFolder.value = currentAccount.SaveRepliesToCurrFolder
    serverPair.populate()
  }

  watch(account, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    const currentAccount = account.value

    if (!currentAccount) {
      return false
    }

    return (
      useToAuthorize.value !== currentAccount.UseToAuthorize ||
      friendlyName.value !== currentAccount.FriendlyName ||
      (showPasswordFields.value && incomingPassword.value !== FAKE_PASSWORD) ||
      useThreading.value !== currentAccount.UseThreading ||
      saveRepliesToCurrFolder.value !== currentAccount.SaveRepliesToCurrFolder ||
      (showServerOwnerFields.value && serverPair.hasUnsavedChanges())
    )
  }

  async function save(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount || !hasUnsavedChanges()) {
      return
    }

    const serverParameters = showServerOwnerFields.value
      ? serverPair.getParametersForSave()
      : {
          EntityId: currentAccount.Server.EntityId,
          ServerId: currentAccount.Server.ServerId,
          IncomingServer: currentAccount.Server.IncomingServer,
          IncomingPort: currentAccount.Server.IncomingPort,
          IncomingUseSsl: currentAccount.Server.IncomingUseSsl,
          OutgoingServer: currentAccount.Server.OutgoingServer,
          OutgoingPort: currentAccount.Server.OutgoingPort,
          OutgoingUseSsl: currentAccount.Server.OutgoingUseSsl,
          SmtpAuthType: currentAccount.Server.SmtpAuthType,
        }

    const parameters: Record<string, unknown> = {
      AccountID: currentAccount.AccountID,
      UseToAuthorize: useToAuthorize.value,
      FriendlyName: friendlyName.value,
      Email: currentAccount.Email,
      IncomingLogin: currentAccount.IncomingLogin,
      Server: serverParameters,
      UseThreading: useThreading.value,
      SaveRepliesToCurrFolder: saveRepliesToCurrFolder.value,
    }

    if (showPasswordFields.value && incomingPassword.value !== FAKE_PASSWORD) {
      parameters.IncomingPassword = incomingPassword.value.trim()
    }

    try {
      const result = await updateMutation.mutateAsync(parameters)

      replaceMailAccountInBootstrap(result)
      populate()
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  async function removeAccount(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount) {
      return
    }

    if (isDisableAuthorize.value) {
      showError(t('COREWEBCLIENT/ERROR_ACCOUNT_DELETING_DISABLE'))
      return
    }

    try {
      await modal.confirm({ message: t('MAILWEBCLIENT/CONFIRM_REMOVE_ACCOUNT') })
    } catch {
      return
    }

    try {
      await deleteMutation.mutateAsync({ AccountID: currentAccount.AccountID })
      removeMailAccountFromBootstrap(currentAccount.AccountID)
      showReport(t('COREWEBCLIENT/REPORT_ACCOUNT_REMOVED'))
    } catch {
      showError(t('MAILWEBCLIENT/ERROR_REMOVE_ACCOUNT'))
    }
  }

  async function openChangePasswordPopup(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount) {
      return
    }

    try {
      await modal.openModal(
        ChangePasswordPopup,
        {
          accountId: currentAccount.AccountID,
          hasOldPassword: true,
        },
        {
          rootClass: 'popup',
          closeOnBackdropClick: true,
          closeOnEscape: true,
        },
      )
    } catch {
      // Modal dismissed.
    }
  }

  return {
    settings,
    account,
    useToAuthorize,
    friendlyName,
    incomingPassword,
    useThreading,
    saveRepliesToCurrFolder,
    isDefaultAccount,
    isServerOwner,
    enableThreading,
    allowChangePassword,
    isDisableAuthorize,
    showFriendlyName,
    showAuthorizeCheckbox,
    showPasswordFields,
    showServerOwnerFields,
    showRemoveAccount,
    isSaving,
    populate,
    hasUnsavedChanges,
    save,
    removeAccount,
    openChangePasswordPopup,
    serverPair,
  }
}
