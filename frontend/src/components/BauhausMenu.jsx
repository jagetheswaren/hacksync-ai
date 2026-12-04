import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BauhausLogo } from './BauhausTiles';

export default function BauhausMenu({ primaryTeamId }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();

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
        ...(primaryTeamId
          ? [
              { n: '04', label: 'Team chat', to: `${teamBase}/chat` },
              { n: '05', label: 'Team tasks', to: `${teamBase}/board` },
              { n: '06', label: 'Shared files', to: `${teamBase}/files` },
              { n: '07', label: 'Meetings', to: `${teamBase}/meetings` },
            ]
          : []),
        { n: primaryTeamId ? '08' : '04', label: 'Events', to: '/events' },
        { n: primaryTeamId ? '09' : '05', label: 'AI tools', to: '/ai' },
        { n: primaryTeamId ? '10' : '06', label: 'Profile', to: '/profile' },
        ...(user.role === 'organizer'
          ? [{ n: primaryTeamId ? '11' : '07', label: 'Admin', to: '/admin' }]
          : user.role === 'judge'
          ? [{ n: primaryTeamId ? '11' : '07', label: 'Judge', to: '/judge' }]
          : []),
      ]
    : [
        { n: '01', label: 'Home', to: '/' },
        { n: '02', label: 'Events', to: '/events' },
        { n: '03', label: 'Showcase', to: '/showcase' },
        { n: '04', label: 'Teams', to: '/teams' },
        { n: '05', label: 'AI tools', to: '/ai' },
        { n: '06', label: 'Login', to: '/login' },
        { n: '07', label: 'Register', to: '/register' },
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
              <Link to="/dashboard" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Dashboard</Link>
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
