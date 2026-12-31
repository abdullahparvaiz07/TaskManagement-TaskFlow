import { useState } from 'react'
import { MessageSquare, Pencil, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, Button, ConfirmDialog, Skeleton, Textarea } from '../../components/common'
import { useAuth } from '../../hooks/useAuth'
import { useTaskComments } from '../../hooks/useTaskComments'
import { useTeamPermissions } from '../../hooks/useTeamPermissions'
import { commentSchema } from '../../schemas/teamSchemas'
import { formatRelativeTimestamp } from '../../utils/dateUtils'

export function TaskCommentsSection({ taskId, teamId, teamRole }) {
  const { user } = useAuth()
  const perms = useTeamPermissions(teamRole)
  const { comments, isLoading, error, isSubmitting, addComment, editComment, removeComment } =
    useTaskComments(taskId, teamId)

  const [newBody, setNewBody] = useState('')
  const [bodyError, setBodyError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingBody, setEditingBody] = useState('')
  const [deletingComment, setDeletingComment] = useState(null)

  const handleAdd = async (e) => {
    e.preventDefault()
    setBodyError('')
    const parsed = commentSchema.safeParse({ body: newBody })
    if (!parsed.success) {
      setBodyError(parsed.error.issues[0]?.message || 'Invalid comment.')
      return
    }
    try {
      await addComment(parsed.data.body)
      setNewBody('')
      toast.success('Comment posted')
    } catch (err) {
      toast.error(err?.message || 'Unable to post comment.')
    }
  }

  const handleSaveEdit = async (commentId) => {
    const parsed = commentSchema.safeParse({ body: editingBody })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || 'Comment cannot be empty.')
      return
    }
    try {
      await editComment(commentId, parsed.data.body)
      setEditingId(null)
      setEditingBody('')
      toast.success('Comment updated')
    } catch (err) {
      toast.error(err?.message || 'Unable to update comment.')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingComment) return
    try {
      await removeComment(deletingComment.id)
      toast.success('Comment deleted')
    } catch (err) {
      toast.error(err?.message || 'Unable to delete comment.')
    }
  }

  return (
    <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
      <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
        <MessageSquare className="h-3.5 w-3.5" />
        Comments ({comments.length})
      </h4>

      {error && <p className="text-xs text-red-500">{error}</p>}

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : comments.length === 0 ? (
        <p className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
          No comments yet. Start the discussion below.
        </p>
      ) : (
        <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
          {comments.map((comment) => {
            const isAuthor = Boolean(user?.id && comment.authorId === user.id)
            const canDelete = perms.canDeleteComment(comment.authorId)
            const isEditingThis = editingId === comment.id

            return (
              <div
                key={comment.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/35 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      name={comment.authorName}
                      initials={comment.authorInitials}
                      color={comment.authorAvatarColor}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <span className="truncate text-xs font-semibold">{comment.authorName}</span>
                      <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                        {formatRelativeTimestamp(comment.createdAt)}
                        {comment.isEdited ? ' · edited' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isAuthor && !isEditingThis && (
                      <button
                        type="button"
                        aria-label="Edit comment"
                        onClick={() => {
                          setEditingId(comment.id)
                          setEditingBody(comment.body)
                        }}
                        className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        aria-label="Delete comment"
                        onClick={() => setDeletingComment(comment)}
                        className="rounded p-1 text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isEditingThis ? (
                  <div className="mt-2 space-y-2">
                    <Textarea
                      rows={2}
                      value={editingBody}
                      onChange={(e) => setEditingBody(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(null)
                          setEditingBody('')
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => handleSaveEdit(comment.id)}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[var(--text-secondary)]">
                    {comment.body}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      <form onSubmit={handleAdd} className="space-y-2">
        <Textarea
          rows={2}
          placeholder="Write a comment..."
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          error={bodyError}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={isSubmitting} disabled={isSubmitting}>
            <Send className="h-3.5 w-3.5" />
            Post Comment
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={Boolean(deletingComment)}
        onClose={() => setDeletingComment(null)}
        title="Delete Comment"
        message="Are you sure you want to delete this comment?"
        confirmLabel="Delete Comment"
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
