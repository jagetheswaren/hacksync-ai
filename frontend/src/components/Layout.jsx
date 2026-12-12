import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import BauhausMenu from './BauhausMenu';
import { getApiBaseUrl } from '../api/client';

export default function Layout() {
  const location = useLocation();
  const { user } = useAuth();
  const [primaryTeamId, setPrimaryTeamId] = useState(null);
  const [showBackendNotice, setShowBackendNotice] = useState(true);
  const [isBackendUnconfigured, setIsBackendUnconfigured] = useState(false);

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

  // A relative API URL indicates that no deployed backend URL was configured.
  useEffect(() => {
    const apiBase = getApiBaseUrl();
    const isRelative = apiBase.startsWith('/') && !apiBase.startsWith('//');
    setIsBackendUnconfigured(isRelative);
  }, []);

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', position: 'relative' }} data-testid="layout-root">
      {/* Skip link for keyboard users */}
      <a href="#main-content" className="skip-link" style={{
        position: 'absolute',
        top: '-100%',
        left: '16px',
        padding: '12px 16px',
        background: 'var(--ink)',
        color: 'var(--btn-text)',
        zIndex: 100,
        borderRadius: '0 0 8px 8px',
        fontWeight: 600,
        textDecoration: 'none',
        transition: 'top 0.2s'
      }}>
        Skip to main content
      </a>

      {/* Demo mode banner */}
      {isBackendUnconfigured && showBackendNotice && (
        <div style={{
          background: 'var(--ink)',
          color: 'var(--btn-text)',
          padding: '10px 16px',
          fontSize: 13,
          fontWeight: 600,
          textAlign: 'center',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}>
          <span>Backend is not configured — changes may not be saved.</span>
          <button
            type="button"
            onClick={() => setShowBackendNotice(false)}
            style={{
              background: 'transparent',
              border: '1px solid var(--btn-text)',
              color: 'var(--btn-text)',
              padding: '4px 10px',
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
            }}
            aria-label="Dismiss backend configuration notice"
          >
            Dismiss
          </button>
        </div>
      )}

      <BauhausMenu primaryTeamId={primaryTeamId} />

      <main id="main-content" className="site-main">
        <div className="page-frame" key={location.pathname}>
          <div className="container">
            <Outlet />
          </div>
        </div>
      </main>

      {/* Corner floating .deco shapes from HackSync AI Frontend Design (1).html */}
      <div className="deco" aria-hidden="true">
        <i style={{ background: 'var(--accent-fill)', borderRadius: '34px 0 0 0', animation: 'rot 10s linear infinite' }} />
        <i style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/10px 10px', animation: 'pop 3s ease-in-out infinite' }} />
        <i style={{ background: 'repeating-linear-gradient(90deg, var(--accent-fill) 0 3px, transparent 3px 7px)', borderRadius: '0 0 34px 34px', animation: 'rot 12s linear infinite' }} />
      </div>

    </div>
  );
}
