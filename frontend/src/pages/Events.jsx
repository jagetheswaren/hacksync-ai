import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { EventsTileGrid } from '../components/BauhausTiles';

function getStatus(ev) {
  const now = new Date();
  const start = new Date(ev.startDate);
  const end = new Date(ev.submissionDeadline);
  if (now > end) return { label: 'Closed', type: 'closed' };
  if (now >= start) return { label: 'Open', type: 'open' };
  return { label: 'Upcoming', type: 'upcoming' };
}

export default function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/events').then((r) => setEvents(r.data.events || [])).finally(() => setLoading(false));
  }, []);

  return (
    <div className="container animate-up">
      <div className="cap">All hackathons</div>
      <h1 style={{ fontSize: 60, margin: '6px 0 34px' }}>Events</h1>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 48, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 320 }}>
          {loading ? (
            <p className="cap">Loading events...</p>
          ) : events.length === 0 ? (
            <div className="card">No events published yet.</div>
          ) : (
            events.map((ev, idx) => {
              const st = getStatus(ev);
              return (
                <div
                  key={ev._id}
                  className="row"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 24,
                    padding: '22px 0',
                    borderTop: idx === 0 ? '2px solid var(--border)' : '1px solid var(--line)',
                  }}
                >
                  <b style={{ fontSize: 20 }}>{String(idx + 1).padStart(2, '0')}</b>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 28, fontWeight: 600, color: st.type === 'closed' ? 'var(--ink-soft)' : 'var(--ink)' }}>
                      {ev.title}
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginTop: 4 }}>
                      {ev.theme} · Deadline {new Date(ev.submissionDeadline).toLocaleDateString()} · {ev.prizePool}
                    </div>
                  </div>
                  <span
                    className="tag"
                    style={
                      st.type === 'open'
                        ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' }
                        : st.type === 'closed'
                        ? { color: 'var(--ink-soft)', borderColor: 'var(--line)' }
                        : {}
                    }
                  >
                    {st.label}
                  </span>
                  <Link to={`/events/${ev._id}`} className="lk">
                    {st.type === 'closed' ? 'Results →' : 'View →'}
                  </Link>
                </div>
              );
            })
          )}
        </div>

        <EventsTileGrid />
      </div>
    </div>
  );
}
