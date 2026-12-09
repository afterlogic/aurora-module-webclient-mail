import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'
import type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'
import {
  formatMessageUidsForArrayParam,
  formatMessageUidsForStringParam,
} from '../utils/mailApiUids'

export type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'

export function useSetAllMessagesSeenMutation() {
  return useMutation({
    mutationFn: (params: Pick<MailMessageFolderActionParams, 'AccountID' | 'Folder'>) => {

      return postMailMethod('SetAllMessagesSeen', {
        AccountID: params.AccountID,
        Folder: params.Folder,
        Uids: '',
        SetAction: true,
      })
    },
  })
}
