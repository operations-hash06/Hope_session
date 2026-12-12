import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Play, RotateCcw, TimerReset, Plus, Eye, EyeOff, Flag, StickyNote, Send, Check,
  MessageCircle, Keyboard, CircleDashed, Trophy
} from 'lucide-react';
import { api } from '../lib/api.js';
import { usePolling, useNow, useDebounced, formatClock, formatTime, timeAgo } from '../lib/hooks.js';
import AdminShell, { useAdmin } from '../components/AdminShell.jsx';
import { WorksheetIcon, PhasePill, CopyButton, ErrorBox, Modal, ScoreRing, Spinner, whatsappLink } from '../components/ui.jsx';
import {
  WORKSHEET_BY_ID, TEXT_SCALE, computeResult, autoScore, effectiveScore, isAnswered, isScored, focusAreas
} from '../../shared/worksheets.js';
import { clientDeadline, sessionDeadline } from '../../shared/session-state.js';

const POLL_MS = 2500;
const FRESH_MS = 5000;

export default function AdminLive() {
  const me = useAdmin();
  const { id } = useParams();
  const navigate = useNavigate();
  const now = useNow(1000);

  const [session, setSession] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [scores, setScores] = useState({});
  const [notes, setNotes] = useState({});
  const [closing, setClosing] = useState('');
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [tab, setTab] = useState(null);
  const [fresh, setFresh] = useState({});
  const [confirm, setConfirm] = useState(null); // 'reveal' | 'hide'
  const [busy, setBusy] = useState(false);
  const offsetRef = useRef(0);
  const prevAnswers = useRef(null);
  const initialised = useRef(false);

  const serverNow = now + offsetRef.current;

  const accept = useCallback((s) => {
    offsetRef.current = new Date(s.server_now).getTime() - Date.now();
    // Mark answers that changed since the last poll so the practitioner sees live activity.
    if (prevAnswers.current) {
      const changed = {};
      for (const [qid, v] of Object.entries(s.answers || {})) {
        if (JSON.stringify(v) !== JSON.stringify(prevAnswers.current[qid])) changed[qid] = Date.now();
      }
      if (Object.keys(changed).length) setFresh((f) => ({ ...f, ...changed }));
    }
    prevAnswers.current = s.answers || {};
    if (!initialised.current) {
      initialised.current = true;
      setScores(s.scores || {});
      setNotes(s.notes || {});
      setClosing(s.closing_message || '');
      setTab((t) => t || s.worksheets[0]);
    }
    setSession(s);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api(`/api/sessions?id=${id}`);
      accept(data.session);
      setLoadError('');
    } catch (err) {
      if (err.status === 401) navigate('/admin/login', { replace: true });
      else setLoadError(err.message);
    }
  }, [id, accept, navigate]);

  useEffect(() => {
    if (me) load();
  }, [me, load]);
  usePolling(load, POLL_MS, Boolean(me));

  useEffect(() => {
    if (session) document.title = `${session.client_name} · Live | HOPE`;
  }, [session?.client_name]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- saving practitioner input (scores, notes, closing message) ----
  const save = useDebounced(async (payload) => {
    setSaveState('saving');
    try {
      await api(`/api/sessions?id=${id}`, { method: 'PATCH', body: payload });
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setActionError(err.message);
    }
  }, 600);

  const latest = useRef({ scores, notes, closing });
  latest.current = { scores, notes, closing };
  const queueSave = (patch) => {
    const next = { ...latest.current, ...patch };
    save.call({ scores: next.scores, notes: next.notes, closing_message: next.closing });
  };

  const setScore = (qid, value) => {
    const next = { ...scores };
    if (next[qid] === value) delete next[qid];
    else next[qid] = value;
    setScores(next);
    queueSave({ scores: next });
  };
  const setNote = (qid, text) => {
    const next = { ...notes, [qid]: text };
    setNotes(next);
    queueSave({ notes: next });
  };
  const setClosingMsg = (text) => {
    setClosing(text);
    queueSave({ closing: text });
  };

  const runAction = async (action, extra = {}) => {
    setBusy(true);
    setActionError('');
    try {
      await save.flush();
      const body = { action, ...extra };
      if (action === 'reveal') Object.assign(body, { scores, notes, closing_message: closing });
      const data = await api(`/api/sessions?id=${id}`, { method: 'PATCH', body });
      accept(data.session);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  // ---- derived ----
  const answers = session?.answers || {};
  const live = useMemo(
    () => (session ? computeResult(session.worksheets, answers, scores) : null),
    [session, answers, scores]
  );
  const focus = useMemo(() => (session ? focusAreas(session.worksheets, answers) : []), [session, answers]);

  if (!me || (!session && !loadError)) return <AdminShell me={me}><Spinner label="Opening live session…" /></AdminShell>;
  if (!session) {
    return (
      <AdminShell me={me}>
        <main className="shell page stack">
          <ErrorBox>{loadError}</ErrorBox>
          <Link to="/admin">← Back to sessions</Link>
        </main>
      </AdminShell>
    );
  }

  const phase = session.phase;
  const totalQs = session.worksheets.reduce((n, w) => n + WORKSHEET_BY_ID[w].questions.length, 0);
  const answeredQs = session.worksheets.reduce(
    (n, w) => n + WORKSHEET_BY_ID[w].questions.filter((q) => isAnswered(q, answers[q.id])).length,
    0
  );
  const typing = session.answers_updated_at && serverNow - new Date(session.answers_updated_at).getTime() < 6000;
  const online = session.client_last_seen_at && serverNow - new Date(session.client_last_seen_at).getTime() < 20000;

  const sDeadline = sessionDeadline(session);
  const sLeft = sDeadline ? sDeadline - serverNow : session.session_minutes * 60000;
  const cDeadline = clientDeadline(session);
  const cLeft = cDeadline ? cDeadline - serverNow : session.client_minutes * 60000;
  const ws = WORKSHEET_BY_ID[tab] || WORKSHEET_BY_ID[session.worksheets[0]];

  return (
    <AdminShell me={me}>
      <main className="shell page stack" style={{ gap: 18 }}>
        {/* ---------- header ---------- */}
        <div className="spread" style={{ alignItems: 'flex-end' }}>
          <div>
            <Link to="/admin" className="small row" style={{ gap: 4, marginBottom: 6 }}>
              <ArrowLeft size={14} /> All sessions
            </Link>
            <div className="row">
              <h1 className="title-xl">{session.client_name}</h1>
              <PhasePill phase={phase} />
            </div>
            <div className="row small muted" style={{ marginTop: 6 }}>
              <span className="row" style={{ gap: 6 }}>
                <span className={`dot ${online ? 'dot-live' : ''}`} />
                {online ? 'Client online' : `Client offline · last seen ${timeAgo(session.client_last_seen_at, serverNow)}`}
              </span>
              {typing && phase === 'active' && (
                <span className="chip">
                  <Keyboard size={12} /> typing…
                </span>
              )}
              {session.client_contact && <span>· {session.client_contact}</span>}
            </div>
          </div>
          <div className="row">
            <CopyButton text={session.link} label="Copy client link" />
            <a
              className="btn btn-whatsapp btn-sm"
              target="_blank"
              rel="noopener noreferrer"
              href={whatsappLink({ name: session.client_name, link: session.link, minutes: session.client_minutes, contact: session.client_contact })}
            >
              <MessageCircle size={14} /> WhatsApp
            </a>
          </div>
        </div>

        <ErrorBox>{actionError}</ErrorBox>

        {/* ---------- clocks ---------- */}
        <div className="clock-strip">
          <div className="card card-tight stack" style={{ gap: 8 }}>
            <span className="stat-label">Live session ({session.session_minutes} min)</span>
            <div className="spread">
              <span className={`timer timer-big ${sDeadline && sLeft <= 0 ? 'is-danger' : sDeadline && sLeft < 5 * 60000 ? 'is-warn' : ''}`}>
                {sDeadline && sLeft <= 0 ? `+${formatClock(-sLeft)}` : formatClock(sLeft)}
              </span>
              {sDeadline ? (
                <button className="btn btn-ghost btn-sm" onClick={() => runAction('stop_clock')} disabled={busy} title="Reset session clock">
                  <TimerReset size={15} />
                </button>
              ) : (
                <button className="btn btn-forest btn-sm" onClick={() => runAction('start_clock')} disabled={busy}>
                  <Play size={14} /> Start
                </button>
              )}
            </div>
            <span className="tiny muted">
              {sDeadline ? (sLeft <= 0 ? 'Session time is up — reveal the score when ready.' : `Ends ${formatTime(new Date(sDeadline).toISOString())}`) : 'Start when you begin the call.'}
            </span>
          </div>

          <div className="card card-tight stack" style={{ gap: 8 }}>
            <span className="stat-label">Client time ({session.client_minutes} min)</span>
            <div className="spread">
              <span className={`timer timer-big ${phase === 'active' && cLeft < 5 * 60000 ? 'is-warn' : ''}`}>
                {phase === 'pending' || phase === 'expired' ? formatClock(cLeft) : phase === 'active' ? formatClock(cLeft) : 'Done'}
              </span>
              {session.client_started_at && !session.revealed_at && (
                <button className="btn btn-secondary btn-sm" onClick={() => runAction('extend', { minutes: 5 })} disabled={busy} title="Give the client 5 more minutes">
                  <Plus size={14} /> 5 min
                </button>
              )}
            </div>
            <span className="tiny muted">
              {phase === 'pending' && 'Waiting for the client to press Begin.'}
              {phase === 'expired' && 'Link expired before the client began.'}
              {phase === 'active' && `Started ${formatTime(session.client_started_at)}`}
              {(phase === 'submitted' || phase === 'revealed') &&
                (session.client_submitted_at ? `Submitted ${formatTime(session.client_submitted_at)}` : 'Time ran out')}
            </span>
          </div>

          <div className="card card-tight stack" style={{ gap: 8 }}>
            <span className="stat-label">Answered</span>
            <span className="stat-value">
              {answeredQs} <span className="muted" style={{ fontSize: '1rem' }}>/ {totalQs}</span>
            </span>
            <div className="bar"><span style={{ width: `${totalQs ? (answeredQs / totalQs) * 100 : 0}%` }} /></div>
          </div>

          <div className="card card-tight stack" style={{ gap: 8 }}>
            <span className="stat-label">Live score (only you see this)</span>
            <span className="stat-value">{live.overall}%</span>
            <span className="tiny muted">
              {live.band.label}
              {live.pending > 0 && ` · ${live.pending} to score`}
            </span>
          </div>
        </div>

        <div className="live-grid">
          {/* ---------- answers & scoring ---------- */}
          <section className="stack" style={{ gap: 14 }}>
            <div className="tabs" role="tablist">
              {live.worksheets.map((w) => (
                <button
                  key={w.id}
                  role="tab"
                  aria-selected={tab === w.id}
                  className={`tab ${tab === w.id ? 'is-on' : ''}`}
                  onClick={() => setTab(w.id)}
                >
                  <WorksheetIcon name={WORKSHEET_BY_ID[w.id].icon} size={16} />
                  {w.title}
                  <span className="count">
                    {w.answered}/{w.total} · {w.percent}%
                  </span>
                </button>
              ))}
            </div>

            <div className="row small muted" style={{ justifyContent: 'space-between' }}>
              <span>{ws.tagline}</span>
              <span className="row" style={{ gap: 6 }}>
                {saveState === 'saving' && 'Saving…'}
                {saveState === 'saved' && (
                  <>
                    <Check size={14} /> Scores saved
                  </>
                )}
              </span>
            </div>

            {ws.id === 'selfcare' ? (
              <SelfCareEval ws={ws} answers={answers} scores={scores} setScore={setScore} fresh={fresh} now={now} />
            ) : (
              ws.questions.map((q, i) => (
                <EvalCard
                  key={q.id}
                  index={i}
                  q={q}
                  value={answers[q.id]}
                  manual={scores[q.id]}
                  setScore={setScore}
                  note={notes[q.id] || ''}
                  setNote={setNote}
                  isFresh={fresh[q.id] && now - fresh[q.id] < FRESH_MS}
                  ws={ws}
                />
              ))
            )}
          </section>

          {/* ---------- final score panel ---------- */}
          <aside className="sticky-side">
            <div className="card stack" style={{ gap: 14 }}>
              <div className="spread">
                <span className="eyebrow">Final score</span>
                {phase === 'revealed' && (
                  <span className="pill pill-revealed">
                    <Eye size={12} /> Client can see it
                  </span>
                )}
              </div>
              <ScoreRing value={live.overall} size={150} stroke={13} animate={false} label={live.band.label} />
              <div className="stack" style={{ gap: 10 }}>
                {live.worksheets.map((w) => (
                  <div key={w.id}>
                    <div className="spread small">
                      <span style={{ fontWeight: 700 }}>{w.title}</span>
                      <span className="muted">
                        {w.score}/{w.max} · <b style={{ color: 'var(--hope-deep)' }}>{w.percent}%</b>
                      </span>
                    </div>
                    <div className="bar"><span style={{ width: `${w.percent}%` }} /></div>
                  </div>
                ))}
              </div>
              {live.pending > 0 && (
                <div className="alert alert-warn small">
                  <CircleDashed size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    {live.pending} answer{live.pending > 1 ? 's' : ''} still need your score. Unscored answers count as 0.
                  </span>
                </div>
              )}

              <label className="field">
                <span className="label">Message to the client (shown with their score)</span>
                <textarea
                  className="textarea"
                  value={closing}
                  onChange={(e) => setClosingMsg(e.target.value)}
                  placeholder="e.g. Thank you for being so open today. Let’s focus on sleep and saying no at work before our next session."
                  maxLength={2000}
                />
              </label>

              {phase === 'revealed' ? (
                <div className="stack" style={{ gap: 8 }}>
                  <div className="alert alert-ok small">
                    <Trophy size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      Revealed at {formatTime(session.revealed_at)} — client sees <b>{session.result?.overall}%</b> ({session.result?.band?.label}).
                    </span>
                  </div>
                  <button className="btn btn-primary btn-block" onClick={() => runAction('reveal')} disabled={busy}>
                    <RotateCcw size={16} /> Update revealed score
                  </button>
                  <button className="btn btn-ghost btn-block" onClick={() => setConfirm('hide')} disabled={busy}>
                    <EyeOff size={16} /> Hide score from client
                  </button>
                </div>
              ) : (
                <button className="btn btn-primary btn-lg btn-block" onClick={() => setConfirm('reveal')} disabled={busy}>
                  <Send size={17} /> Reveal final score
                </button>
              )}
            </div>

            {focus.length > 0 && (
              <div className="card card-tight stack" style={{ gap: 8 }}>
                <span className="eyebrow">
                  <Flag size={12} /> Client wants to focus on
                </span>
                <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
                  {focus.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </main>

      {confirm === 'reveal' && (
        <Modal
          title={`Reveal the final score to ${session.client_name}?`}
          onClose={() => setConfirm(null)}
          actions={
            <>
              <button className="btn btn-secondary" onClick={() => setConfirm(null)}>Not yet</button>
              <button className="btn btn-primary" onClick={() => runAction('reveal')} disabled={busy}>
                <Send size={15} /> Reveal {live.overall}%
              </button>
            </>
          }
        >
          The client’s screen will show <b>{live.overall}% — {live.band.label}</b> with the breakdown by worksheet
          {closing.trim() ? ' and your message' : ''}. Their answers will be locked.
          {live.pending > 0 && (
            <>
              {' '}
              <b>{live.pending} answer{live.pending > 1 ? 's are' : ' is'} still unscored</b> and will count as 0.
            </>
          )}
        </Modal>
      )}
      {confirm === 'hide' && (
        <Modal
          title="Hide the score from the client?"
          onClose={() => setConfirm(null)}
          actions={
            <>
              <button className="btn btn-secondary" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => runAction('hide_result')} disabled={busy}>
                <EyeOff size={15} /> Hide score
              </button>
            </>
          }
        >
          The client’s screen goes back to “waiting for your practitioner”. You can reveal again at any time.
        </Modal>
      )}
    </AdminShell>
  );
}

// ---------------------------------------------------------------------------

function ScoreControl({ q, value, manual, setScore }) {
  if (!isScored(q)) return null;
  const auto = autoScore(q, value);
  const eff = effectiveScore(q, value, manual);
  const steps = Array.from({ length: q.max + 1 }, (_, i) => i);
  const labelFor = (n) => (q.max === 5 ? TEXT_SCALE[n]?.label : `${n} of ${q.max}`);
  return (
    <div className="score-row">
      <span className="tiny muted" style={{ marginRight: 4, fontWeight: 700 }}>Score</span>
      {steps.map((n) => {
        const isManual = typeof manual === 'number' && manual === n;
        const isAuto = typeof manual !== 'number' && auto === n;
        return (
          <button
            key={n}
            type="button"
            className={`score-btn ${isManual ? 'is-on' : ''} ${isAuto ? 'is-auto' : ''}`}
            onClick={() => setScore(q.id, n)}
            title={labelFor(n)}
            aria-pressed={isManual}
          >
            {n}
          </button>
        );
      })}
      <span className="tiny muted" style={{ marginLeft: 6 }}>
        {typeof manual === 'number'
          ? labelFor(manual)
          : auto != null
            ? 'from client’s answer'
            : eff === 0 && !isAnswered(q, value)
              ? 'no answer yet'
              : 'needs your score'}
      </span>
    </div>
  );
}

function AnswerView({ q, value, ws }) {
  if (!isAnswered(q, value)) return <div className="eval-answer is-empty">Waiting for the client’s answer…</div>;
  if (q.type === 'list3') {
    return (
      <div className="eval-answer">
        <ol>
          {value.filter((v) => String(v || '').trim()).map((v, i) => (
            <li key={i}>{v}</li>
          ))}
        </ol>
      </div>
    );
  }
  if (q.type === 'choice') {
    const opt = q.options.find((o) => o.key === value.c);
    return (
      <div className="eval-answer">
        <span className={`tag tag-${opt.key}`}>{ws.choiceLabels[opt.key]}</span>
        <div style={{ marginTop: 6 }}>{opt.text}</div>
        {value.t?.trim() && (
          <div className="small" style={{ marginTop: 8, color: 'var(--hope-ink-soft)' }}>
            <b>Example:</b> {value.t}
          </div>
        )}
      </div>
    );
  }
  return <div className="eval-answer">{value}</div>;
}

function EvalCard({ q, index, value, manual, setScore, note, setNote, isFresh, ws }) {
  const [showNote, setShowNote] = useState(Boolean(note));
  const scored = isScored(q);
  return (
    <div className={`eval ${isFresh ? 'is-fresh' : ''}`} style={!scored ? { background: '#fbf6fa' } : undefined}>
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 0 }}>
          <span className="q-num">{index + 1}</span>
          <strong style={{ color: 'var(--hope-plum-dark)' }}>{q.prompt}</strong>
        </div>
        {isFresh && <span className="chip">updated</span>}
      </div>
      <AnswerView q={q} value={value} ws={ws} />
      {scored ? (
        <div className="spread">
          <ScoreControl q={q} value={value} manual={manual} setScore={setScore} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNote((v) => !v)}>
            <StickyNote size={14} /> {note ? 'Note' : 'Add note'}
          </button>
        </div>
      ) : (
        <span className="tiny muted">Context for the questions below — not scored.</span>
      )}
      {showNote && scored && (
        <textarea
          className="textarea note-area"
          style={{ minHeight: 64 }}
          placeholder="Private note (only practitioners see this)"
          value={note}
          onChange={(e) => setNote(q.id, e.target.value)}
        />
      )}
    </div>
  );
}

function SelfCareEval({ ws, answers, scores, setScore, fresh, now }) {
  const sections = [];
  for (const q of ws.questions) {
    let sec = sections.find((s) => s.name === q.section);
    if (!sec) sections.push((sec = { name: q.section, qs: [] }));
    sec.qs.push(q);
  }
  return (
    <div className="stack" style={{ gap: 14 }}>
      {sections.map((sec) => {
        const got = sec.qs.reduce((a, q) => a + (effectiveScore(q, answers[q.id], scores[q.id]) || 0), 0);
        const max = sec.qs.reduce((a, q) => a + q.max, 0);
        return (
          <div className="eval" key={sec.name}>
            <div className="spread" style={{ marginBottom: 6 }}>
              <strong style={{ color: 'var(--hope-plum-dark)' }}>{sec.name}</strong>
              <span className="small muted">
                {got}/{max} · <b style={{ color: 'var(--hope-deep)' }}>{Math.round((got / max) * 100)}%</b>
              </span>
            </div>
            <table className="sc-table">
              <tbody>
                {sec.qs.map((q) => {
                  const v = answers[q.id];
                  const r = v?.r;
                  return (
                    <tr key={q.id} className={fresh[q.id] && now - fresh[q.id] < FRESH_MS ? 'is-fresh' : ''}>
                      <td>
                        {q.prompt}
                        {v?.f && (
                          <span className="chip" style={{ marginLeft: 6, background: '#fdf3ea', color: '#8c5411' }}>
                            <Flag size={11} /> focus
                          </span>
                        )}
                      </td>
                      <td className="nowrap" style={{ width: 130 }}>
                        {r ? (
                          <span title={ws.ratingLabels[r]}>
                            <span className="stars">{'★'.repeat(r)}<span style={{ color: '#ead9c0' }}>{'★'.repeat(3 - r)}</span></span>
                            <span className="tiny muted" style={{ display: 'block' }}>{ws.ratingLabels[r]}</span>
                          </span>
                        ) : (
                          <span className="tiny muted">not rated</span>
                        )}
                      </td>
                      <td className="nowrap" style={{ width: 170 }}>
                        <div className="score-row" style={{ gap: 4 }}>
                          {[0, 1, 2, 3].map((n) => {
                            const isManual = typeof scores[q.id] === 'number' && scores[q.id] === n;
                            const isAuto = typeof scores[q.id] !== 'number' && r === n;
                            return (
                              <button
                                key={n}
                                type="button"
                                className={`score-btn ${isManual ? 'is-on' : ''} ${isAuto ? 'is-auto' : ''}`}
                                style={{ minWidth: 32, height: 30 }}
                                onClick={() => setScore(q.id, n)}
                                aria-label={`Score ${n} for ${q.prompt}`}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
      <p className="tiny muted">
        Dashed score = taken from the client’s own rating. Click a different number to override it; click it again to go back.
      </p>
    </div>
  );
}
