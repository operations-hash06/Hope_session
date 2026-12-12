import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowUpRight } from 'lucide-react';

export default function Home() {
  useEffect(() => {
    document.title = 'HOPE Sessions';
  }, []);

  return (
    <div className="center-screen">
      <div className="card fade-up" style={{ maxWidth: 520, textAlign: 'center' }}>
        <img src="/hope-logo.webp" alt="HOPE" width="64" height="64" style={{ borderRadius: 18, margin: '0 auto 16px' }} />
        <div className="eyebrow" style={{ marginBottom: 6 }}>HOPE Sessions</div>
        <h1 className="title-xl" style={{ marginBottom: 12 }}>Your private session space</h1>
        <p className="lead" style={{ marginBottom: 24 }}>
          This is where you meet your HOPE practitioner for a guided self-reflection session. Please open the personal
          link your practitioner sent you — it takes you straight to your session.
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <a className="btn btn-primary" href="https://www.mentalwellnes.com/">
            Visit HOPE <ArrowUpRight size={16} />
          </a>
          <Link className="btn btn-ghost" to="/admin/login">
            <Lock size={15} /> Practitioner sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
