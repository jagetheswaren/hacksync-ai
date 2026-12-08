import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Meetings() {
  const { id } = useParams();
  const { user } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/meetings/team/${id}`)
      .then((r) => setMeetings(r.data.meetings || []))
      .catch((err) => setError(err.response?.data?.message || 'Could not load meetings.'))
      .finally(() => setLoading(false));
  }, [id]);

  const startMeeting = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/meetings', { team: id, title });
      setMeetings((prev) => [data.meeting, ...prev]);
      setTitle('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start meeting.');
    } finally {
      setBusy(false);
    }
  };

  const endMeeting = async (meetingId) => {
    setError('');
    try {
      const { data } = await api.put(`/meetings/${meetingId}/end`);
      setMeetings((prev) => prev.map((m) => (m._id === meetingId ? data.meeting : m)));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not end meeting.');
    }
  };

  const active = meetings.filter((m) => m.status !== 'ended');
  const ended = meetings.filter((m) => m.status === 'ended');

  return (
    <div className="container animate-up">
      <Link to={`/teams/${id}`} className="cap">← Back to Team</Link>
      <h1 style={{ fontSize: 42, margin: '8px 0 24px' }}>Team Meetings</h1>

      {error && (
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error}
        </div>
      )}

      <form onSubmit={startMeeting} className="card" style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        <input className="in" style={{ flex: 1, minWidth: 220 }} placeholder="Meeting title (e.g. Sprint Sync & PPT Dry Run)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button type="submit" disabled={busy} className="btn btn-red">{busy ? 'Starting...' : 'Start Live Meeting'}</button>
      </form>

      {loading ? (
        <p className="cap">Loading meetings...</p>
      ) : (
        <>
          <p className="cap" style={{ marginBottom: 10 }}>Active & Scheduled ({active.length})</p>
          {active.length === 0 ? (
            <div className="card" style={{ marginBottom: 24 }}>No active meetings right now. Start one above.</div>
          ) : (
            <div className="grid-2" style={{ marginBottom: 28 }}>
              {active.map((m) => {
                const canEnd = String(m.host?._id || m.host) === String(user?._id) || user?.role === 'organizer';
                return (
                  <div key={m._id} className="card card-hover">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="tag tag-red">{m.status}</span>
                      <span className="cap">Code: {m.meetingCode}</span>
                    </div>
                    <h3 style={{ marginBottom: 8 }}>{m.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 14 }}>
                      Host: {m.host?.name || 'Member'} · Active: {m.activeParticipants?.length || 0}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Link to={`/meetings/${m.meetingCode}`} className="btn btn-sm">Join Room →</Link>
                      {canEnd && (
                        <button type="button" onClick={() => endMeeting(m._id)} className="btn btn-outline btn-sm">
                          End Meeting
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {ended.length > 0 && (
            <>
              <p className="cap" style={{ marginBottom: 10 }}>Meeting History ({ended.length})</p>
              <div className="grid-2">
                {ended.map((m) => (
                  <div key={m._id} className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="tag">Ended</span>
                      <span className="cap">Code: {m.meetingCode}</span>
                    </div>
                    <h3 style={{ marginBottom: 6 }}>{m.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 10 }}>
                      Ended: {m.endedAt ? new Date(m.endedAt).toLocaleString() : new Date(m.updatedAt).toLocaleString()}
                    </p>
                    <Link to={`/meetings/${m.meetingCode}`} className="btn btn-outline btn-sm">View Notes →</Link>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
