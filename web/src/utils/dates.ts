import type { DateOnlyString } from '@/api/types'

/**
 * Helpers for "date only" values (`yyyy-MM-dd`). These are calendar dates, not instants:
 * parsing one with `new Date('2026-11-30')` would treat it as UTC midnight and show the
 * previous day in US time zones, so they are always built from local year/month/day parts.
 */

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function isDateOnly(value: string): boolean {
  const match = DATE_ONLY_PATTERN.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function parseDateOnly(value: DateOnlyString): Date {
  const match = DATE_ONLY_PATTERN.exec(value)
  if (!match) throw new RangeError(`Not a yyyy-MM-dd date: "${value}"`)
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

export function toDateOnly(date: Date): DateOnlyString {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Today's calendar date on this device. */
export function todayDateOnly(now: Date = new Date()): DateOnlyString {
  return toDateOnly(now)
}

export function addDays(value: DateOnlyString, days: number): DateOnlyString {
  const date = parseDateOnly(value)
  date.setDate(date.getDate() + days)
  return toDateOnly(date)
}

/** Whole calendar days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: DateOnlyString, to: DateOnlyString): number {
  const start = parseDateOnly(from)
  const end = parseDateOnly(to)
  // Compare in UTC so a daylight-saving change between the two dates cannot shift the count.
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.round((endUtc - startUtc) / 86_400_000)
}
