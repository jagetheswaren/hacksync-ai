import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoginTileGrid } from '../components/BauhausTiles';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const formRef = useRef(null);

  // Capture redirect destination from location state or query param
  const rawNext = useLocation().state?.from?.pathname || new URLSearchParams(location.search).get('next') || null;

  // Validate redirect: internal path only, no protocol, no //, no backslash paths
  const redirectTo = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\') && !/^[a-z]+:/i.test(rawNext)
    ? rawNext
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { user, redirectTo: loginRedirect } = await login(email, password, redirectTo);
      const destination = loginRedirect || redirectTo;
      if (destination) {
        navigate(destination, { replace: true });
      } else if (user.role === 'organizer') {
        navigate('/admin');
      } else if (user.role === 'judge') {
        navigate('/judge');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
      // Focus first invalid field
      setTimeout(() => {
        const firstInvalid = formRef.current?.querySelector('[aria-invalid="true"]');
        firstInvalid?.focus();
      }, 0);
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

        <form ref={formRef} onSubmit={handleSubmit} style={{ paddingTop: 20 }} aria-busy={busy} noValidate>
          {error && (
            <div id="login-error" className="card" style={{ borderColor: 'var(--accent-fill)', color: 'var(--accent-fill)', marginBottom: 16, fontSize: 14 }} role="alert">
              {error}
            </div>
          )}

          <label className="cap" htmlFor="e">Email</label>
          <input
            ref={emailRef}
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
            aria-invalid={!!error}
            aria-describedby={error ? 'login-error' : undefined}
          />

          <label className="cap" htmlFor="p">Password</label>
          <input
            ref={passwordRef}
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
            aria-invalid={!!error}
            aria-describedby={error ? 'login-error' : undefined}
          />

          <button type="submit" disabled={busy} className="btn" style={{ width: '100%' }}>
            {busy ? 'Logging in...' : 'Log in →'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14, marginTop: 18, gap: 12, flexWrap: 'wrap' }}>
            <span>
              No account?{' '}
              <Link to="/register" style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
                Register
              </Link>
            </span>
            <Link to="/forgot-password" style={{ color: 'var(--ink-soft)', textDecoration: 'underline' }}>
              Forgot password?
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
