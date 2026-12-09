import { t } from '@/commons/i18n/i18n'

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function getYesterdayLabel(): string {
  const label = t('COREWEBCLIENT/LABEL_YESTERDAY')

  if (label !== 'COREWEBCLIENT/LABEL_YESTERDAY') {
    return label
  }

  return t('COREWEBCLIENT/LABEL_YESTERDAY')
}

function isSameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  )
}

export function formatMailMessageDate(timestampUtc: number): string {
  if (!Number.isFinite(timestampUtc) || timestampUtc <= 0) {
    return ''
  }

  const date = new Date(timestampUtc * 1000)
  const now = new Date()

  if (isSameDay(date, now)) {
    return formatTime(date)
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)

  if (isSameDay(date, yesterday)) {
    return `${getYesterdayLabel()}, ${formatTime(date)}`
  }

  const month = date.toLocaleString(undefined, { month: 'short' })
  const day = date.getDate()

  if (date.getFullYear() === now.getFullYear()) {
    return `${month} ${day}`
  }

  return `${month} ${day}, ${date.getFullYear()}`
}
