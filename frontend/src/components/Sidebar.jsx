import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BauhausLogo, SidebarCornerTiles } from './BauhausTiles';

export default function Sidebar({ primaryTeamId }) {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const teamBase = primaryTeamId ? `/teams/${primaryTeamId}` : '/teams';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const cls = ({ isActive }) => `sl ${isActive ? 'on' : ''}`;

  return (
    <aside className="sidebar-nav">
      <div>
        <Link to="/" style={{ display: 'inline-block', marginBottom: 30 }}>
          <BauhausLogo size={18} label="HackSync" />
        </Link>

        <nav style={{ display: 'flex', flexDirection: 'column' }}>
          <NavLink to="/dashboard" className={cls}><i />Dashboard</NavLink>
          <NavLink to="/teams" end className={cls}><i />Teams</NavLink>
          {primaryTeamId && (
            <>
              <NavLink to={`${teamBase}/chat`} className={cls}><i />Team chat</NavLink>
              <NavLink to={`${teamBase}/board`} className={cls}><i />Team tasks</NavLink>
              <NavLink to={`${teamBase}/files`} className={cls}><i />Shared files</NavLink>
              <NavLink to={`${teamBase}/meetings`} className={cls}><i />Meetings</NavLink>
            </>
          )}
          <NavLink to="/events" className={cls}><i />Events</NavLink>
          <NavLink to="/ai" className={cls}><i />AI Tools</NavLink>
          <NavLink to="/profile" className={cls}><i />Profile</NavLink>
          {user?.role === 'judge' && <NavLink to="/judge" className={cls}><i />Judge</NavLink>}
          {user?.role === 'organizer' && <NavLink to="/admin" className={cls}><i />Admin</NavLink>}
        </nav>

        <div style={{ marginTop: 20, display: 'flex', gap: 8 }}>
          <button type="button" onClick={toggleTheme} className="btn btn-outline btn-sm">
            {dark ? 'Light' : 'Dark'}
          </button>
          {user && (
            <button type="button" onClick={handleLogout} className="btn btn-sm">
              Logout
            </button>
          )}
        </div>
      </div>

      <div style={{ marginTop: 28 }}>
        <SidebarCornerTiles />
      </div>
    </aside>
  );
}
