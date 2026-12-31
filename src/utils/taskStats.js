import { getLastNDays, getTodayInTimezone, isOverdue, toDateInTimezone } from './dateUtils'

/**
 * Derives dashboard and analytics metrics directly from a tasks array
 * so KPI cards and charts always stay consistent and never duplicate multi-assignee tasks.
 */
export function deriveTaskStats(tasks, { userId = null, timeZone } = {}) {
  const todayIso = getTodayInTimezone(timeZone)
  const total = tasks.length
  const todo = tasks.filter((t) => t.status === 'todo').length
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length
  const completed = tasks.filter((t) => t.status === 'completed').length
  const pending = tasks.filter((t) => t.status !== 'completed').length
  const overdue = tasks.filter((t) => isOverdue(t.dueDate, t.status, todayIso)).length

  const assignedToMe = userId
    ? tasks.filter((t) =>
        Array.isArray(t.assigneeIds)
          ? t.assigneeIds.includes(userId)
          : t.assigneeId === userId
      ).length
    : 0

  const personalCount = tasks.filter((t) => Boolean(t.isPersonal)).length
  const teamCount = total - personalCount

  return {
    total,
    todo,
    inProgress,
    pending,
    completed,
    overdue,
    completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    assignedToMe,
    personalCount,
    teamCount,
  }
}

export function deriveStatusDistribution(tasks) {
  const stats = deriveTaskStats(tasks)
  return [
    { name: 'To Do', value: stats.todo, color: '#6366F1' },
    { name: 'In Progress', value: stats.inProgress, color: '#F59E0B' },
    { name: 'Completed', value: stats.completed, color: '#10B981' },
  ]
}

export function derivePriorityDistribution(tasks) {
  return [
    { name: 'Low', count: tasks.filter((t) => t.priority === 'low').length, color: '#64748B' },
    { name: 'Medium', count: tasks.filter((t) => t.priority === 'medium').length, color: '#6366F1' },
    { name: 'High', count: tasks.filter((t) => t.priority === 'high').length, color: '#F59E0B' },
    { name: 'Urgent', count: tasks.filter((t) => t.priority === 'urgent').length, color: '#EF4444' },
  ]
}

export function deriveScopeDistribution(tasks) {
  const personal = tasks.filter((t) => Boolean(t.isPersonal)).length
  const team = tasks.length - personal
  return [
    { name: 'Personal', count: personal, color: '#8B5CF6' },
    { name: 'Team', count: team, color: '#6366F1' },
  ]
}

/**
 * Computes real task completion counts over the last N days using completed_at.
 * Always includes dates with zero completed tasks.
 */
export function deriveCompletionTrend(tasks, rangeDays = 7, timeZone) {
  const days = getLastNDays(rangeDays, timeZone)
  const countsByIso = new Map(days.map((d) => [d.iso, 0]))

  for (const task of tasks) {
    if (task.status !== 'completed' || !task.completedAt) continue
    const completedDay = toDateInTimezone(task.completedAt, timeZone)
    if (completedDay && countsByIso.has(completedDay)) {
      countsByIso.set(completedDay, countsByIso.get(completedDay) + 1)
    }
  }

  return days.map((d) => ({
    iso: d.iso,
    day: d.label,
    completed: countsByIso.get(d.iso) || 0,
  }))
}

/**
 * Computes creation vs completion trends over the selected date range (7, 30, or 90 days).
 * Uses created_at for creation and current completed_at for completion.
 */
export function deriveCreationVsCompletionTrend(tasks, rangeDays = 30, timeZone) {
  const days = getLastNDays(rangeDays, timeZone)
  const createdByIso = new Map(days.map((d) => [d.iso, 0]))
  const completedByIso = new Map(days.map((d) => [d.iso, 0]))

  for (const task of tasks) {
    if (task.createdAt) {
      const createdDay = toDateInTimezone(task.createdAt, timeZone)
      if (createdDay && createdByIso.has(createdDay)) {
        createdByIso.set(createdDay, createdByIso.get(createdDay) + 1)
      }
    }
    if (task.status === 'completed' && task.completedAt) {
      const completedDay = toDateInTimezone(task.completedAt, timeZone)
      if (completedDay && completedByIso.has(completedDay)) {
        completedByIso.set(completedDay, completedByIso.get(completedDay) + 1)
      }
    }
  }

  return days.map((d) => ({
    iso: d.iso,
    day: d.label,
    created: createdByIso.get(d.iso) || 0,
    completed: completedByIso.get(d.iso) || 0,
  }))
}

/**
 * Computes period-based and duration metrics cleanly, guarding against zero denominators
 * and invalid/missing timestamps.
 */
