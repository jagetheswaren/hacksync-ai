import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BauhausLogo } from './BauhausTiles';
import NotificationBell from './NotificationBell';
import StaggeredMenu from './StaggeredMenu';

export default function BauhausMenu({ primaryTeamId }) {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();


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
        aria-label={dark ? 'Light theme' : 'Dark theme'}
      >
        {dark ? 'Light' : 'Dark'}
      </button>

    </div>
  );

  return (
    <>
      <StaggeredMenu
        position="right"
        colors={['var(--accent-fill)', 'var(--ink)']}
        items={menuItems}
        socialItems={socialItems}
        displaySocials
        displayItemNumbering
        logoNode={<BauhausLogo size={18} label="HackSync" />}
        headerActions={headerActions}
        menuButtonColor="var(--ink)"
        openMenuButtonColor="var(--ink)"
        changeMenuColorOnOpen={false}
        accentColor="var(--accent-text)"
        closeOnClickAway
      />

    </>
  );
}
