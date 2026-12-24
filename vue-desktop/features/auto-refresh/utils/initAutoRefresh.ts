import { watch } from 'vue'

import { getCoreBootstrapSettingsRevision } from '@/features/core-webclient/utils/updateCoreBootstrapSettings'
import { isComposeNewTab } from '@/features/mail-compose/utils/isComposeNewTab'

import { resetMailNotificationSnapshots } from './mailNotificationHandler'
import { isMailSearchActive } from './mailQueryState'
import { readAutoRefreshRuntimeSettings } from './readAutoRefreshRuntimeSettings'
import { refetchMailQueries } from './refetchMailQueries'
import { subscribeToMailQueryCache } from './subscribeToMailQueryCache'
import { runCalendarAutoRefresh } from '@/features/calendar/utils/calendarAutoRefresh'

let refreshTimerId: ReturnType<typeof setTimeout> | null = null
let initialized = false
let unsubscribeQueryCache: (() => void) | null = null

function clearRefreshTimer(): void {
  if (refreshTimerId != null) {
    clearTimeout(refreshTimerId)
    refreshTimerId = null
  }
}

async function runAutoRefreshCycle(): Promise<void> {
  if (isComposeNewTab() || isMailSearchActive()) {
    return
  }

  const { refreshIntervalMinutes } = readAutoRefreshRuntimeSettings()

  if (refreshIntervalMinutes <= 0) {
    return
  }

  await refetchMailQueries()
  await runCalendarAutoRefresh()
}

function scheduleNextRefreshCycle(): void {
  clearRefreshTimer()

  if (isComposeNewTab()) {
    return
  }

  const { refreshIntervalMinutes } = readAutoRefreshRuntimeSettings()

  if (refreshIntervalMinutes <= 0) {
    return
  }

  refreshTimerId = setTimeout(async () => {
    try {
      await runAutoRefreshCycle()
    } finally {
      scheduleNextRefreshCycle()
    }
  }, refreshIntervalMinutes * 60 * 1000)
}

function resyncAutoRefresh(): void {
  resetMailNotificationSnapshots()
  scheduleNextRefreshCycle()
}

export function initAutoRefresh(): void {
  if (initialized) {
    return
  }

  initialized = true
  unsubscribeQueryCache = subscribeToMailQueryCache()

  const settingsRevision = getCoreBootstrapSettingsRevision()

  watch(settingsRevision, () => {
    resyncAutoRefresh()
  })

  resyncAutoRefresh()
}

export function disposeAutoRefreshForTests(): void {
  clearRefreshTimer()
  unsubscribeQueryCache?.()
  unsubscribeQueryCache = null
  resetMailNotificationSnapshots()
  initialized = false
}
