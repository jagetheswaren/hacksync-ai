import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [logs, setLogs] = useState([]);
  const [audits, setAudits] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/stats')
      .then((r) => {
        setStats(r.data.stats);
        setActivity(r.data.dailyActivity || []);
        setLogs(r.data.recentLogs || []);
        setAudits(r.data.recentAudits || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load admin stats.'));
  }, []);

  const maxCount = Math.max(1, ...activity.map((a) => a.count || 0));

  return (
    <div className="animate-up">
      <div className="cap">Organizer</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, margin: '6px 0 24px' }}>
        <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)' }}>Admin dashboard</h1>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/admin/users" className="btn o">Users & teams</Link>
          <Link to="/admin/events" className="btn red">Events & scoring</Link>
        </div>
      </div>

      {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{error}</div>}

      <div className="grid-4" style={{ marginBottom: 28 }}>
        <div className="card"><div className="cap">Users</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.users ?? '—'}</div></div>
        <div className="card"><div className="cap">Teams</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.teams ?? '—'}</div></div>
        <div className="card"><div className="cap">Submissions</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.submissions ?? '—'}</div></div>
        <div className="card">
          <div className="cap">AI & Email Logs</div>
          <div style={{ fontSize: 32, fontWeight: 600, marginTop: 8 }}>{stats?.aiRequests ?? '—'} AI</div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            Emails: {stats?.emailsSent ?? 0} sent · {stats?.emailsFailed ?? 0} failed
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 32 }}>
        <div style={{ width: 420, maxWidth: '100%' }}>
          <div className="cap" style={{ marginBottom: 12 }}>7-Day Platform Activity (DB)</div>
          <div style={{ display: 'flex', gap: 'clamp(6px, 2vw, 14px)', alignItems: 'flex-end', height: 200, borderBottom: '2px solid var(--border)' }}>
            {activity.map((day, i) => {
              const height = Math.max(12, Math.round(((day.count || 0) / maxCount) * 180));
              return (
                <div key={day.date} style={{ textAlign: 'center', flex: 1, minWidth: 0 }}>
                  <div
                    className="bar2"
                    title={`${day.date}: ${day.count} events`}
                    style={{ width: '100%', maxWidth: 42, margin: '0 auto', height, background: i % 2 === 0 ? 'var(--ink)' : '#E0322D' }}
                  />
                  <div className="cap" style={{ fontSize: 10, marginTop: 4 }}>{day.label}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div className="cap" style={{ marginBottom: 6 }}>Recent AI Logs</div>
          {logs.length === 0 ? (
            <div className="rw"><span>No recent AI activity logged yet.</span></div>
          ) : (
            logs.slice(0, 6).map((l) => (
              <div key={l._id} className="rw">
                <span><b>{l.user?.name || 'User'}</b> used {l.feature}</span>
                <span className="cap">{l.model}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <div className="cap" style={{ marginBottom: 8 }}>Admin Audit Trail</div>
        {audits.length === 0 ? (
          <div className="card">No administrative moderation actions recorded yet.</div>
        ) : (
          audits.slice(0, 8).map((a) => (
            <div key={a._id} className="rw">
              <span><b>{a.actor?.name || 'Admin'}</b> · {a.action}: {a.details}</span>
              <span className="cap">{new Date(a.createdAt).toLocaleString()}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
