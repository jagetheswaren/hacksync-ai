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
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwdBusy, setPwdBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [ghStatus, setGhStatus] = useState({ oauthConfigured: false, connected: false, githubUsername: '' });
  const [ghBusy, setGhBusy] = useState(false);

  useEffect(() => {
    api.get('/teams?mine=true').then((r) => setMyTeams(r.data.teams || [])).catch(() => {});
    api.get('/github/status').then((r) => setGhStatus(r.data)).catch(() => {});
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
    setError('');
    setMsg('');
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const { data } = await api.post('/users/avatar', fd);
      setUser(data.user);
      setMsg('Photo uploaded.');
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed.');
    }
  };

  const handleResendVerification = async () => {
    setVerifyBusy(true);
    setError('');
    setMsg('');
    try {
      const { data } = await api.post('/auth/resend-verification');
      setMsg(data.message || 'Verification email sent.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send verification email.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdBusy(true);
    setError('');
    setMsg('');
    try {
      const { data } = await api.put('/auth/password', pwdForm);
      setMsg(data.message || 'Password updated.');
      setPwdForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Password update failed.');
    } finally {
      setPwdBusy(false);
    }
  };

  const togglePref = async (key) => {
    setPrefsBusy(true);
    setError('');
    const current = user?.notificationPreferences?.[key] !== false;
    try {
      const { data } = await api.put('/auth/preferences', { [key]: !current });
      setUser(data.user);
      setMsg('Notification preferences updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update preferences.');
    } finally {
      setPrefsBusy(false);
    }
  };

  const connectGitHub = async () => {
    setGhBusy(true);
    setError('');
    setMsg('');
    try {
      const { data } = await api.get('/github/oauth/start');
      if (data.authUrl) window.location.href = data.authUrl;
    } catch (err) {
      setError(err.response?.data?.message || 'GitHub OAuth is not available.');
    } finally {
      setGhBusy(false);
    }
  };

  const disconnectGitHub = async () => {
    setGhBusy(true);
    setError('');
    setMsg('');
    try {
      await api.delete('/github/disconnect');
      setGhStatus((s) => ({ ...s, connected: false, githubUsername: '' }));
      setUser((u) => (u ? { ...u, githubUsername: '' } : u));
      setMsg('GitHub account disconnected.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not disconnect GitHub.');
    } finally {
      setGhBusy(false);
    }
  };

  return (
    <div className="animate-up">
      {/* Top Row: Title + 3 Spinning Circular Typography Rings (Page 12) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 28, marginBottom: 36 }}>
        <div>
          <div className="cap">Your account</div>
          <h1 style={{ fontSize: 'clamp(32px, 5vw, 52px)', margin: '6px 0 0' }}>Profile</h1>
          <div style={{ fontSize: 15, color: 'var(--ink-soft)', marginTop: 12, maxWidth: 280, lineHeight: 1.5 }}>
            Hover a ring to spin it faster.
          </div>
        </div>

        <div className="profile-rings" style={{ display: 'flex', gap: 'clamp(16px, 4vw, 40px)', flexWrap: 'wrap', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div className="cr" style={{ width: 'clamp(120px, 30vw, 190px)', height: 'clamp(120px, 30vw, 190px)' }}>
              <RingText text={profileRingText} />
              <div className="crc">
                <div
                  style={{
                    width: 'clamp(60px, 15vw, 84px)',
                    height: 'clamp(60px, 15vw, 84px)',
                    borderRadius: '50%',
                    background: 'var(--accent-fill)',
                    color: '#fff',
                    fontSize: 'clamp(18px, 4vw, 28px)',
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
            <div className="cr" style={{ width: 'clamp(120px, 30vw, 190px)', height: 'clamp(120px, 30vw, 190px)' }}>
              <RingText text={skillsRingText} reverse />
              <div className="crc">
                <div
                  style={{
                    width: 'clamp(50px, 12vw, 70px)',
                    height: 'clamp(50px, 12vw, 70px)',
                    background: 'var(--ink)',
                    color: 'var(--btn-text)',
                    fontSize: 'clamp(20px, 5vw, 34px)',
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
            <div className="cr" style={{ width: 'clamp(120px, 30vw, 190px)', height: 'clamp(120px, 30vw, 190px)' }}>
              <RingText text={rolesRingText} />
              <div className="crc">
                <div
                  style={{
                    width: 'clamp(60px, 15vw, 92px)',
                    height: 'clamp(50px, 12vw, 80px)',
                    background: 'var(--accent-fill)',
                    clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
                    color: '#fff',
                    fontSize: 'clamp(18px, 4vw, 26px)',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    paddingBottom: 'clamp(4px, 1vw, 8px)',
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

      {error && <div className="card" style={{ marginBottom: 20, borderColor: 'var(--accent)', color: 'var(--accent)' }}>{error}</div>}
      {msg && <div className="card" style={{ marginBottom: 20, borderColor: 'var(--ink)' }}>{msg}</div>}

      {/* Middle Row: Edit Form + Teams Card */}
      <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 40 }}>
        <form onSubmit={handleSave} style={{ flex: '1 1 280px', minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
              <label className="cap" htmlFor="n">Name</label>
              <input id="n" className="in" style={{ margin: '6px 0 16px' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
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
          <div className="cap">Teams & Verification</div>
          <div style={{ fontSize: 24, fontWeight: 600, margin: '8px 0 12px' }}>
            {myTeams[0]?.name || 'No team joined yet'}
          </div>
          <span className="tag">{user?.role}</span>
          <span className="tag">{user?.availability || 'Available'}</span>
          <span className={`tag ${user?.emailVerified ? '' : 'tag-red'}`}>
            {user?.emailVerified ? 'Email Verified ✓' : 'Email Unverified'}
          </span>
          {!user?.emailVerified && (
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                disabled={verifyBusy}
                onClick={handleResendVerification}
                className="btn btn-outline btn-sm"
              >
                {verifyBusy ? 'Sending...' : 'Resend Verification Email'}
              </button>
            </div>
          )}
          <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginTop: 14, lineHeight: 1.5 }}>
            Role changes to Team Leader when you create a team.
          </div>
        </div>
      </div>

      {/* Security & Email Preferences Row */}
      <div className="grid-2" style={{ marginBottom: 40 }}>
        <form onSubmit={handleChangePassword} className="card">
          <div className="cap" style={{ marginBottom: 12 }}>Change Password</div>
          <label className="cap" htmlFor="cur-pwd">Current Password</label>
          <input
            id="cur-pwd"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            className="in"
            style={{ margin: '6px 0 14px' }}
            value={pwdForm.currentPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
          />
          <label className="cap" htmlFor="new-pwd">New Password (8+ chars)</label>
          <input
            id="new-pwd"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="in"
            style={{ margin: '6px 0 16px' }}
            value={pwdForm.newPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
          />
          <button type="submit" disabled={pwdBusy} className="btn btn-sm">
            {pwdBusy ? 'Updating...' : 'Update Password →'}
          </button>
        </form>

        <div className="card">
          <div className="cap" style={{ marginBottom: 12 }}>Email Preferences</div>
          <p style={{ fontSize: 14, color: 'var(--ink-soft)', marginBottom: 16 }}>
            Control automated transactional emails via Resend.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
              <input
                type="checkbox"
                disabled={prefsBusy}
                checked={user?.notificationPreferences?.emailEnabled !== false}
                onChange={() => togglePref('emailEnabled')}
              />
              Team, event & submission email updates
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
              <input
                type="checkbox"
                disabled={prefsBusy}
                checked={user?.notificationPreferences?.deadlineReminders !== false}
                onChange={() => togglePref('deadlineReminders')}
              />
              24-hour event deadline reminders
            </label>
          </div>

          <div style={{ borderTop: '1px solid var(--divider)', marginTop: 16, paddingTop: 14 }}>
            <div className="cap" style={{ marginBottom: 8 }}>GitHub Account</div>
            {ghStatus.connected ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span className="tag">Connected: @{ghStatus.githubUsername}</span>
                <button type="button" disabled={ghBusy} onClick={disconnectGitHub} className="btn btn-outline btn-sm">
                  Disconnect
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" disabled={ghBusy} onClick={connectGitHub} className="btn btn-outline btn-sm">
                  {ghBusy ? 'Connecting...' : 'Connect GitHub OAuth →'}
                </button>
                {!ghStatus.oauthConfigured && (
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>OAuth keys not configured on server</span>
                )}
              </div>
            )}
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
