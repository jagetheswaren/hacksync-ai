import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { HeroTileGrid } from '../components/BauhausTiles';

export default function Home() {
  const [nextEvent, setNextEvent] = useState(null);

  useEffect(() => {
    api.get('/events').then((r) => setNextEvent(r.data.events?.[0] || null)).catch(() => {});
  }, []);

  return (
    <div className="container animate-up">
      <div style={{ display: 'flex', gap: 36, alignItems: 'flex-start', paddingTop: 24 }}>
        {/* Left 3 indicator dots matching Page 01 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 180 }} aria-hidden="true">
          <i style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--ink)', display: 'block' }} />
          <i style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--line)', display: 'block' }} />
          <i style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--line)', display: 'block' }} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: 'clamp(44px, 6.2vw, 78px)', lineHeight: 1.04, letterSpacing: '-2.5px', marginBottom: 42 }}>
            Find your team.
            <br />
            Build it. Ship it.
          </h1>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 36, flexWrap: 'wrap' }}>
            <HeroTileGrid />

            <div style={{ width: 250 }}>
              <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>01</div>
              <div style={{ fontSize: 28, lineHeight: 1.15, fontWeight: 500 }}>
                Open event
                <br />
                {nextEvent?.title || 'Smart Campus Hack'}
              </div>
              <Link
                to={nextEvent ? `/events/${nextEvent._id}` : '/events'}
                className="cap"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 14, color: 'var(--ink)' }}
              >
                See details <span style={{ color: 'var(--accent)' }}>↘</span>
              </Link>

              <div style={{ marginTop: 48, display: 'flex', justifyContent: 'flex-end' }}>
                <Link to="/register" aria-label="Get started">
                  <svg className="nudge-arrow" width="70" height="70" viewBox="0 0 70 70" aria-hidden="true">
                    <path d="M2 35H66M38 5L66 35L38 65" stroke="currentColor" strokeWidth="7" fill="none" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 36, marginTop: 48, fontSize: 13, color: 'var(--ink-soft)' }}>
            <Link to="/events">Events</Link>
            <Link to="/showcase">Showcase</Link>
            <Link to="/login">Login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
