import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RegisterTileRow } from '../components/BauhausTiles';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', skills: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const formRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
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
          <div className="cap">02 Register</div>
          <h1 style={{ fontSize: 'clamp(40px, 6vw, 68px)', lineHeight: 1.05, marginTop: 12 }}>
            Join a
            <br />
            hackathon.
          </h1>
          <div style={{ fontSize: 15, marginTop: 18, marginBottom: 40, maxWidth: 340, width: '100%', lineHeight: 1.5, color: 'var(--ink-soft)' }}>
            New accounts start as Participant. Create or join a team after you sign in.
          </div>
          <RegisterTileRow />
        </div>

        <form ref={formRef} onSubmit={handleSubmit} aria-busy={busy} noValidate>
          {error && (
            <div id="register-error" className="card" style={{ borderColor: 'var(--accent-fill)', color: 'var(--accent-fill)', marginBottom: 16, fontSize: 14 }} role="alert">
              {error}
            </div>
          )}

          <label className="cap" htmlFor="n">Name</label>
          <input
            ref={nameRef}
            id="n"
            name="name"
            autoComplete="name"
            className="in"
            required
            style={{ margin: '6px 0 16px' }}
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            aria-invalid={!!error}
            aria-describedby={error ? 'register-error' : undefined}
          />

          <label className="cap" htmlFor="e">Email</label>
          <input
            ref={emailRef}
            id="e"
            name="email"
            type="email"
            autoComplete="email"
            className="in"
            required
            style={{ margin: '6px 0 16px' }}
            placeholder="you@college.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            aria-invalid={!!error}
            aria-describedby={error ? 'register-error' : undefined}
          />

          <label className="cap" htmlFor="p">Password</label>
          <input
            ref={passwordRef}
            id="p"
            name="password"
            type="password"
            autoComplete="new-password"
            className="in"
            required
            minLength={8}
            style={{ margin: '6px 0 16px' }}
            placeholder="At least 8 characters"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            aria-invalid={!!error}
            aria-describedby={error ? 'register-error' : undefined}
          />

          <label className="cap" htmlFor="s">Skills</label>
          <input
            id="s"
            className="in"
            style={{ margin: '6px 0 22px' }}
            placeholder="React, Node.js, UI design"
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
            aria-invalid={!!error}
            aria-describedby={error ? 'register-error' : undefined}
          />

          <button type="submit" disabled={busy} className="btn red" style={{ width: '100%' }}>
            {busy ? 'Creating...' : 'Create account →'}
          </button>

          <div style={{ fontSize: 14, marginTop: 18 }}>
            Already registered?{' '}
            <Link to="/login" style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
              Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
