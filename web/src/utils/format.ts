import type { DateOnlyString, IsoDateTimeString } from '@/api/types'

import { daysBetween, parseDateOnly } from './dates'

/** All display formatting goes through Intl, with one fixed locale for a consistent bank-wide look. */
const LOCALE = 'en-US'

const currencyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD' })
const wholeNumberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const compactCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' })
const shortDateFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' })
const longDateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'full' })
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' })
const monthYearFormat = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' })

export function formatCurrency(amount: number): string {
  return currencyFormat.format(amount)
}

/** "$1.2M" — for stat cards where the exact cents are noise. */
export function formatCompactCurrency(amount: number): string {
  return compactCurrencyFormat.format(amount)
}

export function formatNumber(value: number): string {
  return wholeNumberFormat.format(value)
}

/** "Nov 30, 2026" from a calendar date. */
export function formatDate(value: DateOnlyString): string {
  return dateFormat.format(parseDateOnly(value))
}

/** "Monday, November 30, 2026" from a calendar date. */
export function formatLongDate(value: DateOnlyString): string {
  return longDateFormat.format(parseDateOnly(value))
}

/** "June 2017" from a calendar date. */
export function formatMonthYear(value: DateOnlyString): string {
  return monthYearFormat.format(parseDateOnly(value))
}

/** "Nov 30, 2026, 10:15 AM" from a UTC instant, shown in the device's time zone. */
export function formatDateTime(value: IsoDateTimeString): string {
  return dateTimeFormat.format(new Date(value))
}

/** "Nov 30, 2026" from a UTC instant, shown in the device's time zone. */
export function formatInstantDate(value: IsoDateTimeString): string {
  return dateFormat.format(new Date(value))
}

export type DueTone = 'overdue' | 'today' | 'upcoming'

export interface DueDescription {
  label: string
  tone: DueTone
}

/** Describes a due date relative to today: "Due today", "3 days overdue", "Due Dec 4". */
export function describeDueDate(dueDate: DateOnlyString, today: DateOnlyString): DueDescription {
  const days = daysBetween(today, dueDate)
  if (days === 0) return { label: 'Due today', tone: 'today' }
  if (days === -1) return { label: '1 day overdue', tone: 'overdue' }
  if (days < 0) return { label: `${Math.abs(days)} days overdue`, tone: 'overdue' }
  if (days === 1) return { label: 'Due tomorrow', tone: 'upcoming' }
  return { label: `Due ${shortDateFormat.format(parseDateOnly(dueDate))}`, tone: 'upcoming' }
}

/** "****4821" → "•••• 4821" */
export function formatMaskedNumber(masked: string): string {
  return `•••• ${masked.slice(-4)}`
}

export function formatTerm(months: number): string {
  return `${months} months`
}

export function fullName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`
}

export function initials(person: { firstName: string; lastName: string }): string {
  return `${person.firstName.charAt(0)}${person.lastName.charAt(0)}`.toUpperCase()
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`
}
