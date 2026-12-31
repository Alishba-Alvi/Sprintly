import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import DashboardPage from './pages/Overview';
import MembersPage from './pages/MembersPage';
import IssuesPage from './pages/IssuesPage';
import CreateIssuePage from './pages/CreateIssuePage';
import BoardPage from './pages/BoardPage';
import BacklogPage from './pages/BacklogPage';
import IssueDetailPage from './pages/IssueDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';
import ProtectedRoute from './components/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { api } from './app/api';
import { setCredentials, logout } from './features/auth/authSlice';
import type { AppDispatch } from './app/store';



// The page the issue was opened from stays behind the panel.
function IssueScreen() {
  const from = (useLocation().state as { from?: string } | null)?.from;
  const { issueId } = useParams();
  // The issue list uses this for both its routes, so opening an issue keeps its filters.
  const list = !issueId || from === 'issues';
  return <>{list ? <IssuesPage /> : from === 'backlog' ? <BacklogPage /> : <BoardPage />}{issueId && <IssueDetailPage />}</>;
}

// The old projects list now lives on Home; keep any query such as ?new=project.
function ToHome() {
  return <Navigate to={{ pathname: '/dashboard', search: useLocation().search }} replace />;
}

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const [authChecked, setAuthChecked] = useState(false);
  const hasRestoredSession = useRef(false);

  useEffect(() => {
    // Guards against StrictMode's double-invoke in dev, which would
    // otherwise fire two refresh calls on every mount.
    if (hasRestoredSession.current) return;
    hasRestoredSession.current = true;

    const restoreSession = async () => {
      try {
        const refreshResult = await dispatch(api.endpoints.refresh.initiate()).unwrap();

        dispatch(setCredentials({ accessToken: refreshResult.accessToken }));

        const meResult = await dispatch(api.endpoints.getMe.initiate());
        if ('data' in meResult && meResult.data) {
          dispatch(
            setCredentials({
              accessToken: refreshResult.accessToken,
              user: {
                id: meResult.data.userId,
                email: meResult.data.email,
                systemRole: meResult.data.role,
                name: meResult.data.name,
              },
            }),
          );
        }
      } catch {
        dispatch(logout());
      } finally {
        setAuthChecked(true);
      }
    };

    restoreSession();
  }, [dispatch]);

  if (!authChecked) {
    return null;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/projects" element={<ToHome />} />
            <Route path="/projects/new" element={<Navigate to="/dashboard?new=project" replace />} />
            <Route path="/projects/:projectId/members" element={<MembersPage />} />
            <Route path="/projects/:projectId/issues" element={<IssueScreen />} />
            <Route path="/projects/:projectId/issues/new" element={<CreateIssuePage />} />
            <Route path="/projects/:projectId/issues/:issueId" element={<IssueScreen />} />
            <Route path="/projects/:projectId/backlog" element={<BacklogPage />} />
            <Route path="/projects/:projectId/board" element={<BoardPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;