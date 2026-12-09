import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'
import type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'
import {
  formatMessageUidsForArrayParam,
  formatMessageUidsForStringParam,
} from '../utils/mailApiUids'

export type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'

export function useGetMessagesFlagsMutation() {
  return useMutation({
    mutationFn: (params: Pick<MailMessageFolderActionParams, 'AccountID' | 'Folder' | 'Uids'>) => {

      return postMailMethod('GetMessagesFlags', {
        AccountID: params.AccountID,
        Folder: params.Folder,
        Uids: formatMessageUidsForArrayParam(params.Uids),
      })
    },
  })
}
