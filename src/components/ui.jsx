import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, HeartPulse, ShieldCheck, Brain, Loader2, AlertCircle, Check, Copy } from 'lucide-react';
import { PHASE_LABELS } from '../../shared/session-state.js';

const WS_ICONS = { sparkles: Sparkles, heart: HeartPulse, shield: ShieldCheck, brain: Brain };

export function WorksheetIcon({ name, size = 20 }) {
  const Icon = WS_ICONS[name] || Sparkles;
  return <Icon size={size} aria-hidden="true" />;
}

export function Brand({ to = '/', subtitle = 'Sessions' }) {
  return (
    <Link to={to} className="brand" aria-label="HOPE Sessions">
      <img src="/hope-logo.webp" alt="" width="38" height="38" />
      <span>
        HOPE
        <small>{subtitle}</small>
      </span>
    </Link>
  );
}

export function PhasePill({ phase }) {
  return <span className={`pill pill-${phase}`}>{PHASE_LABELS[phase] || phase}</span>;
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="center-screen">
      <div className="row muted" role="status">
        <Loader2 size={20} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
        <span>{label}</span>
        <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
      </div>
    </div>
  );
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return (
    <div className="alert alert-error" role="alert">
      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

export function Modal({ title, children, actions, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal fade-up" role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="title-md" style={{ marginBottom: 10 }}>{title}</h2>
        <div className="muted" style={{ marginBottom: 20 }}>{children}</div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>{actions}</div>
      </div>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy link', className = 'btn btn-secondary btn-sm' }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {done ? <Check size={15} /> : <Copy size={15} />}
      <span>{done ? 'Copied' : label}</span>
    </button>
  );
}

export function whatsappLink({ name, link, minutes, contact }) {
  const text =
    `Hi ${name}, here is your private link for your HOPE session:\n${link}\n\n` +
    `Please open it when we begin. Once you press Begin you will have ${minutes} minutes, and your answers save automatically.`;
  const digits = String(contact || '').replace(/\D/g, '');
  const base = digits.length >= 8 ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function Toast({ message, onDone, ms = 4500 }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [message, onDone, ms]);
  if (!message) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      {message}
    </div>
  );
}

export function ScoreRing({ value, size = 210, stroke = 16, animate = true, label = 'Overall' }) {
  const [shown, setShown] = useState(animate ? 0 : value);
  useEffect(() => {
    if (!animate) {
      setShown(value);
      return undefined;
    }
    let raf;
    const start = performance.now();
    const dur = 1800;
    const step = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, animate]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#700068" />
            <stop offset="100%" stopColor="#d408cc" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f3d9eb" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
        />
      </svg>
      <div className="ring-value" aria-label={`${label} ${value} percent`}>
        <b>{shown}%</b>
        <span>{label}</span>
      </div>
    </div>
  );
}
