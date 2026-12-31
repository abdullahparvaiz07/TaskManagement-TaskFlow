import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { PageTransition } from '../common/MotionPrimitives'
import { PersonalTaskFormModal } from '../../features/tasks/PersonalTaskFormModal'
import { TeamTaskFormModal } from '../../features/tasks/TeamTaskFormModal'
import { useWorkspace } from '../../hooks/useWorkspace'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const location = useLocation()
  const { teams, activeTeam } = useWorkspace()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [personalTaskOpen, setPersonalTaskOpen] = useState(false)
  const [personalDefaultStatus, setPersonalDefaultStatus] = useState('todo')

  const [teamTaskOpen, setTeamTaskOpen] = useState(false)
  const [teamDefaultStatus, setTeamDefaultStatus] = useState('todo')

  const openCreatePersonalTask = (status = 'todo') => {
    setPersonalDefaultStatus(typeof status === 'string' ? status : 'todo')
    setPersonalTaskOpen(true)
  }

  const openCreateTeamTask = (status = 'todo') => {
    setTeamDefaultStatus(typeof status === 'string' ? status : 'todo')
    setTeamTaskOpen(true)
  }

  const openCreateWorkspaceTask = () => {
    if (activeTeam) {
      openCreateTeamTask('todo')
    } else {
      openCreatePersonalTask('todo')
    }
  }

  return (
    <div className="min-h-[100dvh] flex overflow-x-clip bg-[var(--bg-page)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCreateTask={openCreateWorkspaceTask}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
          <PageTransition key={location.pathname}>
            <Outlet context={{ openCreatePersonalTask, openCreateTeamTask }} />
          </PageTransition>
        </main>
      </div>

      <PersonalTaskFormModal
        open={personalTaskOpen}
        onClose={() => setPersonalTaskOpen(false)}
        defaultStatus={personalDefaultStatus}
      />

      <TeamTaskFormModal
        open={teamTaskOpen}
        onClose={() => setTeamTaskOpen(false)}
        teams={teams}
        defaultTeamId={activeTeam?.id || teams[0]?.id || ''}
        defaultStatus={teamDefaultStatus}
      />
    </div>
  )
}
