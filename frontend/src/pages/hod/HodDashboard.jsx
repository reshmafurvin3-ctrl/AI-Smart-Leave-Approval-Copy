import { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  ScrollText,
  ShieldAlert,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_FACULTY,
  INITIAL_LEAVE_APPLICATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENTS,
  MONTHLY_ATTENDANCE_TREND,
  RISK_DISTRIBUTION,
} from '../../data/mockData';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DocumentPreviewModal from '../../components/leave/DocumentPreviewModal';
import Modal from '../../components/common/Modal';

export default function HodDashboard() {
  const { user } = useAuth();
  const [requests, setRequests] = useState(INITIAL_LEAVE_APPLICATIONS);
  const [students] = useState(INITIAL_STUDENTS);
  const [faculty] = useState(INITIAL_FACULTY);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [notifications, setNotifications] = useState(() =>
    INITIAL_NOTIFICATIONS.filter((item) => item.role === 'hod')
  );
  const [manageTab, setManageTab] = useState('students');
  const [docLeave, setDocLeave] = useState(null);
  const [decisionDialog, setDecisionDialog] = useState({ open: false, leave: null, decision: null });
  const [exportNotice, setExportNotice] = useState('');
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  const pendingHodQueue = useMemo(
    () => requests.filter((r) => r.status === 'FACULTY_APPROVED'),
    [requests]
  );
  const delayedRequests = useMemo(
    () => requests.filter((r) => ['SUBMITTED', 'FACULTY_APPROVED'].includes(r.status) && r.hoursPending >= 24),
    [requests]
  );
  const approvedCount = useMemo(
    () => requests.filter((r) => r.status === 'HOD_APPROVED').length,
    [requests]
  );
  const rejectedCount = useMemo(
    () => requests.filter((r) => r.status.includes('REJECTED')).length,
    [requests]
  );

  function handleMarkRead(id) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  function handleHodDecision(remarks) {
    const { leave, decision } = decisionDialog;
    if (!leave || !decision) return;
    const nextStatus = decision === 'APPROVE' ? 'HOD_APPROVED' : 'HOD_REJECTED';
    setRequests((prev) =>
      prev.map((r) =>
        r.id === leave.id
          ? { ...r, status: nextStatus, hodRemarks: remarks || `Final ${decision.toLowerCase()} by HOD.` }
          : r
      )
    );
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
        actor: user?.fullName || 'HOD',
        role: 'HOD',
        action: decision === 'APPROVE' ? 'FINAL_APPROVAL' : 'FINAL_REJECTION',
        entity: leave.leaveCode,
        details: `${decision === 'APPROVE' ? 'Approved' : 'Rejected'} leave for ${leave.studentName}. ${remarks}`,
      },
      ...prev,
    ]);
    setDecisionDialog({ open: false, leave: null, decision: null });
  }

  const navItems = [
    { to: '/hod', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/hod/approvals', label: 'Final Approvals', icon: FileCheck2, badge: pendingHodQueue.length },
    { to: '/hod/risk', label: 'Risk Analysis', icon: ShieldAlert },
    { to: '/hod/manage', label: 'Faculty & Students', icon: Users },
    { to: '/hod/reports', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/hod/audit', label: 'Audit Logs', icon: ScrollText },
    {
      to: '/hod/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: notifications.filter((n) => !n.read).length,
    },
  ];

  const approvalColumns = [
    {
      key: 'leaveCode',
      label: 'Leave ID',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.leaveCode}</p>
          {r.hoursPending >= 24 && <StatusBadge value="DELAYED_SLA" className="mt-1" />}
        </div>
      ),
    },
    {
      key: 'studentName',
      label: 'Student',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.studentName}</p>
          <p className="text-xs text-slate-500">{r.registerNumber} • {r.className}</p>
        </div>
      ),
    },
    {
      key: 'leaveType',
      label: 'Leave Details',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-800">{r.leaveType} • {r.leaveDays}d</p>
          <p className="text-xs text-slate-500">{r.startDate} → {r.endDate}</p>
        </div>
      ),
    },
    {
      key: 'riskLevel',
      label: 'Risk & Proof',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge value={r.riskLevel} />
          {r.documentName && (
            <div>
              <button
                type="button"
                onClick={() => setDocLeave(r)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <FileText className="h-3.5 w-3.5" /> View Proof
              </button>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Decision',
      render: (r) =>
        r.status === 'FACULTY_APPROVED' ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDecisionDialog({ open: true, leave: r, decision: 'APPROVE' })}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Final Approve
            </button>
            <button
              type="button"
              onClick={() => setDecisionDialog({ open: true, leave: r, decision: 'REJECT' })}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        ) : (
          <StatusBadge value={r.status} />
        ),
    },
  ];

  const overviewView = (
    <div className="space-y-6">
      <section className="welcome-banner role-banner"><div className="banner-copy"><span className="banner-kicker">ROLE WORKSPACE</span><h1>Welcome back, {user?.fullName?.split(' ')[0]}.</h1><p>Review final approvals and monitor department activity.</p></div><div className="banner-art" aria-hidden="true"><div className="art-orbit orbit-two"/><div className="art-card"><GraduationCap size={45}/><span/><span/></div></div></section>
      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Students" value={51} subtitle="Dept enrollment" icon={GraduationCap} tone="indigo" />
        <StatCard title="Total Faculty" value={faculty.length} subtitle="Active advisors" icon={Users} tone="sky" />
        <StatCard title="Total Requests" value={requests.length} subtitle="This semester" icon={FileCheck2} tone="slate" />
        <StatCard title="Pending Approvals" value={pendingHodQueue.length} subtitle="Faculty recommended" icon={Clock} tone="amber" />
        <StatCard title="Approved" value={approvedCount} subtitle="Finalized" icon={CheckCircle2} tone="emerald" />
        <StatCard title="Rejected" value={rejectedCount} subtitle="Declined" icon={XCircle} tone="rose" />
      </div>

      {/* Delayed Approval SLA Alert Banner */}
      {delayedRequests.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-semibold text-rose-900">
                Delayed Approval Alert: {delayedRequests.length} application(s) pending beyond 24h SLA
              </p>
              <p className="text-xs text-rose-700">
                {delayedRequests.map((d) => `${d.leaveCode} (${d.studentName}, ${d.hoursPending}h)`).join(' • ')}
              </p>
            </div>
          </div>
          <StatusBadge value="DELAYED_SLA" />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Department Attendance &amp; Leave Trends</h3>
              <p className="text-xs text-slate-500">Monthly attendance percentage vs. submitted leave volume (Preview dataset)</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_ATTENDANCE_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="attendance" name="Attendance %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="leaves" name="Leave Count" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Student Risk Distribution</h3>
            <p className="text-xs text-slate-500">51 students segmented by shortage risk (Preview dataset)</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={RISK_DISTRIBUTION}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {RISK_DISTRIBUTION.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 text-xs">
            {RISK_DISTRIBUTION.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                {item.name}: {item.value}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* HOD Final Approval Queue */}
      <DataTable
        title="HOD Final Approval Queue"
        subtitle="Faculty-recommended applications awaiting final HOD authorization."
        data={pendingHodQueue}
        columns={approvalColumns}
        searchKeys={['leaveCode', 'studentName', 'registerNumber']}
        searchPlaceholder="Search approval queue..."
      />
    </div>
  );

  return (
    <DashboardLayout
      roleLabel="HOD / Admin"
      title="HOD & Department Governance"
      subtitle={`${user?.fullName} • Department of ${user?.department}`}
      navItems={navItems}
      notifications={notifications}
      onMarkNotificationRead={handleMarkRead}
    >
      <Routes>
        <Route index element={overviewView} />
        <Route
          path="approvals"
          element={
            <DataTable
              title="All Department Leave Applications"
              subtitle="Review faculty-recommended applications and delayed SLA alerts."
              data={requests}
              columns={approvalColumns}
              searchKeys={['leaveCode', 'studentName', 'registerNumber']}
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  options: [
                    { value: 'SUBMITTED', label: 'Submitted' },
                    { value: 'FACULTY_APPROVED', label: 'Awaiting HOD' },
                    { value: 'HOD_APPROVED', label: 'Approved' },
                    { value: 'HOD_REJECTED', label: 'Rejected' },
                  ],
                },
              ]}
            />
          }
        />
        <Route
          path="risk"
          element={
            <DataTable
              title="Student Attendance Risk Analysis"
              subtitle="Filter students by Low, Medium, or High shortage risk."
              data={students}
              columns={[
                { key: 'registerNumber', label: 'Register No.', sortable: true },
                { key: 'name', label: 'Student Name', sortable: true },
                { key: 'className', label: 'Class', sortable: true },
                {
                  key: 'attendancePct',
                  label: 'Attendance %',
                  sortable: true,
                  render: (s) => (
                    <span className={`font-bold ${s.attendancePct < 75 ? 'text-rose-600' : 'text-slate-900'}`}>
                      {s.attendancePct}%
                    </span>
                  ),
                },
                {
                  key: 'riskLevel',
                  label: 'Risk Level',
                  sortable: true,
                  render: (s) => <StatusBadge value={s.riskLevel} />,
                },
              ]}
              searchKeys={['name', 'registerNumber', 'className']}
              filters={[
                {
                  key: 'riskLevel',
                  label: 'Risk Level',
                  options: [
                    { value: 'HIGH', label: 'High Risk' },
                    { value: 'MEDIUM', label: 'Medium Risk' },
                    { value: 'LOW', label: 'Low Risk' },
                  ],
                },
              ]}
            />
          }
        />
        <Route
          path="manage"
          element={
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setManageTab('students')}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                      manageTab === 'students' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Students ({students.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManageTab('faculty')}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                      manageTab === 'faculty' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Faculty ({faculty.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <UserPlus className="h-4 w-4" /> Add {manageTab === 'students' ? 'Student' : 'Faculty'}
                </button>
              </div>

              {manageTab === 'students' ? (
                <DataTable
                  title="Student Management"
                  subtitle="Department student roster and advisor assignments."
                  data={students}
                  columns={[
                    { key: 'registerNumber', label: 'Register No.', sortable: true },
                    { key: 'name', label: 'Name', sortable: true },
                    { key: 'className', label: 'Class', sortable: true },
                    { key: 'advisor', label: 'Advisor' },
                    { key: 'attendancePct', label: 'Attendance %', sortable: true, render: (s) => `${s.attendancePct}%` },
                  ]}
                  searchKeys={['name', 'registerNumber', 'className']}
                />
              ) : (
                <DataTable
                  title="Faculty Management"
                  subtitle="Department faculty advisors and current review workload."
                  data={faculty}
                  columns={[
                    { key: 'employeeCode', label: 'Employee ID', sortable: true },
                    { key: 'name', label: 'Faculty Name', sortable: true },
                    { key: 'designation', label: 'Designation' },
                    { key: 'assignedClasses', label: 'Assigned Classes' },
                    { key: 'assignedStudents', label: 'Students', sortable: true },
                    { key: 'pendingReviews', label: 'Pending Reviews', sortable: true },
                  ]}
                  searchKeys={['name', 'employeeCode', 'assignedClasses']}
                />
              )}
            </div>
          }
        />
        <Route
          path="reports"
          element={
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Department Reports &amp; Exports</h3>
                  <p className="text-xs text-slate-500">
                    Export student-wise and department-wise attendance &amp; leave summaries (PDF/Excel endpoints wire in Phase 8).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setExportNotice('PDF export endpoint will generate live reports in Phase 8.')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4 text-rose-600" /> Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportNotice('Excel (.xlsx) export endpoint will generate live workbooks in Phase 8.')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <FileSpreadsheet className="h-4 w-4" /> Export Excel
                  </button>
                </div>
              </div>
              {exportNotice && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium text-indigo-800">
                  {exportNotice}
                </div>
              )}
              <DataTable
                title="Department Leave Summary Report"
                data={requests}
                columns={approvalColumns}
                searchKeys={['leaveCode', 'studentName', 'leaveType']}
              />
            </div>
          }
        />
        <Route
          path="audit"
          element={
            <DataTable
              title="Immutable Audit Log"
              subtitle="Tracks submissions, approvals, rejections, document verification, and SLA alerts."
              data={auditLogs}
              columns={[
                { key: 'timestamp', label: 'Timestamp', sortable: true },
                { key: 'actor', label: 'Actor', sortable: true },
                { key: 'role', label: 'Role', sortable: true, render: (a) => <StatusBadge value={a.role} /> },
                { key: 'action', label: 'Action', sortable: true },
                { key: 'entity', label: 'Record ID', sortable: true },
                { key: 'details', label: 'Details' },
              ]}
              searchKeys={['actor', 'action', 'entity', 'details']}
              filters={[
                {
                  key: 'role',
                  label: 'Role',
                  options: [
                    { value: 'STUDENT', label: 'Student' },
                    { value: 'FACULTY', label: 'Faculty' },
                    { value: 'HOD', label: 'HOD' },
                    { value: 'SYSTEM', label: 'System' },
                  ],
                },
              ]}
            />
          }
        />
        <Route
          path="notifications"
          element={
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">HOD &amp; SLA Notifications</h3>
              <div className="mt-4 divide-y divide-slate-100">
                {notifications.map((n) => (
                  <div key={n.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                        <StatusBadge value={n.category} />
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                      <p className="mt-1 text-xs text-slate-400">{n.timestamp}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                      >
                        Mark as Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          }
        />
      </Routes>

      <DocumentPreviewModal
        open={Boolean(docLeave)}
        onClose={() => setDocLeave(null)}
        leave={docLeave}
      />

      <ConfirmDialog
        open={decisionDialog.open}
        onClose={() => setDecisionDialog({ open: false, leave: null, decision: null })}
        onConfirm={handleHodDecision}
        title={decisionDialog.decision === 'APPROVE' ? 'Final HOD Approval' : 'Final HOD Rejection'}
        message={
          decisionDialog.leave
            ? `Confirm final ${decisionDialog.decision === 'APPROVE' ? 'approval' : 'rejection'} for ${decisionDialog.leave.leaveCode} (${decisionDialog.leave.studentName})?`
            : ''
        }
        confirmLabel={decisionDialog.decision === 'APPROVE' ? 'Approve Leave' : 'Reject Leave'}
        tone={decisionDialog.decision === 'APPROVE' ? 'primary' : 'danger'}
        showRemarks
        remarksRequired={decisionDialog.decision === 'REJECT'}
      />

      <Modal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        title={`Add ${manageTab === 'students' ? 'Student' : 'Faculty'} Record`}
        subtitle="Phase 3 FastAPI user provisioning integration point."
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600">
          User onboarding and department/class assignment forms will persist directly to Supabase Auth &amp; PostgreSQL via the FastAPI endpoints in Phases 3 &amp; 4.
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setAddMemberOpen(false)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Close
          </button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
