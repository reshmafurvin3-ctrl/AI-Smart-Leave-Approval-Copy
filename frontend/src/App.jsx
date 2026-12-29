import LiveWorkspace from './components/layout/LiveWorkspace';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoadingState from './components/common/LoadingState';
import LoginPage from './pages/auth/LoginPage';
import StudentDashboard from './pages/student/StudentDashboard';
import FacultyDashboard from './pages/faculty/FacultyDashboard';
import HodDashboard from './pages/hod/HodDashboard';

function RoleRoute({ allowedRoles, children }) {
  const { user, loading, authMode } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    const home = user.role === 'student' ? '/student' : user.role === 'faculty' ? '/faculty' : '/hod';
    return <Navigate to={home} replace />;
  }
  if (authMode === 'supabase' && user.role !== 'student') return <LiveWorkspace base={user.role === 'faculty' ? '/faculty' : '/hod'} role={user.role === 'faculty' ? 'Faculty' : 'HOD'} />;
  return children;
}

function HomeRedirect() {
  const { user, loading, authMode } = useAuth();
  if (loading) return <LoadingState />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'student') return <Navigate to="/student" replace />;
  if (user.role === 'faculty') return <Navigate to="/faculty" replace />;
  return <Navigate to="/hod" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/student/*"
            element={
              <RoleRoute allowedRoles={['student']}>
                <StudentDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="/faculty/*"
            element={
              <RoleRoute allowedRoles={['faculty']}>
                <FacultyDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="/hod/*"
            element={
              <RoleRoute allowedRoles={['hod', 'admin']}>
                <HodDashboard />
              </RoleRoute>
            }
          />
          <Route path="/" element={<HomeRedirect />} />
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
