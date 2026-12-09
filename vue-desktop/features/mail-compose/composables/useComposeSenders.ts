import { computed, ref, watch, type Ref } from 'vue'

import { getFullEmail } from '@/commons/utils/addressUtils'
import { useMailAccounts } from '@/features/mail/composables/useMailAccounts'
import {
  areMailAliasesAvailable,
  areMailFetchersAvailable,
  parseMailAccountsModuleSettings,
} from '@/features/mail/utils/mailAccountsSettings'

import {
  useGetComposeAliasesQuery,
  useGetComposeFetchersQuery,
  useGetComposeIdentitiesQuery,
} from '../queries/getComposeSenders.query'
import type { ComposeSenderOption } from '../types/sender'
import {
  mergeAccountSenders,
  parseComposeAliases,
  parseComposeFetchers,
  parseComposeIdentities,
} from '../utils/parseComposeSenders'

export function useComposeSenders(accountId: Ref<number | null>) {
  const { accounts } = useMailAccounts()

  const allowIdentities = computed(() => parseMailAccountsModuleSettings().allowIdentities)
  const allowFetchers = computed(() => areMailFetchersAvailable())
  const allowAliases = computed(() => areMailAliasesAvailable())

  const account = computed(() =>
    accounts.value.find((entry) => entry.AccountID === accountId.value) ?? null,
  )

  const identitiesQuery = useGetComposeIdentitiesQuery(
    computed(() => allowIdentities.value && account.value?.AllowUseIdentities === true),
  )
  const fetchersQuery = useGetComposeFetchersQuery(
    accountId,
    computed(() => allowFetchers.value),
  )
  const aliasesQuery = useGetComposeAliasesQuery(
    accountId,
    computed(() => allowAliases.value),
  )

  const senderOptions = computed((): ComposeSenderOption[] => {
    if (!account.value) {
      return []
    }

    const identities = parseComposeIdentities(identitiesQuery.data.value, account.value.AccountID)
    const fetchers = parseComposeFetchers(fetchersQuery.data.value, account.value.AccountID)
    const aliases = parseComposeAliases(aliasesQuery.data.value, account.value.AccountID)

    return mergeAccountSenders(account.value, identities, fetchers, aliases)
  })

  const selectedSenderId = ref('')

  watch(
    senderOptions,
    (options) => {
      if (options.length === 0) {
        selectedSenderId.value = ''
        return
      }

      if (!options.some((option) => option.id === selectedSenderId.value)) {
        const defaultSender = options.find((option) => option.isDefault) ?? options[0]
        selectedSenderId.value = defaultSender?.id ?? ''
      }
    },
    { immediate: true },
  )

  const selectedSender = computed(() => {
    return senderOptions.value.find((option) => option.id === selectedSenderId.value) ?? null
  })

  const showSenderSelector = computed(() => senderOptions.value.length > 1)

  const fromEmail = computed(() => {
    if (selectedSender.value) {
      return selectedSender.value.fullEmail
    }

    if (account.value) {
      return getFullEmail(account.value.FriendlyName, account.value.Email)
    }

    return ''
  })

  function setSelectedSenderId(senderId: string): void {
    if (senderOptions.value.some((option) => option.id === senderId)) {
      selectedSenderId.value = senderId
    }
  }

  return {
    account,
    senderOptions,
    selectedSenderId,
    selectedSender,
    showSenderSelector,
    fromEmail,
    setSelectedSenderId,
  }
}
