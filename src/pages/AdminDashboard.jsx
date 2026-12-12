import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Link2, Plus, Radio, Trash2, MessageCircle, Clock, CalendarClock, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { usePolling, formatDateTime } from '../lib/hooks.js';
import AdminShell, { useAdmin } from '../components/AdminShell.jsx';
import { WorksheetIcon, PhasePill, CopyButton, ErrorBox, Modal, whatsappLink } from '../components/ui.jsx';
import { WORKSHEETS, WORKSHEET_BY_ID } from '../../shared/worksheets.js';

const DEFAULT_FORM = {
  client_name: '',
  client_contact: '',
  worksheets: [],
  client_minutes: 50,
  session_minutes: 30,
  expires_in_days: 7
};

export default function AdminDashboard() {
  const me = useAdmin();
  const navigate = useNavigate();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');
  const [created, setCreated] = useState(null);
  const [sessions, setSessions] = useState(null);
  const [listError, setListError] = useState('');
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    document.title = 'Sessions | HOPE Practitioner';
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api('/api/sessions');
      setSessions(data.sessions);
      setListError('');
    } catch (err) {
      if (err.status === 401) navigate('/admin/login', { replace: true });
      setListError(err.message);
    }
  }, [navigate]);

  useEffect(() => {
    if (me) load();
  }, [me, load]);
  usePolling(load, 10000, Boolean(me));

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleSheet = (id) =>
    set('worksheets', form.worksheets.includes(id) ? form.worksheets.filter((w) => w !== id) : [...form.worksheets, id]);

  const create = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.client_name.trim()) return setFormError('Enter the client’s name.');
    if (form.worksheets.length === 0) return setFormError('Choose at least one worksheet.');
    setCreating(true);
    try {
      const { session } = await api('/api/sessions', { method: 'POST', body: form });
      setCreated(session);
      setForm(DEFAULT_FORM);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const remove = async () => {
    const s = toDelete;
    setToDelete(null);
    try {
      await api(`/api/sessions?id=${s.id}`, { method: 'DELETE' });
      if (created?.id === s.id) setCreated(null);
      load();
    } catch (err) {
      setListError(err.message);
    }
  };

  const questionCount = form.worksheets.reduce((n, id) => n + WORKSHEET_BY_ID[id].questions.length, 0);

  return (
    <AdminShell me={me}>
      <main className="shell page stack" style={{ gap: 24 }}>
        <div>
          <div className="eyebrow">Live assessment sessions</div>
          <h1 className="title-xl" style={{ marginTop: 4 }}>Create a session link</h1>
          <p className="lead" style={{ marginTop: 6 }}>
            Choose the worksheets for this client, share the link, then open the live view to evaluate their answers as
            they write.
          </p>
        </div>

        {created && (
          <div className="card fade-up" style={{ borderColor: 'rgba(27,101,56,0.25)' }}>
            <div className="spread" style={{ alignItems: 'flex-start' }}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="icon-soft" style={{ background: 'var(--ok-bg)', color: 'var(--ok-text)' }}>
                  <Check size={20} />
                </div>
                <div>
                  <h2 className="title-md">Link ready for {created.client_name}</h2>
                  <p className="small muted">
                    {created.worksheets.map((w) => WORKSHEET_BY_ID[w].title).join(' · ')} — {created.client_minutes} min for
                    the client
                  </p>
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setCreated(null)}>
                Dismiss
              </button>
            </div>
            <div className="row" style={{ marginTop: 16 }}>
              <input className="input" readOnly value={created.link} onFocus={(e) => e.target.select()} style={{ flex: '1 1 320px' }} />
              <CopyButton text={created.link} className="btn btn-secondary" />
              <a
                className="btn btn-whatsapp"
                target="_blank"
                rel="noopener noreferrer"
                href={whatsappLink({
                  name: created.client_name,
                  link: created.link,
                  minutes: created.client_minutes,
                  contact: created.client_contact
                })}
              >
                <MessageCircle size={16} /> WhatsApp
              </a>
              <Link className="btn btn-primary" to={`/admin/session/${created.id}`}>
                <Radio size={16} /> Open live session
              </Link>
            </div>
          </div>
        )}

        <form className="card stack" style={{ gap: 20 }} onSubmit={create}>
          <ErrorBox>{formError}</ErrorBox>
          <div className="grid-2">
            <label className="field">
              <span className="label">Client name *</span>
              <input className="input" value={form.client_name} onChange={(e) => set('client_name', e.target.value)} placeholder="e.g. Anjali Nair" maxLength={80} />
            </label>
            <label className="field">
              <span className="label">WhatsApp number or email (optional)</span>
              <input className="input" value={form.client_contact} onChange={(e) => set('client_contact', e.target.value)} placeholder="+44 7…" maxLength={80} />
            </label>
          </div>

          <div className="field">
            <span className="label">Worksheets — choose at least one</span>
            <div className="ws-pick">
              {WORKSHEETS.map((ws) => {
                const on = form.worksheets.includes(ws.id);
                return (
                  <button type="button" key={ws.id} className={`ws-option ${on ? 'is-on' : ''}`} onClick={() => toggleSheet(ws.id)} aria-pressed={on} aria-label={`${ws.title}, ${ws.questions.length} questions`}>
                    <span className="icon-soft">
                      <WorksheetIcon name={ws.icon} />
                    </span>
                    <span>
                      <strong>{ws.title}</strong>
                      <span className="small muted">{ws.tagline}</span>
                      <span className="tiny muted" style={{ display: 'block', marginTop: 4 }}>
                        {ws.questions.length} questions
                      </span>
                    </span>
                    <span className="check">{on && <Check size={14} />}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid-3">
            <label className="field">
              <span className="label">
                <Clock size={13} /> Client answering time
              </span>
              <select className="select" value={form.client_minutes} onChange={(e) => set('client_minutes', Number(e.target.value))}>
                {[20, 30, 40, 50, 60, 75, 90].map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="label">
                <Users size={13} /> Live session length
              </span>
              <select className="select" value={form.session_minutes} onChange={(e) => set('session_minutes', Number(e.target.value))}>
                {[20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="label">
                <CalendarClock size={13} /> Link valid for
              </span>
              <select className="select" value={form.expires_in_days} onChange={(e) => set('expires_in_days', Number(e.target.value))}>
                {[1, 3, 7, 14, 30].map((d) => (
                  <option key={d} value={d}>{d === 1 ? '1 day' : `${d} days`}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="spread">
            <span className="small muted">
              {form.worksheets.length
                ? `${form.worksheets.length} worksheet${form.worksheets.length > 1 ? 's' : ''} · ${questionCount} questions`
                : 'No worksheets chosen yet'}
            </span>
            <button className="btn btn-primary btn-lg" disabled={creating}>
              <Plus size={18} /> {creating ? 'Creating…' : 'Create session link'}
            </button>
          </div>
        </form>

        <section className="card stack">
          <div className="spread">
            <h2 className="title-lg">Sessions</h2>
            <span className="small muted">{sessions ? `${sessions.length} total` : ''}</span>
          </div>
          <ErrorBox>{listError}</ErrorBox>
          {sessions && sessions.length === 0 && <p className="muted">No sessions yet. Create the first link above.</p>}
          {sessions && sessions.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Worksheets</th>
                    <th>Status</th>
                    <th>Answered</th>
                    <th>Score</th>
                    <th>Created</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link to={`/admin/session/${s.id}`} style={{ fontWeight: 700, color: 'var(--hope-plum-dark)' }}>
                          {s.client_name}
                        </Link>
                        {s.client_contact && <div className="tiny muted">{s.client_contact}</div>}
                      </td>
                      <td>
                        <div className="row" style={{ gap: 4 }}>
                          {s.worksheets.map((w) => (
                            <span key={w} className="chip" title={WORKSHEET_BY_ID[w]?.title}>
                              <WorksheetIcon name={WORKSHEET_BY_ID[w]?.icon} size={12} />
                              <span className="hide-sm">{WORKSHEET_BY_ID[w]?.title.split(' ')[0]}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td><PhasePill phase={s.phase} /></td>
                      <td className="nowrap">{s.answered} / {s.total}</td>
                      <td className="nowrap">{s.overall != null ? <b>{s.overall}%</b> : <span className="muted">—</span>}</td>
                      <td className="nowrap small muted">{formatDateTime(s.created_at)}</td>
                      <td>
                        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                          <Link className="btn btn-primary btn-sm" to={`/admin/session/${s.id}`}>
                            <Radio size={14} /> Open
                          </Link>
                          <CopyButton text={s.link} label="Link" />
                          <button className="btn btn-danger btn-sm" onClick={() => setToDelete(s)} aria-label={`Delete session for ${s.client_name}`}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!sessions && !listError && <p className="muted">Loading sessions…</p>}
        </section>

        <p className="tiny muted" style={{ textAlign: 'center' }}>
          <Link2 size={12} /> Client links look like session.mentalwellnes.com/s/… and work only for the client they were created for.
        </p>
      </main>

      {toDelete && (
        <Modal
          title="Delete this session?"
          onClose={() => setToDelete(null)}
          actions={
            <>
              <button className="btn btn-secondary" onClick={() => setToDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={remove}>
                <Trash2 size={15} /> Delete permanently
              </button>
            </>
          }
        >
          The session for <b>{toDelete.client_name}</b>, including all of their answers and scores, will be permanently deleted
          and the link will stop working. This cannot be undone.
        </Modal>
      )}
    </AdminShell>
  );
}
