import { lazy, Suspense } from 'react';
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const Events = lazy(() => import('./pages/Events'));
const EventDetail = lazy(() => import('./pages/EventDetail'));
const Showcase = lazy(() => import('./pages/Showcase'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Profile = lazy(() => import('./pages/Profile'));
const Teams = lazy(() => import('./pages/Teams'));
const CreateTeam = lazy(() => import('./pages/CreateTeam'));
const TeamDetail = lazy(() => import('./pages/TeamDetail'));
const JoinRequests = lazy(() => import('./pages/JoinRequests'));
const TaskBoard = lazy(() => import('./pages/TaskBoard'));
const TeamChat = lazy(() => import('./pages/TeamChat'));
const Meetings = lazy(() => import('./pages/Meetings'));
const SubmitProject = lazy(() => import('./pages/SubmitProject'));

const TeamFiles = lazy(() => import('./pages/TeamFiles'));
const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'));
const LiveMeeting = lazy(() => import('./pages/LiveMeeting'));
const AiTools = lazy(() => import('./pages/AiTools'));
const JudgeDashboard = lazy(() => import('./pages/JudgeDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminEvents = lazy(() => import('./pages/AdminEvents'));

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
