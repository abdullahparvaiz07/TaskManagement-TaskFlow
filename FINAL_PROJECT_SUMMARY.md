# TaskFlow — Final Project Summary

## 1. Project Overview
**TaskFlow** is a full-stack Personal and Team Task Management SaaS web application developed for `CS-513 (Web Programming)`. Built with React, Vite, Tailwind CSS v4, and Supabase (PostgreSQL, Authentication, Realtime, Row Level Security), it combines private personal productivity with collaborative team workspaces in a single unified architecture.

## 2. Objectives & Requirements
- **Functional:** User registration with email verification, password recovery, personal & team workspaces, role-based access control (`owner`, `admin`, `member`), project progress tracking, multi-assignee tasks, comments, Kanban drag-and-drop (`dnd-kit`), Calendar scheduling, live notifications, and productivity analytics with CSV export.
- **Non-Functional:** Strict database-level multi-tenant isolation via PostgreSQL RLS, zero exposed secrets on the client, responsive mobile-to-desktop layouts, WCAG-oriented keyboard/screen-reader accessibility, and route-level code splitting.

## 3. Technology Stack
- **Frontend:** React 19 (JSX), Vite 8, Tailwind CSS v4, React Router DOM 7, Lucide React, Recharts, dnd-kit, React Hook Form, Zod, Sonner.
- **Backend-as-a-Service:** Supabase (PostgreSQL, Auth with PKCE, Realtime, RLS, `SECURITY DEFINER` RPCs).
- **Testing & Quality:** `oxlint`, `vitest`.

## 4. Database Architecture & Security
Ten core PostgreSQL tables (`profiles`, `teams`, `team_members`, `team_invitations`, `projects`, `tasks`, `task_assignees`, `comments`, `notifications`, `activity_logs`) enforce:
- Unified personal/team `tasks` and `projects` with composite foreign keys and check constraints preventing cross-user or cross-team references.
- Atomic team creation (`create_team`), SHA-256 hashed single-use invitations (`create_team_invitation`, `accept_team_invitation`, `revoke_team_invitation`), and final-owner protection triggers.
- Non-recursive RLS policies and `SECURITY DEFINER` functions with `search_path = ''`.

## 5. Actual Implementation Achievements
- **Phases 1–9 Complete:** All workspace modules (Dashboard, My Tasks, Kanban, Calendar, Teams, Projects, Notifications, Analytics, Profile, Settings) operate on live Supabase data with all application mock state removed.
- **Phase 10 Hardening:** Added `ErrorBoundary`, `vercel.json` (SPA routing + CSP/security headers), vendor chunking (main entry JS reduced from `734.05 kB` to `66.95 kB`), `@media (prefers-reduced-motion: reduce)`, and 15 passing Vitest unit tests.
- **Verification Status:** `oxlint` (`0` warnings/errors), `vite build` (`0` chunk warnings), `npm audit` (`0` vulnerabilities), and `15/15` unit tests passed. Runtime SQL verification (`security_verification.sql`) and live multi-account browser testing remain pending manual execution.

## 6. Known Limitations & Future Enhancements
- **Limitations:** Email invitation delivery uses secure shareable links rather than an automated SMTP/Edge Function mailer; Settings preferences persist per user in `localStorage`; same-column Kanban reordering updates `kanban_order` deterministically.
- **Future Enhancements:** Supabase Edge Function for automated invitation/digest emails, Playwright E2E CI pipeline, and file attachments via Supabase Storage.
