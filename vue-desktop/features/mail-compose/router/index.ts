import type { RouteRecordRaw } from 'vue-router'

import {
  getMailComposePath,
  MAIL_COMPOSE_ROUTE_NAME,
} from '../config/hashModuleNames'
import { useComposePopupStore } from '../stores/composePopup.store'
import { isComposeNewTab } from '../utils/isComposeNewTab'
import { resolveComposeHostPath } from '../utils/resolveComposeHostPath'

function redirectComposeRouteToPopupHost(
  to: { path: string },
  from: { path: string },
): string {
  const store = useComposePopupStore()
  const hostPath = resolveComposeHostPath(from.path)

  store.open(to.path, hostPath)

  return store.hostRedirectPath
}

export function createMailComposeRoutes(): RouteRecordRaw[] {
  return [
    {
      path: `${getMailComposePath()}/:pathMatch(.*)*`,
      name: MAIL_COMPOSE_ROUTE_NAME,
      component: () => import('../views/ComposeView.vue'),
      beforeEnter: (to, from) => {
        if (isComposeNewTab()) {
          return true
        }

        return redirectComposeRouteToPopupHost(to, from)
      },
    },
    {
      path: getMailComposePath(),
      name: `${MAIL_COMPOSE_ROUTE_NAME}-root`,
      component: () => import('../views/ComposeView.vue'),
      beforeEnter: (to, from) => {
        if (isComposeNewTab()) {
          return true
        }

        return redirectComposeRouteToPopupHost(to, from)
      },
    },
  ]
}
