-- =============================================================================
-- HOPE SESSIONS — database table
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- =============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.hope_sessions (
  id                   uuid primary key default gen_random_uuid(),
  token                text not null unique,          -- private client link token
  client_name          text not null,
  client_contact       text default '',
  practitioner         text default '',
  worksheets           jsonb not null default '[]'::jsonb,  -- e.g. ["strengths","selfcare"]
  client_minutes       integer not null default 50,   -- client's time limit
  session_minutes      integer not null default 30,   -- practitioner's live session clock
  expires_at           timestamptz,                   -- link expiry if never started
  client_started_at    timestamptz,
  client_submitted_at  timestamptz,
  client_last_seen_at  timestamptz,
  admin_started_at     timestamptz,
  revealed_at          timestamptz,
  answers              jsonb not null default '{}'::jsonb,
  answers_updated_at   timestamptz,
  scores               jsonb not null default '{}'::jsonb,
  notes                jsonb not null default '{}'::jsonb,
  closing_message      text default '',
  result               jsonb,                         -- frozen at reveal time
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists idx_hope_sessions_created on public.hope_sessions (created_at desc);

-- Lock the table: no policies, so only the server (service-role key) can read or write.
-- Client answers are sensitive; browsers never talk to this table directly.
alter table public.hope_sessions enable row level security;

-- Newer Supabase projects no longer grant the API roles access to new tables automatically.
-- Give the server role what the app needs, and make sure the browser roles have nothing.
grant select, insert, update, delete on table public.hope_sessions to service_role;
revoke all on table public.hope_sessions from anon, authenticated;
