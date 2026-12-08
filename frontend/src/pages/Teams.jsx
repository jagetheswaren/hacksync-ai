import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

const SKILLS = ['All', 'React', 'Node.js', 'MongoDB', 'UI/UX', 'Python'];

function TeamGlyph({ idx }) {
  const mod = idx % 5;
  if (mod === 0) return <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#E0322D' }} />;
  if (mod === 1) return <div style={{ width: 36, height: 36, background: 'var(--ink)' }} />;
  if (mod === 2) return <div style={{ width: 36, height: 36, background: 'var(--ink)', clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />;
  if (mod === 3) return <div style={{ width: 36, height: 36, background: '#E0322D', borderRadius: '36px 0 0 0' }} />;
  return <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--ink)' }} />;
}

export default function Teams() {
  const [teams, setTeams] = useState([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadTeams = (targetPage = 1, append = false) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    params.set('page', String(targetPage));
    params.set('limit', '12');
    if (filter && filter !== 'All') params.set('skill', filter);
    if (search.trim()) params.set('search', search.trim());

    api
      .get(`/teams?${params.toString()}`)
      .then((r) => {
        const list = r.data.teams || [];
        setTeams((prev) => (append ? [...prev, ...list] : list));
        setPage(r.data.pagination?.page || targetPage);
        setHasMore(Boolean(r.data.pagination?.hasMore));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load teams.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTeams(1, false);
  }, [filter, search]);

  const requestJoin = async (teamId) => {
    setError('');
    setMsg('');
    try {
      await api.post(`/teams/${teamId}/join`, { message: 'Excited to collaborate with your team!' });
      setMsg('Join request sent!');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send request.');
    }
  };

  return (
    <div className="container animate-up">
      <div className="cap">Browse</div>
      <h1 style={{ fontSize: 'clamp(36px, 5vw, 60px)', margin: '6px 0 22px' }}>Teams</h1>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 28, alignItems: 'center' }}>
        <input
          className="in"
          aria-label="Search teams"
          style={{ width: 'min(260px, 100%)', minHeight: 40, margin: 0 }}
          placeholder="Search teams..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {SKILLS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className="tag"
            style={{
              padding: '8px 16px',
              cursor: 'pointer',
              background: filter === s ? 'var(--ink)' : 'transparent',
              color: filter === s ? 'var(--btn-text)' : 'var(--ink)',
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {error && <div className="card" style={{ marginBottom: 20, borderColor: 'var(--accent)', color: 'var(--accent)' }}>{error}</div>}
      {msg && <div className="card" style={{ marginBottom: 20, borderColor: 'var(--ink)' }}>{msg}</div>}

      {loading && teams.length === 0 ? (
        <p className="cap">Loading teams...</p>
      ) : (
        <>
          <div className="grid-3">
            {teams.map((t, idx) => (
              <div key={t._id} className="card card-hover" style={{ minHeight: 190, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <TeamGlyph idx={idx} />
                  <div style={{ fontSize: 22, fontWeight: 600, margin: '14px 0 8px' }}>
                    <Link to={`/teams/${t._id}`}>{t.name}</Link>
                  </div>
                  <div>
                    {(t.lookingForSkills || []).map((sk) => (
                      <span key={sk} className="tag">{sk}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                  <button
                    type="button"
                    onClick={() => requestJoin(t._id)}
                    className="lk"
                    style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                  >
                    Request to join →
                  </button>
                  <Link to={`/teams/${t._id}`} style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Open</Link>
                </div>
              </div>
            ))}

            <Link
              to="/teams/new"
              className="card card-hover"
              style={{
                minHeight: 190,
                borderStyle: 'dashed',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div style={{ fontSize: 22, fontWeight: 600 }}>Start your own team</div>
              <div className="lk" style={{ marginTop: 14 }}>Create team →</div>
            </Link>
          </div>

          {hasMore && (
            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <button type="button" disabled={loading} onClick={() => loadTeams(page + 1, true)} className="btn btn-outline">
                {loading ? 'Loading...' : 'Load more teams'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
