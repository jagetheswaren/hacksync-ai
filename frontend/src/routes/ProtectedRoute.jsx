import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container" style={{ padding: '64px 24px' }}>
        <div className="sk" style={{ maxWidth: 300, margin: '0 auto', height: 20, borderRadius: 8 }} />
        <p className="cap" style={{ textAlign: 'center', marginTop: 16 }}>Loading session…</p>
      </div>
    );
  }

  if (!user) {
    // Preserve the attempted destination for post-login redirect
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
