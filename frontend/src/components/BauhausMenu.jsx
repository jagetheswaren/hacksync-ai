import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import api, { getSavedBackendUrl, isStaticDemoMode, setSavedBackendUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BauhausLogo } from './BauhausTiles';

export default function BauhausMenu({ primaryTeamId }) {
  const [open, setOpen] = useState(false);
  const [showConn, setShowConn] = useState(false);
  const [apiInput, setApiInput] = useState(() => getSavedBackendUrl());
  const { user, logout, refreshUser } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const isGhPages = typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
  const demoMode = isStaticDemoMode();

  const saveBackend = async (e) => {
    e.preventDefault();
    setSavedBackendUrl(apiInput.trim());
    setShowConn(false);
    await refreshUser();
  };

  const teamBase = primaryTeamId ? `/teams/${primaryTeamId}` : '/teams';

  const close = () => setOpen(false);

  const handleLogout = async () => {
    close();
    await logout();
    navigate('/login');
  };

  const navItems = user
    ? [
        { n: '01', label: 'Home', to: '/' },
        { n: '02', label: 'Dashboard', to: '/dashboard' },
        { n: '03', label: 'Teams', to: '/teams' },
        { n: '04', label: 'Create team', to: '/teams/new' },
        ...(primaryTeamId
          ? [
              { n: '05', label: 'Team chat', to: `${teamBase}/chat` },
              { n: '06', label: 'Team tasks', to: `${teamBase}/board` },
              { n: '07', label: 'Shared files', to: `${teamBase}/files` },
              { n: '08', label: 'Workspace', to: `${teamBase}/workspace` },
              { n: '09', label: 'Meetings', to: `${teamBase}/meetings` },
              { n: '10', label: 'Submit project', to: `${teamBase}/submit` },
            ]
          : []),
        { n: primaryTeamId ? '11' : '05', label: 'Events', to: '/events' },
        { n: primaryTeamId ? '12' : '06', label: 'Showcase', to: '/showcase' },
        { n: primaryTeamId ? '13' : '07', label: 'AI tools', to: '/ai' },
        { n: primaryTeamId ? '14' : '08', label: 'Profile', to: '/profile' },
        ...(user.role === 'organizer'
          ? [{ n: primaryTeamId ? '15' : '09', label: 'Admin', to: '/admin' }]
          : user.role === 'judge'
          ? [{ n: primaryTeamId ? '15' : '09', label: 'Judge', to: '/judge' }]
          : []),
      ]
    : [
        { n: '01', label: 'Home', to: '/' },
        { n: '02', label: 'Events', to: '/events' },
        { n: '03', label: 'Showcase', to: '/showcase' },
        { n: '04', label: 'Teams', to: '/teams' },
        { n: '05', label: 'Login', to: '/login' },
        { n: '06', label: 'Register', to: '/register' },
      ];

  return (
    <div className={open ? 'drawer-open' : ''}>
      <header className="smw-header">
        <div className="container smw-bar">
          <Link to="/" onClick={close}>
            <BauhausLogo size={18} label="HackSync" />
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <Link to="/events" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Events</Link>
            <Link to="/showcase" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Showcase</Link>
            {user ? (
              <>
                <Link to="/dashboard" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Dashboard</Link>
                <Link to="/teams" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Teams</Link>
                <Link to="/ai" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>AI Tools</Link>
              </>
            ) : (
              <Link to="/login" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Login</Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-outline btn-sm"
              aria-label="Toggle theme"
            >
              {dark ? 'Light' : 'Dark'}
            </button>

            {isGhPages && (
              <button
                type="button"
                onClick={() => setShowConn((s) => !s)}
                className={`btn btn-sm ${demoMode ? 'btn-red' : ''}`}
              >
                {demoMode ? 'Demo · Connect API' : 'API Connected'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className={`smb-btn ${open ? 'open' : ''}`}
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              <span>{open ? 'Close' : 'Menu'}</span>
              <span className="ic" />
            </button>
          </div>
        </div>
      </header>

      {isGhPages && showConn && (
        <div style={{ borderBottom: '1px solid var(--divider)', background: 'var(--surface)', padding: '14px 0' }}>
          <form onSubmit={saveBackend} className="container" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="cap">Backend API URL:</span>
            <input
              className="in"
              style={{ flex: 1, minWidth: 240, minHeight: 38 }}
              placeholder="https://your-backend.onrender.com/api (leave blank for Demo Mode)"
              value={apiInput}
              onChange={(e) => setApiInput(e.target.value)}
            />
            <button type="submit" className="btn btn-red btn-sm">Connect</button>
            {getSavedBackendUrl() && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => { setApiInput(''); setSavedBackendUrl(''); setShowConn(false); refreshUser(); }}
              >
                Use Demo Mode
              </button>
            )}
          </form>
        </div>
      )}

      {/* Backdrop */}
      {open && (
        <div
          onClick={close}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.18)', zIndex: 60 }}
          aria-hidden="true"
        />
      )}

      {/* 3-Layer Bauhaus Split Curtain Drawer */}
      <div className="pl pl1" aria-hidden="true" />
      <div className="pl pl2" aria-hidden="true" />
      <nav className="smp" aria-label="Primary drawer navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/' || item.to === '/teams'}
            data-n={item.n}
            onClick={close}
            className={({ isActive }) => `smi ${isActive ? 'active' : ''}`}
          >
            {item.label}
          </NavLink>
        ))}

        <div className="sms">
          <Link to="/showcase" onClick={close}>Showcase</Link>
          <Link to="/events" onClick={close}>Events</Link>
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              style={{ background: 'none', border: 0, padding: 0, font: '600 14px Inter, sans-serif', color: 'var(--accent)', cursor: 'pointer' }}
            >
              Logout ({user.name.split(' ')[0]})
            </button>
          ) : (
            <Link to="/login" onClick={close}>Sign in</Link>
          )}
        </div>
      </nav>
    </div>
  );
}
