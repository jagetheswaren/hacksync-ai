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
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = (targetPage = 1, append = false) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    params.set('page', String(targetPage));
    params.set('limit', '12');
    if (search.trim()) params.set('search', search.trim());

    api
      .get(`/events?${params.toString()}`)
      .then((r) => {
        const list = r.data.events || [];
        setEvents((prev) => (append ? [...prev, ...list] : list));
        setPage(r.data.pagination?.page || targetPage);
        setHasMore(Boolean(r.data.pagination?.hasMore));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load events.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadEvents(1, false);
  }, [search]);

  return (
    <div className="container animate-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <div>
          <div className="cap">All hackathons</div>
          <h1 style={{ fontSize: 'clamp(36px, 5vw, 60px)', margin: '6px 0 0' }}>Events</h1>
        </div>
        <input
          className="in"
          aria-label="Search events"
          style={{ width: 'min(260px, 100%)', minHeight: 42, margin: 0 }}
          placeholder="Search events..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{error}</div>}

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 48, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          {loading && events.length === 0 ? (
            <p className="cap">Loading events...</p>
          ) : events.length === 0 ? (
            <div className="card">No events found.</div>
          ) : (
            <>
              {events.map((ev, idx) => {
                const st = getStatus(ev);
                return (
                  <div
                    key={ev._id}
                    className="row"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px 20px',
                      padding: '22px 0',
                      borderTop: idx === 0 ? '2px solid var(--border)' : '1px solid var(--line)',
                    }}
                  >
                    <b style={{ fontSize: 20 }}>{String(idx + 1).padStart(2, '0')}</b>
                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                      <div style={{ fontSize: 'clamp(20px, 3vw, 28px)', fontWeight: 600, color: st.type === 'closed' ? 'var(--ink-soft)' : 'var(--ink)' }}>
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
              })}
              {hasMore && (
                <div style={{ marginTop: 20 }}>
                  <button type="button" disabled={loading} onClick={() => loadEvents(page + 1, true)} className="btn btn-outline btn-sm">
                    {loading ? 'Loading...' : 'Load more events'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <EventsTileGrid />
      </div>
    </div>
  );
}
