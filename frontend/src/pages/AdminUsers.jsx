import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  useEffect(() => {
    api.get('/users').then((uRes) => setUsers(uRes.data.users || []));
  }, []);

  const deleteUser = async (id) => {
    await api.delete(`/users/${id}`);
    setUsers((prev) => prev.filter((u) => u._id !== id));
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
      <Link to="/admin" className="cap">Organizer</Link>
      <h1 style={{ fontSize: 52, margin: '6px 0 20px' }}>Users and teams</h1>

      <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          className="in"
          style={{ margin: 0, width: 380, maxWidth: '100%' }}
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {[
          { id: 'all', label: 'All' },
          { id: 'leader', label: 'Leaders' },
          { id: 'participant', label: 'Participants' },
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

      <div className="rw cap" style={{ borderTop: '2px solid var(--border)' }}>
        <span style={{ flex: 1 }}>Name</span>
        <span style={{ flex: 1.4 }}>Email</span>
        <span style={{ width: 120 }}>Role</span>
        <span>Action</span>
      </div>
      {visible.map((u) => (
        <div key={u._id} className="rw">
          <span style={{ flex: 1 }}>{u.name}</span>
          <span style={{ flex: 1.4 }}>{u.email}</span>
          <span style={{ width: 120 }}>{u.role}</span>
          {u.role !== 'organizer' ? (
            <button
              type="button"
              onClick={() => deleteUser(u._id)}
              className="lk"
              style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
            >
              Delete
            </button>
          ) : (
            <span className="cap">—</span>
          )}
        </div>
      ))}
    </div>
  );
}
