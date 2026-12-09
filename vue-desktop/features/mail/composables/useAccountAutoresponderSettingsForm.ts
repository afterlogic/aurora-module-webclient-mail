import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { formatClientDate, parseClientDate } from '@/commons/utils/dateFormat'
import { t } from '@/commons/i18n/i18n'

import { useGetMailAutoresponderQuery } from '../queries/getMailAutoresponder.query'
import { useUpdateMailAutoresponderMutation } from '../queries/updateMailAutoresponder.mutation'
import { parseMailAccountsModuleSettings } from '../utils/mailAccountsSettings'
import { getMailAccountsFromBootstrap } from '../utils/updateMailAccountsBootstrap'

interface AutoresponderFormSnapshot {
  enable: boolean
  scheduled: boolean
  start: number | null
  end: number | null
  subject: string
  message: string
}

function startOfLocalDayUnix(unix: number): number {
  const date = new Date(unix * 1000)
  date.setHours(0, 0, 0, 0)

  return Math.floor(date.getTime() / 1000)
}

function addDaysUnix(unix: number, days: number): number {
  const date = new Date(unix * 1000)
  date.setDate(date.getDate() + days)

  return Math.floor(date.getTime() / 1000)
}

function createEmptySnapshot(): AutoresponderFormSnapshot {
  return {
    enable: false,
    scheduled: false,
    start: null,
    end: null,
    subject: '',
    message: '',
  }
}

export function useAccountAutoresponderSettingsForm(getAccountId: MaybeRefOrGetter<number>) {
  const updateMutation = useUpdateMailAutoresponderMutation()
  const { showReport } = useReportPanel()
  const settingsStore = useSettingsStore()

  const enable = ref(false)
  const scheduled = ref(false)
  const startTimestamp = ref<number | null>(null)
  const endTimestamp = ref<number | null>(null)
  const subject = ref('')
  const message = ref('')
  const savedState = ref<AutoresponderFormSnapshot>(createEmptySnapshot())
  let suppressSavedStateUpdate = false

  const accountId = computed(() => toValue(getAccountId))
  const account = computed(
    () => getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId.value) ?? null,
  )
  const autoresponderQuery = useGetMailAutoresponderQuery(
    accountId,
    computed(() => account.value?.AllowAutoresponder === true),
  )
  const allowScheduledAutoresponder = computed(
    () => parseMailAccountsModuleSettings().allowScheduledAutoresponder,
  )
  const dateFormat = computed(() =>
    settingsStore.getString('CoreWebclient.DateFormat', 'MM/DD/YYYY'),
  )
  const isSaving = computed(() => updateMutation.isPending.value)
  const isLoading = computed(
    () =>
      account.value?.AllowAutoresponder === true &&
      (autoresponderQuery.isLoading.value ||
        (autoresponderQuery.isFetching.value && autoresponderQuery.data.value == null)),
  )
  const isLoadError = computed(
    () => account.value?.AllowAutoresponder === true && autoresponderQuery.isError.value,
  )

  const startDate = computed({
    get(): string {
      if (startTimestamp.value == null) {
        return ''
      }

      return formatClientDate(new Date(startTimestamp.value * 1000), dateFormat.value)
    },
    set(value: string) {
      const parsed = parseClientDate(value, dateFormat.value)

      if (!parsed) {
        return
      }

      applyStartTimestamp(Math.floor(parsed.getTime() / 1000))
    },
  })

  const endDate = computed({
    get(): string {
      if (endTimestamp.value == null) {
        return ''
      }

      return formatClientDate(new Date(endTimestamp.value * 1000), dateFormat.value)
    },
    set(value: string) {
      const parsed = parseClientDate(value, dateFormat.value)

      if (!parsed) {
        return
      }

      applyEndTimestamp(Math.floor(parsed.getTime() / 1000))
    },
  })

  function updateSavedState(): void {
    savedState.value = {
      enable: enable.value,
      scheduled: scheduled.value,
      start: startTimestamp.value,
      end: endTimestamp.value,
      subject: subject.value,
      message: message.value,
    }
  }

  function applyStartTimestamp(unix: number): void {
    startTimestamp.value = unix

    // Legacy: if start is same day or after end, push end to start + 6 days.
    const end = endTimestamp.value

    if (end != null && startOfLocalDayUnix(unix) >= startOfLocalDayUnix(end)) {
      endTimestamp.value = addDaysUnix(unix, 6)
    }
  }

  function applyEndTimestamp(unix: number): void {
    endTimestamp.value = unix

    // Legacy: if start is same day or after end, pull start to end - 6 days.
    const start = startTimestamp.value

    if (start != null && startOfLocalDayUnix(start) >= startOfLocalDayUnix(unix)) {
      startTimestamp.value = addDaysUnix(unix, -6)
    }
  }

  function ensureDefaultTimestamps(): void {
    if (startTimestamp.value == null) {
      startTimestamp.value = Math.floor(Date.now() / 1000)
    }

    if (endTimestamp.value == null) {
      endTimestamp.value = addDaysUnix(Math.floor(Date.now() / 1000), 6)
    }
  }

  // Legacy creates datepickers when scheduled row mounts and seeds defaults then.
  watch(
    [scheduled, allowScheduledAutoresponder],
    ([isScheduled, isAllowed]) => {
      if (!isScheduled || !isAllowed) {
        return
      }

      ensureDefaultTimestamps()

      if (suppressSavedStateUpdate) {
        updateSavedState()
      }
    },
  )

  function populate(): void {
    const data = autoresponderQuery.data.value

    if (!data) {
      return
    }

    suppressSavedStateUpdate = true
    enable.value = data.Enable
    scheduled.value = data.Scheduled
    subject.value = data.Subject
    message.value = data.Message
    startTimestamp.value = data.Start
    endTimestamp.value = data.End

    if (scheduled.value && allowScheduledAutoresponder.value) {
      ensureDefaultTimestamps()
    }

    updateSavedState()
    suppressSavedStateUpdate = false
  }

  watch(autoresponderQuery.data, populate, { immediate: true })

  function hasUnsavedChanges(): boolean {
    if (!autoresponderQuery.data.value) {
      return false
    }

    const saved = savedState.value

    return (
      enable.value !== saved.enable ||
      scheduled.value !== saved.scheduled ||
      startTimestamp.value !== saved.start ||
      endTimestamp.value !== saved.end ||
      subject.value !== saved.subject ||
      message.value !== saved.message
    )
  }

  async function save(): Promise<void> {
    const currentAccount = account.value

    if (!currentAccount || !hasUnsavedChanges()) {
      return
    }

    const parameters: Record<string, unknown> = {
      AccountID: currentAccount.AccountID,
      Enable: enable.value,
      Subject: subject.value,
      Message: message.value,
      Scheduled: scheduled.value,
    }

    // Legacy always sends Start/End when Scheduled is checked (not gated by AllowScheduledAutoresponder).
    if (scheduled.value) {
      ensureDefaultTimestamps()
      parameters.Start = startTimestamp.value
      parameters.End = endTimestamp.value
    }

    try {
      await updateMutation.mutateAsync(parameters)
      await autoresponderQuery.refetch()
      populate()
      showReport(t('MAILWEBCLIENT/REPORT_AUTORESPONDER_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  return {
    enable,
    scheduled,
    startDate,
    endDate,
    subject,
    message,
    allowScheduledAutoresponder,
    isSaving,
    isLoading,
    isLoadError,
    populate,
    hasUnsavedChanges,
    save,
    refetch: autoresponderQuery.refetch,
  }
}
