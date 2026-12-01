import { describe, expect, it } from 'vitest'

import { addDays, daysBetween, isDateOnly, parseDateOnly, toDateOnly } from './dates'
import {
  describeDueDate,
  formatCurrency,
  formatDate,
  formatMaskedNumber,
  initials,
  pluralize,
} from './format'

describe('formatCurrency', () => {
  it('formats US dollars with grouping and two decimals', () => {
    expect(formatCurrency(0)).toBe('$0.00')
    expect(formatCurrency(4210.5)).toBe('$4,210.50')
    expect(formatCurrency(1_250_000)).toBe('$1,250,000.00')
  })
})

describe('date-only helpers', () => {
  it('parses a calendar date as local midnight, not UTC', () => {
    const date = parseDateOnly('2026-11-30')

    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 10, 30])
    expect(date.getHours()).toBe(0)
  })

  it('round-trips through toDateOnly', () => {
    expect(toDateOnly(parseDateOnly('2026-01-05'))).toBe('2026-01-05')
  })

  it('formats a calendar date without shifting the day', () => {
    expect(formatDate('2026-11-30')).toBe('Nov 30, 2026')
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026')
  })

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('counts whole days, including across a daylight-saving change', () => {
    expect(daysBetween('2026-11-30', '2026-11-30')).toBe(0)
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
    expect(daysBetween('2026-11-30', '2026-11-27')).toBe(-3)
  })

  it('recognises real dates only', () => {
    expect(isDateOnly('2026-02-28')).toBe(true)
    expect(isDateOnly('2026-02-30')).toBe(false)
    expect(isDateOnly('11/30/2026')).toBe(false)
    expect(isDateOnly('')).toBe(false)
  })
})

describe('describeDueDate', () => {
  const today = '2026-11-30'

  it.each([
    ['2026-11-30', 'Due today', 'today'],
    ['2026-11-29', '1 day overdue', 'overdue'],
    ['2026-11-24', '6 days overdue', 'overdue'],
    ['2026-12-01', 'Due tomorrow', 'upcoming'],
    ['2026-12-04', 'Due Dec 4', 'upcoming'],
  ] as const)('describes %s as "%s"', (dueDate, label, tone) => {
    expect(describeDueDate(dueDate, today)).toEqual({ label, tone })
  })
})

describe('small formatters', () => {
  it('shows only the last four digits of an account number', () => {
    expect(formatMaskedNumber('****4821')).toBe('•••• 4821')
  })

  it('builds initials from a name', () => {
    expect(initials({ firstName: 'ava', lastName: 'thompson' })).toBe('AT')
  })

  it('pluralizes counts', () => {
    expect(pluralize(1, 'customer')).toBe('1 customer')
    expect(pluralize(25, 'customer')).toBe('25 customers')
    expect(pluralize(0, 'match', 'matches')).toBe('0 matches')
  })
})
