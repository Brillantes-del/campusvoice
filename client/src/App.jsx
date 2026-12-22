import { useEffect, useState } from 'react';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import StudentFeedbackPage from './pages/StudentFeedbackPage.jsx';
import TrackFeedbackPage from './pages/TrackFeedbackPage.jsx';
import { supabase } from './services/supabaseClient.js';

function isAdminPath() {
  return window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');
}

function isTrackingPath() {
  return window.location.pathname === '/track';
}

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isAdminPath());

  useEffect(() => {
    if (!isAdminPath()) return;
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      const currentSession = data.session;
      setSession(currentSession?.user?.app_metadata?.role === 'admin' ? currentSession : null);
      setAuthLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession?.user?.app_metadata?.role === 'admin' ? currentSession : null);
      setAuthLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  function navigate(path) {
    window.history.pushState({}, '', path);
  }

  if (isTrackingPath()) return <TrackFeedbackPage />;
  if (!isAdminPath()) return <StudentFeedbackPage />;
  if (authLoading) {
    return <main className="auth-loading"><span className="auth-spinner" aria-hidden="true" /><span>Checking administrator session…</span></main>;
  }
  if (!session) return <AdminLoginPage onLogin={(currentSession) => setSession(currentSession)} />;
  return <AdminDashboardPage session={session} onLogout={() => setSession(null)} />;
}

export default App;
