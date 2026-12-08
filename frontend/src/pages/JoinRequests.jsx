import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';

export default function JoinRequests() {
  const { id } = useParams();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/teams/${id}`)
      .then((r) => setTeam(r.data.team))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load join requests.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAction = async (userId, action) => {
    setBusyUserId(userId);
    setError('');
    try {
      const { data } = await api.put(`/teams/${id}/requests/${userId}`, { action });
      setTeam(data.team);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not process join request.');
    } finally {
      setBusyUserId('');
    }
  };

  if (loading) return <p className="cap">Loading requests...</p>;
  if (!team) {
    return (
      <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>
        {error || 'Team not found.'}
      </div>
    );
  }

  const pending = (team.joinRequests || []).filter((r) => r.status === 'pending');

  return (
    <div className="animate-up">
      <Link to={`/teams/${id}`} className="cap">{team.name}</Link>
      <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', margin: '6px 0 8px' }}>Join requests</h1>
      <div style={{ fontSize: 15, color: 'var(--ink-soft)', marginBottom: 22 }}>
        {pending.length} pending · Members {team.members?.length || 0}
        {team.event?.maxTeamSize ? ` / ${team.event.maxTeamSize}` : ''}
      </div>

      {error && (
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error}
        </div>
      )}

      {pending.length === 0 ? (
        <div className="card">No pending join requests right now.</div>
      ) : (
        pending.map((req, idx) => {
          const initials = (req.user?.name || 'U').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
          const isBusy = busyUserId === req.user?._id;
          return (
            <div
              key={req._id}
              className="rw"
              style={{ borderTop: idx === 0 ? '2px solid var(--border)' : '1px solid var(--line)', padding: '20px 0' }}
            >
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <div className="ini">{initials}</div>
                <div>
                  <b>{req.user?.name}</b>
                  <div style={{ margin: '6px 0' }}>
                    {(req.user?.skills || []).map((s) => <span key={s} className="tag">{s}</span>)}
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--ink-soft)' }}>{req.message || 'Interested in joining this team.'}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" disabled={isBusy} onClick={() => handleAction(req.user._id, 'accepted')} className="btn btn-sm">Accept</button>
                <button type="button" disabled={isBusy} onClick={() => handleAction(req.user._id, 'rejected')} className="btn o btn-sm">Reject</button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
