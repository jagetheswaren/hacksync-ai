import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function VerifyEmail() {
  const { token } = useParams();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    api
      .post(`/auth/verify-email/${token}`)
      .then(async (r) => {
        if (!active) return;
        setStatus('success');
        setMessage(r.data.message || 'Email verified successfully.');
        await refreshUser();
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err.response?.data?.message || 'Verification link is invalid or expired.');
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="container animate-up" style={{ maxWidth: 540, paddingTop: 32 }}>
      <div className="cap">Email Verification</div>
      <h1 style={{ fontSize: 44, margin: '8px 0 20px' }}>Verify your email</h1>

      <div className="card" style={{ borderColor: status === 'error' ? 'var(--accent)' : 'var(--border)' }}>
        {status === 'verifying' ? (
          <p className="cap" style={{ margin: 0 }}>Verifying token...</p>
        ) : (
          <>
            <p style={{ margin: '0 0 16px', color: status === 'error' ? 'var(--accent)' : 'var(--ink)' }}>
              {message}
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link to="/dashboard" className="btn btn-red btn-sm">Go to Dashboard →</Link>
              <Link to="/login" className="btn btn-outline btn-sm">Login</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
