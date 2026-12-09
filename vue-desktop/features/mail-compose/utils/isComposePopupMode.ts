import { useComposePopupStore } from '../stores/composePopup.store'
import { isComposeNewTab } from './isComposeNewTab'

export function isComposePopupMode(): boolean {
  if (isComposeNewTab()) {
    return false
  }

  return useComposePopupStore().isOpen
}
