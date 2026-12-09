import { useAppHeaderStore } from '@/commons/store/appHeader.store'
import { buildModuleHash } from '@/commons/utils/appModules'

import { buildMailInactiveTitle } from './utils/syncMailHeaderUnseenCount'

export function registerMailHeaderItem(): void {
  const headerStore = useAppHeaderStore()

  headerStore.registerItem({
    moduleId: 'mail',
    type: 'link',
    linkTextKey: 'MAILWEBCLIENT/ACTION_SHOW_MAIL',
    hash: buildModuleHash('mail'),
    className: 'emails first-child',
    // Legacy MailWebclient HeaderItemView.allowChangeTitle(true) — favicon + inactive title.
    allowChangeTitle: true,
    getInactiveTitle: () =>
      buildMailInactiveTitle(headerStore.items.mail?.unseenCount ?? 0),
  })
}
