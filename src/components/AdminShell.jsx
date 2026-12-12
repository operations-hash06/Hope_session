import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Database } from 'lucide-react';
import { api } from '../lib/api.js';
import { Brand, Spinner } from './ui.jsx';

/** Guards practitioner pages: redirects to login when the session cookie is missing or expired. */
export function useAdmin() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  useEffect(() => {
    api('/api/admin/me')
      .then(setMe)
      .catch(() => navigate('/admin/login', { replace: true }));
  }, [navigate]);
  return me;
}

export default function AdminShell({ me, children, wide = true }) {
  const navigate = useNavigate();
  if (!me) return <Spinner />;

  const logout = async () => {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => {});
    navigate('/admin/login', { replace: true });
  };

  return (
    <>
      <header className="topbar">
        <div className={`shell topbar-inner ${wide ? '' : 'shell-narrow'}`}>
          <Brand to="/admin" subtitle="Practitioner" />
          <div className="row">
            <span className="small muted hide-sm">
              Signed in as <b style={{ color: 'var(--hope-deep)' }}>{me.user.username}</b>
            </span>
            <button className="btn btn-ghost btn-sm" onClick={logout}>
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </header>
      {me.storage === 'local-file' && (
        <div className="shell" style={{ marginTop: 14 }}>
          <div className="alert alert-warn small">
            <Database size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Local development mode — sessions are saved to data/sessions.json on this computer, not to Supabase.</span>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
