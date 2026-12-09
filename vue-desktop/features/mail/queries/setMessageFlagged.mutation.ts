import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'
import type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'
import {
  formatMessageUidsForArrayParam,
  formatMessageUidsForStringParam,
} from '../utils/mailApiUids'

export type { MailMessageFolderActionParams } from './mailMessageFolderActionParams'

export function useSetMessageFlaggedMutation() {
  return useMutation({
    mutationFn: (params: MailMessageFolderActionParams) => {

      return postMailMethod('SetMessageFlagged', {
        AccountID: params.AccountID,
        Folder: params.Folder,
        Uids: formatMessageUidsForStringParam(params.Uids),
        SetAction: params.SetAction ?? true,
      })
    },
  })
}
