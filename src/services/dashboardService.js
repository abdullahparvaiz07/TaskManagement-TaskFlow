import { fetchRecentActivity } from './activityService'
import { fetchAccessibleProjects } from './projectService'
import { fetchAccessibleTasks } from './taskService'
import { fetchTeamProfilesMap, fetchUserTeams } from './teamService'

export function isSessionExpiredError(error) {
  if (!error) return false
  const msg = (error.message || '').toLowerCase()
  const code = String(error.code || '')
  return (
    code === 'PGRST301' ||
    error.status === 401 ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt') ||
    msg.includes('not authenticated')
  )
}

/**
 * Coordinates parallel read-only Supabase fetches for the authenticated user's dashboard.
 */
export async function fetchDashboardSnapshot(userId) {
  if (!userId) {
    throw new Error('Authenticated user ID is required to load dashboard data.')
  }

  const [tasks, projects, teams, activities] = await Promise.all([
    fetchAccessibleTasks(),
    fetchAccessibleProjects(),
    fetchUserTeams(userId),
    fetchRecentActivity(20),
  ])

  const teamIds = teams.map((t) => t.id)
  const teamProfilesById = await fetchTeamProfilesMap(teamIds)

  return {
    tasks,
    projects,
    teams,
    activities,
    teamProfilesById,
  }
}
