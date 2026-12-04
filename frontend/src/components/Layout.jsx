import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import BauhausMenu from './BauhausMenu';

export default function Layout() {
  const { user } = useAuth();
  const [primaryTeamId, setPrimaryTeamId] = useState(null);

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

      {/* Corner floating .deco shapes from HackSync AI Frontend Design (1).html */}
      <div className="deco" aria-hidden="true">
        <i style={{ background: '#E0322D', borderRadius: '34px 0 0 0', animation: 'rot 10s linear infinite' }} />
        <i style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/10px 10px', animation: 'pop 3s ease-in-out infinite' }} />
        <i style={{ background: 'repeating-linear-gradient(90deg, #E0322D 0 3px, transparent 3px 7px)', borderRadius: '0 0 34px 34px', animation: 'rot 12s linear infinite' }} />
      </div>
    </div>
  );
}
