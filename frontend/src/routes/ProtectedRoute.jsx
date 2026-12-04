import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="container" style={{ padding: '64px 24px' }}>
        <p className="cap">Loading session...</p>
      </div>
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
