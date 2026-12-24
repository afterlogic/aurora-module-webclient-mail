import { initAutoRefresh } from './utils/initAutoRefresh'

let autoRefreshRegistered = false

export function registerAutoRefresh(): void {
  if (autoRefreshRegistered) {
    return
  }

  autoRefreshRegistered = true
  initAutoRefresh()
}
