import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';

export default function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { data } = await api.post(`/auth/reset/${token}`, { password });
      setMsg(data.message || 'Password reset successfully.');
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(err.response?.data?.message || 'Reset link is invalid or expired.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container animate-up" style={{ maxWidth: 520, paddingTop: 28 }}>
      <div className="cap">Account Recovery</div>
      <h1 style={{ fontSize: 48, margin: '8px 0 22px' }}>Reset password</h1>

      {error && (
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error}
        </div>
      )}
      {msg && (
        <div className="card" style={{ borderColor: 'var(--ink)', marginBottom: 16 }}>
          <p style={{ margin: '0 0 12px' }}>{msg}</p>
          <Link to="/login" className="btn btn-red btn-sm">Go to Login →</Link>
        </div>
      )}

      {!msg && (
        <form onSubmit={handleSubmit} className="card">
          <label className="cap" htmlFor="rp-pass">New password</label>
          <input
            id="rp-pass"
            type="password"
            required
            minLength={8}
            className="in"
            style={{ margin: '6px 0 16px' }}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <label className="cap" htmlFor="rp-conf">Confirm password</label>
          <input
            id="rp-conf"
            type="password"
            required
            minLength={8}
            className="in"
            style={{ margin: '6px 0 18px' }}
            placeholder="Repeat new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />

          <button type="submit" disabled={busy} className="btn red" style={{ width: '100%' }}>
            {busy ? 'Resetting...' : 'Reset password →'}
          </button>
        </form>
      )}
    </div>
  );
}
