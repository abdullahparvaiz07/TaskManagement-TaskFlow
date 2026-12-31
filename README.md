<div align="center">

<img src="./public/readme-banner.svg" alt="TaskFlow — Plan. Collaborate. Get more done." width="100%" />

<br />

<h3>A Full-Stack Personal &amp; Team Task Management Platform</h3>

<p>
  Built with <strong>React 19</strong>, <strong>Vite 8</strong>, <strong>Tailwind CSS v4</strong>, <strong>Motion</strong>, and <strong>Supabase</strong> (PostgreSQL, Auth, Realtime &amp; Row Level Security) for <code>CS-513 Web Programming</code>.
</p>

<p>
  <a href="#-tech-stack"><img src="https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=202124" alt="React 19" /></a>
  <a href="#-tech-stack"><img src="https://img.shields.io/badge/Vite-8.4-FFDC59?style=for-the-badge&logo=vite&logoColor=202124" alt="Vite 8" /></a>
  <a href="#-design-system"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-96CFF0?style=for-the-badge&logo=tailwindcss&logoColor=202124" alt="Tailwind CSS v4" /></a>
  <a href="#-database--security"><img src="https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-D5EBB5?style=for-the-badge&logo=supabase&logoColor=202124" alt="Supabase" /></a>
  <a href="#-quality--verification"><img src="https://img.shields.io/badge/Tests-15%2F15_Passing-D5EBB5?style=for-the-badge&logo=vitest&logoColor=202124" alt="Vitest 15/15 Passing" /></a>
  <a href="#-quality--verification"><img src="https://img.shields.io/badge/Oxlint-0_Warnings_%7C_0_Errors-FF9078?style=for-the-badge" alt="Oxlint Clean" /></a>
</p>

<p>
  <a href="#-key-features"><strong>Features</strong></a> &nbsp;·&nbsp;
  <a href="#-design-system"><strong>Design System</strong></a> &nbsp;·&nbsp;
  <a href="#-architecture"><strong>Architecture</strong></a> &nbsp;·&nbsp;
  <a href="#-database--security"><strong>Database &amp; Security</strong></a> &nbsp;·&nbsp;
  <a href="#-quick-start"><strong>Quick Start</strong></a> &nbsp;·&nbsp;
  <a href="#-system-admin-console"><strong>System Admin</strong></a> &nbsp;·&nbsp;
  <a href="#-documentation-hub"><strong>Docs</strong></a>
</p>

</div>

---

## ✨ Key Features

Every module runs live against **Supabase PostgreSQL** with zero application mock data and full responsive support across mobile, tablet, laptop, and desktop devices.

| Module | Highlights | Data Layer |
| :--- | :--- | :--- |
| **🎨 Creative Playground Landing** | Interactive isolated previews (Dashboard, Kanban, Calendar, Analytics), word-by-word hero reveal, scroll-scrubbed *How It Works*, dark/light/system themes | Isolated client demo |
| **🔐 Real Supabase Auth** | PKCE authentication, email verification with resend cooldown, password recovery isolation, profile auto-creation + `ensure_profile()` recovery RPC | `auth.users` + `profiles` |
| **📊 Live Dashboard** | Real-time KPI counters, completion ring, weekly activity bar chart, project progress trackers, and quick task creation across workspaces | Live RLS queries |
| **✅ Personal & Team Tasks** | List & table views, multi-filter search, sorting, server pagination, bulk actions, multi-assignee support, comments, and optimistic rollbacks | `tasks`, `task_assignees`, `comments` |
| **🗂️ Drag & Drop Kanban** | `@dnd-kit` pointer, keyboard & mobile touch drag-and-drop across `To Do`, `In Progress`, and `Completed` with DB-managed `completed_at` | `tasks` (`kanban_order`) |
| **📅 Interactive Calendar** | Monthly grid with task priority indicators, selected-day agenda, undated backlog, and drag-to-reschedule support | `tasks` (`due_date`) |
| **👥 Team Workspaces & RBAC** | Atomic `create_team()` RPC, `owner` / `admin` / `member` roles, final-owner protection, and SHA-256 hashed single-use email invitations | `teams`, `team_members`, `team_invitations` |
| **🔔 Realtime Notifications** | Live Supabase Realtime subscriptions, unread badge counter, mark read/unread, and automatic in-app overdue & due-today deadline alerts | `notifications` + Realtime |
| **📈 Analytics & CSV Export** | Completion trends (7/30/90 days), priority & status charts, team workload breakdowns, project velocity, and one-click CSV export | Live aggregated queries |
| **🛡️ System Admin Console** | Dedicated `/app/admin` console for DB-verified system administrators with full visibility and management across all users, teams, projects, tasks & logs | `public.is_system_admin()` RLS |

