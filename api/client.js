import { getSessionByToken, updateSession } from './lib/store.js';
import { send, body, withErrors } from './lib/http.js';
import { sanitizeAnswers } from '../shared/worksheets.js';
import { phaseOf, canClientSave, clientDeadline } from '../shared/session-state.js';

// Client API — authorised only by the private link token. Never returns scores or practitioner
// notes; the result is included only after the practitioner reveals it.
//   GET  /api/client?token=…[&ping=1]           current state (polled every few seconds)
//   POST /api/client  { token, action: 'start' | 'save' | 'submit', answers? }

const LAST_SEEN_THROTTLE_MS = 8000;

function view(s) {
  const phase = phaseOf(s);
  const deadline = clientDeadline(s);
  return {
    phase,
    client_name: s.client_name,
    worksheets: s.worksheets,
    client_minutes: s.client_minutes,
    started_at: s.client_started_at,
    deadline: deadline ? new Date(deadline).toISOString() : null,
    submitted_at: s.client_submitted_at,
    expires_at: s.expires_at,
    answers: phase === 'pending' || phase === 'expired' ? {} : s.answers || {},
    result: phase === 'revealed' ? s.result : null,
    closing_message: phase === 'revealed' ? s.closing_message || '' : '',
    server_now: new Date().toISOString()
  };
}

function stale(ts, ms) {
  return !ts || Date.now() - new Date(ts).getTime() > ms;
}

export default withErrors(async function handler(req, res) {
  const token = req.method === 'GET' ? req.query?.token : body(req).token;
  const s = await getSessionByToken(token);
  if (!s) return send(res, 404, { error: 'This session link is not valid. Please check the link your practitioner sent you.' });

  if (req.method === 'GET') {
    let current = s;
    if (req.query?.ping && stale(s.client_last_seen_at, LAST_SEEN_THROTTLE_MS) && phaseOf(s) !== 'expired') {
      current = (await updateSession(s.id, { client_last_seen_at: new Date().toISOString() })) || s;
    }
    return send(res, 200, view(current));
  }

  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed.' });

  const b = body(req);
  const now = new Date().toISOString();
  const phase = phaseOf(s);

  if (b.action === 'start') {
    if (phase === 'expired') return send(res, 410, { error: 'This link has expired. Please ask your practitioner for a new one.' });
    if (phase !== 'pending') return send(res, 200, view(s)); // already started: idempotent
    const updated = await updateSession(s.id, { client_started_at: now, client_last_seen_at: now });
    return send(res, 200, view(updated));
  }

  if (b.action === 'save' || b.action === 'submit') {
    if (!canClientSave(s)) {
      return send(res, 409, { error: 'Your answers are locked — time is up or they were already submitted.', ...view(s) });
    }
    const patch = { client_last_seen_at: now };
    if (b.answers && typeof b.answers === 'object') {
      patch.answers = sanitizeAnswers(s.worksheets, b.answers);
      patch.answers_updated_at = now;
    }
    if (b.action === 'submit') patch.client_submitted_at = now;
    const updated = await updateSession(s.id, patch);
    return send(res, 200, view(updated));
  }

  return send(res, 400, { error: 'Unknown action.' });
});
