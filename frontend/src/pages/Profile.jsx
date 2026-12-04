import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const BADGES = [
  { id: 'circle', label: 'Circle badge' },
  { id: 'square', label: 'Square badge' },
  { id: 'triangle', label: 'Triangle badge' },
  { id: 'quarter', label: 'Quarter circle badge' },
  { id: 'half', label: 'Half circle badge' },
  { id: 'diamond', label: 'Diamond badge' },
];

function RingText({ text, reverse = false, small = false }) {
  const chars = Array.from(text.toUpperCase());
  const step = 360 / Math.max(chars.length, 1);
  return (
    <div className={`crr ${reverse ? 'rev' : ''}`} aria-hidden="true">
      {chars.map((ch, idx) => {
        const isSep = ch === '●' || ch === '■' || ch === '▲' || ch === '◆';
        return (
          <span
            key={idx}
            className={`crl ${isSep ? 's' : ''}`}
            style={{
              transform: `rotate(${(idx * step).toFixed(2)}deg)`,
              ...(small ? { fontSize: 8 } : {}),
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
}

function BadgeGlyph({ id }) {
  if (id === 'square') return <span style={{ width: 36, height: 36, background: 'var(--ink)', display: 'block' }} />;
  if (id === 'triangle') return <span style={{ width: 42, height: 38, background: 'var(--ink)', clipPath: 'polygon(50% 0,100% 100%,0 100%)', display: 'block' }} />;
  if (id === 'quarter') return <span style={{ width: 38, height: 38, background: '#E0322D', borderRadius: '38px 0 0 0', display: 'block' }} />;
  if (id === 'half') return <span style={{ width: 40, height: 20, background: 'var(--ink)', borderRadius: '40px 40px 0 0', display: 'block' }} />;
  if (id === 'diamond') return <span style={{ width: 42, height: 42, background: '#E0322D', clipPath: 'polygon(50% 0,100% 50%,50% 100%,0 50%)', display: 'block' }} />;
  return <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#E0322D', display: 'block' }} />;
}

export default function Profile() {
  const { user, setUser } = useAuth();
  const [myTeams, setMyTeams] = useState([]);
  const [badge, setBadge] = useState(() => localStorage.getItem('hacksync_badge') || 'circle');
  const [form, setForm] = useState({
    name: user?.name || '',
    bio: user?.bio || '',
    location: user?.location || '',
    availability: user?.availability || 'Available',
    skills: (user?.skills || []).join(', '),
  });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/teams?mine=true').then((r) => setMyTeams(r.data.teams || [])).catch(() => {});
  }, []);

  const selectBadge = (id) => {
    setBadge(id);
    localStorage.setItem('hacksync_badge', id);
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const skillsArr = (user?.skills || []).length ? user.skills : ['React', 'Node.js', 'MongoDB', 'AI'];
  const profileRingText = `${user?.name || 'User'} ● ${user?.role || 'Participant'} ■ HackSync ▲ `;
  const skillsRingText = `${skillsArr.join(' ● ')} ◆ `;
  const rolesRingText = 'Participant ● Team Leader ■ Organizer ▲ ';

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      const { data } = await api.put(`/users/${user._id}`, form);
      setUser(data.user);
      setMsg('Profile updated.');
    } catch (err) {
      setMsg(err.response?.data?.message || 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const { data } = await api.post('/users/avatar', fd);
      setUser(data.user);
      setMsg('Photo uploaded.');
    } catch (err) {
      setMsg(err.response?.data?.message || 'Upload failed.');
    }
  };

  return (
    <div className="animate-up">
      {/* Top Row: Title + 3 Spinning Circular Typography Rings (Page 12) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 28, marginBottom: 36 }}>
        <div>
          <div className="cap">Your account</div>
          <h1 style={{ fontSize: 52, margin: '6px 0 0' }}>Profile</h1>
          <div style={{ fontSize: 15, color: 'var(--ink-soft)', marginTop: 12, maxWidth: 280, lineHeight: 1.5 }}>
            Hover a ring to spin it faster.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'center' }}>
            <div className="cr">
              <RingText text={profileRingText} />
              <div className="crc">
                <div
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: '50%',
                    background: '#E0322D',
                    color: '#fff',
                    fontSize: 28,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {user?.photo ? (
                    <img src={user.photo} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    initials
                  )}
                </div>
              </div>
            </div>
            <div className="cap" style={{ marginTop: 8 }}>Profile</div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="cr">
              <RingText text={skillsRingText} reverse />
              <div className="crc">
                <div
                  style={{
                    width: 70,
                    height: 70,
                    background: 'var(--ink)',
                    color: 'var(--btn-text)',
                    fontSize: 34,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {skillsArr.length}
                </div>
              </div>
            </div>
            <div className="cap" style={{ marginTop: 8 }}>Skills</div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="cr">
              <RingText text={rolesRingText} />
              <div className="crc">
                <div
                  style={{
                    width: 92,
                    height: 80,
                    background: '#E0322D',
                    clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
                    color: '#fff',
                    fontSize: 26,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    paddingBottom: 8,
                  }}
                >
                  3
                </div>
              </div>
            </div>
            <div className="cap" style={{ marginTop: 8 }}>Roles</div>
          </div>
        </div>
      </div>

      {msg && <div className="card" style={{ marginBottom: 20, borderColor: 'var(--accent)' }}>{msg}</div>}

      {/* Middle Row: Edit Form + Teams Card */}
      <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 40 }}>
        <form onSubmit={handleSave} style={{ flex: 1, minWidth: 300 }}>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="cap" htmlFor="n">Name</label>
              <input id="n" className="in" style={{ margin: '6px 0 16px' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="cap" htmlFor="s">Skills</label>
              <input id="s" className="in" style={{ margin: '6px 0 16px' }} value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
            </div>
          </div>

          <label className="cap" htmlFor="b">Bio</label>
          <textarea id="b" className="in" style={{ minHeight: 90, margin: '6px 0 16px' }} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" disabled={busy} className="btn">
              {busy ? 'Saving...' : 'Save changes →'}
            </button>
            <label className="btn o" style={{ cursor: 'pointer' }}>
              Upload photo
              <input type="file" accept="image/*" hidden onChange={handleAvatar} />
            </label>
          </div>
        </form>

        <div className="card" style={{ width: 340, maxWidth: '100%', padding: 20 }}>
          <div className="cap">Teams</div>
          <div style={{ fontSize: 24, fontWeight: 600, margin: '8px 0 12px' }}>
            {myTeams[0]?.name || 'No team joined yet'}
          </div>
          <span className="tag">{user?.role}</span>
          <span className="tag">{user?.availability || 'Available'}</span>
          <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginTop: 14, lineHeight: 1.5 }}>
            Role changes to Team Leader when you create a team.
          </div>
        </div>
      </div>

      {/* Bottom Row: 6 Badge Shapes Selector (Page 12) */}
      <div>
        <div className="cap" style={{ marginBottom: 14 }}>Badge shape</div>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
          {BADGES.map((b, i) => {
            const active = badge === b.id;
            return (
              <button
                key={b.id}
                type="button"
                className="cs"
                aria-label={b.label}
                aria-pressed={active}
                onClick={() => selectBadge(b.id)}
                style={active ? { outline: '2px solid var(--border)', outlineOffset: 4, borderRadius: '50%' } : {}}
              >
                <RingText text="HackSync ● AI ● " reverse={i % 2 === 1} small />
                <span className="crc">
                  <BadgeGlyph id={b.id} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
