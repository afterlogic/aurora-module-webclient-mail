import { t } from '@/commons/i18n/i18n'

import type { MailAddress } from './mailMessage'

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

function formatTime(date: Date, use24Hour: boolean): string {
  if (use24Hour) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }

  const hours = date.getHours()
  const period = hours >= 12 ? 'PM' : 'AM'
  const hour12 = hours % 12 || 12

  return `${pad(hour12)}:${pad(date.getMinutes())} ${period}`
}

function isSameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  )
}

function getYesterdayLabel(): string {
  const label = t('COREWEBCLIENT/LABEL_YESTERDAY')

  if (label !== 'COREWEBCLIENT/LABEL_YESTERDAY') {
    return label
  }

  return t('COREWEBCLIENT/LABEL_YESTERDAY')
}

function formatShortDate(date: Date, now: Date, dateFormat: string): string {
  if (isSameDay(date, now)) {
    return ''
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)

  if (isSameDay(date, yesterday)) {
    return getYesterdayLabel()
  }

  if (dateFormat.includes('DD') && dateFormat.includes('MM')) {
    const day = pad(date.getDate())
    const month = pad(date.getMonth() + 1)
    const year = date.getFullYear()

    if (date.getFullYear() === now.getFullYear()) {
      return dateFormat
        .replace('YYYY', String(year))
        .replace('YY', String(year).slice(-2))
        .replace('MM', month)
        .replace('DD', day)
        .replace(/[./-]?YYYY[./-]?/g, '')
        .replace(/^[./-]+|[./-]+$/g, '')
    }

    return dateFormat
      .replace('YYYY', String(year))
      .replace('YY', String(year).slice(-2))
      .replace('MM', month)
      .replace('DD', day)
  }

  const month = date.toLocaleString(undefined, { month: 'short' })
  const day = date.getDate()

  if (date.getFullYear() === now.getFullYear()) {
    return `${month} ${day}`
  }

  return `${month} ${day}, ${date.getFullYear()}`
}

export function formatMailViewerMidDate(
  timestampUtc: number,
  options: { use24Hour: boolean; dateFormat: string },
): string {
  if (!Number.isFinite(timestampUtc) || timestampUtc <= 0) {
    return ''
  }

  const date = new Date(timestampUtc * 1000)
  const now = new Date()

  if (isSameDay(date, now)) {
    return formatTime(date, options.use24Hour)
  }

  const shortDate = formatShortDate(date, now, options.dateFormat)

  if (shortDate === getYesterdayLabel()) {
    return `${shortDate}, ${formatTime(date, options.use24Hour)}`
  }

  return shortDate
}

export function formatMailViewerFullDate(
  timestampUtc: number,
  options: { use24Hour: boolean; dateFormat: string },
): string {
  if (!Number.isFinite(timestampUtc) || timestampUtc <= 0) {
    return ''
  }

  const date = new Date(timestampUtc * 1000)
  const now = new Date()
  const shortDate = formatShortDate(date, now, options.dateFormat)
  const time = formatTime(date, options.use24Hour)

  if (shortDate === '') {
    return time
  }

  return `${shortDate} ${time}`
}

export function formatAddressFull(address: MailAddress): string {
  if (address.displayName !== '' && address.displayName !== address.email) {
    return `${address.displayName} <${address.email}>`
  }

  return address.email
}

export function formatAddressListFull(addresses: MailAddress[]): string {
  return addresses.map((address) => formatAddressFull(address)).join(', ')
}