---

## 🎨 Design System

TaskFlow uses an original **Creative Playground (Playful Editorial Neo-Brutalism)** visual identity with tactile offset shadows, crisp charcoal outlines, custom illustrations, smooth `Motion` micro-interactions, and automatic Light / Dark / System theming.

| Token | Hex | Swatch | Role |
| :--- | :---: | :---: | :--- |
| **Warm Cream** | `#FFF9ED` | ![#FFF9ED](https://img.shields.io/badge/%20-%23FFF9ED-FFF9ED?style=flat-square) | Light canvas & editorial background |
| **Soft Coral** | `#FF9078` | ![#FF9078](https://img.shields.io/badge/%20-%23FF9078-FF9078?style=flat-square) | Primary CTAs, active nav & brand mark |
| **Sunshine Yellow** | `#FFDC59` | ![#FFDC59](https://img.shields.io/badge/%20-%23FFDC59-FFDC59?style=flat-square) | Marker highlights, active tabs & badges |
| **Sky Blue** | `#96CFF0` | ![#96CFF0](https://img.shields.io/badge/%20-%2396CFF0-96CFF0?style=flat-square) | Accent containers, charts & illustrations |
| **Pastel Green** | `#D5EBB5` | ![#D5EBB5](https://img.shields.io/badge/%20-%23D5EBB5-D5EBB5?style=flat-square) | Completed status & success states |
| **Charcoal** | `#202124` | ![#202124](https://img.shields.io/badge/%20-%23202124-202124?style=flat-square) | Typography, crisp borders & offset shadows |

- **Display Typography:** `Bricolage Grotesque Variable` (Bold / ExtraBold / Black)
- **Interface Typography:** `Inter Variable`
- **Accessibility:** Full `prefers-reduced-motion` support, keyboard navigation, ARIA roles, and touch-friendly controls across 320px–1920px+ viewports.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client["React 19 + Vite 8 SPA"]
        UI["Pages & Creative Playground UI"]
        Hooks["Custom Hooks & Contexts<br/>(Auth, Workspace, Theme, Notifications)"]
        Services["Data Services & Mappers<br/>(task, team, project, admin, analytics)"]
        UI --> Hooks --> Services
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth<br/>(PKCE + Email Verify + Recovery)"]
        RT["Supabase Realtime<br/>(Live Notification Channel)"]
        DB[("PostgreSQL Database<br/>10 Tables + 6 Migrations")]
        RLS["Row Level Security (RLS)<br/>+ SECURITY DEFINER RPCs<br/>+ Integrity Triggers"]
        Auth --> RLS
        RT --> RLS
        RLS --> DB
    end

    Services <-->|"HTTPS / JWT"| Auth
    Services <-->|"PostgREST + RPC"| RLS
    Hooks <-->|"WebSocket"| RT
```

---

## 🗄️ Database & Security

> [!IMPORTANT]
> **Security First:** Frontend permission helpers exist strictly for UX. Every read, write, update, and delete is enforced server-side by **PostgreSQL Row Level Security (RLS)**, non-recursive `SECURITY DEFINER` helpers (`SET search_path = ''`), and database integrity triggers.

<details>
<summary><strong>📋 Click to expand: 10-Table PostgreSQL Schema &amp; 6 Ordered Migrations</strong></summary>

<br />

Execute the SQL migrations in order inside the **Supabase SQL Editor**:

| Order | Migration File | Purpose |
| :---: | :--- | :--- |
| `1` | [`0001_types_and_tables.sql`](./supabase/migrations/0001_types_and_tables.sql) | Enums (`task_status`, `task_priority`, `team_role`, `invitation_status`) & all 10 tables |
| `2` | [`0002_constraints_and_indexes.sql`](./supabase/migrations/0002_constraints_and_indexes.sql) | Scope checks, unique guards, performance indexes & safe `ON DELETE` rules |
| `3` | [`0003_helper_functions.sql`](./supabase/migrations/0003_helper_functions.sql) | Non-recursive `SECURITY DEFINER` membership & visibility helpers |
| `4` | [`0004_rls_policies.sql`](./supabase/migrations/0004_rls_policies.sql) | Strict `SELECT/INSERT/UPDATE/DELETE` RLS policies across all 10 tables |
| `5` | [`0005_triggers_and_rpc.sql`](./supabase/migrations/0005_triggers_and_rpc.sql) | Profile sync, immutable field guards, final-owner protection, notifications & invitation RPCs |
| `6` | [`0006_system_admin_role.sql`](./supabase/migrations/0006_system_admin_role.sql) | System Admin flag, client anti-escalation triggers, `is_system_admin()` helper & additive RLS |

**Tables:** `profiles`, `teams`, `team_members`, `team_invitations`, `projects`, `tasks`, `task_assignees`, `comments`, `notifications`, `activity_logs`.

**Security Test Suite:** [`supabase/tests/security_verification.sql`](./supabase/tests/security_verification.sql) (transactional rollback verification using actual `anon` & `authenticated` JWT claims).

</details>

<details>
<summary><strong>🔐 Click to expand: Role-Based Access Control (RBAC) Permission Matrix</strong></summary>

<br />

| Capability | System Admin | Team Owner | Team Admin | Team Member |
| :--- | :---: | :---: | :---: | :---: |
| Manage own personal tasks & projects | ✅ | ✅ | ✅ | ✅ |
| Create teams & view joined workspaces | ✅ (All teams) | ✅ | ✅ | ✅ |
| Edit team details & manage team projects | ✅ | ✅ | ✅ | ❌ |
| Delete a team | ✅ | ✅ | ❌ | ❌ |
| Invite members / revoke invitations | ✅ | ✅ (Admin & Member) | ✅ (Member only) | ❌ |
| Promote/demote roles & remove owners | ✅* | ✅* | ❌ | ❌ |
| Create team tasks & edit/delete own tasks | ✅ | ✅ | ✅ | ✅ |
| Edit/delete any team task & assign members | ✅ | ✅ | ✅ | ❌ |
| Update status/order of assigned team tasks | ✅ | ✅ | ✅ | ✅ |
| Access `/app/admin` System Admin Console | ✅ | ❌ | ❌ | ❌ |

<sub>* Final-owner protection trigger always prevents leaving any team without at least one owner.</sub>

</details>

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** `v18+` (verified on `v24.12.0`)
- **npm** `v9+`
- A free [Supabase](https://supabase.com) project

### 1. Clone & Install

```bash
git clone https://github.com/abdullahparvaiz07/TaskManagement-TaskFlow.git
cd TaskManagement-TaskFlow
npm install
```

### 2. Configure Environment Variables

Create your local `.env` file from the template (never commit `.env` to Git):

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Fill in your Supabase project credentials in `.env`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

> [!CAUTION]
> **Never expose `SUPABASE_SERVICE_ROLE_KEY` or `sb_secret_*`** in `.env` or any `VITE_*` variable. Use only the public publishable (or legacy anon) key on the client.

### 3. Deploy Database Migrations

Run migrations [`0001`](./supabase/migrations/0001_types_and_tables.sql) through [`0006`](./supabase/migrations/0006_system_admin_role.sql) in order inside your **Supabase Dashboard → SQL Editor**, and add `http://localhost:5173/auth/callback` to **Authentication → URL Configuration → Redirect URLs**.

### 4. Run Locally

```bash
npm run dev
```

*(On Windows PowerShell where execution policies block `npm.ps1`, use `npm.cmd`, e.g. `npm.cmd run dev`.)*

---

## 🛡️ System Admin Console

<details>
<summary><strong>⚙️ Click to expand: How to Promote a System Admin Securely</strong></summary>

<br />

No admin email or password is ever stored in source code or migrations, and database triggers block client APIs from modifying `profiles.is_system_admin`.

1. Register and confirm your user account via TaskFlow (or **Supabase Dashboard → Authentication → Users**).
2. Ensure [`0006_system_admin_role.sql`](./supabase/migrations/0006_system_admin_role.sql) has been executed.
3. Run this single command directly in the **Supabase SQL Editor**:

```sql
UPDATE public.profiles
SET is_system_admin = true
WHERE lower(email) = lower('your-admin-email@example.com');
```

After refreshing or signing in, the **Admin Console** (`/app/admin`) link automatically appears in the sidebar.

</details>

---

## 🛠️ Tech Stack & Project Structure

<details>
<summary><strong>📦 Click to expand: Complete Technology Stack</strong></summary>

<br />

| Category | Packages |
| :--- | :--- |
| **Core Framework** | `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `vite` (`^8.4.5`), `react-router-dom` (`^7.18.8`) |
| **Styling & Typography** | `tailwindcss` (`^4.3.5`), `@tailwindcss/vite`, `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/inter` |
| **Motion & Icons** | `motion` (`^15.1.0`), `lucide-react` (`^1.97.0`), `sonner` (`^2.0.8`) |
| **Data & Backend** | `@supabase/supabase-js` (`^2.121.0`) — PostgreSQL, Auth (PKCE), Realtime, RLS |
| **Drag & Drop + Charts** | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `recharts` (`^3.11.3`) |
| **Forms & Validation** | `react-hook-form` (`^7.94.0`), `@hookform/resolvers` (`^7.1.2`), `zod` (`^4.6.7`) |
| **Testing & Linting** | `vitest` (`^5.1.2`), `oxlint` (`^1.98.0`) |

</details>

<details>
<summary><strong>📁 Click to expand: Modular Folder Structure</strong></summary>

<br />

```text
TaskFlow/
├── public/                              # Favicon, illustration sprites & README banner
├── supabase/
│   ├── migrations/                      # Ordered SQL migrations (0001 → 0006)
│   ├── tests/security_verification.sql  # Transactional RLS & RBAC verification suite
│   └── seed_dev.sql                     # Development-only sample data helper
├── src/
│   ├── components/
│   │   ├── common/                      # Reusable UI primitives, Loader & MotionPrimitives
│   │   ├── creative-playground/         # Landing, Login, Dashboard & scoped design CSS
│   │   └── layout/                      # AppLayout, Sidebar, Topbar, AuthLayout
│   ├── context/                         # Auth, Workspace, Theme & Notification providers
│   ├── features/                        # Task, Project & Team form/detail modals
│   ├── hooks/                           # useAuth, useDashboard, useTasks, useKanban, etc.
│   ├── lib/supabase.js                  # Safe PKCE Supabase client with secret-key guard
│   ├── pages/
│   │   ├── LandingPage.jsx              # Interactive Creative Playground landing page
│   │   ├── auth/                        # Login, Register, Verify, Reset, Callback, Invite
│   │   └── app/                         # Dashboard, Tasks, Kanban, Calendar, Teams, Projects,
│   │                                    # Notifications, Analytics, Profile, Settings, Admin
│   ├── routes/                          # AppRouter, ProtectedRoute, PublicRoute, AdminRoute
│   ├── schemas/                         # Zod form validation schemas
│   ├── services/                        # Modular Supabase data services (RLS-scoped)
│   ├── styles/index.css                 # Tailwind v4 tokens & light/dark theme variables
│   ├── tests/                           # 6 Vitest unit test suites (15 tests)
│   └── utils/                           # Date/timezone helpers, task stats, RBAC & CSV export
├── .env.example                         # Safe placeholder environment variables
├── vercel.json                          # SPA rewrite rules & Content Security Policy headers
└── vite.config.js                       # Vite 8 + Rolldown vendor chunk optimization
```

</details>

---

## 🧪 Quality & Verification

| Command | Purpose | Verified Status |
| :--- | :--- | :---: |
| `npm run dev` | Start Vite local development server | ✅ Ready |
| `npm run lint` | Run `oxlint` across all 132 source files | ✅ `0` warnings, `0` errors |
| `npm run test:run` | Run Vitest unit tests (security, RBAC, stats, dates, mappers, CSV) | ✅ `15/15` passing (`6/6` suites) |
| `npm run build` | Production build with Rolldown vendor chunking | ✅ Clean build (0 chunk warnings) |
| `npm run preview` | Preview production bundle locally | ✅ Ready |

---

## 📚 Documentation Hub

<details>
<summary><strong>📖 Click to expand: All 14 Technical &amp; Academic Guides</strong></summary>

<br />

- [PROJECT_PLAN.md](./PROJECT_PLAN.md) — Complete multi-phase development roadmap
- [CREATIVE_PLAYGROUND_DESIGN_GUIDE.md](./CREATIVE_PLAYGROUND_DESIGN_GUIDE.md) — Visual identity, typography, palette & animation system
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — PostgreSQL tables, constraints, triggers, RPCs & RLS policies
- [AUTHENTICATION_GUIDE.md](./AUTHENTICATION_GUIDE.md) — PKCE auth flows, email verification, recovery & invitations
- [DASHBOARD_INTEGRATION_GUIDE.md](./DASHBOARD_INTEGRATION_GUIDE.md) — Live dashboard services, derived metrics & charts
- [PERSONAL_TASK_MANAGEMENT_GUIDE.md](./PERSONAL_TASK_MANAGEMENT_GUIDE.md) — Personal tasks/projects CRUD, filters, pagination & bulk actions
- [TEAM_MANAGEMENT_GUIDE.md](./TEAM_MANAGEMENT_GUIDE.md) — Team workspaces, RBAC matrix, invitations, assignees & comments
- [KANBAN_CALENDAR_INTEGRATION_GUIDE.md](./KANBAN_CALENDAR_INTEGRATION_GUIDE.md) — Kanban DnD, optimistic rollbacks & calendar scheduling
- [NOTIFICATIONS_ANALYTICS_GUIDE.md](./NOTIFICATIONS_ANALYTICS_GUIDE.md) — Realtime notifications, deadline alerts, analytics & CSV export
- [FINAL_TESTING_REPORT.md](./FINAL_TESTING_REPORT.md) — Automated test results & manual DB/browser verification checklists
- [PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md) — Bundle optimization & query performance breakdown
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Vercel deployment, SPA routing, CSP headers & Supabase production config
- [FINAL_PROJECT_SUMMARY.md](./FINAL_PROJECT_SUMMARY.md) — Academic project overview, architecture & trade-offs
- [PROJECT_DEMO_GUIDE.md](./PROJECT_DEMO_GUIDE.md) — 20-step live university demonstration script

</details>

---

<div align="center">
  <p><strong>TaskFlow</strong> — Built for <code>CS-513 (Web Programming)</code></p>
  <p><sub>Warm Cream · Soft Coral · Sunshine Yellow · Sky Blue · Pastel Green · Charcoal</sub></p>
</div>
