import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/users'), api.get('/admin/teams')])
      .then(([uRes, tRes]) => {
        setUsers(uRes.data.users || []);
        setTeams(tRes.data.teams || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load admin users and teams.'));
  }, []);

  const changeRole = async (id, role) => {
    setError('');
    setMsg('');
    try {
      const { data } = await api.put(`/admin/users/${id}/role`, { role });
      setUsers((prev) => prev.map((u) => (u._id === id ? data.user : u)));
      setMsg(`Updated role for ${data.user.name} to ${role}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Role update failed.');
    }
  };

  const toggleSuspend = async (u) => {
    setError('');
    setMsg('');
    try {
      const { data } = await api.put(`/admin/users/${u._id}/suspend`, {
        suspended: !u.suspended,
        reason: u.suspended ? '' : 'Suspended by organizer',
      });
      setUsers((prev) => prev.map((x) => (x._id === u._id ? data.user : x)));
      setMsg(data.user.suspended ? `${data.user.name} suspended.` : `${data.user.name} restored.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update suspension status.');
    }
  };

  const confirmAndDelete = async () => {
    if (!confirmDelete) return;
    setError('');
    setMsg('');
    try {
      if (confirmDelete.kind === 'user') {
        await api.delete(`/users/${confirmDelete.id}`);
        setUsers((prev) => prev.filter((u) => u._id !== confirmDelete.id));
        setMsg('User deleted.');
      } else {
        await api.delete(`/teams/${confirmDelete.id}`);
        setTeams((prev) => prev.filter((t) => t._id !== confirmDelete.id));
        setMsg('Team deleted.');
      }
      setConfirmDelete(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed.');
      setConfirmDelete(null);
    }
  };

  const visible = users.filter((u) => {
    const matchQ =
      !search.trim() ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    return matchQ && matchRole;
  });

  return (
    <div className="animate-up">
      <Link to="/admin" className="cap">← Organizer</Link>
      <h1 style={{ fontSize: 52, margin: '6px 0 20px' }}>Users and teams</h1>

      {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{error}</div>}
      {msg && <div className="card" style={{ borderColor: 'var(--ink)', marginBottom: 16 }}>{msg}</div>}

      {confirmDelete && (
        <div role="dialog" aria-modal="true" className="card" style={{ borderColor: 'var(--accent)', marginBottom: 18 }}>
          <p className="cap" style={{ color: 'var(--accent)' }}>Confirm Deletion</p>
          <p style={{ margin: '8px 0 14px' }}>Delete {confirmDelete.kind} "{confirmDelete.label}"?</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" onClick={confirmAndDelete} className="btn btn-red btn-sm">Confirm Delete</button>
            <button type="button" onClick={() => setConfirmDelete(null)} className="btn btn-outline btn-sm">Cancel</button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          className="in"
          style={{ margin: 0, width: 340, maxWidth: '100%' }}
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {[
          { id: 'all', label: 'All' },
          { id: 'leader', label: 'Leaders' },
          { id: 'participant', label: 'Participants' },
          { id: 'judge', label: 'Judges' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setRoleFilter(f.id)}
            className="tag"
            style={{
              padding: '10px 16px',
              cursor: 'pointer',
              background: roleFilter === f.id ? 'var(--ink)' : 'transparent',
              color: roleFilter === f.id ? 'var(--btn-text)' : 'var(--ink)',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="cap" style={{ marginBottom: 6 }}>Users ({visible.length})</div>
      {/* Mobile stacked cards */}
      <div data-testid="users-cards" className="table-stack" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {visible.map((u) => (
          <div key={u._id} className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>{u.name}</strong>
              {u.suspended && <span className="tag tag-red">Suspended</span>}
            </div>
            <div style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 8 }}>{u.email}</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
              <span className="cap">Role:</span>
              <select
                aria-label={`Role for ${u.name}`}
                className="in"
                style={{ minHeight: 36, padding: '4px 8px', flex: 1, minWidth: 140 }}
                value={u.role}
                onChange={(e) => changeRole(u._id, e.target.value)}
              >
                <option value="participant">participant</option>
                <option value="leader">leader</option>
                <option value="judge">judge</option>
                <option value="organizer">organizer</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {u.role !== 'organizer' ? (
                <>
                  <button
                    type="button"
                    onClick={() => toggleSuspend(u)}
                    className="lk"
                    style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
                  >
                    {u.suspended ? 'Restore' : 'Suspend'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ kind: 'user', id: u._id, label: u.name })}
                    className="lk"
                    style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0, color: 'var(--accent)' }}
                  >
                    Delete
                  </button>
                </>
              ) : (
                <span className="cap">—</span>
              )}
            </div>
          </div>
        ))}
      </div>
      {/* Desktop table */}
      <div data-testid="users-table" className="table-responsive table-scroll">
        <div className="table-inner">
          <div className="rw cap" style={{ borderTop: '2px solid var(--border)' }}>
            <span style={{ flex: 1 }}>Name</span>
            <span style={{ flex: 1.3 }}>Email</span>
            <span style={{ width: 140 }}>Role</span>
            <span style={{ width: 170 }}>Actions</span>
          </div>
          {visible.map((u) => (
            <div key={u._id} className="rw">
              <span style={{ flex: 1 }}>
                {u.name} {u.suspended && <span className="tag tag-red">Suspended</span>}
              </span>
              <span style={{ flex: 1.3 }}>{u.email}</span>
              <div style={{ width: 140 }}>
                <select
                  aria-label={`Role for ${u.name}`}
                  className="in"
                  style={{ minHeight: 36, padding: '4px 8px' }}
                  value={u.role}
                  onChange={(e) => changeRole(u._id, e.target.value)}
                >
                  <option value="participant">participant</option>
                  <option value="leader">leader</option>
                  <option value="judge">judge</option>
                  <option value="organizer">organizer</option>
                </select>
              </div>
              <div style={{ width: 170, display: 'flex', gap: 10 }}>
                {u.role !== 'organizer' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleSuspend(u)}
                      className="lk"
                      style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
                    >
                      {u.suspended ? 'Restore' : 'Suspend'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: 'user', id: u._id, label: u.name })}
                      className="lk"
                      style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0, color: 'var(--accent)' }}
                    >
                      Delete
                    </button>
                  </>
                ) : (
                  <span className="cap">—</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="cap" style={{ margin: '32px 0 8px' }}>Teams ({teams.length})</div>
      <div className="table-scroll">
        <div className="table-inner">
          <div className="rw cap" style={{ borderTop: '2px solid var(--border)' }}>
            <span style={{ flex: 1 }}>Team</span>
            <span style={{ flex: 1 }}>Leader</span>
            <span style={{ width: 120 }}>Members</span>
            <span>Action</span>
          </div>
          {teams.map((t) => (
            <div key={t._id} className="rw">
              <Link to={`/teams/${t._id}`} style={{ flex: 1, fontWeight: 600 }}>{t.name}</Link>
              <span style={{ flex: 1 }}>{t.leader?.name || '—'}</span>
              <span style={{ width: 120 }}>{t.members?.length || 0}</span>
              <button
                type="button"
                onClick={() => setConfirmDelete({ kind: 'team', id: t._id, label: t.name })}
                className="lk"
                style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0, color: 'var(--accent)' }}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
