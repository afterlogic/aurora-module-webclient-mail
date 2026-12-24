import { queryClient } from '@/api-client'

export async function refetchMailQueries(): Promise<void> {
  await Promise.all([
    queryClient.refetchQueries({ queryKey: ['Mail', 'GetRelevantFoldersInformation'] }),
    queryClient.refetchQueries({ queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'] }),
    queryClient.refetchQueries({ queryKey: ['Mail', 'GetMessages'] }),
    queryClient.refetchQueries({ queryKey: ['Mail', 'GetUnifiedMailboxMessages'] }),
  ])
}
