import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function Dashboard() {
  const [myTeams, setMyTeams] = useState([]);
  const [openTeams, setOpenTeams] = useState([]);
  const [events, setEvents] = useState([]);
  const [openTasksCount, setOpenTasksCount] = useState(0);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    Promise.all([api.get('/teams?mine=true'), api.get('/teams'), api.get('/events')])
      .then(async ([mineRes, allRes, evRes]) => {
        const mine = mineRes.data.teams || [];
        setMyTeams(mine);
        setOpenTeams((allRes.data.teams || []).slice(0, 4));
        setEvents(evRes.data.events || []);

        if (mine[0]) {
          const tRes = await api.get(`/tasks?team=${mine[0]._id}`);
          const tasks = tRes.data.tasks || [];
          setOpenTasksCount(tasks.filter((t) => t.status !== 'done').length);
        }
      })
      .catch(() => {});
  }, []);

  const requestJoin = async (teamId) => {
    try {
      await api.post(`/teams/${teamId}/join`, { message: 'Excited to collaborate with your team!' });
      setMsg('Join request sent!');
    } catch (err) {
      setMsg(err.response?.data?.message || 'Could not send request.');
    }
  };

  const primaryTeam = myTeams[0];
  const pendingReqCount = primaryTeam
    ? (primaryTeam.joinRequests || []).filter((r) => r.status === 'pending').length
    : 0;
  const nextEv = events[0];
  const daysLeft = nextEv
    ? Math.max(0, Math.ceil((new Date(nextEv.submissionDeadline) - new Date()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className="container animate-up">
      <div className="cap">Workspace overview</div>
      <h1 style={{ fontSize: 60, margin: '6px 0 28px' }}>Dashboard</h1>

      {msg && <div className="card" style={{ marginBottom: 18, borderColor: 'var(--accent)' }}>{msg}</div>}

      <div className="grid-4" style={{ marginBottom: 36 }}>
        <Link to={primaryTeam ? `/teams/${primaryTeam._id}` : '/teams/new'} className="card card-hover" style={{ position: 'relative', minHeight: 130 }}>
          <div className="cap">My team</div>
          <div style={{ fontSize: 30, fontWeight: 600, marginTop: 18 }}>{primaryTeam ? primaryTeam.name : 'Create team'}</div>
          <div style={{ position: 'absolute', right: 14, top: 14, width: 22, height: 22, borderRadius: '50%', background: '#E0322D' }} />
        </Link>

        <Link to={primaryTeam ? `/teams/${primaryTeam._id}/board` : '/teams'} className="card card-hover" style={{ position: 'relative', minHeight: 130 }}>
          <div className="cap">Open tasks</div>
          <div style={{ fontSize: 52, fontWeight: 600, marginTop: 6 }}>{openTasksCount}</div>
          <div style={{ position: 'absolute', right: 14, top: 14, width: 22, height: 22, background: 'var(--ink)' }} />
        </Link>

        <Link to={primaryTeam ? `/teams/${primaryTeam._id}/requests` : '/teams'} className="card card-hover" style={{ position: 'relative', minHeight: 130 }}>
          <div className="cap">Join requests</div>
          <div style={{ fontSize: 52, fontWeight: 600, marginTop: 6 }}>{pendingReqCount}</div>
          <div style={{ position: 'absolute', right: 14, top: 14, width: 22, height: 22, background: 'var(--ink)', clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />
        </Link>

        <Link to={nextEv ? `/events/${nextEv._id}` : '/events'} className="card card-hover" style={{ position: 'relative', minHeight: 130 }}>
          <div className="cap">Deadline in</div>
          <div style={{ fontSize: 44, fontWeight: 600, marginTop: 10 }}>{daysLeft !== null ? `${daysLeft} days` : 'TBD'}</div>
          <div style={{ position: 'absolute', right: 14, top: 14, width: 22, height: 22, background: '#E0322D', borderRadius: '22px 0 0 0' }} />
        </Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.65fr 1fr', gap: 36, alignItems: 'start' }}>
        <div>
          <div className="cap" style={{ marginBottom: 10 }}>Teams looking for members</div>
          {openTeams.map((t, i) => (
            <div
              key={t._id}
              className="rw"
              style={{ borderTop: i === 0 ? '2px solid var(--border)' : '1px solid var(--line)', padding: '16px 0' }}
            >
              <div>
                <b>{String(i + 1).padStart(2, '0')}</b> &nbsp;
                <Link to={`/teams/${t._id}`} style={{ fontWeight: 600 }}>{t.name}</Link> &nbsp;
                {(t.lookingForSkills || []).slice(0, 3).map((s) => (
                  <span key={s} className="tag">{s}</span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => requestJoin(t._id)}
                className="lk"
                style={{ background: 'none', border: 0, cursor: 'pointer' }}
              >
                Request →
              </button>
            </div>
          ))}
        </div>

        <div className="card-dark" style={{ position: 'relative', minHeight: 260, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="cap" style={{ color: 'inherit', opacity: 0.75 }}>AI idea generator</div>
            <div style={{ fontSize: 26, lineHeight: 1.2, marginTop: 12, fontWeight: 500, maxWidth: 260 }}>
              Enter a theme and your skills.
            </div>
          </div>
          <div style={{ position: 'absolute', right: 24, top: 24, width: 56, height: 56, borderRadius: '50%', background: '#E0322D' }} />
          <div>
            <Link to="/ai" className="btn red">Generate ideas →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
