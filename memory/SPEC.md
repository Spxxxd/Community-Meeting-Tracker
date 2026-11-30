Quorum — Community Meeting Decision Tracker
Community tool for recording meetings and tracking decisions to completion.

Stack & auth
FastAPI + MongoDB (motor) backend on api_router (/api prefix); Vite + React 19 + Tailwind v4 + shadcn/base-nova frontend.
Auth: Emergent-managed Clerk (email + password only, no Google). Backend guards via clerk_auth.require_user; roles re-read from Mongo users docs every request via lib/authz.current_member. Session token rides Authorization: Bearer (set by components/auth/ClerkAuthProvider → lib/api.setTokenGetter).
Roles: admin (manage meetings/decisions/actions/users, send reminders, archive) and member (read everything, RSVP own attendance, update status of own assigned actions). Role list is code in backend/lib/authz.py (ROLES); ADMIN_EMAIL in backend/.env grants admin to a verified email at first sign-in.
Emails: Emergent-managed Resend proxy (backend/lib/emailer.py), brand Quorum (EMAIL_FROM_NAME). Templates for meeting reminders and action reminders; sends logged in reminders collection.
Data model (backend/models/community.py ↔ frontend/src/lib/types.ts)
users: user_id (Clerk id), name, email, role, env.
meetings: title, description, location, scheduled_at (aware UTC), duration_minutes, status scheduled|completed|archived, agenda[] (ordered items with optional minutes), rsvp counts attached on list.
attendance: meeting_id+user_id unique, status going|maybe|declined.
decisions: meeting_id?, status proposed|under_review|approved|rejected|completed, votes_for/against/abstain, impact high|medium|low, decided_at.
actions: meeting_id?/decision_id?, assignee (user), due_date (YYYY-MM-DD), priority, status open|in_progress|completed, overdue computed server-side (due_date < today, not completed).
reminders: log of emails sent (kind meeting|action, recipients, count, sent_by).
Key endpoints (all on api_router)
GET /api/me, GET /api/users (admin), PATCH /api/users/{user_id}/role (admin)
GET /api/meetings?scope=upcoming|past|archived|all, POST /api/meetings (admin), GET/PATCH/DELETE /api/meetings/{id} (admin for writes), POST /api/meetings/{id}/agenda (admin), DELETE /api/meetings/{id}/agenda/{item_id} (admin), PUT /api/meetings/{id}/attendance (self; admin may pass user_id), POST /api/meetings/{id}/remind (admin → email attendees)
GET/POST /api/decisions, PATCH/DELETE /api/decisions/{id} (admin)
GET /api/actions?status=&mine=&scope=overdue|due_soon&meeting_id=, POST /api/actions (admin), PATCH /api/actions/{id} (admin any field; member own status only → else 403), DELETE /api/actions/{id} (admin), POST /api/actions/{id}/remind (admin → email owner)
GET /api/dashboard (stats + banners data), GET /api/reminders?ref_id=&kind=
POST /api/cron/reminders (header X-Cron-Secret = WEBHOOK_CRON_SECRET): daily automated emails — meeting reminders for meetings in the next 48h (once per meeting) and overdue-action reminders (at most daily per action). Scheduled via .emergent/crons.yml.
Pages
/ landing (public) · /sign-in, /sign-up (Clerk) · /dashboard · /meetings + /meetings/:id (agenda timeline, attendance, decisions, actions, minutes export .md) · /decisions · /actions (board/list) · /archive · /users (admin).

Seed (backend/seed.py, idempotent)
Demo users (in memory/test_credentials.md) + 3 meetings (1 upcoming+RSVPs, 1 completed, 1 upcoming), 5 decisions across statuses, 6 actions (2 overdue, 1 due soon, 1 completed).