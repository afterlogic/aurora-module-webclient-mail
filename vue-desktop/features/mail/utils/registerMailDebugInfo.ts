import { subscribeGetDebugInfo } from '@/commons/utils/debugInfo'

import { getMailDebugInfoLine } from './mailDebugState'

let registered = false

/**
 * Registers mail's contribution to the Debug report
 * (legacy `CoreWebclient::GetDebugInfo` in CMailView).
 */
export function registerMailDebugInfo(): void {
  if (registered) {
    return
  }

  registered = true

  subscribeGetDebugInfo((params) => {
    params.Info.push(getMailDebugInfoLine())
  })
}
