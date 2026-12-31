import { fetchAccessibleProjects } from './projectService'
import { fetchAccessibleTasks } from './taskService'
import { fetchTeamProfilesMap, fetchUserTeams } from './teamService'

/**
 * Coordinates RLS-authorized analytics fetches using parallel queries
 * and paginated task retrieval.
 */
export async function fetchAnalyticsSnapshot(userId) {
  if (!userId) {
    throw new Error('Authentication is required to load analytics.')
  }

  const [tasks, projects, teams] = await Promise.all([
    fetchAccessibleTasks(),
    fetchAccessibleProjects(),
    fetchUserTeams(userId),
  ])

  const teamIds = teams.map((t) => t.id)
  const teamProfilesById = await fetchTeamProfilesMap(teamIds)

  return {
    tasks,
    projects,
    teams,
    teamProfilesById,
  }
}
