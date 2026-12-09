import type { RouteRecordRaw } from 'vue-router'

import { getMailPath, MAIL_ROUTE_NAME } from '../config/hashModuleNames'

export function createMailRoutes(): RouteRecordRaw[] {
  return [
    {
      path: `${getMailPath()}/:pathMatch(.*)*`,
      name: MAIL_ROUTE_NAME,
      component: () => import('../views/MailView.vue'),
    },
  ]
}
