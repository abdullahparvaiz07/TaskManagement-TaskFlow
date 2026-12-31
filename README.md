# TaskFlow

A modern, full-stack **Personal and Team Task Management** web application built for a university Web Programming project (`CS-513`).

> **Current Status:** Phase 10 — Final Testing, Optimization & Deployment Preparation (implemented). All workspace modules run live on Supabase with zero application mock state, `oxlint` (`0` warnings/errors), `15/15` Vitest unit tests passing, `npm audit` (`0` vulnerabilities), and `vercel.json` configured; manual Supabase SQL Editor security verification (`security_verification.sql`) and live multi-account browser smoke tests remain pending before production sign-off.

## Technology Stack

- **Frontend:** React.js (JavaScript / JSX) + Vite
- **Styling:** Tailwind CSS v4 (CSS-first configuration with custom light/dark theme tokens)
- **Backend / Database / Auth / Realtime:** Supabase (PostgreSQL, Auth, Realtime, Row Level Security)
- **Routing:** React Router DOM
- **Icons:** Lucide React
- **Charts & Analytics:** Recharts
- **Drag and Drop:** dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`)
- **Forms & Validation:** React Hook Form + `@hookform/resolvers` + Zod
- **Notifications:** Sonner

## Design System

- **Primary Color:** `#6366F1` (Indigo 500)
- **Secondary Color:** `#8B5CF6` (Violet 500)
- **Typography:** Inter (Google Fonts)
- **Theming:** Class-based Light, Dark, and System theme preferences persisted in `localStorage`

## Project Structure

```text
TaskFlow/
├── public/                 # Static public assets
├── src/
│   ├── assets/             # Images, icons, media
│   ├── components/
│   │   ├── common/         # Reusable UI primitives (buttons, modals, inputs)
│   │   └── layout/         # Sidebar, navbar, page shells
│   ├── config/             # App configuration and constants
│   ├── context/            # React Context providers (ThemeContext, future AuthContext)
│   ├── features/           # Feature-based modules
│   │   ├── auth/
│   │   ├── calendar/
│   │   ├── dashboard/
│   │   ├── projects/
│   │   ├── tasks/
│   │   └── workspaces/
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Third-party client configuration (supabase.js)
│   ├── pages/              # Route-level page components
│   ├── routes/             # React Router setup (AppRouter.jsx)
│   ├── schemas/            # Zod validation schemas
│   ├── services/           # Supabase API / data-access functions
│   ├── styles/             # Global styles & Tailwind theme tokens (index.css)
│   ├── utils/              # Helper & formatting utilities
│   ├── App.jsx
│   └── main.jsx
├── .env.example            # Placeholder environment variables
├── .gitignore              # Excludes secrets, node_modules, build output
├── index.html
├── package.json
├── PROJECT_PLAN.md         # Multi-phase project roadmap
├── README.md
└── vite.config.js
```

## Getting Started

### Prerequisites

- **Node.js** v18+ (verified on v24.12.0)
- **npm** v9+

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase credentials (required starting in Phase 2):

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### 3. Run the Development Server

```bash
npm run dev
```

*(On Windows PowerShell where script execution policies block `npm.ps1`, use `npm.cmd run dev`.)*

### 4. Lint, Unit Tests & Production Build

```bash
npm run lint
npm run test:run
npm run build
npm run preview
```

*(On Windows PowerShell, prefix with `npm.cmd`, e.g., `npm.cmd run test:run`.)*

## Security Notes

- **Never expose the Supabase secret key (`sb_secret_...`) or `service_role` key** in frontend code or `.env` variables prefixed with `VITE_`.
- Use only the public publishable key (`VITE_SUPABASE_PUBLISHABLE_KEY`) or legacy anon key (`VITE_SUPABASE_ANON_KEY`) on the client.
- `.env` and `.env.*.local` files are excluded from Git via `.gitignore`.
- All database access in future phases will be enforced via **Supabase Row Level Security (RLS)**.

## Documentation

- [PROJECT_PLAN.md](./PROJECT_PLAN.md) — Phase-by-phase development roadmap
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — PostgreSQL schema, RLS policies, and migration instructions
- [AUTHENTICATION_GUIDE.md](./AUTHENTICATION_GUIDE.md) — Supabase Auth flows, route protection, and testing guide
- [DASHBOARD_INTEGRATION_GUIDE.md](./DASHBOARD_INTEGRATION_GUIDE.md) — Live dashboard services, metrics, charts, and testing guide
- [PERSONAL_TASK_MANAGEMENT_GUIDE.md](./PERSONAL_TASK_MANAGEMENT_GUIDE.md) — Live personal task & personal project CRUD, filters, pagination, and testing guide
- [TEAM_MANAGEMENT_GUIDE.md](./TEAM_MANAGEMENT_GUIDE.md) — Live team workspaces, RBAC, invitations, team projects/tasks, assignees, and comments guide
- [KANBAN_CALENDAR_INTEGRATION_GUIDE.md](./KANBAN_CALENDAR_INTEGRATION_GUIDE.md) — Live Kanban drag-and-drop, optimistic rollback, Calendar range queries, and rescheduling guide
- [NOTIFICATIONS_ANALYTICS_GUIDE.md](./NOTIFICATIONS_ANALYTICS_GUIDE.md) — Live notifications, Realtime subscription, in-app deadline alerts, analytics charts, and CSV export guide
- [FINAL_TESTING_REPORT.md](./FINAL_TESTING_REPORT.md) — Automated test results, bug fixes, and manual DB/browser verification checklists
- [PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md) — Before/after Vite bundle measurements and query optimization summary
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Vercel SPA + CSP configuration and Supabase production redirect setup
- [FINAL_PROJECT_SUMMARY.md](./FINAL_PROJECT_SUMMARY.md) — Complete academic project overview, architecture, and known limitations
- [PROJECT_DEMO_GUIDE.md](./PROJECT_DEMO_GUIDE.md) — 20-step university demonstration script
