import { format } from 'date-fns'

import { useSettingsStore } from '@/commons/store'
import { collectDebugInfo } from '@/commons/utils/debugInfo'
import { getAuroraLogs } from '@/commons/utils/logger'

const DEBUG_REPORT_TO = 'nadine@afterlogic.com'

/**
 * Port of legacy `CHeaderView.prototype.debug`.
 * Collects module debug info + auroraLogs and opens a compose error-report email.
 */
export async function openDebugReport(): Promise<void> {
  const settingsStore = useSettingsStore()

  if (!settingsStore.allowClientDebug) {
    return
  }

  const info = collectDebugInfo()
  const logs = getAuroraLogs()

  if (logs.length > 0) {
    info.push('', '<b>Logs:</b>', ...logs.map((row) => String(row)))
  }

  info.unshift(
    'Please describe a problem:',
    'Current account:',
    'Current folder:',
    'Error displays?',
    'List displays?',
    'Minutes of hanging:',
    'Previous action: <br />',
  )

  const api = window.MailWebclientComposeApi

  if (!api?.composeMessageWithData) {
    return
  }

  await api.composeMessageWithData({
    to: DEBUG_REPORT_TO,
    subject: `debug report - ${format(new Date(), 'dd.MM, HH:mm:ss')}`,
    body: info.join('<br />'),
    isHtml: true,
  })
}
