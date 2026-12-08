import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function TeamDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [joinMsg, setJoinMsg] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', description: '', lookingForSkills: '' });
  const [confirmModal, setConfirmModal] = useState(null);

  const syncTeamState = (t) => {
    setTeam(t);
    setEditForm({
      name: t?.name || '',
      description: t?.description || '',
      lookingForSkills: (t?.lookingForSkills || []).join(', '),
    });
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/teams/${id}`)
      .then((r) => {
        if (active) syncTeamState(r.data.team);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load team.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container">
        <p className="cap">Loading team...</p>
      </div>
    );
  }

  if (!team) {
    return (
      <div className="container animate-up">
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error || 'Team not found.'}
        </div>
        <Link to="/teams" className="btn btn-outline btn-sm">← Back to Teams</Link>
      </div>
    );
  }

  const isMember = team.members?.some((m) => String(m._id) === String(user?._id));
  const isLeader = String(team.leader?._id) === String(user?._id);
  const isOrganizer = user?.role === 'organizer';
  const canManage = isLeader || isOrganizer;
  const maxSize = team.event?.maxTeamSize;

  const handleJoinRequest = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const { data } = await api.post(`/teams/${id}/join`, { message: joinMsg });
      setMsg(data.message || 'Join request sent.');
      setJoinMsg('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send join request.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTeam = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const { data } = await api.put(`/teams/${id}`, editForm);
      syncTeamState(data.team);
      setMsg('Team settings saved.');
      setShowSettings(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update team.');
    } finally {
      setBusy(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmModal) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      if (confirmModal.type === 'leave') {
        await api.post(`/teams/${id}/leave`);
        await refreshUser();
        navigate('/teams');
        return;
      }
      if (confirmModal.type === 'delete') {
        await api.delete(`/teams/${id}`);
        await refreshUser();
        navigate('/teams');
        return;
      }
      if (confirmModal.type === 'remove') {
        const { data } = await api.delete(`/teams/${id}/members/${confirmModal.userId}`);
        syncTeamState(data.team);
        setMsg(`${confirmModal.userName} was removed from the team.`);
      }
      if (confirmModal.type === 'transfer') {
        const { data } = await api.post(`/teams/${id}/transfer`, { newLeaderId: confirmModal.userId });
        syncTeamState(data.team);
        await refreshUser();
        setMsg(`Leadership transferred to ${confirmModal.userName}.`);
      }
      setConfirmModal(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed.');
      setConfirmModal(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container animate-up">
      <p className="cap">
        {team.event?.title || 'Hackathon Team'}
        {maxSize ? ` · Max ${maxSize} members` : ''}
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, margin: '8px 0 24px' }}>
        <h1 style={{ fontSize: 42 }}>{team.name}</h1>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {(isMember || isOrganizer) && (
            <>
              <Link to={`/teams/${id}/board`} className="btn btn-red">Task Board</Link>
              <Link to={`/teams/${id}/chat`} className="btn btn-outline">Team Chat</Link>
              <Link to={`/teams/${id}/files`} className="btn btn-outline">Shared Files</Link>
              <Link to={`/teams/${id}/workspace`} className="btn btn-outline">Workspace</Link>
              <Link to={`/teams/${id}/meetings`} className="btn btn-outline">Meetings</Link>
            </>
          )}
          {canManage && <Link to={`/teams/${id}/requests`} className="btn btn-outline">Join Requests</Link>}
          {canManage && <Link to={`/teams/${id}/submit`} className="btn">Submit Project</Link>}
          {canManage && (
            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              className="btn btn-outline"
            >
              {showSettings ? 'Close Settings' : 'Team Settings'}
            </button>
          )}
          {isMember && !isLeader && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmModal({
                  type: 'leave',
                  title: 'Leave team',
                  body: `Are you sure you want to leave "${team.name}"?`,
                  confirmLabel: 'Leave Team',
                })
              }
              className="btn btn-outline"
            >
              Leave Team
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error}
        </div>
      )}
      {msg && (
        <div className="card" style={{ borderColor: 'var(--ink)', marginBottom: 16 }}>
          {msg}
        </div>
      )}

      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="card"
          style={{ borderColor: 'var(--accent)', marginBottom: 20, background: 'var(--surface)' }}
        >
          <p className="cap" style={{ color: 'var(--accent)' }}>Confirm Action</p>
          <h3 id="confirm-dialog-title" style={{ margin: '6px 0 8px' }}>{confirmModal.title}</h3>
          <p style={{ marginBottom: 16, color: 'var(--ink-soft)' }}>{confirmModal.body}</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              disabled={busy}
              onClick={executeConfirmedAction}
              className="btn btn-red btn-sm"
            >
              {busy ? 'Working...' : confirmModal.confirmLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmModal(null)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {canManage && showSettings && (
        <div className="card" style={{ marginBottom: 24 }}>
          <p className="cap" style={{ marginBottom: 12 }}>Team Settings</p>
          <form onSubmit={handleSaveTeam} style={{ marginBottom: 20 }}>
            <label className="cap" htmlFor="team-name">Team name</label>
            <input
              id="team-name"
              className="in"
              required
              style={{ margin: '6px 0 14px' }}
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />

            <label className="cap" htmlFor="team-desc">Description</label>
            <textarea
              id="team-desc"
              className="in"
              style={{ minHeight: 90, margin: '6px 0 14px' }}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />

            <label className="cap" htmlFor="team-skills">Skills needed (comma-separated)</label>
            <input
              id="team-skills"
              className="in"
              style={{ margin: '6px 0 16px' }}
              value={editForm.lookingForSkills}
              onChange={(e) => setEditForm({ ...editForm, lookingForSkills: e.target.value })}
            />

            <button type="submit" disabled={busy} className="btn">
              {busy ? 'Saving...' : 'Save Changes →'}
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--divider)', paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <p className="cap" style={{ color: 'var(--accent)' }}>Danger Zone</p>
              <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
                Deleting this team permanently removes all tasks, messages, files, meetings, and submissions.
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmModal({
                  type: 'delete',
                  title: 'Delete team permanently',
                  body: `Delete "${team.name}" and all of its tasks, chat messages, shared files, meetings, and submissions? This cannot be undone.`,
                  confirmLabel: 'Delete Team',
                })
              }
              className="btn btn-red btn-sm"
            >
              Delete Team
            </button>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <p className="cap" style={{ marginBottom: 10 }}>About</p>
          <p style={{ lineHeight: 1.6 }}>{team.description || 'No description provided.'}</p>
          <div style={{ marginTop: 16 }}>
            <p className="cap" style={{ marginBottom: 8 }}>Looking For</p>
            {(team.lookingForSkills || []).length > 0 ? (
              team.lookingForSkills.map((s) => <span key={s} className="tag">{s}</span>)
            ) : (
              <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No specific skills listed.</span>
            )}
          </div>

          {!isMember && !isOrganizer && (
            <form onSubmit={handleJoinRequest} style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--divider)' }}>
              <label className="cap" htmlFor="join-msg">Request to join</label>
              <input
                id="join-msg"
                className="in"
                style={{ margin: '6px 0 12px' }}
                placeholder="Introduce your skills or how you can contribute..."
                value={joinMsg}
                onChange={(e) => setJoinMsg(e.target.value)}
              />
              <button type="submit" disabled={busy} className="btn btn-red btn-sm">
                {busy ? 'Sending...' : 'Request to join →'}
              </button>
            </form>
          )}
        </div>

        <div className="card">
          <p className="cap" style={{ marginBottom: 12 }}>
            Members ({team.members?.length || 0}{maxSize ? ` / ${maxSize}` : ''})
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(team.members || []).map((m) => {
              const memberIsLeader = String(m._id) === String(team.leader?._id);
              return (
                <div
                  key={m._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    paddingBottom: 8,
                    borderBottom: '1px solid var(--divider)',
                  }}
                >
                  <div>
                    <strong>{m.name}</strong>{' '}
                    <span className="cap" style={{ fontSize: 11 }}>{m.role}</span>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {(m.skills || []).join(', ') || 'No skills listed'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {memberIsLeader ? (
                      <span className="tag tag-red">Leader</span>
                    ) : (
                      canManage && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setConfirmModal({
                                type: 'transfer',
                                userId: m._id,
                                userName: m.name,
                                title: 'Transfer leadership',
                                body: `Transfer team leadership of "${team.name}" to ${m.name}?`,
                                confirmLabel: 'Confirm Transfer',
                              })
                            }
                            className="btn btn-outline btn-sm"
                          >
                            Make Leader
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setConfirmModal({
                                type: 'remove',
                                userId: m._id,
                                userName: m.name,
                                title: 'Remove team member',
                                body: `Remove ${m.name} from "${team.name}"?`,
                                confirmLabel: 'Remove Member',
                              })
                            }
                            className="btn btn-outline btn-sm"
                          >
                            Remove
                          </button>
                        </>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
