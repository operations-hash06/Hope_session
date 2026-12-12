import { getAdmin, newClientToken } from './lib/auth.js';
import { listSessions, getSession, createSession, updateSession, deleteSession } from './lib/store.js';
import { send, body, withErrors, baseUrl } from './lib/http.js';
import {
  WORKSHEET_IDS,
  computeResult,
  focusAreas,
  sanitizeScores,
  countQuestions,
  isAnswered,
  WORKSHEET_BY_ID
} from '../shared/worksheets.js';
import { phaseOf, isClientOnline } from '../shared/session-state.js';

// Practitioner API — every route requires the admin cookie.
//   GET    /api/sessions            list
//   GET    /api/sessions?id=…       full session (polled during the live session)
//   POST   /api/sessions            create a client link
//   PATCH  /api/sessions?id=…       save scores / notes / message, or run an action
//   DELETE /api/sessions?id=…       delete

const clampInt = (v, lo, hi, dflt) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt;
};

function answeredCount(s) {
  let n = 0;
  for (const wid of s.worksheets || []) {
    for (const q of WORKSHEET_BY_ID[wid]?.questions || []) if (isAnswered(q, s.answers?.[q.id])) n += 1;
  }
  return n;
}

function summary(s, req) {
  return {
    id: s.id,
    client_name: s.client_name,
    client_contact: s.client_contact,
    worksheets: s.worksheets,
    phase: phaseOf(s),
    created_at: s.created_at,
    expires_at: s.expires_at,
    client_started_at: s.client_started_at,
    revealed_at: s.revealed_at,
    overall: s.result?.overall ?? null,
    band: s.result?.band?.label ?? null,
    answered: answeredCount(s),
    total: countQuestions(s.worksheets || []),
    link: `${baseUrl(req)}/s/${s.token}`,
    practitioner: s.practitioner
  };
}

function detail(s, req) {
  return {
    ...s,
    phase: phaseOf(s),
    client_online: isClientOnline(s),
    live_result: computeResult(s.worksheets || [], s.answers || {}, s.scores || {}),
    focus_areas: focusAreas(s.worksheets || [], s.answers || {}),
    link: `${baseUrl(req)}/s/${s.token}`,
    server_now: new Date().toISOString()
  };
}

export default withErrors(async function handler(req, res) {
  const admin = getAdmin(req);
  if (!admin) return send(res, 401, { error: 'Please sign in again.' });

  const id = req.query?.id;

  if (req.method === 'GET') {
    if (id) {
      const s = await getSession(id);
      if (!s) return send(res, 404, { error: 'Session not found.' });
      return send(res, 200, { session: detail(s, req) });
    }
    const rows = await listSessions();
    return send(res, 200, { sessions: rows.map((s) => summary(s, req)) });
  }

  if (req.method === 'POST') {
    const b = body(req);
    const clientName = String(b.client_name || '').trim().slice(0, 80);
    if (!clientName) return send(res, 400, { error: 'Enter the client’s name.' });
    const chosen = Array.isArray(b.worksheets) ? b.worksheets : [];
    const worksheets = WORKSHEET_IDS.filter((wid) => chosen.includes(wid)); // keep canonical order
    if (worksheets.length === 0) return send(res, 400, { error: 'Choose at least one worksheet.' });

    const days = clampInt(b.expires_in_days, 1, 30, 7);
    const created = await createSession({
      token: newClientToken(),
      client_name: clientName,
      client_contact: String(b.client_contact || '').trim().slice(0, 80),
      practitioner: admin.username,
      worksheets,
      client_minutes: clampInt(b.client_minutes, 10, 120, 50),
      session_minutes: clampInt(b.session_minutes, 10, 120, 30),
      expires_at: new Date(Date.now() + days * 86400000).toISOString()
    });
    return send(res, 201, { session: detail(created, req) });
  }

  if (req.method === 'PATCH') {
    const s = await getSession(id);
    if (!s) return send(res, 404, { error: 'Session not found.' });
    const b = body(req);
    const patch = {};
    const now = new Date().toISOString();

    if (b.scores && typeof b.scores === 'object') patch.scores = sanitizeScores(s.worksheets, b.scores);
    if (b.notes && typeof b.notes === 'object') {
      patch.notes = Object.fromEntries(
        Object.entries(b.notes)
          .filter(([k, v]) => typeof v === 'string' && v.trim() !== '' && k.length < 40)
          .map(([k, v]) => [k, v.slice(0, 1000)])
      );
    }
    if (typeof b.closing_message === 'string') patch.closing_message = b.closing_message.slice(0, 2000);

    switch (b.action) {
      case undefined:
      case null:
        break;
      case 'start_clock':
        patch.admin_started_at = now;
        break;
      case 'stop_clock':
        patch.admin_started_at = null;
        break;
      case 'extend': {
        // Give the client more time and reopen their answers if they had already finished.
        if (s.revealed_at) return send(res, 409, { error: 'Hide the revealed score before giving more time.' });
        const extra = clampInt(b.minutes, 1, 60, 5);
        let minutes = (s.client_minutes || 50) + extra;
        if (s.client_started_at) {
          // If time had already run out, extend from now rather than from the old deadline.
          const elapsed = Math.ceil((Date.now() - new Date(s.client_started_at).getTime()) / 60000);
          minutes = Math.max(minutes, elapsed + extra);
        }
        patch.client_minutes = Math.min(minutes, 240);
        patch.client_submitted_at = null;
        break;
      }
      case 'reveal': {
        const scores = patch.scores || s.scores || {};
        patch.result = {
          ...computeResult(s.worksheets, s.answers || {}, scores),
          focus_areas: focusAreas(s.worksheets, s.answers || {})
        };
        patch.revealed_at = now;
        if (!s.client_submitted_at && s.client_started_at) patch.client_submitted_at = now; // lock answers
        break;
      }
      case 'hide_result':
        patch.revealed_at = null;
        patch.result = null;
        break;
      default:
        return send(res, 400, { error: 'Unknown action.' });
    }

    if (Object.keys(patch).length === 0) return send(res, 400, { error: 'Nothing to update.' });
    const updated = await updateSession(s.id, patch);
    return send(res, 200, { session: detail(updated, req) });
  }

  if (req.method === 'DELETE') {
    const ok = await deleteSession(id);
    return send(res, ok ? 200 : 404, ok ? { ok: true } : { error: 'Session not found.' });
  }

  return send(res, 405, { error: 'Method not allowed.' });
});
