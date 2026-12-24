# Sprintly

A Jira-like project management tool for small teams: projects, members, issues, comments, and an activity feed. Sprints and a board are next.

**Stack**

- Backend: NestJS, TypeORM, PostgreSQL (TypeORM pinned to 0.3.31)
- Frontend: React, TypeScript, Vite, Redux Toolkit, RTK Query
- Email: Resend (verification and invitations)

---

## Status

Last updated: 2026-12-24

### Done

**Auth**
- Register, login, logout, token refresh (JWT access and refresh)
- Email verification and resend (auto-verified in local dev)
- Session persistence on the frontend

**Projects and members**
- Create and edit projects
- Add, remove, and change the role of members
- Invitations by email with a token preview and accept flow
- Guards: project member, project write access, project lead
- DB-level CHECK constraints on user and project roles

**Issues**
- CRUD with type, status, priority, assignee, reporter
- Epic link and labels
- Status transition endpoint with a fixed workflow:
  `to_do → in_progress → in_review → done` (plus the allowed backward moves)
- Role-based permission gating on the issues pages
- DB-level CHECK constraints on type, status, priority

**Comments and activity**
- Comments on issues with edit and delete (edit gated on write permission)
- Activity feed per issue
- Pagination keeps the current page after posting

**Frontend pages**
- `/` landing, `/login`, `/register`, `/verify-email`
- `/projects` (also `/dashboard`)
- `/projects/:projectId/members`
- `/projects/:projectId/issues`, `/issues/new`, `/issues/:issueId`

### Next

1. **Sprints**: `Sprint` entity and migration (name, start and end dates, status), `sprintId` on issues, and endpoints to create, start, and complete a sprint.
2. **Backlog page**: list unassigned issues and move them into a sprint.
3. **Board**: columns from the status workflow, drag and drop wired to the existing transition endpoint.
4. **Tests**: only the default Nest specs exist right now. Start with auth, issue transitions, and permission guards.
5. **Housekeeping**: `.env.example` and CI.

---

## Getting started

Requires Node.js and a running PostgreSQL instance.

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=sprintly

JWT_ACCESS_SECRET=change_me
JWT_REFRESH_SECRET=change_me
JWT_VERIFICATION_SECRET=change_me

FRONTEND_URL=http://localhost:5173
RESEND_API_KEY=your_resend_key
MAIL_FROM_ADDRESS=you@example.com
```

Run migrations, then start the server (port 3000):

```bash
npm run migration:run
npm run start:dev
```

Health check: `GET http://localhost:3000/health`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Useful scripts (backend)

| Command | What it does |
| --- | --- |
| `npm run start:dev` | Start with watch mode |
| `npm run migration:generate -- src/migrations/Name` | Generate a migration from entity changes |
| `npm run migration:run` | Apply migrations |
| `npm run migration:revert` | Undo the last migration |
| `npm run test` / `test:e2e` | Unit and e2e tests |

---

## API overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `/login`, `/verify-email`, `/resend-verification`, `/refresh`, `/logout`; `GET /auth/me` |
| Invitations | `GET /invitations/preview`, `POST /invitations/accept` |
| Projects | `PATCH /projects/:projectId`; members `GET`, `POST`, `PATCH`, `DELETE /projects/:projectId/members`; `POST /projects/:projectId/invitations` |
| Users | `GET /users/search` |
| Labels | `/projects/:projectId/labels` |
| Issues | `/projects/:projectId/issues` (CRUD); `PATCH /:issueId/transition` |
| Comments | `/projects/:projectId/issues/:issueId/comments` |
| Activity | `GET /projects/:projectId/issues/:issueId/activity` |

---

## Project structure

```
backend/src
  auth/  projects/  issues/  comments/  users/  mail/  migrations/
frontend/src
  pages/  features/  components/  hooks/  app/  utils/
```
