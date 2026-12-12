import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Session storage.
//   Production: Supabase table public.hope_sessions (see supabase/schema.sql), via the REST API
//               with the service-role key. Row Level Security keeps the table closed to browsers.
//   Local dev:  data/sessions.json (used only when Supabase is not configured and not on Vercel).

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TABLE = 'hope_sessions';
const IS_HOSTED = Boolean(process.env.VERCEL);
const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_KEY && !SUPABASE_URL.includes('your-project-ref'));
const LOCAL_FILE = path.resolve(process.cwd(), 'data', 'sessions.json');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

export class StoreNotConfiguredError extends Error {}

function assertConfigured() {
  if (!USE_SUPABASE && IS_HOSTED) {
    throw new StoreNotConfiguredError('Database not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  }
}

async function sb(endpoint, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: prefer || 'return=representation'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    throw new Error(`Supabase ${method} ${endpoint.split('?')[0]} failed (${res.status}): ${await res.text()}`);
  }
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : null;
}

// ---------------------------------------------------------------- local file

function readLocal() {
  try {
    return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeLocal(rows) {
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(rows, null, 2), 'utf8');
}

// ---------------------------------------------------------------- public API

export async function listSessions(limit = 200) {
  assertConfigured();
  if (USE_SUPABASE) {
    return sb(`${TABLE}?order=created_at.desc&limit=${limit}`);
  }
  return readLocal()
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, limit);
}

export async function getSession(id) {
  assertConfigured();
  if (!UUID_RE.test(String(id || ''))) return null;
  if (USE_SUPABASE) {
    const rows = await sb(`${TABLE}?id=eq.${id}&limit=1`);
    return rows?.[0] || null;
  }
  return readLocal().find((r) => r.id === id) || null;
}

export async function getSessionByToken(token) {
  assertConfigured();
  if (!TOKEN_RE.test(String(token || ''))) return null;
  if (USE_SUPABASE) {
    const rows = await sb(`${TABLE}?token=eq.${encodeURIComponent(token)}&limit=1`);
    return rows?.[0] || null;
  }
  return readLocal().find((r) => r.token === token) || null;
}

export async function createSession(fields) {
  assertConfigured();
  const now = new Date().toISOString();
  const row = {
    answers: {},
    scores: {},
    notes: {},
    closing_message: '',
    result: null,
    client_started_at: null,
    client_submitted_at: null,
    client_last_seen_at: null,
    answers_updated_at: null,
    admin_started_at: null,
    revealed_at: null,
    ...fields,
    created_at: now,
    updated_at: now
  };
  if (USE_SUPABASE) {
    const rows = await sb(TABLE, { method: 'POST', body: row });
    return rows?.[0] || null;
  }
  const rows = readLocal();
  const saved = { id: crypto.randomUUID(), ...row };
  rows.push(saved);
  writeLocal(rows);
  return saved;
}

/** Updates only the given columns, so client answer saves and practitioner score saves never overwrite each other. */
export async function updateSession(id, patch) {
  assertConfigured();
  if (!UUID_RE.test(String(id || ''))) return null;
  const body = { ...patch, updated_at: new Date().toISOString() };
  if (USE_SUPABASE) {
    const rows = await sb(`${TABLE}?id=eq.${id}`, { method: 'PATCH', body });
    return rows?.[0] || null;
  }
  const rows = readLocal();
  const idx = rows.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  rows[idx] = { ...rows[idx], ...body };
  writeLocal(rows);
  return rows[idx];
}

export async function deleteSession(id) {
  assertConfigured();
  if (!UUID_RE.test(String(id || ''))) return false;
  if (USE_SUPABASE) {
    await sb(`${TABLE}?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
    return true;
  }
  const rows = readLocal();
  const next = rows.filter((r) => r.id !== id);
  writeLocal(next);
  return next.length !== rows.length;
}

export function storageMode() {
  return USE_SUPABASE ? 'supabase' : IS_HOSTED ? 'unconfigured' : 'local-file';
}
