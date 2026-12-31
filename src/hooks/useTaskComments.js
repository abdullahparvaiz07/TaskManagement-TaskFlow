import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createComment as createCommentService,
  deleteComment as deleteCommentService,
  getTaskComments,
  updateComment as updateCommentService,
} from '../services/commentService'
import { useAuth } from './useAuth'

export function useTaskComments(taskId, teamId) {
  const { user } = useAuth()
  const userId = user?.id || null

  const [comments, setComments] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const requestIdRef = useRef(0)

  const loadComments = useCallback(async () => {
    if (!taskId || !userId) {
      requestIdRef.current += 1
      setComments([])
      setError(null)
      setIsLoading(false)
      return
    }

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setError(null)

    try {
      const list = await getTaskComments(taskId, teamId)
      if (requestIdRef.current !== requestId) return
      setComments(list)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      setError(err?.message || 'Unable to load comments.')
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [taskId, teamId, userId])

  useEffect(() => {
    Promise.resolve().then(() => {
      setComments([])
      loadComments()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [loadComments])

  const addComment = async (body) => {
    if (isSubmitting || !userId) return null
    setIsSubmitting(true)
    try {
      const created = await createCommentService({
        taskId,
        authorId: userId,
        body,
        teamId,
      })
      setComments((prev) => [...prev, created])
      return created
    } finally {
      setIsSubmitting(false)
    }
  }

  const editComment = async (commentId, body) => {
    if (isSubmitting) return null
    setIsSubmitting(true)
    try {
      const updated = await updateCommentService(commentId, body, teamId)
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)))
      return updated
    } finally {
      setIsSubmitting(false)
    }
  }

  const removeComment = async (commentId) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await deleteCommentService(commentId)
      setComments((prev) => prev.filter((c) => c.id !== commentId))
    } finally {
      setIsSubmitting(false)
    }
  }

  return {
    comments,
    isLoading,
    error,
    isSubmitting,
    refresh: loadComments,
    addComment,
    editComment,
    removeComment,
  }
}
