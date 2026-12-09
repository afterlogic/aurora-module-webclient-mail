import { useMutation } from '@tanstack/vue-query'

import { postMailMethod } from '../utils/mailApi'

import {
  formatMessageUidsForArrayParam,
  formatMessageUidsForStringParam,
} from '../utils/mailApiUids'

export interface MailMessageFolderActionParams {
  AccountID: number
  Folder: string
  Uids: string[]
  SetAction?: boolean
}
