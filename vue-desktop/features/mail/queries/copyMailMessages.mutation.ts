import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'
import type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'
import {
  formatMessageUidsForArrayParam,
  formatMessageUidsForStringParam,
} from '../utils/mailApiUids'

export type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'

export function useCopyMessagesMutation() {
  return useMutation({
    mutationFn: (params: Pick<MailMessageFolderActionParams, 'AccountID' | 'Folder' | 'Uids'> & { ToFolder: string }) => {

      return postMailMethod('CopyMessages', {
        AccountID: params.AccountID,
        Folder: params.Folder,
        ToFolder: params.ToFolder,
        Uids: formatMessageUidsForStringParam(params.Uids),
      })
    },
  })
}
