import type { MailMessageFull } from '../utils/mailMessageFull'

declare module '@/commons/types/fileViewItem' {
  interface FileViewItem {
    replyToMessage?: MailMessageFull
  }
}
