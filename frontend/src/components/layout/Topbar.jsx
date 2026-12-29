import { useState } from 'react';
import { Bell, ChevronRight, Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';

export default function Topbar({ title, user, authMode, notifications = [], onMarkRead, onOpenMobileMenu }) {
  const [open,setOpen] = useState(false);
  const { pathname } = useLocation();
  const section = pathname.split('/')[2];
  const label = section ? section.charAt(0).toUpperCase()+section.slice(1) : 'Overview';
  const unread = notifications.filter(n => !n.read).length;
  return <header className="topbar">
    <button className="menu-toggle" aria-label="Open navigation" onClick={onOpenMobileMenu}><Menu size={21}/></button>
    <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={15}/><strong>{label}</strong></div>
    <div className="top-actions">
      <div className="notification-wrap">
        <button className="icon-button" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen(!open)}><Bell size={20}/>{unread > 0 && <i/>}</button>
        {open && <div className="notification-pop"><strong>Notifications</strong>{notifications.length ? notifications.map(n => <div className="notification-row" key={n.id}><b>{n.title}</b><p>{n.message}</p>{!n.read && onMarkRead && <button className="text-link" onClick={() => onMarkRead(n.id)}>Mark read</button>}</div>) : <p>No notifications available.</p>}<button className="text-link" onClick={() => setOpen(false)}>Close</button></div>}
      </div>
      <div className="user-chip"><div className="avatar">{user?.fullName?.split(' ').map(s=>s[0]).slice(0,2).join('') || 'U'}</div><div><strong>{user?.fullName}</strong><small>{user?.role} {authMode === 'preview' ? '· Preview' : ''}</small></div></div>
    </div>
  </header>;
}
