import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import {
  useComposePopupStore,
  type MessageViewerPanePlace,
} from '@/features/mail-compose/stores/composePopup.store'

export function useMessageViewerControllers(place: MessageViewerPanePlace) {
  const store = useComposePopupStore()
  const { messageViewerPaneControllers } = storeToRefs(store)

  const controllers = computed(() =>
    messageViewerPaneControllers.value.filter((controller) => controller.place === place),
  )

  return {
    controllers,
  }
}

export function useMessageViewerMoreMenuCommands() {
  const store = useComposePopupStore()
  const { messageViewerMoreMenuCommands } = storeToRefs(store)

  return {
    moreMenuCommands: messageViewerMoreMenuCommands,
  }
}
