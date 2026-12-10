import { lazy, Suspense } from 'react';
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Showcase from './pages/Showcase';
import NotFound from './pages/NotFound';

import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Teams from './pages/Teams';
import CreateTeam from './pages/CreateTeam';
import TeamDetail from './pages/TeamDetail';
import JoinRequests from './pages/JoinRequests';
import TaskBoard from './pages/TaskBoard';
import TeamChat from './pages/TeamChat';
import Meetings from './pages/Meetings';
import SubmitProject from './pages/SubmitProject';

const TeamFiles = lazy(() => import('./pages/TeamFiles'));
const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'));
const LiveMeeting = lazy(() => import('./pages/LiveMeeting'));
const AiTools = lazy(() => import('./pages/AiTools'));
const JudgeDashboard = lazy(() => import('./pages/JudgeDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminEvents = lazy(() => import('./pages/AdminEvents'));
const PrivacyPolicy = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsOfService })));

const useHash =
  import.meta.env.VITE_HASH_ROUTER === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'));

const Router = useHash ? HashRouter : BrowserRouter;

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <Suspense fallback={<div className="container" style={{ paddingTop: 120 }}><p className="cap">Loading view...</p></div>}>
          <Routes>
            <Route element={<Layout />}>
              {/* Public */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route path="/verify-email/:token" element={<VerifyEmail />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/:id" element={<EventDetail />} />
              <Route path="/showcase" element={<Showcase />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />

              {/* Authenticated */}
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/teams" element={<Teams />} />
                <Route path="/teams/new" element={<CreateTeam />} />
                <Route path="/teams/:id" element={<TeamDetail />} />
                <Route path="/teams/:id/requests" element={<JoinRequests />} />
                <Route path="/teams/:id/board" element={<TaskBoard />} />
                <Route path="/teams/:id/chat" element={<TeamChat />} />
                <Route path="/teams/:id/files" element={<TeamFiles />} />
                <Route path="/teams/:id/workspace" element={<ProjectWorkspace />} />
                <Route path="/teams/:id/meetings" element={<Meetings />} />
                <Route path="/meetings/:meetingId" element={<LiveMeeting />} />
                <Route path="/teams/:id/submit" element={<SubmitProject />} />
                <Route path="/ai" element={<AiTools />} />
              </Route>

              {/* Judge */}
              <Route element={<RoleRoute roles={['judge', 'organizer']} />}>
                <Route path="/judge" element={<JudgeDashboard />} />
              </Route>

              {/* Organizer / Admin */}
              <Route element={<RoleRoute roles={['organizer']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/events" element={<AdminEvents />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          </Suspense>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
