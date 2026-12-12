import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, User, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBox } from '../components/ui.jsx';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Practitioner sign in | HOPE Sessions';
    api('/api/admin/me')
      .then(() => navigate('/admin', { replace: true }))
      .catch(() => {});
  }, [navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/login', { method: 'POST', body: { username, password } });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center-screen">
      <form className="card fade-up" style={{ width: '100%', maxWidth: 440 }} onSubmit={submit}>
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <div className="icon-badge" style={{ width: 62, height: 62, borderRadius: 18, marginBottom: 14 }}>
            <Shield size={30} />
          </div>
          <div className="eyebrow">HOPE Sessions</div>
          <h1 className="title-lg" style={{ marginTop: 4 }}>Practitioner sign in</h1>
        </div>

        <div className="stack">
          <ErrorBox>{error}</ErrorBox>
          <label className="field">
            <span className="label">Username</span>
            <div style={{ position: 'relative' }}>
              <User size={17} className="muted" style={{ position: 'absolute', left: 13, top: 14 }} />
              <input
                className="input"
                style={{ paddingLeft: 40 }}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
          </label>
          <label className="field">
            <span className="label">Password</span>
            <div style={{ position: 'relative' }}>
              <Lock size={17} className="muted" style={{ position: 'absolute', left: 13, top: 14 }} />
              <input
                className="input"
                style={{ paddingLeft: 40, paddingRight: 44 }}
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                style={{ position: 'absolute', right: 6, top: 6, border: 0, background: 'none', padding: 8 }}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} />
          </button>
          <Link to="/" className="small" style={{ textAlign: 'center' }}>
            ← Back
          </Link>
        </div>
      </form>
    </div>
  );
}
