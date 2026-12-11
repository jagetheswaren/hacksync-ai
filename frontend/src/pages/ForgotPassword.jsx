import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const emailRef = useRef(null);
  const formRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const { data } = await api.post('/auth/forgot', { email });
      setMsg(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not process request.');
      setTimeout(() => {
        const firstInvalid = formRef.current?.querySelector('[aria-invalid="true"]');
        firstInvalid?.focus();
      }, 0);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container animate-up" style={{ maxWidth: 520, paddingTop: 28 }}>
      <div className="cap">Account Recovery</div>
      <h1 style={{ fontSize: 48, margin: '8px 0 18px' }}>Forgot password</h1>
      <p style={{ color: 'var(--ink-soft)', marginBottom: 24, lineHeight: 1.5 }}>
        Enter your account email. If an account exists, we will send a single-use 30-minute reset link via Resend.
      </p>

      {error && (
        <div id="forgot-error" className="card" style={{ borderColor: 'var(--accent-fill)', color: 'var(--accent-fill)', marginBottom: 16 }} role="alert">
          {error}
        </div>
      )}
      {msg && (
        <div className="card" style={{ borderColor: 'var(--ink)', marginBottom: 16 }}>
          {msg}
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} className="card" noValidate>
        <label className="cap" htmlFor="fp-email">Email</label>
        <input
          ref={emailRef}
          id="fp-email"
          type="email"
          required
          className="in"
          style={{ margin: '6px 0 18px' }}
          placeholder="you@college.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? 'forgot-error' : undefined}
        />
        <button type="submit" disabled={busy} className="btn red" style={{ width: '100%' }}>
          {busy ? 'Sending...' : 'Send reset link →'}
        </button>
      </form>

      <div style={{ marginTop: 18, fontSize: 14 }}>
        <Link to="/login" style={{ color: 'var(--accent-text)', fontWeight: 600 }}>← Back to Login</Link>
      </div>
    </div>
  );
}
