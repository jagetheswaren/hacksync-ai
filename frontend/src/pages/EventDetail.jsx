import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/events/${id}`)
      .then((r) => {
        setEvent(r.data.event);
        setTeams(r.data.teams || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Event not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleRegister = async () => {
    try {
      const { data } = await api.post(`/events/${id}/register`);
      setEvent(data.event);
      setMsg('Registered for this hackathon!');
    } catch (err) {
      setMsg(err.response?.data?.message || 'Could not register.');
    }
  };

  if (loading) return <p className="cap">Loading event...</p>;
  if (!event) {
    return (
      <div className="animate-up">
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error || 'Event not found.'}
        </div>
        <Link to="/events" className="btn btn-outline btn-sm">← Back to Events</Link>
      </div>
    );
  }

  const now = new Date();
  const deadline = new Date(event.submissionDeadline);
  const isClosed = now > deadline;
  const daysLeft = Math.max(0, Math.ceil((deadline - now) / (1000 * 60 * 60 * 24)));
  const isRegistered = user && event.participants?.includes(user._id);

  return (
    <div className="animate-up">
      <div className="cap">Event · {isClosed ? 'Closed' : 'Open'}</div>
      <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', margin: '6px 0 22px' }}>{event.title}</h1>

      <div style={{ display: 'flex', gap: '20px 44px', marginBottom: 24, flexWrap: 'wrap' }}>
        <div>
          <div className="cap">Starts</div>
          <div style={{ fontSize: 22, marginTop: 4 }}>{new Date(event.startDate).toLocaleDateString()}</div>
        </div>
        <div>
          <div className="cap">Deadline</div>
          <div style={{ fontSize: 22, marginTop: 4 }}>{isClosed ? 'Closed' : `In ${daysLeft} days`}</div>
        </div>
        <div>
          <div className="cap">Teams</div>
          <div style={{ fontSize: 22, marginTop: 4 }}>{teams.length}</div>
        </div>
      </div>

      {msg && <div className="card" style={{ marginBottom: 20, borderColor: 'var(--accent)' }}>{msg}</div>}

      <div style={{ display: 'flex', gap: 36, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div className="cap" style={{ marginBottom: 8 }}>About</div>
          <div style={{ fontSize: 16, lineHeight: 1.6, color: 'var(--ink-soft)' }}>{event.description}</div>

          <div className="cap" style={{ margin: '24px 0 6px' }}>Rules</div>
          {(event.rules || []).map((r, i) => (
            <div key={i} className="rw">
              <b>{String(i + 1).padStart(2, '0')}</b>
              <span style={{ flex: 1, marginLeft: 16 }}>{r}</span>
            </div>
          ))}
        </div>

        <div style={{ width: 380, maxWidth: '100%' }}>
          <div className="card" style={{ padding: 22 }}>
            <div className="cap">Submission deadline</div>
            <div style={{ fontSize: 48, fontWeight: 600, margin: '8px 0 14px' }}>
              {isClosed ? 'Closed' : `${daysLeft} days`}
            </div>
            {user ? (
              <button
                type="button"
                onClick={handleRegister}
                disabled={isRegistered || isClosed}
                className="btn red"
                style={{ width: '100%' }}
              >
                {isRegistered ? 'Registered ✓' : isClosed ? 'Registration Closed' : 'Join with a team →'}
              </button>
            ) : (
              <Link to="/login" className="btn red" style={{ width: '100%' }}>
                Login to register →
              </Link>
            )}
          </div>

          <div className="cap" style={{ margin: '22px 0 4px' }}>Teams in this event</div>
          {teams.map((t) => (
            <div key={t._id} className="rw">
              <span>{t.name}</span>
              <Link to={`/teams/${t._id}`} className="lk">View</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
