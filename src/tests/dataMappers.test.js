import { describe, expect, it } from 'vitest'
import {
  mapNotificationRow,
  mapProjectRow,
  mapTaskRow,
  mapTeamRow,
} from '../utils/dataMappers'

describe('dataMappers', () => {
  it('maps database task rows to frontend camelCase objects', () => {
    const mapped = mapTaskRow({
      id: 'task-1',
      title: 'Write tests',
      description: null,
      status: 'in_progress',
      priority: 'urgent',
      is_personal: true,
      owner_id: 'user-1',
      team_id: null,
      project_id: 'proj-1',
      due_date: '2026-12-31',
      kanban_order: 2,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-02T00:00:00Z',
      completed_at: null,
    })

    expect(mapped).toMatchObject({
      id: 'task-1',
      title: 'Write tests',
      status: 'in_progress',
      priority: 'urgent',
      isPersonal: true,
      ownerId: 'user-1',
      teamId: null,
      projectId: 'proj-1',
      dueDate: '2026-12-31',
      kanbanOrder: 2,
    })
  })

  it('maps project, team, and notification rows cleanly', () => {
    const project = mapProjectRow({
      id: 'p1',
      name: 'Alpha',
      is_personal: false,
      owner_id: 'u1',
      team_id: 't1',
      status: 'active',
    })
    expect(project.teamId).toBe('t1')
    expect(project.isPersonal).toBe(false)

    const team = mapTeamRow({ id: 't1', name: 'Core', created_by: 'u1' }, 'owner')
    expect(team.role).toBe('owner')

    const notif = mapNotificationRow({
      id: 'n1',
      user_id: 'u1',
      title: 'Assigned',
      message: 'You were assigned a task',
      type: 'assignment',
      related_task_id: 'task-1',
      is_read: false,
      created_at: '2026-12-31T00:00:00Z',
    })
    expect(notif).toMatchObject({
      id: 'n1',
      userId: 'u1',
      relatedTaskId: 'task-1',
      isRead: false,
    })
  })
})
