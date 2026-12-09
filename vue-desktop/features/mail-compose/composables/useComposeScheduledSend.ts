import {
  computed,
  inject,
  provide,
  ref,
  watch,
  type InjectionKey,
} from 'vue'

import { useModal } from '@/commons/composables/useModal'
import {
  hideLoading,
  showError,
  showLoading,
  showReport,
} from '@/commons/composables/useReportPanel'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { useSettingsStore } from '@/commons/store'
import { t } from '@/commons/i18n/i18n'
import { useSaveScheduledMessageMutation } from '@/features/mail-scheduled-messages/queries/saveScheduledMessage.mutation'
import { buildPredefinedScheduleOptions } from '@/features/mail-scheduled-messages/utils/predefinedSchedule'

import ComposeScheduleSendingModal from '../components/ComposeScheduleSendingModal.vue'
import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import type { ComposeSendSaveApi } from './useComposeSendSave'
import { useComposeForm } from './useComposeForm'
import { useComposeOpenPgp } from './useComposeOpenPgp'

const COMPOSE_SCHEDULED_SEND_KEY: InjectionKey<ReturnType<typeof createComposeScheduledSend>> =
  Symbol('composeScheduledSend')

let activeComposeScheduledSend: ReturnType<typeof createComposeScheduledSend> | null = null

function createComposeScheduledSend(sendSave: ComposeSendSaveApi) {
  const settingsStore = useSettingsStore()
  const { state, allAttachmentsUploaded } = useComposeForm()
  const { autoEncryptSignMessage } = useComposeOpenPgp()
  const lifecycleStore = useComposeLifecycleStore()
  const { openModal } = useModal()

  const scheduling = ref(false)
  const scheduleMutation = useSaveScheduledMessageMutation()

  const hasRecipients = computed(
    () => state.to.trim() !== '' || state.cc.trim() !== '' || state.bcc.trim() !== '',
  )

  const canScheduleSend = computed(
    () =>
      settingsStore.mailScheduledMessagesModuleSettings.isAvailable &&
      sendSave.canSend.value &&
      sendSave.isEnableSaving.value &&
      !scheduling.value,
  )

  const predefinedOptions = computed(() => {
    const use24Hour = is24HourTimeFormat()

    return buildPredefinedScheduleOptions(settingsStore.mailScheduledMessagesModuleSettings.predefinedSchedule, use24Hour, {
      today: t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_TODAY'),
      tomorrow: t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_TOMORROW'),
      days: [
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_SUNDAY'),
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_MONDAY'),
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_TUESDAY'),
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_WEDNESDAY'),
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_THURSDAY'),
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_FRIDAY'),
        t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_SATURDAY'),
      ],
      night: t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_NIGHT'),
      morning: t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_MORNING'),
      afternoon: t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_AFTERNOON'),
      evening: t('MAILSCHEDULEDMESSAGES/LABEL_WHEN_EVENING'),
    })
  })

  async function waitForAttachments(): Promise<void> {
    if (allAttachmentsUploaded.value) {
      return
    }

    await new Promise<void>((resolve) => {
      const stop = watch(
        allAttachmentsUploaded,
        (uploaded) => {
          if (uploaded) {
            stop()
            resolve()
          }
        },
        { immediate: true },
      )
    })
  }

  async function openSchedulePopup(): Promise<void> {
    if (!canScheduleSend.value) {
      return
    }

    if (autoEncryptSignMessage.value) {
      showError(t('MAILSCHEDULEDMESSAGES/ERROR_AUTOMATIC_ENCRYPTION'))
      return
    }

    if (!hasRecipients.value) {
      showError(t('MAILSCHEDULEDMESSAGES/ERROR_RECIPIENTS_EMPTY'))
      return
    }

    lifecycleStore.setDisableAutosave(true)

    try {
      const { promise } = openModal<number>(
        ComposeScheduleSendingModal,
        { predefinedOptions: predefinedOptions.value },
        {
          rootClass: 'popup popup_schedule',
          closeOnBackdropClick: false,
          closeOnEscape: true,
        },
      )

      const scheduleDateTime = await promise

      if (scheduleDateTime == null) {
        return
      }

      await scheduleMessage(scheduleDateTime)
    } catch {
      // User cancelled the popup.
    } finally {
      lifecycleStore.setDisableAutosave(false)
    }
  }

  async function scheduleMessage(scheduleDateTime: number): Promise<void> {
    if (scheduleDateTime < Math.floor(Date.now() / 1000)) {
      showError(t('MAILSCHEDULEDMESSAGES/ERROR_LATER_SCHEDULED_TIME'))
      return
    }

    scheduling.value = true
    showLoading(t('COREWEBCLIENT/INFO_SENDING'))

    try {
      await waitForAttachments()

      const parameters = sendSave.buildScheduleParameters()
      parameters.ScheduleDateTime = scheduleDateTime

      await scheduleMutation.mutateAsync(parameters)
      showReport(t('MAILSCHEDULEDMESSAGES/REPORT_SENDING_SCHEDULED'))
      sendSave.onMessageCommitted()
      await sendSave.navigateBackToMailList()
    } finally {
      scheduling.value = false
      hideLoading()
    }
  }

  return {
    scheduling,
    canScheduleSend,
    openSchedulePopup,
    scheduleMessage,
  }
}

export function provideComposeScheduledSend(sendSave: ComposeSendSaveApi) {
  const api = createComposeScheduledSend(sendSave)
  activeComposeScheduledSend = api
  provide(COMPOSE_SCHEDULED_SEND_KEY, api)

  return api
}

export function useComposeScheduledSend() {
  const api = inject(COMPOSE_SCHEDULED_SEND_KEY, activeComposeScheduledSend)

  if (!api) {
    throw new Error('useComposeScheduledSend must be used within ComposeView')
  }

  return api
}
