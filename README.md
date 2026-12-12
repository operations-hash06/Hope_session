# HOPE Sessions — session.mentalwellnes.com

Live assessment sessions for HOPE clients. A practitioner creates a private link with one or more
worksheets, the client answers on their phone or laptop (50-minute timer by default), the practitioner
scores the answers in real time during the 30-minute call, then reveals the final score on the client's screen.

Separate from the main site (`Hope_Qbay-main`), so deploying this never touches www.mentalwellnes.com.
Same HOPE colours, font, logo and admin-credential format.

## How it works

| Who | Where | What they see |
|---|---|---|
| Practitioner | `/admin/login` → `/admin` | Create link: client name, worksheets (at least one), client time, session length, link expiry. Copy or WhatsApp the link. |
| Client | `/s/<private-token>` | Welcome → **Begin** starts their timer → worksheets (answers autosave) → Review → Submit. Auto-submits when time runs out. |
| Practitioner | `/admin/session/<id>` | Answers appear within ~3 seconds as the client types. Score each answer, add private notes, run the 30-min session clock, give +5 min, write a closing message, **Reveal final score**. |
| Client | same link | Breathing “waiting” screen after submitting, then the animated score reveal with per-worksheet breakdown, the practitioner’s message and the self-care areas they flagged. |

The client never sees scores or notes until the reveal. The practitioner can update or hide a revealed score.

## Worksheets & scoring — `shared/worksheets.js`

All question wording and scoring rules are in this one file (wording is HOPE’s own, written from the
structure of the four Therapist Aid worksheets rather than copied from them).

| Worksheet | Questions | How each is scored |
|---|---|---|
| Strengths & Qualities | 8 prompts × 3 short answers | Practitioner 0–5 |
| Self-Care Check-in | 33 items in 5 areas, rated 1–3 + “focus on this” flag | Client’s own rating (1–3); practitioner can override |
| Personal Boundaries | 6 areas, pick the statement that fits + example | Healthy = 3, porous/rigid = 1 by default; practitioner can override. “Intimate” is optional and skipped if left blank |
| Challenging Negative Thoughts | The thought + 6 questions | Practitioner 0–5 (the thought itself is not scored) |

Each worksheet becomes a percentage; the final score is the average of the chosen worksheets.
Bands: 80+ Flourishing · 60+ Steady · 40+ Growing · below 40 Needs gentle care.
Unanswered questions score 0; answered-but-unscored questions also count as 0 and the practitioner is warned before revealing.

## Run locally

```
npm install
npm run dev          # http://localhost:5180
```

Local login (only when not on Vercel and no ADMIN_* variables are set): `admin` / `hope-dev`.
Sessions are stored in `data/sessions.json` locally.

## Deploy (Vercel + Supabase)

1. **Database** — create a Supabase project (or reuse one), open SQL Editor, run `supabase/schema.sql`.
2. **Vercel project** — import this folder as a new project (framework: Vite). Set environment variables:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_USERNAME`, plus `ADMIN_PASSWORD_HASH`, `ADMIN_PASSWORD_SALT` and `SESSION_SECRET` —
     generate all three with `npm run hash-password -- "your password"`
   - `PUBLIC_BASE_URL=https://session.mentalwellnes.com`
3. **Domain** — in the Vercel project, Settings → Domains → add `session.mentalwellnes.com`.
   If mentalwellnes.com’s DNS is not managed by Vercel, add a CNAME record `session` → `cname.vercel-dns.com`.
   (`www.session.mentalwellnes.com` is optional; if added, it redirects to `session.mentalwellnes.com`.)

Without the database or login variables, the hosted app refuses to start sessions or sign in, with a clear message,
rather than silently losing data or falling back to a default password.

## Files

```
api/admin/{login,logout,me}.js   practitioner auth (HttpOnly cookie, 12 h)
api/sessions.js                  practitioner API: list / create / live detail / score / reveal / delete
api/client.js                    client API (token only): state, start, autosave, submit
api/lib/                         auth, storage (Supabase or local file), http helpers
shared/worksheets.js             questions + scoring (used by API and UI)
shared/session-state.js          phase rules: pending → active → submitted → revealed
src/pages/                       Home, AdminLogin, AdminDashboard, AdminLive, ClientSession
supabase/schema.sql              table hope_sessions (RLS on, server-only access)
```
