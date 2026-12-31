import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  FolderKanban,
  ListTodo,
  RefreshCw,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  Select,
  Skeleton,
} from '../../components/common'
import { motion } from 'motion/react'
import { AnimatedCounter } from '../../components/common/MotionPrimitives'
import { EASE_OUT_SNAPPY } from '../../utils/motionConfig'
import { useAnalytics } from '../../hooks/useAnalytics'
import { downloadCsvFile } from '../../utils/csvExport'

const DATE_RANGE_OPTIONS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
]

export default function AnalyticsPage() {
  const {
    isLoading,
    error,
    refresh,
    teams,
    workspaceProjects,
    availableAssignees,
    workspaceFilter,
    setWorkspaceFilter,
    projectFilter,
    setProjectFilter,
    assigneeFilter,
    setAssigneeFilter,
    dateRange,
    setDateRange,
    filteredTasks,
    metrics,
    trend,
    statusDistribution,
    priorityDistribution,
    scopeDistribution,
    workload,
    projectAnalytics,
  } = useAnalytics()

  const workspaceOptions = [
    { value: 'all', label: 'All Workspaces' },
    { value: 'personal', label: 'Personal Workspace' },
    { value: 'team', label: 'All Team Workspaces' },
    ...teams.map((team) => ({ value: team.id, label: team.name })),
  ]

  const projectOptions = [
    { value: 'all', label: 'All Projects' },
    { value: 'unassigned', label: 'No Project' },
    ...workspaceProjects.map((project) => ({
      value: project.id,
      label: project.name,
    })),
  ]

  const assigneeOptions = [
    { value: 'all', label: 'All Assignees' },
    { value: 'unassigned', label: 'Unassigned' },
    ...availableAssignees.map((person) => ({
      value: person.id,
      label: person.fullName,
    })),
  ]

  const handleExportCsv = () => {
    if (filteredTasks.length === 0) {
      toast.info('No tasks match the current filters to export.')
      return
    }
    const projectMap = new Map(workspaceProjects.map((p) => [p.id, p.name]))
    const teamMap = new Map(teams.map((t) => [t.id, t.name]))

    const headers = [
      'Task ID',
      'Title',
      'Workspace',
      'Project',
      'Status',
      'Priority',
      'Due Date',
      'Assignees',
      'Created At',
      'Completed At',
    ]

    const assigneeNameMap = new Map(availableAssignees.map((a) => [a.id, a.fullName]))
    const rows = filteredTasks.map((task) => [
      task.id,
      task.title,
      task.isPersonal ? 'Personal' : teamMap.get(task.teamId) || 'Team',
      task.projectId ? projectMap.get(task.projectId) || '' : '',
      task.status,
      task.priority,
      task.dueDate || '',
      Array.isArray(task.assigneeIds)
        ? task.assigneeIds.map((id) => assigneeNameMap.get(id) || id).join('; ')
        : '',
      task.createdAt || '',
      task.completedAt || '',
    ])

    downloadCsvFile(`taskflow-analytics-${dateRange}d.csv`, headers, rows)
    toast.success(`Exported ${filteredTasks.length} tasks to CSV`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Live productivity metrics, workload distribution, and project progress from your accessible tasks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={refresh}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Workspace"
            value={workspaceFilter}
            onChange={(e) => setWorkspaceFilter(e.target.value)}
            options={workspaceOptions}
          />
          <Select
            label="Project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={projectOptions}
          />
          <Select
            label="Assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            options={assigneeOptions}
          />
          <Select
            label="Trend Window"
            value={String(dateRange)}
            onChange={(e) => setDateRange(Number(e.target.value))}
            options={DATE_RANGE_OPTIONS}
          />
        </div>
      </Card>

      {error && (
        <Card className="border-red-300 bg-red-50/70 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="space-y-2 p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT_SNAPPY }}
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Card interactive className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--text-muted)]">Total Tasks</p>
                <ListTodo className="h-4 w-4 text-primary-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">
                <AnimatedCounter value={metrics.total} />
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {metrics.createdInPeriod} created in last {dateRange} days
              </p>
            </Card>

            <Card interactive className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--text-muted)]">Completion Rate</p>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <AnimatedCounter value={metrics.completionRate} suffix="%" />
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {metrics.completed} completed ({metrics.completedInPeriod} in period)
              </p>
            </Card>

            <Card interactive className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--text-muted)]">Overdue Tasks</p>
                <AlertTriangle className="h-4 w-4 text-red-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">
                <AnimatedCounter value={metrics.overdue} />
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {metrics.inProgress} in progress, {metrics.todo} to do
              </p>
            </Card>

            <Card interactive className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--text-muted)]">Avg. Completion Time</p>
                <Clock className="h-4 w-4 text-primary-600 dark:text-primary-400" />
              </div>
              <p className="mt-2 text-2xl font-bold">
                {metrics.avgCompletionHours !== null ? `${metrics.avgCompletionHours}h` : '—'}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {metrics.assignedToMe} assigned to you
              </p>
            </Card>
          </motion.div>

          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="No tasks match these filters"
              description="Try adjusting your workspace, project, or assignee filters, or create a new task to start tracking analytics."
            />
          ) : (
            <>
              {/* Creation vs Completion Trend + Status Distribution */}
              <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">Creation vs. Completion Trend</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Tasks created vs. completed over the last {dateRange} days
                      </p>
                    </div>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                        <XAxis
                          dataKey="day"
                          tick={{ fontSize: 11 }}
                          stroke="#94A3B8"
                          minTickGap={16}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94A3B8" />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="created" name="Created" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                        <Bar
                          dataKey="completed"
                          name="Completed"
                          fill="#6366F1"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card>
                  <div className="mb-4">
                    <h2 className="text-sm font-semibold">Status Distribution</h2>
                    <p className="text-xs text-[var(--text-muted)]">Current workflow breakdown</p>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusDistribution}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {statusDistribution.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Priority Distribution + Personal vs Team Scope */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <div className="mb-4">
                    <h2 className="text-sm font-semibold">Priority Distribution</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Tasks across all four priority levels
                    </p>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={priorityDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94A3B8" />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94A3B8" />
                        <Tooltip />
                        <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]}>
                          {priorityDistribution.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">Personal vs. Team Scope</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Unique task count by workspace ownership
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4 pt-2">
                    {scopeDistribution.map((item) => {
                      const pct =
                        metrics.total > 0
                          ? Math.round((item.count / metrics.total) * 100)
                          : 0
                      return (
                        <div key={item.name} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[var(--text-primary)]">
                              {item.name}
                            </span>
                            <span className="text-[var(--text-secondary)]">
                              {item.count} tasks ({pct}%)
                            </span>
                          </div>
                          <ProgressBar value={pct} />
                        </div>
                      )
                    })}
                  </div>
                </Card>
              </div>

              {/* Member Workload */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">Assignee Workload</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Tasks with multiple assignees count toward each assigned member&apos;s workload.
                    </p>
                  </div>
                  {workload.unassignedCount > 0 && (
                    <Badge variant="neutral">{workload.unassignedCount} unassigned</Badge>
                  )}
                </div>

                {workload.members.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    No assigned tasks in the current selection.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {workload.members.map((member) => {
                      const memberRate =
                        member.assigned > 0
                          ? Math.round((member.completed / member.assigned) * 100)
                          : 0
                      return (
                        <div
                          key={member.userId}
                          className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              name={member.name}
                              initials={member.initials}
                              color={member.avatarColor}
                              size="sm"
                            />
                            <div>
                              <p className="text-sm font-medium">{member.name}</p>
                              <p className="text-xs text-[var(--text-muted)]">
                                {member.completed} completed · {member.pending} pending
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 sm:w-56">
                            <div className="flex-1">
                              <ProgressBar value={memberRate} />
                            </div>
                            <span className="w-16 text-right text-xs font-semibold">
                              {member.completed}/{member.assigned}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            </>
          )}

          {/* Project Analytics Table */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-primary-500" />
              <div>
                <h2 className="text-sm font-semibold">Project Analytics</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Completion progress across accessible personal and team projects
                </p>
              </div>
            </div>

            {projectAnalytics.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No accessible projects match the current filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 pr-3 font-medium">Project</th>
                      <th className="py-2 px-3 font-medium">Scope</th>
                      <th className="py-2 px-3 font-medium">Tasks</th>
                      <th className="py-2 px-3 font-medium">Overdue</th>
                      <th className="py-2 pl-3 font-medium">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {projectAnalytics.map((project) => (
                      <tr key={project.id}>
                        <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                          {project.name}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge variant={project.isPersonal ? 'neutral' : 'primary'}>
                            {project.isPersonal ? 'Personal' : 'Team'}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                          {project.completedTasks}/{project.totalTasks}
                        </td>
                        <td className="py-2.5 px-3">
                          {project.overdueTasks > 0 ? (
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              {project.overdueTasks}
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">0</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-3">
                          <div className="flex items-center gap-2">
                            <div className="w-24">
                              <ProgressBar value={project.completionRate} />
                            </div>
                            <span className="font-semibold">{project.completionRate}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
