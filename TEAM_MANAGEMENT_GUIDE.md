# TaskFlow — Team & Project Management Guide (Phase 7)

This guide documents TaskFlow's live collaborative **Team Workspaces**, **Role-Based Permissions**, **Secure Invitations**, **Team Projects**, **Team Tasks**, **Multi-Assignees**, and **Task Comments** backed by Supabase PostgreSQL and Row Level Security (RLS).

---

## 1. Architecture & Services

- **`src/utils/teamPermissions.js` & `src/hooks/useTeamPermissions.js`**: UI permission helpers mirroring `0004_rls_policies.sql` and `0005_triggers_and_rpc.sql`. (UI checks are for UX only; PostgreSQL RLS & triggers remain the authoritative security boundary.)
- **`src/services/teamService.js`**: `getMyTeams`, `getTeamById`, `createTeam` (`create_team` RPC), `updateTeam`, `deleteTeam`, `getTeamMembers` (joined with `get_team_profiles`), `updateTeamMemberRole`, `removeTeamMember`, `leaveTeam`.
- **`src/services/invitationService.js`**: `getTeamInvitations` (safe columns only; `token_hash` excluded), `createTeamInvitation` (`create_team_invitation` RPC), `revokeTeamInvitation` (`revoke_team_invitation` RPC).
- **`src/services/projectService.js`**: `getTeamProjects`, `getTeamProjectById`, `createTeamProject`, `updateTeamProject`, `deleteTeamProject`.
- **`src/services/taskService.js`**: `getTeamTasks` (server-side filters, sorting, pagination), `getTeamTaskById`, `createTeamTask`, `updateTeamTask`, `deleteTeamTask`, `completeTeamTask`, `reopenTeamTask`, `bulkUpdateTeamTasks`, `bulkDeleteTeamTasks`.
- **`src/services/assignmentService.js`**: `getTaskAssignees`, `assignTeamMember`, `removeTaskAssignee`, `syncTaskAssignees` (sequential operations with honest partial-failure reporting).
- **`src/services/commentService.js`**: `getTaskComments`, `createComment`, `updateComment`, `deleteComment` (using `get_team_profiles` for safe author display).
- **`src/context/WorkspaceContext.jsx` & `src/hooks/useWorkspace.js`**: Real workspace switcher (`All Workspaces`, `Personal Workspace`, or any joined team), automatically clearing invalid selections when a user leaves or is removed from a team.

---

## 2. Verified Role Permission Matrix

| Capability | `owner` | `admin` | `member` |
| --- | :---: | :---: | :---: |
| Create / Update / Delete Team | Create, Update, Delete | Update only | No |
| Invite `member` / Revoke invites | Yes | Yes | No |
| Invite `admin` / Change member roles | Yes | No | No |
| Remove `member` / Leave team | Yes (unless final owner) | Remove `member` / Leave | Leave only |
| Create / Edit / Delete Team Projects | Yes | Yes | No |
| Create Team Tasks | Yes | Yes | Yes |
| Edit all fields / Delete Team Task | Yes | Yes | Creator only |
| Update `status` & `kanban_order` on assigned task | Yes | Yes | Yes (assigned) |
| Assign / Unassign Team Members | Yes | Yes | No |
| Comment / Edit own comment | Yes | Yes | Yes |
| Delete any team comment | Yes | Yes | Own only |

---

## 3. Invitation Lifecycle & Email Delivery Note

1. An `owner` (for `admin` or `member`) or `admin` (for `member`) opens **Invite Member** on `TeamsPage`.
2. `create_team_invitation` RPC generates a 32-byte random token, stores only its SHA-256 `token_hash`, and returns the plaintext token **once**.
3. The UI builds `${origin}/invite?token=...` in memory with a **Copy** button.
4. Automated email delivery is not configured in Phase 7 (an Edge Function + SMTP provider can be added as an optional enhancement).
5. The recipient signs in with the verified matching email on `/invite` and explicitly confirms to execute `accept_team_invitation`.

---

## 4. Known Limitations

- **Task + Assignee Creation:** Creating a team task and assigning multiple members uses sequential requests (`tasks.insert` followed by `task_assignees.insert`), which is not a single atomic transaction; partial assignment failures are surfaced via warning toasts.
- **Kanban & Calendar:** Remain in demo mode until Phase 8.
- **Notifications & Analytics:** Remain in demo mode until Phase 9.

---

## 5. Manual Testing Checklist

1. **Teams & Roles:** Create a team (verify `owner` role), edit team details, create a second team, switch workspaces in Sidebar, invite a second account, accept via `/invite`, verify `member` vs `admin` vs `owner` permissions, test final-owner protection, leave team, and delete a test team.
2. **Invitations:** Copy link, test wrong-account rejection, revoked invitation rejection, expired invitation rejection, and single-use rejection.
3. **Team Projects & Tasks:** Create/edit/delete team projects (confirm linked tasks remain with `No project`), create team tasks, assign multiple members, test assigned-only member status transitions, test comments (create, edit own, delete authorized, plain-text rendering), and confirm `DashboardPage` synchronization.
4. **Security Isolation:** Attempt cross-team project/assignment references, verify removed members lose team access and task assignments, and switch accounts to verify zero stale state.
