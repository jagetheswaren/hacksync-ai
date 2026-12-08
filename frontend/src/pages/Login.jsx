import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isStaticDemoMode } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { LoginTileGrid } from '../components/BauhausTiles';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(email, password);
      if (u.role === 'organizer') navigate('/admin');
      else if (u.role === 'judge') navigate('/judge');
      else navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container animate-up" style={{ paddingTop: 28 }}>
      <div className="grid-auth">
        <div>
          <div className="cap">01 Login</div>
          <h1 style={{ fontSize: 'clamp(40px, 6vw, 68px)', lineHeight: 1.05, marginTop: 12, marginBottom: 44 }}>
            Welcome
            <br />
            back.
          </h1>
          <LoginTileGrid />
        </div>

        <form onSubmit={handleSubmit} style={{ paddingTop: 20 }}>
          {error && (
            <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16, fontSize: 14 }}>
              {error}
            </div>
          )}

          <label className="cap" htmlFor="e">Email</label>
          <input
            id="e"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="in"
            style={{ margin: '6px 0 18px' }}
            placeholder="you@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label className="cap" htmlFor="p">Password</label>
          <input
            id="p"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="in"
            style={{ margin: '6px 0 22px' }}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button type="submit" disabled={busy} className="btn" style={{ width: '100%' }}>
            {busy ? 'Logging in...' : 'Log in →'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14, marginTop: 18, gap: 12, flexWrap: 'wrap' }}>
            <span>
              No account?{' '}
              <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                Register
              </Link>
            </span>
            <Link to="/forgot-password" style={{ color: 'var(--ink-soft)', textDecoration: 'underline' }}>
              Forgot password?
            </Link>
          </div>

          {isStaticDemoMode() && (
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--divider)' }}>
              <div className="cap" style={{ marginBottom: 8 }}>Quick Demo Accounts (password123)</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {['leader@hacksync.ai', 'student@hacksync.ai', 'organizer@hacksync.ai', 'judge@hacksync.ai'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => { setEmail(em); setPassword('password123'); }}
                  >
                    {em.split('@')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
