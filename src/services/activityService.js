import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapActivityRow } from '../utils/dataMappers'

const ACTIVITY_SELECT_COLUMNS = 'id, actor_id, team_id, task_id, action, target, created_at'

/**
 * Fetches newest RLS-authorized activity logs (personal + team).
 */
export async function fetchRecentActivity(limit = 20) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('activity_logs')
    .select(ACTIVITY_SELECT_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data || []).map(mapActivityRow)
}
