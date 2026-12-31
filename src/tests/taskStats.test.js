import { describe, expect, it } from 'vitest'
import {
  deriveAnalyticsMetrics,
  deriveDeadlineReminders,
  deriveProjectAnalytics,
  deriveTaskStats,
  deriveTeamWorkload,
} from '../utils/taskStats'
import { getTodayInTimezone, offsetISODate } from '../utils/dateUtils'

describe('taskStats', () => {
  const todayIso = getTodayInTimezone('UTC')
  const yesterdayIso = offsetISODate(-1)
  const tomorrowIso = offsetISODate(1)

  const sampleTasks = [
    {
      id: 't1',
      title: 'Overdue personal task',
      status: 'todo',
      priority: 'high',
      isPersonal: true,
      ownerId: 'u1',
      projectId: 'p1',
      dueDate: yesterdayIso,
      createdAt: `${yesterdayIso}T09:00:00.000Z`,
      completedAt: null,
      assigneeIds: [],
    },
    {
      id: 't2',
      title: 'Multi-assignee team task',
      status: 'completed',
      priority: 'urgent',
      isPersonal: false,
      ownerId: 'u1',
      teamId: 'team1',
      projectId: 'p2',
      dueDate: todayIso,
      createdAt: `${yesterdayIso}T08:00:00.000Z`,
      completedAt: `${todayIso}T08:00:00.000Z`,
      assigneeIds: ['u1', 'u2'],
    },
    {
      id: 't3',
      title: 'Due tomorrow task',
      status: 'in_progress',
      priority: 'medium',
      isPersonal: false,
      ownerId: 'u2',
      teamId: 'team1',
      projectId: null,
      dueDate: tomorrowIso,
      createdAt: `${todayIso}T10:00:00.000Z`,
      completedAt: null,
      assigneeIds: ['u2'],
    },
  ]

  it('derives accurate unique task counts and completion percentage', () => {
    const stats = deriveTaskStats(sampleTasks, { userId: 'u1', timeZone: 'UTC' })
    expect(stats.total).toBe(3)
    expect(stats.completed).toBe(1)
    expect(stats.todo).toBe(1)
    expect(stats.inProgress).toBe(1)
    expect(stats.pending).toBe(2)
    expect(stats.overdue).toBe(1)
    expect(stats.completionRate).toBe(33)
  })

  it('handles empty task arrays without NaN', () => {
    const stats = deriveTaskStats([], { timeZone: 'UTC' })
    expect(stats.total).toBe(0)
    expect(stats.completionRate).toBe(0)
  })

  it('counts multi-assignee tasks per member while preserving unique task totals', () => {
    const metrics = deriveAnalyticsMetrics(sampleTasks, {
      userId: 'u1',
      rangeDays: 7,
      timeZone: 'UTC',
    })
    expect(metrics.total).toBe(3)
    expect(metrics.assignedToMe).toBe(1)

    const profilesMap = new Map([
      ['u1', { id: 'u1', fullName: 'Alice', initials: 'AL', avatarColor: '#6366F1' }],
      ['u2', { id: 'u2', fullName: 'Bob', initials: 'BO', avatarColor: '#8B5CF6' }],
    ])
    const workload = deriveTeamWorkload(sampleTasks, profilesMap, {
      id: 'u1',
      name: 'Alice',
      initials: 'AL',
      avatarColor: '#6366F1',
    })
    const alice = workload.members.find((m) => m.userId === 'u1')
    const bob = workload.members.find((m) => m.userId === 'u2')
    expect(alice.assigned).toBe(1)
    expect(bob.assigned).toBe(2)
    expect(workload.unassignedCount).toBe(0)
  })

  it('derives project analytics and deadline reminders', () => {
    const projects = [
      { id: 'p1', name: 'Personal Project', isPersonal: true },
      { id: 'p2', name: 'Team Project', isPersonal: false },
    ]
    const projectRows = deriveProjectAnalytics(projects, sampleTasks, 'UTC')
    expect(projectRows.find((p) => p.id === 'p1')?.overdueTasks).toBe(1)
    expect(projectRows.find((p) => p.id === 'p2')?.completionRate).toBe(100)

    const reminders = deriveDeadlineReminders(sampleTasks, 'UTC')
    expect(reminders.overdue).toHaveLength(1)
    expect(reminders.dueTomorrow).toHaveLength(1)
    expect(reminders.totalAlerts).toBe(2)
  })
})
