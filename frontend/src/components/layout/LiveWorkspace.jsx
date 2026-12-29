import { LayoutDashboard, User } from 'lucide-react';
import { Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import DashboardLayout from './DashboardLayout';
export default function LiveWorkspace({ base, role }) {
  const { user } = useAuth();
  const profile = <section className="panel"><span className="eyebrow">ACCOUNT DETAILS</span><h2>Profile</h2>
    <dl className="profile-list">{[['Name',user?.fullName],['Email',user?.email],['Department',user?.department],['Role',user?.role]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v || 'Not available'}</dd></div>)}</dl></section>;
  const overview = <div className="dashboard-stack"><section className="welcome-banner"><div className="banner-copy"><span className="banner-kicker">{role.toUpperCase()} WORKSPACE</span><h1>Welcome back, {user?.fullName?.split(' ')[0]}.</h1><p>Your campus workspace.</p></div></section>
    <section className="panel"><h2>Leave workspace</h2><p>Live leave records and review actions are unavailable until the corresponding services are connected.</p></section>{profile}</div>;
  return <DashboardLayout roleLabel={role} title={role+' dashboard'} navItems={[{to:base,label:'Overview',icon:LayoutDashboard,end:true},{to:base+'/profile',label:'My profile',icon:User}]}>
    <Routes><Route index element={overview}/><Route path="profile" element={profile}/><Route path="*" element={overview}/></Routes>
  </DashboardLayout>;
}
