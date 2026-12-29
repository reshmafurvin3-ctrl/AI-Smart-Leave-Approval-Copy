import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiRequest, backendEndpoints } from '../../services/apiClient';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function DashboardLayout({ roleLabel, title, subtitle, navItems, notifications = [], onMarkNotificationRead, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState('checking');
  const { user, authMode, signOut } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    const controller = new AbortController();
    apiRequest(backendEndpoints.health, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHealth(data?.status === 'ok' ? 'online' : 'unavailable'); })
      .catch(() => { if (!controller.signal.aborted) setHealth('unavailable'); });
    return () => controller.abort();
  }, []);
  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }
  return <div className="app-shell">
    <Sidebar roleLabel={roleLabel} navItems={navItems} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} onSignOut={handleSignOut} />
    <div className="app-main">
      <Topbar title={title} subtitle={subtitle} user={user} authMode={authMode} notifications={notifications}
        onMarkRead={onMarkNotificationRead} onOpenMobileMenu={() => setMobileOpen(true)} />
      <main className="workspace-content">
        {authMode === 'preview' && <div className="preview-strip"><span className="preview-dot" /> UI PREVIEW <span className="preview-detail">Sample data · changes stay in this session</span></div>}
        {children}
        <footer className="workspace-footer"><span>AI SLARP · Campus workspace</span><span><i className={health === 'online' ? 'online' : ''} /> API {health === 'checking' ? 'checking' : health}</span></footer>
      </main>
    </div>
  </div>;
}
