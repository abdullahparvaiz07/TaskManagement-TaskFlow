import { computeInitials } from '../services/profileService'

/**
 * Maps snake_case PostgreSQL rows to camelCase frontend models.
 */
export function mapTaskRow(row) {
  const rawAssignees = Array.isArray(row.task_assignees) ? row.task_assignees : []
  const assigneeIds = Array.from(
    new Set(rawAssignees.map((a) => a?.user_id).filter(Boolean))
  )

  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    status: row.status,
    priority: row.priority,
    isPersonal: Boolean(row.is_personal),
    ownerId: row.owner_id,
    teamId: row.team_id || null,
    projectId: row.project_id || null,
    dueDate: row.due_date || null,
    completedAt: row.completed_at || null,
    kanbanOrder: typeof row.kanban_order === 'number' ? row.kanban_order : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assigneeIds,
  }
}

export function mapProjectRow(row) {
  return {
    id: row.id,
    isPersonal: Boolean(row.is_personal),
    ownerId: row.owner_id || null,
    teamId: row.team_id || null,
    name: row.name,
    description: row.description || '',
    status: row.status,
    color: row.color || '#6366F1',
    deadline: row.deadline || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function mapTeamRow(row, role = null) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at || null,
    role,
  }
}

export function mapTeamMembershipRow(row) {
  const team = row.teams
  if (!team) return null
  return {
    id: team.id,
    name: team.name,
    description: team.description || '',
    role: row.role,
    joinedAt: row.joined_at,
    createdBy: team.created_by || null,
  }
}

export function mapTeamMemberRow(row, profileMap = new Map()) {
  const profile = profileMap.get(row.user_id) || null
  return {
    id: row.id,
    teamId: row.team_id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at,
    fullName: profile?.fullName || 'Team Member',
    roleTitle: profile?.roleTitle || 'Member',
    avatarColor: profile?.avatarColor || '#6366F1',
    initials: profile?.initials || 'TM',
  }
}

export function mapInvitationRow(row) {
  return {
    id: row.id,
    teamId: row.team_id,
    invitedEmail: row.invited_email,
    role: row.role,
    invitedBy: row.invited_by || null,
    status: row.status,
    expiresAt: row.expires_at,
    acceptedAt: row.accepted_at || null,
    createdAt: row.created_at,
  }
}

export function mapCommentRow(row, profileMap = new Map()) {
  const profile = row.author_id ? profileMap.get(row.author_id) : null
  const isEdited =
    Boolean(row.updated_at && row.created_at) && row.updated_at !== row.created_at

  return {
    id: row.id,
    taskId: row.task_id,
    authorId: row.author_id || null,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isEdited,
    authorName: profile?.fullName || (row.author_id ? 'Former Member' : 'Deleted User'),
    authorInitials: profile?.initials || 'FM',
    authorAvatarColor: profile?.avatarColor || '#64748B',
  }
}

export function mapTeamProfileRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    roleTitle: row.role_title || 'Member',
    avatarColor: row.avatar_color || '#6366F1',
    initials: computeInitials(row.full_name, ''),
  }
}

export function mapActivityRow(row) {
  return {
    id: row.id,
    actorId: row.actor_id || null,
    teamId: row.team_id || null,
    taskId: row.task_id || null,
    action: row.action,
    target: row.target,
    createdAt: row.created_at,
  }
}

export function mapNotificationRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    type: row.type || 'info',
    relatedTaskId: row.related_task_id || null,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  }
}
