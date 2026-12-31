import { describe, expect, it } from 'vitest'
import {
  formatShortDate,
  getLastNDays,
  getTodayInTimezone,
  isOverdue,
  toDateInTimezone,
} from '../utils/dateUtils'

describe('dateUtils', () => {
  it('detects overdue status only for incomplete tasks before today', () => {
    expect(isOverdue('2025-01-01', 'todo', '2025-01-02')).toBe(true)
    expect(isOverdue('2025-01-01', 'in_progress', '2025-01-02')).toBe(true)
    expect(isOverdue('2025-01-01', 'completed', '2025-01-02')).toBe(false)
    expect(isOverdue('2025-01-02', 'todo', '2025-01-02')).toBe(false)
    expect(isOverdue(null, 'todo', '2025-01-02')).toBe(false)
  })

  it('normalizes display timezone suffixes and formats dates', () => {
    const today = getTodayInTimezone('Asia/Karachi (PKT)')
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(toDateInTimezone('2026-03-15T23:30:00.000Z', 'Asia/Karachi')).toBe('2026-03-16')
    expect(formatShortDate(null)).toBe('No due date')
    expect(getLastNDays(7, 'UTC')).toHaveLength(7)
  })
})
