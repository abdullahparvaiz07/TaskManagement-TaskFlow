import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapCommentRow } from '../utils/dataMappers'
import { fetchTeamProfilesMap } from './teamService'

const COMMENT_COLUMNS = 'id, task_id, author_id, body, created_at, updated_at'

export async function getTaskComments(taskId, teamId = null) {
  if (!isSupabaseConfigured || !supabase || !taskId) return []

  const [{ data, error }, profileMap] = await Promise.all([
    supabase
      .from('comments')
      .select(COMMENT_COLUMNS)
      .eq('task_id', taskId)
      .order('created_at', { ascending: true }),
    teamId ? fetchTeamProfilesMap([teamId]) : Promise.resolve(new Map()),
  ])

  if (error) throw error
  return (data || []).map((row) => mapCommentRow(row, profileMap))
}

export async function createComment({ taskId, authorId, body, teamId = null }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('comments')
    .insert({
      task_id: taskId,
      author_id: authorId,
      body: body.trim(),
    })
    .select(COMMENT_COLUMNS)
    .single()

  if (error) throw error
  const profileMap = teamId ? await fetchTeamProfilesMap([teamId]) : new Map()
  return mapCommentRow(data, profileMap)
}

export async function updateComment(commentId, body, teamId = null) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('comments')
    .update({ body: body.trim() })
    .eq('id', commentId)
    .select(COMMENT_COLUMNS)
    .single()

  if (error) throw error
  const profileMap = teamId ? await fetchTeamProfilesMap([teamId]) : new Map()
  return mapCommentRow(data, profileMap)
}

export async function deleteComment(commentId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Comment could not be deleted or no longer exists.')
  }
  return data[0].id
}