export function deriveAnalyticsMetrics(tasks, { userId = null, rangeDays = 30, timeZone } = {}) {
  const base = deriveTaskStats(tasks, { userId, timeZone })
  const days = getLastNDays(rangeDays, timeZone)
  const startIso = days[0]?.iso
  const endIso = days[days.length - 1]?.iso

  let createdInPeriod = 0
  let completedInPeriod = 0
  let durationSumHours = 0
  let durationCount = 0
  let dueCompletedCount = 0
  let onTimeCount = 0

  for (const task of tasks) {
    const createdDay = toDateInTimezone(task.createdAt, timeZone)
    if (createdDay && startIso && endIso && createdDay >= startIso && createdDay <= endIso) {
      createdInPeriod += 1
    }

    if (task.status === 'completed' && task.completedAt) {
      const completedDay = toDateInTimezone(task.completedAt, timeZone)
      if (completedDay && startIso && endIso && completedDay >= startIso && completedDay <= endIso) {
        completedInPeriod += 1
      }

      const startMs = new Date(task.createdAt).getTime()
      const endMs = new Date(task.completedAt).getTime()
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
        durationSumHours += (endMs - startMs) / (1000 * 60 * 60)
        durationCount += 1
      }

      if (task.dueDate && completedDay) {
        dueCompletedCount += 1
        if (completedDay <= task.dueDate) {
          onTimeCount += 1
        }
      }
    }
  }

  return {
    ...base,
    createdInPeriod,
    completedInPeriod,
    avgCompletionHours: durationCount > 0 ? Math.round((durationSumHours / durationCount) * 10) / 10 : null,
    onTimeRate: dueCompletedCount > 0 ? Math.round((onTimeCount / dueCompletedCount) * 100) : null,
    onTimeSampleSize: dueCompletedCount,
  }
}

/**
 * Computes in-app deadline reminders from live authorized tasks.
 * Never counts completed tasks as overdue.
 */
export function deriveDeadlineReminders(tasks, timeZone) {
  const todayIso = getTodayInTimezone(timeZone)
  const [y, m, d] = todayIso.split('-').map(Number)
  const tomorrowDt = new Date(Date.UTC(y, m - 1, d + 1))
  const tomorrowIso = tomorrowDt.toISOString().slice(0, 10)
  const nextWeekDt = new Date(Date.UTC(y, m - 1, d + 7))
  const nextWeekIso = nextWeekDt.toISOString().slice(0, 10)

  const overdue = []
  const dueToday = []
  const dueTomorrow = []
  const upcoming = []

  for (const task of tasks) {
    if (task.status === 'completed' || !task.dueDate) continue
    if (task.dueDate < todayIso) {
      overdue.push(task)
    } else if (task.dueDate === todayIso) {
      dueToday.push(task)
    } else if (task.dueDate === tomorrowIso) {
      dueTomorrow.push(task)
    } else if (task.dueDate <= nextWeekIso) {
      upcoming.push(task)
    }
  }

  const byDueAsc = (a, b) => a.dueDate.localeCompare(b.dueDate)
  return {
    overdue: overdue.sort(byDueAsc),
    dueToday,
    dueTomorrow,
    upcoming: upcoming.sort(byDueAsc),
    totalAlerts: overdue.length + dueToday.length + dueTomorrow.length,
  }
}

/**
 * Computes team workload by assigned member.
 * Note: Multi-assignee tasks appear under each assigned member's workload,
 * while team-level totals count each task once.
 */
export function deriveTeamWorkload(tasks, teamProfilesById, currentUser) {
  const teamTasks = tasks.filter((t) => !t.isPersonal)
  const memberBuckets = new Map()
  let unassignedCount = 0

  for (const task of teamTasks) {
    const assignees = task.assigneeIds || []
    if (assignees.length === 0) {
      unassignedCount += 1
      continue
    }

    for (const uid of assignees) {
      if (!memberBuckets.has(uid)) {
        const isSelf = currentUser?.id === uid
        const teammate = teamProfilesById.get(uid)
        memberBuckets.set(uid, {
          userId: uid,
          name: isSelf ? currentUser.name : teammate?.fullName || 'Team Member',
          initials: isSelf ? currentUser.initials : teammate?.initials || 'TM',
          avatarColor: isSelf ? currentUser.avatarColor : teammate?.avatarColor || '#64748B',
          assigned: 0,
          completed: 0,
          pending: 0,
        })
      }

      const entry = memberBuckets.get(uid)
      entry.assigned += 1
      if (task.status === 'completed') {
        entry.completed += 1
      } else {
        entry.pending += 1
      }
    }
  }

  return {
    members: Array.from(memberBuckets.values()).sort((a, b) => b.assigned - a.assigned),
    unassignedCount,
  }
}

export function deriveProjectProgress(projectId, tasks) {
  const projectTasks = tasks.filter((t) => t.projectId === projectId)
  const total = projectTasks.length
  const completed = projectTasks.filter((t) => t.status === 'completed').length
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0
  return { total, completed, percentage }
}

export function deriveProjectAnalytics(projects, tasks, timeZone) {
  const todayIso = getTodayInTimezone(timeZone)
  return projects.map((project) => {
    const projectTasks = tasks.filter((t) => t.projectId === project.id)
    const total = projectTasks.length
    const completed = projectTasks.filter((t) => t.status === 'completed').length
    const pending = total - completed
    const overdue = projectTasks.filter((t) => isOverdue(t.dueDate, t.status, todayIso)).length
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0

    return {
      ...project,
      totalTasks: total,
      completedTasks: completed,
      pendingTasks: pending,
      overdueTasks: overdue,
      completionRate,
    }
  })
}
