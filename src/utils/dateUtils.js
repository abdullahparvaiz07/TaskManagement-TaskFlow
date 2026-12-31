/**
 * Date & calendar helper utilities using native JavaScript Date & Intl APIs.
 */

export function toISODate(date = new Date()) {
  const d = new Date(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function normalizeTimezone(timeZone) {
  if (!timeZone || typeof timeZone !== 'string') return undefined
  // Strip optional display suffix such as "Asia/Karachi (PKT)"
  return timeZone.split(' ')[0].trim() || undefined
}

export function getTodayInTimezone(timeZone) {
  const tz = normalizeTimezone(timeZone)
  if (!tz) return toISODate(new Date())
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return toISODate(new Date())
  }
}

export function toDateInTimezone(isoTimestamp, timeZone) {
  if (!isoTimestamp) return null
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return null

  const tz = normalizeTimezone(timeZone)
  if (!tz) return toISODate(parsed)
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(parsed)
  } catch {
    return toISODate(parsed)
  }
}

export function getLastNDays(daysCount, timeZone) {
  const todayIso = getTodayInTimezone(timeZone)
  const [y, m, d] = todayIso.split('-').map(Number)
  const anchor = new Date(Date.UTC(y, m - 1, d))
  const result = []

  for (let i = daysCount - 1; i >= 0; i -= 1) {
    const dt = new Date(anchor)
    dt.setUTCDate(anchor.getUTCDate() - i)
    const iso = dt.toISOString().slice(0, 10)
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(dt)
    result.push({ iso, label })
  }

  return result
}

export function offsetISODate(daysOffset) {
  const d = new Date()
  d.setDate(d.getDate() + daysOffset)
  return toISODate(d)
}

export function formatLongDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

export function formatShortDate(dateStr) {
  if (!dateStr) return 'No due date'
  const [year, month, day] = dateStr.split('-').map(Number)
  if (!year || !month || !day) return dateStr
  const date = new Date(year, month - 1, day)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatRelativeTimestamp(isoStr) {
  if (!isoStr) return ''
  const date = new Date(isoStr)
  if (Number.isNaN(date.getTime())) return ''

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSeconds < 60) return 'Just now'
  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays}d ago`

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function isToday(dateStr, todayIso = toISODate(new Date())) {
  if (!dateStr) return false
  return dateStr === todayIso
}

export function isOverdue(dateStr, status, todayIso = toISODate(new Date())) {
  if (!dateStr || status === 'completed') return false
  return dateStr < todayIso
}

export function isUpcoming(dateStr, status, todayIso = toISODate(new Date())) {
  if (!dateStr || status === 'completed') return false
  return dateStr >= todayIso
}

/**
 * Generates a 42-cell (6x7) monthly calendar grid starting on Sunday.
 */
export function getMonthCalendarGrid(year, month) {
  const firstDayOfMonth = new Date(year, month, 1)
  const startDayOfWeek = firstDayOfMonth.getDay()
  const gridStart = new Date(year, month, 1 - startDayOfWeek)

  const cells = []
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(gridStart)
    cellDate.setDate(gridStart.getDate() + i)
    cells.push({
      date: cellDate,
      iso: toISODate(cellDate),
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === month,
      isToday: toISODate(cellDate) === toISODate(new Date()),
    })
  }
  return cells
}
