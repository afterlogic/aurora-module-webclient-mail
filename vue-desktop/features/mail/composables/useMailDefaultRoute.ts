import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getMailPath } from '../config/hashModuleNames'
import { getAccountHash } from '../utils/accountHash'
import { buildMailboxPath } from '../utils/mailFolderLinks'
import { useMailCurrentAccountId } from './useMailCurrentAccountId'

const mailBasePath = getMailPath()

export function useMailDefaultRoute(inboxFullName: () => string | null): void {
  const route = useRoute()
  const router = useRouter()
  const { currentAccount } = useMailCurrentAccountId()

  watch(
    [() => route.path, currentAccount, inboxFullName],
    ([path, account, inbox]) => {
      if (!account || !inbox) {
        return
      }

      const normalizedPath = path.replace(/\/$/, '')
      const basePath = mailBasePath.replace(/\/$/, '')

      if (normalizedPath !== basePath) {
        return
      }

      const accountHash = getAccountHash(account.AccountID, account.Email)

      void router.replace(buildMailboxPath(accountHash, inbox))
    },
    { immediate: true },
  )
}
