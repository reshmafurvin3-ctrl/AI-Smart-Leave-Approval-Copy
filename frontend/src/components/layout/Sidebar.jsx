import { GraduationCap, LogOut, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export default function Sidebar({ roleLabel, navItems = [], mobileOpen, onCloseMobile, onSignOut }) {
  return <>
    {mobileOpen && <button aria-label="Close navigation overlay" className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={onCloseMobile} />}
    <aside className={'app-sidebar ' + (mobileOpen ? 'is-open' : '')}>
      <div className="brand-lockup">
        <div className="brand-mark"><GraduationCap size={25} /></div>
        <div><strong>AI SLARP</strong><small>Campus portal</small></div>
        <button className="sidebar-close" onClick={onCloseMobile} aria-label="Close navigation"><X size={20} /></button>
      </div>
      <div className="nav-caption">{roleLabel} workspace</div>
      <nav className="side-nav" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon, end, badge }) =>
          <NavLink key={to} to={to} end={end} onClick={onCloseMobile} className={({ isActive }) => 'side-link' + (isActive ? ' active' : '')}>
            {Icon && <Icon size={19} strokeWidth={1.8} />}<span>{label}</span>{badge > 0 && <em>{badge}</em>}
          </NavLink>)}
      </nav>
      <div className="sidebar-bottom"><button className="side-link" onClick={onSignOut}><LogOut size={19} /> Sign out</button></div>
    </aside>
  </>;
}
