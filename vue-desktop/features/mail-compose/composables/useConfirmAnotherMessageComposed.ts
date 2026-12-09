import ConfirmAnotherMessageComposedModal from '../components/ConfirmAnotherMessageComposedModal.vue'
import { useModal } from '@/commons/composables/useModal'

import {
  AnotherMessageComposedAnswer,
  type AnotherMessageComposedAnswerValue,
} from '../types/composeLifecycle'

export function useConfirmAnotherMessageComposed() {
  const modal = useModal()

  async function confirmAnotherMessageComposed(): Promise<AnotherMessageComposedAnswerValue> {
    const { promise } = modal.openModal<AnotherMessageComposedAnswerValue>(
      ConfirmAnotherMessageComposedModal,
      {},
      {
        rootClass: 'confirm popup',
        closeOnBackdropClick: false,
        closeOnEscape: true,
        escapeAction: 'resolve',
      },
    )

    try {
      return (await promise) ?? AnotherMessageComposedAnswer.Cancel
    } catch {
      return AnotherMessageComposedAnswer.Cancel
    }
  }

  return {
    confirmAnotherMessageComposed,
  }
}
