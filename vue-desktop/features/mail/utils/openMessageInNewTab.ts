import { buildComposeNewTabUrl } from '@/features/mail-compose/utils/isComposeNewTab'

import { UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { getAccountHash } from './accountHash'
import { buildMailboxHash } from './mailFolderLinks'
import { getMailAccountEmailById } from './unifiedMailboxLabels'

export function openMessageInNewTab(options: {
  accountId: number
  accountEmail?: string
  folder: string
  longUid: string
  useUnifiedInboxFolder?: boolean
}): void {
  const { accountId, folder, longUid, useUnifiedInboxFolder = false } = options

  if (longUid === '') {
    return
  }

  const accountEmail = options.accountEmail ?? getMailAccountEmailById(accountId)

  if (accountEmail === '') {
    return
  }

  const accountHash = getAccountHash(accountId, accountEmail)
  const targetFolder = useUnifiedInboxFolder ? UNIFIED_INBOX_FULL_NAME : folder
  const hash = buildMailboxHash(accountHash, targetFolder, { uid: longUid })
  const url = buildComposeNewTabUrl(hash)

  const openedWindow = window.open(url, '_blank')

  if (openedWindow) {
    openedWindow.focus()
  }
}
