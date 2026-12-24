import { parseCommonSettingsFromBootstrap } from '@/features/core-webclient/utils/parseCommonSettings'
import {
  getRefreshIntervalOptions,
  resolveRefreshIntervalMinutes,
} from '@/features/core-webclient/utils/refreshIntervals'

export interface AutoRefreshRuntimeSettings {
  refreshIntervalMinutes: number
  allowDesktopNotifications: boolean
}

export function readAutoRefreshRuntimeSettings(): AutoRefreshRuntimeSettings {
  const settings = parseCommonSettingsFromBootstrap()
  const refreshIntervalMinutes = resolveRefreshIntervalMinutes(
    settings.autoRefreshIntervalMinutes,
    getRefreshIntervalOptions(),
  )

  return {
    refreshIntervalMinutes,
    allowDesktopNotifications: settings.allowDesktopNotifications,
  }
}
