import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import BauhausMenu from './BauhausMenu';

export default function Layout() {
  const { user } = useAuth();
  const [primaryTeamId, setPrimaryTeamId] = useState(null);
  const [cookieAck, setCookieAck] = useState(() => localStorage.getItem('hacksync_cookie_ack') === '1');

  useEffect(() => {
    if (!user) {
      setPrimaryTeamId(null);
      return;
    }
    api
      .get('/teams?mine=true')
      .then((r) => setPrimaryTeamId(r.data.teams?.[0]?._id || null))
      .catch(() => {});
  }, [user]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <BauhausMenu primaryTeamId={primaryTeamId} />

      <main style={{ flex: 1, padding: '104px 0 80px' }}>
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer style={{ borderTop: '1px solid var(--divider)', padding: '20px 0', fontSize: 13, color: 'var(--ink-soft)' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <span>HackSync AI · Real-time Hackathon Collaboration</span>
          <div style={{ display: 'flex', gap: 18 }}>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
          </div>
        </div>
      </footer>

      {!cookieAck && (
        <div
          role="region"
          aria-label="Cookie notice"
          style={{
            position: 'fixed',
            bottom: 16,
            left: 16,
            right: 16,
            maxWidth: 460,
            zIndex: 60,
            background: 'var(--surface)',
            border: '2px solid var(--border)',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
          }}
        >
          <span>
            We use essential <code>HttpOnly</code> session cookies only. See our <Link to="/privacy" className="lk">Privacy Policy</Link>.
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              localStorage.setItem('hacksync_cookie_ack', '1');
              setCookieAck(true);
            }}
          >
            Got it
          </button>
        </div>
      )}

      {/* Corner floating .deco shapes from HackSync AI Frontend Design (1).html */}
      <div className="deco" aria-hidden="true">
        <i style={{ background: '#E0322D', borderRadius: '34px 0 0 0', animation: 'rot 10s linear infinite' }} />
        <i style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/10px 10px', animation: 'pop 3s ease-in-out infinite' }} />
        <i style={{ background: 'repeating-linear-gradient(90deg, #E0322D 0 3px, transparent 3px 7px)', borderRadius: '0 0 34px 34px', animation: 'rot 12s linear infinite' }} />
      </div>
    </div>
  );
}
