import { useState } from 'react'
import {
  bulkDeletePersonalTasks,
  bulkUpdatePersonalTasks,
  completePersonalTask,
  createPersonalTask,
  deletePersonalTask,
  reopenPersonalTask,
  toFriendlyTaskError,
  updatePersonalTask,
} from '../services/taskService'
import { notifyPersonalDataChanged } from '../utils/dataEvents'
import { useAuth } from './useAuth'

export function useTaskMutations() {
  const { user } = useAuth()
  const userId = user?.id || null
  const [isMutating, setIsMutating] = useState(false)

  const runMutation = async (fn, fallbackMessage) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const res = await fn()
      notifyPersonalDataChanged()
      return res
    } catch (err) {
      throw new Error(toFriendlyTaskError(err, fallbackMessage))
    } finally {
      setIsMutating(false)
    }
  }

  return {
    isMutating,
    createTask: (payload) =>
      runMutation(() => createPersonalTask(userId, payload), 'Failed to create task.'),
    updateTask: (taskId, updates) =>
      runMutation(() => updatePersonalTask(userId, taskId, updates), 'Failed to update task.'),
    deleteTask: (taskId) =>
      runMutation(() => deletePersonalTask(userId, taskId), 'Failed to delete task.'),
    completeTask: (taskId) =>
      runMutation(() => completePersonalTask(userId, taskId), 'Failed to complete task.'),
    reopenTask: (taskId) =>
      runMutation(() => reopenPersonalTask(userId, taskId), 'Failed to reopen task.'),
    bulkUpdateTasks: (taskIds, updates) =>
      runMutation(
        () => bulkUpdatePersonalTasks(userId, taskIds, updates),
        'Failed to update selected tasks.'
      ),
    bulkDeleteTasks: (taskIds) =>
      runMutation(
        () => bulkDeletePersonalTasks(userId, taskIds),
        'Failed to delete selected tasks.'
      ),
  }
}
