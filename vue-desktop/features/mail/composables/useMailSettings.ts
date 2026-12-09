import { computed } from 'vue'

import { parseMailSettingsFromBootstrap } from '../utils/mailSettings'
import { getMailBootstrapSettingsRevision } from '../utils/updateMailBootstrapSettings'

/**
 * Legacy loads mail settings once from bootstrap appData only.
 */
export function useMailSettings() {
  const settingsRevision = getMailBootstrapSettingsRevision()

  const settings = computed(() => {
    settingsRevision.value
    return parseMailSettingsFromBootstrap()
  })

  return {
    settings,
  }
}
