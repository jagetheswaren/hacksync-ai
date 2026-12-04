import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BauhausLogo } from './BauhausTiles';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const linkStyle = ({ isActive }) => ({
    fontSize: 14,
    fontWeight: isActive ? 600 : 400,
    color: isActive ? 'var(--accent)' : 'var(--ink-soft)',
    margin: '0 14px',
  });

  return (
    <header style={{ background: 'var(--bg)', position: 'sticky', top: 0, zIndex: 40 }}>
      <div
        className="container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 22,
          paddingBottom: 18,
          borderBottom: '1px solid var(--divider)',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <Link to="/">
          <BauhausLogo size={20} label="HackSync" />
        </Link>

        <nav style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
          {user ? (
            <>
              <NavLink to="/dashboard" style={linkStyle}>Dashboard</NavLink>
              <NavLink to="/teams" style={linkStyle}>Teams</NavLink>
              <NavLink to="/events" style={linkStyle}>Events</NavLink>
              <NavLink to="/ai" style={linkStyle}>AI Tools</NavLink>
              <NavLink to="/showcase" style={linkStyle}>Showcase</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/teams" style={linkStyle}>Teams</NavLink>
              <NavLink to="/events" style={linkStyle}>Events</NavLink>
              <NavLink to="/showcase" style={linkStyle}>Showcase</NavLink>
              <NavLink to="/ai" style={linkStyle}>AI Tools</NavLink>
            </>
          )}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {user ? (
            <>
              <NavLink to="/profile" style={linkStyle}>Profile</NavLink>
              {user.role === 'judge' && <NavLink to="/judge" style={linkStyle}>Judge</NavLink>}
              {user.role === 'organizer' && <NavLink to="/admin" style={linkStyle}>Admin</NavLink>}
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  background: 'none',
                  border: 0,
                  padding: 0,
                  font: '14px Inter, sans-serif',
                  color: 'var(--ink-soft)',
                  cursor: 'pointer',
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <NavLink to="/login" style={linkStyle}>Login</NavLink>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="btn btn-outline btn-sm"
            aria-label="Toggle dark mode"
          >
            {dark ? 'Light' : 'Dark'}
          </button>
        </div>
      </div>
    </header>
  );
}
