import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

const BAR_HEIGHTS = [60, 110, 80, 170, 130, 150];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/admin/stats').then((r) => {
      setStats(r.data.stats);
      setLogs(r.data.recentLogs || []);
    });
  }, []);

  return (
    <div className="animate-up">
      <div className="cap">Organizer</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, margin: '6px 0 24px' }}>
        <h1 style={{ fontSize: 52 }}>Admin dashboard</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/admin/users" className="btn o">Users & teams</Link>
          <Link to="/admin/events" className="btn red">Events & scoring</Link>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: 28 }}>
        <div className="card"><div className="cap">Users</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.users ?? '—'}</div></div>
        <div className="card"><div className="cap">Teams</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.teams ?? '—'}</div></div>
        <div className="card"><div className="cap">Submissions</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.submissions ?? '—'}</div></div>
        <div className="card"><div className="cap">AI calls</div><div style={{ fontSize: 44, fontWeight: 600 }}>{stats?.aiRequests ?? '—'}</div></div>
      </div>

      <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ width: 420, maxWidth: '100%' }}>
          <div className="cap" style={{ marginBottom: 12 }}>Platform activity</div>
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', height: 200, borderBottom: '2px solid var(--border)' }}>
            {BAR_HEIGHTS.map((h, i) => (
              <div
                key={i}
                className="bar2"
                style={{ width: 48, height: h, background: i % 2 === 0 ? 'var(--ink)' : '#E0322D' }}
              />
            ))}
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 280 }}>
          <div className="cap" style={{ marginBottom: 6 }}>Recent AI & activity logs</div>
          {logs.length === 0 ? (
            <div className="rw"><span>No recent activity logged yet.</span></div>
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
    </div>
  );
}
