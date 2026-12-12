import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Clock, Lock, ArrowRight, ArrowLeft, CheckCircle2, Cloud, CloudOff, Loader2, Flag, Send, HeartHandshake, ShieldCheck, Sparkle
} from 'lucide-react';
import { api } from '../lib/api.js';
import { usePolling, useNow, useDebounced, formatClock } from '../lib/hooks.js';
import { Brand, WorksheetIcon, ErrorBox, Modal, ScoreRing, Spinner, Toast } from '../components/ui.jsx';
import { WORKSHEET_BY_ID, isAnswered } from '../../shared/worksheets.js';

const POLL_MS = 4000;

export default function ClientSession() {
  const { token } = useParams();
  const now = useNow(1000);
  const [view, setView] = useState(null);
  const [fatal, setFatal] = useState('');
  const [answers, setAnswers] = useState({});
  const [saveState, setSaveState] = useState('saved'); // saved | saving | offline
  const [step, setStep] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const offsetRef = useRef(0);
  const loadedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const warned = useRef({});
  const autoSubmitted = useRef(false);

  const accept = useCallback((v, { withAnswers = false } = {}) => {
    offsetRef.current = new Date(v.server_now).getTime() - Date.now();
    if (withAnswers) setAnswers(v.answers || {});
    setView(v);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const v = await api(`/api/client?token=${encodeURIComponent(token)}&ping=1`);
      const first = !loadedRef.current;
      loadedRef.current = true;
      accept(v, { withAnswers: first });
    } catch (err) {
      if (!loadedRef.current) setFatal(err.message);
    }
  }, [token, accept]);

  useEffect(() => {
    refresh();
    document.title = 'Your session | HOPE';
  }, [refresh]);
  usePolling(refresh, POLL_MS, Boolean(view) && view.phase !== 'expired');

  // ---- autosave ----
  const save = useDebounced(async () => {
    setSaveState('saving');
    try {
      const v = await api('/api/client', { method: 'POST', body: { token, action: 'save', answers: answersRef.current } });
      accept(v);
      setSaveState('saved');
    } catch (err) {
      if (err.status === 409 && err.data?.phase) {
        accept(err.data);
        setSaveState('saved');
      } else {
        setSaveState('offline');
        setTimeout(() => save.call(), 3000); // retry until the connection is back
      }
    }
  }, 800);

  const update = (qid, value) => {
    setAnswers((a) => ({ ...a, [qid]: value }));
    setSaveState('saving');
    save.call();
  };

  useEffect(() => {
    const onLeave = (e) => {
      if (save.pending()) {
        save.flush();
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [save]);

  const begin = async () => {
    setBusy(true);
    try {
      accept(await api('/api/client', { method: 'POST', body: { token, action: 'start' } }));
    } catch (err) {
      setToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = useCallback(
    async (auto = false) => {
      setBusy(true);
      setConfirmSubmit(false);
      try {
        await save.flush();
        const v = await api('/api/client', { method: 'POST', body: { token, action: 'submit', answers: answersRef.current } });
        accept(v);
        setSaveState('saved');
        if (auto) setToast('Time is up — your answers have been submitted.');
      } catch (err) {
        if (err.data?.phase) accept(err.data);
        else setToast(err.message);
      } finally {
        setBusy(false);
      }
    },
    [token, accept, save]
  );

  // ---- timer, warnings & auto-submit ----
  const serverNow = now + offsetRef.current;
  const deadline = view?.deadline ? new Date(view.deadline).getTime() : null;
  const left = deadline ? deadline - serverNow : (view?.client_minutes || 50) * 60000;
  const phase = view?.phase;

  useEffect(() => {
    if (phase !== 'active' || !deadline) return;
    if (left <= 10 * 60000 && left > 2 * 60000 && !warned.current.ten) {
      warned.current.ten = true;
      const mins = Math.ceil(left / 60000);
      setToast(`${mins} minute${mins === 1 ? '' : 's'} left. Your answers are saved as you go.`);
    }
    if (left <= 2 * 60000 && left > 0 && !warned.current.two) {
      warned.current.two = true;
      setToast('2 minutes left — take a moment to finish your current answer.');
    }
    if (left <= 0 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      submit(true);
    }
  }, [phase, deadline, left, submit]);

  useEffect(() => {
    // practitioner gave extra time: allow another auto-submit and fresh warnings
    if (phase === 'active' && left > 2 * 60000) {
      autoSubmitted.current = false;
      if (left > 10 * 60000) warned.current = {};
    }
  }, [phase, view?.deadline]); // eslint-disable-line react-hooks/exhaustive-deps

  const sheets = useMemo(() => (view?.worksheets || []).map((id) => WORKSHEET_BY_ID[id]).filter(Boolean), [view?.worksheets]);
  const totalQs = sheets.reduce((n, ws) => n + ws.questions.length, 0);
  const answeredQs = sheets.reduce((n, ws) => n + ws.questions.filter((q) => isAnswered(q, answers[q.id])).length, 0);

  const goStep = (i) => {
    save.flush();
    setStep(i);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (fatal) return <InvalidLink message={fatal} />;
  if (!view) return <Spinner label="Opening your session…" />;
  if (phase === 'expired') return <InvalidLink message="This link has expired. Please ask your HOPE practitioner to send you a new one." />;
  if (phase === 'pending') return <Welcome view={view} sheets={sheets} totalQs={totalQs} onBegin={begin} busy={busy} />;
  if (phase === 'revealed') return <Reveal view={view} />;
  if (phase === 'submitted') return <Waiting view={view} answeredQs={answeredQs} totalQs={totalQs} toast={toast} clearToast={() => setToast('')} />;

  // ---- active ----
  const onReview = step >= sheets.length;
  const ws = sheets[Math.min(step, sheets.length - 1)];
  const timerClass = left <= 2 * 60000 ? 'is-danger' : left <= 10 * 60000 ? 'is-warn' : '';

  return (
    <>
      <header className="topbar">
        <div className="shell shell-narrow client-bar-inner">
          <Brand to={`/s/${token}`} />
          <div className="row" style={{ gap: 10 }}>
            <SaveIndicator state={saveState} />
            <span className={`timer ${timerClass}`} aria-live="off" title="Time remaining">
              <Clock size={16} /> {formatClock(left)}
            </span>
          </div>
        </div>
        <div className="bar" style={{ borderRadius: 0, height: 4 }}>
          <span style={{ width: `${totalQs ? (answeredQs / totalQs) * 100 : 0}%` }} />
        </div>
      </header>

      <main className="shell shell-narrow page stack" style={{ gap: 18 }}>
        <nav className="tabs" aria-label="Worksheets">
          {sheets.map((s, i) => {
            const done = s.questions.filter((q) => isAnswered(q, answers[q.id])).length;
            return (
              <button key={s.id} className={`tab ${step === i ? 'is-on' : ''}`} onClick={() => goStep(i)}>
                <WorksheetIcon name={s.icon} size={15} />
                <span className="hide-sm">{s.title}</span>
                <span className="count">{done}/{s.questions.length}</span>
              </button>
            );
          })}
          <button className={`tab ${onReview ? 'is-on' : ''}`} onClick={() => goStep(sheets.length)}>
            <CheckCircle2 size={15} /> Review
          </button>
        </nav>

        {onReview ? (
          <ReviewStep sheets={sheets} answers={answers} goStep={goStep} onSubmit={() => setConfirmSubmit(true)} busy={busy} left={left} />
        ) : (
          <>
            <div className="card stack" style={{ gap: 6 }}>
              <div className="row">
                <span className="icon-soft"><WorksheetIcon name={ws.icon} /></span>
                <div>
                  <div className="eyebrow">Part {step + 1} of {sheets.length}</div>
                  <h1 className="title-lg">{ws.title}</h1>
                </div>
              </div>
              <p className="lead" style={{ marginTop: 6 }}>{ws.intro}</p>
            </div>

            <WorksheetForm ws={ws} answers={answers} update={update} />

            <div className="step-nav">
              <button className="btn btn-secondary" onClick={() => goStep(step - 1)} disabled={step === 0}>
                <ArrowLeft size={16} /> Back
              </button>
              <button className="btn btn-primary" onClick={() => goStep(step + 1)}>
                {step === sheets.length - 1 ? 'Review answers' : 'Next part'} <ArrowRight size={16} />
              </button>
            </div>
          </>
        )}
      </main>

      {confirmSubmit && (
        <Modal
          title="Submit your answers?"
          onClose={() => setConfirmSubmit(false)}
          actions={
            <>
              <button className="btn btn-secondary" onClick={() => setConfirmSubmit(false)}>Keep working</button>
              <button className="btn btn-primary" onClick={() => submit(false)} disabled={busy}>
                <Send size={15} /> Submit
              </button>
            </>
          }
        >
          You have answered {answeredQs} of {totalQs} questions. After submitting you won’t be able to change your answers.
          Your practitioner will then share your result with you.
        </Modal>
      )}
      <Toast message={toast} onDone={() => setToast('')} />
    </>
  );
}

// ---------------------------------------------------------------------------

function SaveIndicator({ state }) {
  if (state === 'saving') return <span className="save-state"><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> <span className="hide-sm">Saving…</span><style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style></span>;
  if (state === 'offline') return <span className="save-state" style={{ color: 'var(--err-text)' }}><CloudOff size={14} /> <span className="hide-sm">Offline — retrying</span></span>;
  return <span className="save-state"><Cloud size={14} /> <span className="hide-sm">Saved</span></span>;
}

function WorksheetForm({ ws, answers, update }) {
  if (ws.id === 'selfcare' || ws.questions[0]?.type === 'rating') return <RatingForm ws={ws} answers={answers} update={update} />;
  return (
    <div className="stack" style={{ gap: 14 }}>
      {ws.questions.map((q, i) => (
        <div className="q-card" key={q.id}>
          <div className="q-prompt row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 0 }}>
            <span className="q-num">{i + 1}</span>
            <span>{q.prompt}</span>
          </div>
          {q.type === 'list3' && <List3Input q={q} value={answers[q.id]} onChange={(v) => update(q.id, v)} />}
          {q.type === 'text' && (
            <textarea
              className="textarea"
              value={answers[q.id] || ''}
              onChange={(e) => update(q.id, e.target.value)}
              placeholder={q.placeholder || 'Write as much or as little as you like…'}
              maxLength={4000}
              aria-label={q.prompt}
            />
          )}
          {q.type === 'choice' && <ChoiceInput q={q} value={answers[q.id]} onChange={(v) => update(q.id, v)} />}
        </div>
      ))}
    </div>
  );
}

function List3Input({ q, value, onChange }) {
  const vals = Array.isArray(value) ? value : ['', '', ''];
  return (
    <div className="list3">
      {[0, 1, 2].map((i) => (
        <div className="list3-row" key={i}>
          <b>{i + 1}</b>
          <input
            className="input"
            value={vals[i] || ''}
            maxLength={400}
            aria-label={`${q.prompt} — ${i + 1}`}
            onChange={(e) => {
              const next = [0, 1, 2].map((j) => (j === i ? e.target.value : vals[j] || ''));
              onChange(next);
            }}
          />
        </div>
      ))}
    </div>
  );
}

function ChoiceInput({ q, value, onChange }) {
  const v = value || { c: null, t: '' };
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="choice-list" role="radiogroup" aria-label={q.prompt}>
        {q.options.map((o) => (
          <button
            type="button"
            key={o.key}
            role="radio"
            aria-checked={v.c === o.key}
            className={`choice ${v.c === o.key ? 'is-on' : ''}`}
            onClick={() => onChange({ ...v, c: o.key })}
          >
            <span className="radio" />
            <span>{o.text}</span>
          </button>
        ))}
      </div>
      <input
        className="input"
        value={v.t || ''}
        maxLength={1000}
        placeholder="A recent example (optional)"
        aria-label={`${q.prompt} — example`}
        onChange={(e) => onChange({ ...v, t: e.target.value })}
      />
    </div>
  );
}

function RatingForm({ ws, answers, update }) {
  let lastSection = null;
  return (
    <div className="card card-flat" style={{ padding: 8 }}>
      {ws.questions.map((q) => {
        const v = answers[q.id] || { r: null, f: false };
        const head = q.section !== lastSection ? q.section : null;
        lastSection = q.section;
        return (
          <React.Fragment key={q.id}>
            {head && <div className="section-head">{head}</div>}
            <div className="rate-row">
              <div>
                <div style={{ fontWeight: 600 }}>{q.prompt}</div>
                <button
                  type="button"
                  className={`flag-btn ${v.f ? 'is-on' : ''}`}
                  style={{ marginTop: 6 }}
                  aria-pressed={v.f}
                  onClick={() => update(q.id, { ...v, f: !v.f })}
                >
                  <Flag size={12} /> I’d like to focus on this
                </button>
              </div>
              <div className="rate-options" role="radiogroup" aria-label={q.prompt}>
                {[1, 2, 3].map((r) => (
                  <button
                    type="button"
                    key={r}
                    role="radio"
                    aria-checked={v.r === r}
                    className={`rate-btn ${v.r === r ? 'is-on' : ''}`}
                    onClick={() => update(q.id, { ...v, r })}
                  >
                    {ws.ratingLabels[r]}
                  </button>
                ))}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function ReviewStep({ sheets, answers, goStep, onSubmit, busy, left }) {
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card stack" style={{ gap: 6 }}>
        <div className="eyebrow">Almost done</div>
        <h1 className="title-lg">Review your answers</h1>
        <p className="lead">
          You still have <b>{formatClock(left)}</b>. You can go back to any part, or submit when you’re ready. If time runs out,
          your answers are submitted automatically.
        </p>
      </div>
      {sheets.map((ws, i) => {
        const missing = ws.questions.filter((q) => !isAnswered(q, answers[q.id]) && !q.optional);
        const done = ws.questions.length - ws.questions.filter((q) => !isAnswered(q, answers[q.id])).length;
        return (
          <div className="card card-tight spread" key={ws.id}>
            <div className="row">
              <span className="icon-soft"><WorksheetIcon name={ws.icon} /></span>
              <div>
                <strong style={{ color: 'var(--hope-plum-dark)' }}>{ws.title}</strong>
                <div className="small muted">
                  {done} of {ws.questions.length} answered
                  {missing.length > 0 && ` · ${missing.length} still empty`}
                </div>
              </div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => goStep(i)}>
              {missing.length ? 'Continue' : 'Edit'}
            </button>
          </div>
        );
      })}
      <button className="btn btn-primary btn-lg" onClick={onSubmit} disabled={busy}>
        <Send size={18} /> Submit my answers
      </button>
    </div>
  );
}

function Welcome({ view, sheets, totalQs, onBegin, busy }) {
  const first = String(view.client_name || '').split(' ')[0];
  return (
    <div className="center-screen">
      <div className="card fade-up" style={{ maxWidth: 620, width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <img src="/hope-logo.webp" alt="HOPE" width="60" height="60" style={{ borderRadius: 18, margin: '0 auto 14px' }} />
          <div className="eyebrow">Your HOPE session</div>
          <h1 className="title-xl" style={{ marginTop: 6 }}>Hello {first}, welcome</h1>
          <p className="lead" style={{ marginTop: 10 }}>
            Today you’ll work through {sheets.length === 1 ? 'a short reflection worksheet' : `${sheets.length} short reflection worksheets`} while
            your practitioner is with you. There are no right or wrong answers — just be honest with yourself.
          </p>
        </div>

        <div className="stack" style={{ gap: 10, marginBottom: 20 }}>
          {sheets.map((ws) => (
            <div key={ws.id} className="row" style={{ padding: '12px 14px', borderRadius: 14, background: '#fff7fc', border: '1px solid var(--hope-border)', flexWrap: 'nowrap' }}>
              <span className="icon-soft"><WorksheetIcon name={ws.icon} /></span>
              <div>
                <strong style={{ color: 'var(--hope-plum-dark)' }}>{ws.title}</strong>
                <div className="small muted">{ws.tagline} · {ws.questions.length} questions</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid-2" style={{ marginBottom: 22 }}>
          <div className="row small" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <Clock size={18} style={{ color: 'var(--hope-magenta)', flexShrink: 0 }} />
            <span>You’ll have <b>{view.client_minutes} minutes</b> once you press Begin ({totalQs} questions).</span>
          </div>
          <div className="row small" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <ShieldCheck size={18} style={{ color: 'var(--hope-magenta)', flexShrink: 0 }} />
            <span>Your answers save automatically and are seen only by your HOPE practitioner.</span>
          </div>
        </div>

        <button className="btn btn-primary btn-lg btn-block" onClick={onBegin} disabled={busy}>
          {busy ? 'Starting…' : 'Begin'} <ArrowRight size={18} />
        </button>
        <p className="tiny muted" style={{ textAlign: 'center', marginTop: 12 }}>
          Please begin only when your practitioner is ready — the timer starts straight away.
        </p>
      </div>
    </div>
  );
}

function Waiting({ view, answeredQs, totalQs, toast, clearToast }) {
  return (
    <div className="center-screen">
      <div className="card fade-up" style={{ maxWidth: 520, width: '100%', textAlign: 'center' }}>
        <div className="eyebrow">Answers submitted</div>
        <h1 className="title-lg" style={{ marginTop: 6 }}>Thank you, {String(view.client_name).split(' ')[0]}</h1>
        <div className="breathe" aria-hidden="true" />
        <p className="lead">
          Your practitioner is going through your {answeredQs} of {totalQs} answers with you. Your result will appear here as
          soon as they share it.
        </p>
        <p className="small muted" style={{ marginTop: 14 }}>
          While you wait: breathe in as the circle grows, and out as it softens.
        </p>
        <div className="row small muted" style={{ justifyContent: 'center', marginTop: 18 }}>
          <Lock size={14} /> Your answers are locked
        </div>
      </div>
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}

function Reveal({ view }) {
  const [stage, setStage] = useState('build'); // build → shown
  useEffect(() => {
    const t = setTimeout(() => setStage('shown'), 1600);
    return () => clearTimeout(t);
  }, [view.result?.overall]);

  const result = view.result || { overall: 0, band: { label: '', message: '' }, worksheets: [] };
  const first = String(view.client_name).split(' ')[0];

  if (stage === 'build') {
    return (
      <div className="center-screen">
        <div style={{ textAlign: 'center' }} className="fade-up">
          <div className="breathe" style={{ animationDuration: '1.6s' }} aria-hidden="true" />
          <p className="title-md" style={{ marginTop: 12 }}>Your practitioner is sharing your result…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <main className="shell shell-narrow stack" style={{ gap: 18 }}>
        <div className="card reveal-hero fade-up">
          <img src="/hope-logo.webp" alt="HOPE" width="48" height="48" style={{ borderRadius: 14, margin: '0 auto 10px' }} />
          <div className="eyebrow">Your session result</div>
          <h1 className="title-xl" style={{ marginTop: 6 }}>Well done, {first}</h1>
          <ScoreRing value={result.overall} label="Overall" />
          <div className="fade-up" style={{ animationDelay: '1.6s' }}>
            <span className="band-badge">
              <Sparkle size={16} /> {result.band.label}
            </span>
            <p className="lead" style={{ maxWidth: 480, margin: '14px auto 0' }}>{result.band.message}</p>
          </div>
        </div>

        <div className="card stack fade-up" style={{ gap: 14, animationDelay: '0.3s' }}>
          <h2 className="title-md">By worksheet</h2>
          {result.worksheets.map((w) => (
            <div key={w.id}>
              <div className="spread">
                <span className="row" style={{ gap: 8, fontWeight: 700 }}>
                  <span className="icon-soft" style={{ width: 32, height: 32, borderRadius: 10 }}>
                    <WorksheetIcon name={WORKSHEET_BY_ID[w.id]?.icon} size={16} />
                  </span>
                  {w.title}
                </span>
                <b style={{ color: 'var(--hope-deep)' }}>{w.percent}%</b>
              </div>
              <div className="bar" style={{ marginTop: 8 }}><span style={{ width: `${w.percent}%` }} /></div>
            </div>
          ))}
        </div>

        {view.closing_message?.trim() && (
          <div className="card stack fade-up" style={{ gap: 10, animationDelay: '0.5s' }}>
            <h2 className="title-md row" style={{ gap: 8 }}>
              <HeartHandshake size={20} style={{ color: 'var(--hope-forest)' }} /> A note from your practitioner
            </h2>
            <div className="message-box">{view.closing_message}</div>
          </div>
        )}

        {result.focus_areas?.length > 0 && (
          <div className="card stack fade-up" style={{ gap: 8, animationDelay: '0.6s' }}>
            <h2 className="title-md row" style={{ gap: 8 }}>
              <Flag size={18} style={{ color: 'var(--hope-gold)' }} /> Areas you chose to focus on
            </h2>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {result.focus_areas.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="small muted" style={{ textAlign: 'center' }}>
          This score reflects today’s reflection only. It is a starting point for your sessions, not a diagnosis.
        </p>
        <div style={{ textAlign: 'center' }}>
          <a className="btn btn-secondary" href="https://www.mentalwellnes.com/">Return to HOPE</a>
        </div>
      </main>
    </div>
  );
}

function InvalidLink({ message }) {
  return (
    <div className="center-screen">
      <div className="card fade-up" style={{ maxWidth: 480, textAlign: 'center' }}>
        <img src="/hope-logo.webp" alt="HOPE" width="56" height="56" style={{ borderRadius: 16, margin: '0 auto 14px' }} />
        <h1 className="title-lg" style={{ marginBottom: 10 }}>We couldn’t open this session</h1>
        <ErrorBox>{message}</ErrorBox>
        <a className="btn btn-secondary" style={{ marginTop: 18 }} href="https://www.mentalwellnes.com/">Visit HOPE</a>
      </div>
    </div>
  );
}
