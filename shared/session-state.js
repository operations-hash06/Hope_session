// Session phase rules, shared by the API and the UI.
//
//   pending    link created, client has not pressed Begin (and link not expired)
//   active     client is answering, within their time limit
//   submitted  client pressed Submit, or their time ran out
//   revealed   practitioner revealed the final score
//   expired    link passed its expiry date before the client began

export const SAVE_GRACE_MS = 20 * 1000; // late autosaves accepted for 20s after the deadline
export const ONLINE_WINDOW_MS = 20 * 1000;

export function clientDeadline(session) {
  if (!session?.client_started_at) return null;
  return new Date(session.client_started_at).getTime() + (session.client_minutes || 50) * 60 * 1000;
}

export function sessionDeadline(session) {
  if (!session?.admin_started_at) return null;
  return new Date(session.admin_started_at).getTime() + (session.session_minutes || 30) * 60 * 1000;
}

export function phaseOf(session, now = Date.now()) {
  if (!session) return 'missing';
  if (session.revealed_at) return 'revealed';
  if (session.client_submitted_at) return 'submitted';
  if (session.client_started_at) {
    return now > clientDeadline(session) ? 'submitted' : 'active';
  }
  if (session.expires_at && new Date(session.expires_at).getTime() < now) return 'expired';
  return 'pending';
}

/** Whether a client save is still accepted (active, or just past the deadline). */
export function canClientSave(session, now = Date.now()) {
  if (!session?.client_started_at || session.client_submitted_at || session.revealed_at) return false;
  return now <= clientDeadline(session) + SAVE_GRACE_MS;
}

export function isClientOnline(session, now = Date.now()) {
  const seen = session?.client_last_seen_at ? new Date(session.client_last_seen_at).getTime() : 0;
  return now - seen < ONLINE_WINDOW_MS;
}

export const PHASE_LABELS = {
  pending: 'Link sent',
  active: 'Answering',
  submitted: 'Submitted',
  revealed: 'Score revealed',
  expired: 'Link expired',
  missing: 'Not found'
};
