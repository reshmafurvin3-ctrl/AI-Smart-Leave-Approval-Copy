import { useState } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { LayoutDashboard, FilePlus2, History, CalendarDays, Bell, User, BookOpen, Wallet, Clock, CheckCircle2, Sparkles, ArrowUpRight, GraduationCap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { INITIAL_LEAVE_APPLICATIONS, INITIAL_NOTIFICATIONS } from '../../data/mockData';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import LeaveApplicationForm from '../../components/leave/LeaveApplicationForm';
import LeaveCalendar from '../../components/leave/LeaveCalendar';

function AttendanceChart() {
  return <section className="panel chart-panel">
    <div className="panel-heading"><div><span className="eyebrow">ACADEMIC ACTIVITY</span><h2>Attendance overview</h2><p>Sample monthly attendance trend</p></div><span className="soft-pill">This semester</span></div>
    <div className="chart-wrap">
      <svg viewBox="0 0 600 200" role="img" aria-label="Sample attendance rises from 76 percent in August to 81.4 percent in December" preserveAspectRatio="none">
        <defs><linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#8b5cf6" stopOpacity=".25"/><stop offset="1" stopColor="#8b5cf6" stopOpacity=".015"/></linearGradient></defs>
        {[20,65,110,155].map(y => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="#eae6f1" strokeDasharray="4 5"/>)}
        <path d="M0 137 C55 137 72 100 120 105 S196 119 240 91 S312 65 360 74 S431 94 480 67 S553 49 600 53 L600 180 L0 180 Z" fill="url(#attendanceFill)"/>
        <path d="M0 137 C55 137 72 100 120 105 S196 119 240 91 S312 65 360 74 S431 94 480 67 S553 49 600 53" fill="none" stroke="#7044d6" strokeWidth="3.5" strokeLinecap="round"/>
      </svg>
      <div className="chart-months">{['Aug','Sep','Oct','Nov','Dec'].map(m => <span key={m}>{m}</span>)}</div>
    </div>
  </section>;
}

export default function StudentDashboard() {
  const { user, authMode } = useAuth();
  const preview = authMode === 'preview';
  const [requests, setRequests] = useState(() => preview ? INITIAL_LEAVE_APPLICATIONS.filter(r => r.studentId === 'stu-1') : []);
  const [notifications, setNotifications] = useState(() => preview ? INITIAL_NOTIFICATIONS.filter(n => n.role === 'student') : []);
  const attendance = preview ? user?.attendance : null;
  const balance = preview ? user?.leaveBalance : null;
  const pending = requests.filter(r => ['SUBMITTED','UNDER_REVIEW','FACULTY_APPROVED'].includes(r.status)).length;
  const approved = requests.filter(r => r.status === 'HOD_APPROVED').length;
  const navItems = [
    {to:'/student',label:'Overview',icon:LayoutDashboard,end:true},
    ...(preview ? [{to:'/student/apply',label:'Apply for leave',icon:FilePlus2}] : []),
    {to:'/student/history',label:'Leave history',icon:History},
    ...(preview ? [{to:'/student/calendar',label:'Leave calendar',icon:CalendarDays}] : []),
    {to:'/student/notifications',label:'Notifications',icon:Bell},
    {to:'/student/profile',label:'My profile',icon:User}
  ];
  function addRequest(entry) {
    setRequests(prev => [{...entry,id:'local-'+Date.now(),leaveCode:'PREVIEW-'+(prev.length+1),status:'SUBMITTED'}, ...prev]);
  }
  function markRead(id) { setNotifications(prev => prev.map(n => n.id === id ? {...n,read:true} : n)); }
  const columns = [
    {key:'leaveCode',label:'Request',sortable:true},
    {key:'leaveType',label:'Leave type',sortable:true},
    {key:'startDate',label:'Start date',sortable:true},
    {key:'status',label:'Status',render:r => <StatusBadge value={r.status}/>}
  ];
  const profile = <section className="panel"><div className="panel-heading"><div><span className="eyebrow">STUDENT DETAILS</span><h2>Academic profile</h2></div><div className="icon-tile"><User size={20}/></div></div>
    <dl className="profile-list">{[['Name',user?.fullName],['Register number',user?.registerNumber],['Department',user?.department],['Class',user?.className],['Email',user?.email]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not available'}</dd></div>)}</dl></section>;
  const history = <DataTable title="Leave applications" subtitle={preview ? 'Sample requests in this preview session' : 'Leave records are currently unavailable.'} data={requests} columns={columns} searchKeys={['leaveCode','leaveType']} />;
  const overview = <div className="dashboard-stack">
    <section className="welcome-banner">
      <div className="banner-copy"><span className="banner-kicker"><GraduationCap size={15}/> STUDENT WORKSPACE</span>
        <h1>Welcome back, {user?.fullName?.split(' ')[0] || 'student'}.</h1>
        <p>Track your attendance, manage leave requests, and stay on top of your academic journey.</p>
        {preview && <Link className="banner-button" to="/student/apply"><FilePlus2 size={17}/> New leave request <ArrowUpRight size={16}/></Link>}
      </div>
      <div className="banner-art" aria-hidden="true"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-card"><GraduationCap size={47}/><span/><span/></div><div className="art-spark">✦</div></div>
    </section>
    <div className="stats-grid">
      <StatCard title="Overall attendance" value={attendance ? attendance.percentage+'%' : '—'} subtitle={attendance ? attendance.presentDays+' of '+attendance.totalWorkingDays+' days present' : 'No attendance data'} icon={BookOpen} tone="indigo"/>
      <StatCard title="Leave balance" value={balance ? balance.remainingDays+' days' : '—'} subtitle={balance ? 'Of '+balance.entitledDays+' entitled days' : 'No balance data'} icon={Wallet} tone="sky"/>
      <StatCard title="Pending requests" value={preview ? pending : '—'} subtitle="Awaiting review" icon={Clock} tone="amber"/>
      <StatCard title="Approved leaves" value={preview ? approved : '—'} subtitle="Final approvals" icon={CheckCircle2} tone="emerald"/>
    </div>
    <div className="dashboard-columns">
      {preview ? <AttendanceChart/> : <section className="panel"><h2>Attendance overview</h2><p>Attendance data is currently unavailable.</p></section>}
      {profile}
    </div>
    <section className="insight-panel"><div className="icon-tile"><Sparkles size={22}/></div><div><span className="eyebrow">UI PREVIEW</span><h2>AI insights</h2><p>Insights will appear here when a verified prediction model is connected.</p></div></section>
    {history}
  </div>;
  return <DashboardLayout roleLabel="Student" title="Student dashboard" navItems={navItems} notifications={notifications} onMarkNotificationRead={markRead}>
    <Routes>
      <Route index element={overview}/>
      <Route path="apply" element={preview ? <div className="panel"><p className="preview-note">UI preview · Requests stay in this session and are not sent to a server.</p><LeaveApplicationForm remainingBalance={balance?.remainingDays} onSubmitLeave={addRequest}/></div> : <p>Leave submission is currently unavailable.</p>}/>
      <Route path="history" element={history}/>
      <Route path="calendar" element={preview ? <LeaveCalendar leaveRequests={requests}/> : <p>Calendar data is unavailable.</p>}/>
      <Route path="profile" element={profile}/>
      <Route path="notifications" element={<section className="panel"><h2>Notifications</h2>{notifications.length ? notifications.map(n => <div className="notification-row" key={n.id}><strong>{n.title}</strong><p>{n.message}</p>{!n.read && <button className="text-link" onClick={() => markRead(n.id)}>Mark read</button>}</div>) : <p>No notifications available.</p>}</section>}/>
      <Route path="*" element={overview}/>
    </Routes>
  </DashboardLayout>;
}
