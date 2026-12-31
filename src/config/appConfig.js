export const APP_CONFIG = {
  name: import.meta.env.VITE_APP_NAME || 'TaskFlow',
  env: import.meta.env.VITE_APP_ENV || 'development',
  phase: 'Phase 1 — Project Initialization',
  version: '0.1.0',
}

export const TECH_STACK = [
  { name: 'React 19 + JSX', category: 'Frontend' },
  { name: 'Vite', category: 'Build Tool' },
  { name: 'Tailwind CSS v4', category: 'Styling' },
  { name: 'Supabase', category: 'Backend / DB / Auth' },
  { name: 'React Router DOM', category: 'Routing' },
  { name: 'Lucide React', category: 'Icons' },
  { name: 'Recharts', category: 'Analytics Charts' },
  { name: 'dnd-kit', category: 'Drag & Drop' },
  { name: 'React Hook Form + Zod', category: 'Forms & Validation' },
  { name: 'Sonner', category: 'Notifications' },
]

export const ROADMAP_PHASES = [
  {
    phase: 'Phase 1',
    title: 'Project Initialization',
    description: 'Vite, Tailwind CSS, routing, Supabase client, design tokens, and docs.',
    status: 'completed',
  },
  {
    phase: 'Phase 2',
    title: 'Database & Authentication',
    description: 'Supabase schema, Row Level Security (RLS), signup, login, and protected routes.',
    status: 'upcoming',
  },
  {
    phase: 'Phase 3',
    title: 'Workspaces & Projects',
    description: 'Personal & team workspaces, role-based permissions, and project CRUD.',
    status: 'upcoming',
  },
  {
    phase: 'Phase 4',
    title: 'Tasks, Kanban & Calendar',
    description: 'Task assignments, priorities, deadlines, dnd-kit board, and calendar view.',
    status: 'upcoming',
  },
  {
    phase: 'Phase 5',
    title: 'Collaboration & Analytics',
    description: 'Realtime comments, notifications, Recharts dashboard, and final polish.',
    status: 'upcoming',
  },
]
