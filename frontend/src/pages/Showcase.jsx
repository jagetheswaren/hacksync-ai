import { useEffect, useState } from 'react';
import api from '../api/client';

export default function Showcase() {
  const [submissions, setSubmissions] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventFilter, setEventFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([api.get('/submissions'), api.get('/events')])
      .then(([sRes, eRes]) => {
        setSubmissions(sRes.data.submissions || []);
        setEvents(eRes.data.events || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load showcase.'))
      .finally(() => setLoading(false));
  }, []);

  const visible = eventFilter
    ? submissions.filter((s) => String(s.event?._id || s.event) === eventFilter)
    : submissions;

  return (
    <div className="container animate-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <p className="cap">Live Leaderboard & Gallery</p>
          <h1 style={{ fontSize: 42, margin: '8px 0 0' }}>Project Showcase</h1>
        </div>
        <select
          aria-label="Filter showcase by event"
          className="in"
          style={{ width: 'min(260px, 100%)', margin: 0 }}
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
        >
          <option value="">All Events</option>
          {events.map((ev) => (
            <option key={ev._id} value={ev._id}>{ev.title}</option>
          ))}
        </select>
      </div>

      {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <p className="cap">Loading showcase...</p>
      ) : visible.length === 0 ? (
        <div className="card">No project submissions found for this filter.</div>
      ) : (
        <div className="grid-2">
          {visible.map((s, idx) => (
            <div key={s._id} className="card card-hover">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
                <span className="cap">
                  #{idx + 1} · {s.team?.name} · {s.event?.title}
                </span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {s.event?.resultsPublished && <span className="tag">Final Results</span>}
                  <span className={`tag ${s.score !== null ? 'tag-red' : ''}`}>
                    {s.score !== null ? `Score: ${s.score}/100` : 'Pending Review'}
                  </span>
                </div>
              </div>
              <h2 style={{ marginBottom: 8 }}>{s.title}</h2>
              <p style={{ fontSize: 14, color: 'var(--ink-muted)', lineHeight: 1.6, marginBottom: 12 }}>{s.description}</p>
              <div style={{ marginBottom: 12 }}>
                {(s.techStack || []).map((t) => <span key={t} className="tag">{t}</span>)}
                {(s.judgeScores || []).length > 0 && (
                  <span className="tag">{s.judgeScores.length} judge review(s)</span>
                )}
              </div>
              {s.images?.[0] && (
                <img src={s.images[0]} alt={s.title} style={{ width: '100%', height: 180, objectFit: 'cover', border: '1px solid var(--border)', marginBottom: 12 }} />
              )}
              <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
                <a href={s.githubUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>GitHub →</a>
                {s.demoUrl && <a href={s.demoUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>Live Demo →</a>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
