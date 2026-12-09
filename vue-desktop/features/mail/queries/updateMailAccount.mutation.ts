import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

export function useUpdateMailAccountMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('UpdateAccount', parameters),
  })
}

export function useDeleteMailAccountMutation() {
  return useMutation({
    mutationFn: (parameters: { AccountID: number }) => postMailMethod('DeleteAccount', parameters),
  })
}

export function useCreateMailAccountMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('CreateAccount', parameters),
  })
}

export function useUpdateMailAccountUnifiedMailboxMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMailMethod('UpdateAccountUnifiedMailbox', parameters),
  })
}

export function useGetMailServerByDomainMutation() {
  return useMutation({
    mutationFn: (parameters: { Domain: string; AllowWildcardDomain: boolean }) => postMailMethod('GetMailServerByDomain', parameters),
  })
}

export function useGetServerDomainsMutation() {
  return useMutation({
    mutationFn: (parameters: { ServerId: number; TenantId: number | null }) => postMailMethod('GetServerDomains', parameters),
  })
}
