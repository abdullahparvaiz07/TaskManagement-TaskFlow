import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  Activity,
  CheckCircle2,
  CheckSquare,
  Folders,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PageSkeleton,
  PriorityBadge,
  SearchInput,
  StatusBadge,
  Tabs,
} from '../../components/common'
import { AnimatedCounter } from '../../components/common/MotionPrimitives'
import {
  adminDeleteProject,
  adminDeleteTask,
  adminDeleteTeam,
  adminUpdateTaskStatus,
  fetchAdminSystemOverview,
  toFriendlyAdminError,
} from '../../services/adminService'
import { computeInitials } from '../../services/profileService'
import { notifyAllWorkspaceDataChanged } from '../../utils/dataEvents'
import { formatRelativeTimestamp } from '../../utils/dateUtils'
import { SPRING_TACTILE, fadeUpItem, scalePopItem, staggerContainer } from '../../utils/motionConfig'

export default function AdminPage() {
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('users')
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)

  const loadOverview = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setIsRefreshing(true)
    } else {
      setIsLoading(true)
    }
    setError(null)
    try {
      const overview = await fetchAdminSystemOverview()
      setData(overview)
    } catch (err) {
      setError(toFriendlyAdminError(err, 'Unable to load system overview.'))
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        loadOverview()
      }
    })
    return () => {
      cancelled = true
    }
  }, [loadOverview])

  const normalizedQuery = query.trim().toLowerCase()

  const filteredProfiles = useMemo(() => {
    const list = data?.profiles || []
    if (!normalizedQuery) return list
    return list.filter(
      (p) =>
        (p.full_name || '').toLowerCase().includes(normalizedQuery) ||
        (p.email || '').toLowerCase().includes(normalizedQuery) ||
        (p.role_title || '').toLowerCase().includes(normalizedQuery)
    )
  }, [data, normalizedQuery])

  const filteredTeams = useMemo(() => {
    const list = data?.teams || []
    if (!normalizedQuery) return list
    return list.filter(
      (t) =>
        (t.name || '').toLowerCase().includes(normalizedQuery) ||
        (t.description || '').toLowerCase().includes(normalizedQuery) ||
        (t.creatorName || '').toLowerCase().includes(normalizedQuery)
    )
  }, [data, normalizedQuery])

  const filteredProjects = useMemo(() => {
    const list = data?.projects || []
    if (!normalizedQuery) return list
    return list.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(normalizedQuery) ||
        (p.teamName || '').toLowerCase().includes(normalizedQuery) ||
        (p.ownerName || '').toLowerCase().includes(normalizedQuery)
    )
  }, [data, normalizedQuery])

  const filteredTasks = useMemo(() => {
    const list = data?.tasks || []
    if (!normalizedQuery) return list
    return list.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(normalizedQuery) ||
        (t.teamName || '').toLowerCase().includes(normalizedQuery) ||
        (t.ownerName || '').toLowerCase().includes(normalizedQuery) ||
        (t.status || '').toLowerCase().includes(normalizedQuery)
    )
  }, [data, normalizedQuery])

  const filteredLogs = useMemo(() => {
    const list = data?.activityLogs || []
    if (!normalizedQuery) return list
    return list.filter(
      (l) =>
        (l.actorName || '').toLowerCase().includes(normalizedQuery) ||
        (l.action || '').toLowerCase().includes(normalizedQuery) ||
        (l.target || '').toLowerCase().includes(normalizedQuery) ||
        (l.teamName || '').toLowerCase().includes(normalizedQuery)
    )
  }, [data, normalizedQuery])

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    const { kind, id, label } = pendingDelete
    setPendingDelete(null)

    try {
      if (kind === 'team') {
        await adminDeleteTeam(id)
        toast.success(`Team "${label}" deleted.`)
      } else if (kind === 'project') {
        await adminDeleteProject(id)
        toast.success(`Project "${label}" deleted.`)
      } else if (kind === 'task') {
        await adminDeleteTask(id)
        toast.success(`Task "${label}" deleted.`)
      }
      notifyAllWorkspaceDataChanged()
      await loadOverview({ silent: true })
    } catch (err) {
      toast.error(toFriendlyAdminError(err, `Unable to delete ${kind}.`))
    }
  }

  const handleToggleTaskDone = async (task) => {
    const nextStatus = task.status === 'completed' ? 'todo' : 'completed'
    try {
      await adminUpdateTaskStatus(task.id, nextStatus)
      toast.success(
        nextStatus === 'completed'
          ? `Marked "${task.title}" as completed.`
          : `Reopened "${task.title}".`
      )
      notifyAllWorkspaceDataChanged()
      await loadOverview({ silent: true })
    } catch (err) {
      toast.error(toFriendlyAdminError(err, 'Unable to update task status.'))
    }
  }

  if (isLoading) {
    return <PageSkeleton />
  }

  const kpis = [
    {
      label: 'Total Users',
      value: data?.profiles?.length || 0,
      icon: Users,
      bg: 'bg-[#FFDC59]',
    },
    {
      label: 'All Teams',
      value: data?.teams?.length || 0,
      icon: ShieldCheck,
      bg: 'bg-[#96CFF0]',
    },
    {
      label: 'All Projects',
      value: data?.projects?.length || 0,
      icon: Folders,
      bg: 'bg-[#D5EBB5]',
    },
    {
      label: 'All Tasks',
      value: data?.tasks?.length || 0,
      icon: CheckSquare,
      bg: 'bg-[#FF9078]',
    },
  ]

  const tabItems = [
    { value: 'users', label: 'Users', icon: Users, count: filteredProfiles.length },
    { value: 'teams', label: 'Teams', icon: ShieldCheck, count: filteredTeams.length },
    { value: 'projects', label: 'Projects', icon: Folders, count: filteredProjects.length },
    { value: 'tasks', label: 'All Tasks', icon: CheckSquare, count: filteredTasks.length },
    { value: 'activity', label: 'Activity', icon: Activity, count: filteredLogs.length },
  ]

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={staggerContainer(0.06, 0.02)}
      className="space-y-6"
    >
      <PageHeader
        title="System Admin Console"
        description="Full system-wide visibility and management enforced by Supabase Row Level Security."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning" className="gap-1.5 border border-[#202124] px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              System Admin
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadOverview({ silent: true })}
              disabled={isRefreshing}
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <Card className="border-red-500/40 bg-red-500/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
            <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>
            <Button variant="outline" size="sm" onClick={() => loadOverview()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* KPI Strip */}
      <motion.div
        variants={staggerContainer(0.07, 0.04)}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpis.map((item) => {
          const Icon = item.icon
          return (
            <motion.div
              key={item.label}
              variants={scalePopItem}
              whileHover={{ y: -3, transition: SPRING_TACTILE }}
              className={`flex items-center gap-4 rounded-2xl border-[1.8px] border-[#202124] p-4 text-[#202124] shadow-[0_4px_0_#202124] dark:shadow-[0_4px_0_#0b100c] ${item.bg}`}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[1.6px] border-[#202124] bg-[#FFF9ED]">
                <Icon className="h-6 w-6" strokeWidth={2.2} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                  {item.label}
                </p>
                <p className="font-display text-3xl font-extrabold leading-tight">
                  <AnimatedCounter value={item.value} />
                </p>
              </div>
            </motion.div>
          )
        })}
      </motion.div>

      {/* Security Notice */}
      <motion.div
        variants={fadeUpItem}
        className="flex items-start gap-3 rounded-2xl border-[1.5px] border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]"
      >
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-primary)]" />
        <p>
          <strong>Database-enforced privilege separation:</strong> Admin access is authorized by
          PostgreSQL RLS (<code className="font-mono">public.is_system_admin()</code>). Granting or
          revoking the <code className="font-mono">is_system_admin</code> flag is blocked from
          client APIs by database triggers and can only be performed from the Supabase SQL Editor.
        </p>
      </motion.div>

      {/* Controls: Tabs + Search */}
      <motion.div
        variants={fadeUpItem}
        className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="overflow-x-auto pb-1">
          <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
        </div>
        <div className="w-full lg:max-w-xs">
          <SearchInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder={`Search ${activeTab}...`}
          />
        </div>
      </motion.div>

      {/* Tab Content */}
      <motion.div variants={fadeUpItem}>
        {activeTab === 'users' && (
          <Card>
            <CardContent className="p-0">
              {filteredProfiles.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={Users}
                    title="No users found"
                    description="Try clearing or adjusting your search query."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-xs uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-3 font-bold">User</th>
                        <th className="px-4 py-3 font-bold">Email</th>
                        <th className="px-4 py-3 font-bold">Role Title</th>
                        <th className="px-4 py-3 font-bold">Access</th>
                        <th className="px-4 py-3 font-bold">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredProfiles.map((p) => (
                        <tr key={p.id} className="hover:bg-[var(--bg-surface-muted)]/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                name={p.full_name}
                                initials={computeInitials(p.full_name, p.email)}
                                color={p.avatar_color || '#96CFF0'}
                                size="sm"
                              />
                              <span className="font-semibold text-[var(--text-primary)]">
                                {p.full_name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">{p.email}</td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {p.role_title || 'Member'}
                          </td>
                          <td className="px-4 py-3">
                            {p.is_system_admin ? (
                              <Badge variant="warning">System Admin</Badge>
                            ) : (
                              <Badge variant="default">Standard User</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                            {formatRelativeTimestamp(p.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === 'teams' && (
          <Card>
            <CardContent className="p-0">
              {filteredTeams.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={ShieldCheck}
                    title="No teams found"
                    description="No teams exist yet or none match your search."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-xs uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-3 font-bold">Team</th>
                        <th className="px-4 py-3 font-bold">Members</th>
                        <th className="px-4 py-3 font-bold">Created By</th>
                        <th className="px-4 py-3 font-bold">Created</th>
                        <th className="px-4 py-3 text-right font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredTeams.map((team) => (
                        <tr key={team.id} className="hover:bg-[var(--bg-surface-muted)]/60">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[var(--text-primary)]">{team.name}</p>
                            {team.description && (
                              <p className="line-clamp-1 text-xs text-[var(--text-muted)]">
                                {team.description}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="info">{team.memberCount} members</Badge>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {team.creatorName}
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                            {formatRelativeTimestamp(team.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setPendingDelete({ kind: 'team', id: team.id, label: team.name })
                              }
                              className="text-red-600 hover:bg-red-500/10 dark:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === 'projects' && (
          <Card>
            <CardContent className="p-0">
              {filteredProjects.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={Folders}
                    title="No projects found"
                    description="No projects exist yet or none match your search."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-xs uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-3 font-bold">Project</th>
                        <th className="px-4 py-3 font-bold">Scope</th>
                        <th className="px-4 py-3 font-bold">Owner</th>
                        <th className="px-4 py-3 font-bold">Created</th>
                        <th className="px-4 py-3 text-right font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredProjects.map((project) => (
                        <tr key={project.id} className="hover:bg-[var(--bg-surface-muted)]/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full border border-[#202124]"
                                style={{ backgroundColor: project.color || '#FF9078' }}
                              />
                              <div>
                                <p className="font-semibold text-[var(--text-primary)]">
                                  {project.name}
                                </p>
                                {project.description && (
                                  <p className="line-clamp-1 text-xs text-[var(--text-muted)]">
                                    {project.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={project.is_personal ? 'default' : 'info'}>
                              {project.is_personal ? 'Personal' : project.teamName}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {project.ownerName}
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                            {formatRelativeTimestamp(project.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'project',
                                  id: project.id,
                                  label: project.name,
                                })
                              }
                              className="text-red-600 hover:bg-red-500/10 dark:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === 'tasks' && (
          <Card>
            <CardContent className="p-0">
              {filteredTasks.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={CheckSquare}
                    title="No tasks found"
                    description="No tasks exist yet or none match your search."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-xs uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-3 font-bold">Task</th>
                        <th className="px-4 py-3 font-bold">Workspace</th>
                        <th className="px-4 py-3 font-bold">Owner</th>
                        <th className="px-4 py-3 font-bold">Status</th>
                        <th className="px-4 py-3 font-bold">Priority</th>
                        <th className="px-4 py-3 text-right font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredTasks.map((task) => (
                        <tr key={task.id} className="hover:bg-[var(--bg-surface-muted)]/60">
                          <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                            {task.title}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={task.is_personal ? 'default' : 'info'}>
                              {task.is_personal ? 'Personal' : task.teamName}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {task.ownerName}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={task.status} />
                          </td>
                          <td className="px-4 py-3">
                            <PriorityBadge priority={task.priority} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleTaskDone(task)}
                                title={
                                  task.status === 'completed'
                                    ? 'Reopen task'
                                    : 'Mark task completed'
                                }
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setPendingDelete({
                                    kind: 'task',
                                    id: task.id,
                                    label: task.title,
                                  })
                                }
                                className="text-red-600 hover:bg-red-500/10 dark:text-red-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === 'activity' && (
          <Card>
            <CardContent className="p-0">
              {filteredLogs.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={Activity}
                    title="No activity logs yet"
                    description="System-wide task and team activity will appear here."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {filteredLogs.map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-[var(--bg-surface-muted)]/60"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {log.actorName}
                        </span>{' '}
                        <span className="text-[var(--text-secondary)]">{log.action}</span>{' '}
                        <span className="font-semibold text-[var(--text-primary)]">
                          &ldquo;{log.target}&rdquo;
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{log.teamName}</Badge>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatRelativeTimestamp(log.created_at)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </motion.div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${pendingDelete?.kind || 'item'}?`}
        message={`Are you sure you want to permanently delete "${pendingDelete?.label || ''}"? This action affects live database records and cannot be undone.`}
        confirmLabel="Delete permanently"
      />
    </motion.div>
  )
}
