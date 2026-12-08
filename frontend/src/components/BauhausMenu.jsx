import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getSavedBackendUrl, isStaticDemoMode, setSavedBackendUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BauhausLogo } from './BauhausTiles';
import NotificationBell from './NotificationBell';
import StaggeredMenu from './StaggeredMenu';

export default function BauhausMenu({ primaryTeamId }) {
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

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const menuItems = user
    ? [
        { label: 'Home', link: '/' },
        { label: 'Dashboard', link: '/dashboard' },
        { label: 'Teams', link: '/teams' },
        { label: 'Create Team', link: '/teams/new' },
        ...(primaryTeamId
          ? [
              { label: 'Team Chat', link: `${teamBase}/chat` },
              { label: 'Team Tasks', link: `${teamBase}/board` },
              { label: 'Shared Files', link: `${teamBase}/files` },
              { label: 'Workspace', link: `${teamBase}/workspace` },
              { label: 'Meetings', link: `${teamBase}/meetings` },
              { label: 'Submit Project', link: `${teamBase}/submit` },
            ]
          : []),
        { label: 'Events', link: '/events' },
        { label: 'Showcase', link: '/showcase' },
        { label: 'AI Tools', link: '/ai' },
        { label: 'Profile', link: '/profile' },
        ...(user.role === 'organizer'
          ? [{ label: 'Admin', link: '/admin' }]
          : user.role === 'judge'
          ? [{ label: 'Judge', link: '/judge' }]
          : []),
      ]
    : [
        { label: 'Home', link: '/' },
        { label: 'Events', link: '/events' },
        { label: 'Showcase', link: '/showcase' },
        { label: 'Login', link: '/login' },
        { label: 'Register', link: '/register' },
      ];

  const socialItems = [
    { label: 'Showcase', link: '/showcase' },
    { label: 'Events', link: '/events' },
    { label: 'GitHub', link: 'https://github.com/jagetheswaren/hacksync-ai', external: true },
    user
      ? { label: `Logout (${user.name.split(' ')[0]})`, onClick: handleLogout }
      : { label: 'Sign In', link: '/login' },
  ];

  const headerActions = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
      <Link to="/events" className="sm-quick-link" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Events</Link>
      <Link to="/showcase" className="sm-quick-link" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Showcase</Link>
      {user ? (
        <>
          <Link to="/dashboard" className="sm-quick-link" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Dashboard</Link>
          <Link to="/teams" className="sm-quick-link" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Teams</Link>
          <Link to="/ai" className="sm-quick-link" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>AI Tools</Link>
        </>
      ) : (
        <Link to="/login" className="sm-quick-link" style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Login</Link>
      )}

      <NotificationBell />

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
    </div>
  );

  return (
    <>
      <StaggeredMenu
        position="right"
        colors={['#E0322D', '#403E3F']}
        items={menuItems}
        socialItems={socialItems}
        displaySocials
        displayItemNumbering
        logoNode={<BauhausLogo size={18} label="HackSync" />}
        headerActions={headerActions}
        menuButtonColor="var(--ink)"
        openMenuButtonColor="var(--ink)"
        changeMenuColorOnOpen={false}
        accentColor="#C9261F"
        closeOnClickAway
      />

      {isGhPages && showConn && (
        <div
          style={{
            position: 'fixed',
            top: 76,
            left: 0,
            right: 0,
            zIndex: 45,
            borderBottom: '1px solid var(--divider)',
            background: 'var(--surface)',
            padding: '14px 0',
          }}
        >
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
                onClick={() => {
                  setApiInput('');
                  setSavedBackendUrl('');
                  setShowConn(false);
                  refreshUser();
                }}
              >
                Use Demo Mode
              </button>
            )}
          </form>
        </div>
      )}
    </>
  );
}
