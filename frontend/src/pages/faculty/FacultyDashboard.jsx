import { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  History,
  LayoutDashboard,
  GraduationCap,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  INITIAL_LEAVE_APPLICATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENTS,
} from '../../data/mockData';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DocumentPreviewModal from '../../components/leave/DocumentPreviewModal';
import Modal from '../../components/common/Modal';

export default function FacultyDashboard() {
  const { user } = useAuth();
  const [requests, setRequests] = useState(INITIAL_LEAVE_APPLICATIONS);
  const [notifications, setNotifications] = useState(() =>
    INITIAL_NOTIFICATIONS.filter((item) => item.role === 'faculty')
  );
  const [docLeave, setDocLeave] = useState(null);
  const [reasonModalLeave, setReasonModalLeave] = useState(null);
  const [reviewDialog, setReviewDialog] = useState({ open: false, leave: null, decision: null });

  const pendingQueue = useMemo(
    () => requests.filter((r) => ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)),
    [requests]
  );
  const suspiciousAlerts = useMemo(
    () => requests.filter((r) => r.suspiciousFlag || r.repeatedReasonCount > 3),
    [requests]
  );
  const processedHistory = useMemo(
    () => requests.filter((r) => !['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)),
    [requests]
  );

  function handleMarkRead(id) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  function handleVerifyDocument(leaveId, status) {
    setRequests((prev) =>
      prev.map((r) => (r.id === leaveId ? { ...r, documentVerified: status } : r))
    );
    setDocLeave((prev) => (prev && prev.id === leaveId ? { ...prev, documentVerified: status } : prev));
  }

  function handleConfirmReview(remarks) {
    const { leave, decision } = reviewDialog;
    if (!leave || !decision) return;
    const nextStatus = decision === 'APPROVE' ? 'FACULTY_APPROVED' : 'FACULTY_REJECTED';
    setRequests((prev) =>
      prev.map((r) =>
        r.id === leave.id
          ? {
              ...r,
              status: nextStatus,
              facultyRemarks: remarks || (decision === 'APPROVE' ? 'Recommended by faculty.' : 'Rejected by faculty.'),
            }
          : r
      )
    );
    setReviewDialog({ open: false, leave: null, decision: null });
  }

  const navItems = [
    { to: '/faculty', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/faculty/requests', label: 'Pending Requests', icon: ClipboardCheck, badge: pendingQueue.length },
    { to: '/faculty/students', label: 'Assigned Students', icon: Users },
    { to: '/faculty/alerts', label: 'Suspicious & Repeated', icon: ShieldAlert, badge: suspiciousAlerts.length },
    { to: '/faculty/history', label: 'Leave History', icon: History },
    {
      to: '/faculty/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: notifications.filter((n) => !n.read).length,
    },
  ];

  const requestColumns = [
    {
      key: 'leaveCode',
      label: 'Leave ID',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.leaveCode}</p>
          {r.emergencyMode === 'EMERGENCY' && <StatusBadge value="EMERGENCY" className="mt-1" />}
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
          <p className="text-xs text-slate-500">
            {r.registerNumber} • Att: <strong>{r.attendancePct}%</strong>
          </p>
        </div>
      ),
    },
    {
      key: 'leaveType',
      label: 'Type & Dates',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-800">{r.leaveType} ({r.leaveDays}d)</p>
          <p className="text-xs text-slate-500">
            {r.startDate === r.endDate ? r.startDate : `${r.startDate} → ${r.endDate}`}
          </p>
        </div>
      ),
    },
    {
      key: 'reason',
      label: 'Reason & Alerts',
      render: (r) => (
        <div className="max-w-xs space-y-1.5">
          <p className="text-xs text-slate-700">{r.reason}</p>
          {(r.suspiciousFlag || r.repeatedReasonCount > 3) && (
            <button
              type="button"
              onClick={() => setReasonModalLeave(r)}
              className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-600/20 hover:bg-rose-100"
            >
              <AlertTriangle className="h-3 w-3" /> Repeated/Flagged ({r.repeatedReasonCount}x)
            </button>
          )}
        </div>
      ),
    },
    {
      key: 'documentName',
      label: 'Proof',
      render: (r) =>
        r.documentName ? (
          <div className="space-y-1">
            <StatusBadge value={r.documentVerified} />
            <div>
              <button
                type="button"
                onClick={() => setDocLeave(r)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <FileText className="h-3.5 w-3.5" /> Inspect Proof
              </button>
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">No proof</span>
        ),
    },
    {
      key: 'status',
      label: 'Action / Status',
      render: (r) =>
        ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status) ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setReviewDialog({ open: true, leave: r, decision: 'APPROVE' })}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
            <button
              type="button"
              onClick={() => setReviewDialog({ open: true, leave: r, decision: 'REJECT' })}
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

  const studentColumns = [
    {
      key: 'name',
      label: 'Student',
      sortable: true,
      render: (s) => (
        <div>
          <p className="font-semibold text-slate-900">{s.name}</p>
          <p className="text-xs text-slate-500">{s.registerNumber}</p>
        </div>
      ),
    },
    { key: 'className', label: 'Class', sortable: true },
    {
      key: 'attendancePct',
      label: 'Attendance %',
      sortable: true,
      render: (s) => (
        <div className="w-32">
          <div className="flex justify-between text-xs font-semibold">
            <span className={s.attendancePct < 75 ? 'text-rose-600' : 'text-slate-800'}>
              {s.attendancePct}%
            </span>
            <span className="text-slate-400">{s.presentDays}d</span>
          </div>
          <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${s.attendancePct < 75 ? 'bg-rose-500' : 'bg-emerald-500'}`}
              style={{ width: `${Math.min(100, s.attendancePct)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'usedLeaves',
      label: 'Leave Balance',
      render: (s) => (
        <span className="text-xs text-slate-700">
          Used <strong>{s.usedLeaves}d</strong> / Left <strong>{s.remainingLeaves}d</strong>
        </span>
      ),
    },
    {
      key: 'riskLevel',
      label: 'Risk Status',
      sortable: true,
      render: (s) => <StatusBadge value={s.riskLevel} />,
    },
  ];

  const overviewView = (
    <div className="space-y-6">
      <section className="welcome-banner role-banner"><div className="banner-copy"><span className="banner-kicker">ROLE WORKSPACE</span><h1>Welcome back, {user?.fullName?.split(' ')[0]}.</h1><p>Review leave requests and monitor your assigned students.</p></div><div className="banner-art" aria-hidden="true"><div className="art-orbit orbit-two"/><div className="art-card"><GraduationCap size={45}/><span/><span/></div></div></section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Assigned Students"
          value={user?.assignedStudentCount || INITIAL_STUDENTS.length}
          subtitle={user?.assignedClasses?.join(' • ') || 'III Year Sec A'}
          icon={Users}
          tone="indigo"
        />
        <StatCard
          title="Pending Leave Queue"
          value={pendingQueue.length}
          subtitle="Awaiting faculty decision"
          icon={ClipboardCheck}
          tone="amber"
        />
        <StatCard
          title="Repeated / Flagged"
          value={suspiciousAlerts.length}
          subtitle="Needs manual verification"
          icon={ShieldAlert}
          tone="rose"
        />
        <StatCard
          title="Low Attendance (<75%)"
          value={INITIAL_STUDENTS.filter((s) => s.attendancePct < 75).length}
          subtitle="Students needing mentoring"
          icon={AlertTriangle}
          tone="sky"
        />
      </div>

      {/* Faculty Profile & Assigned Class Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">{user?.fullName}</h3>
              <p className="text-xs text-slate-500">
                {user?.designation} • {user?.department} ({user?.employeeCode})
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(user?.assignedClasses || ['III Year — AI & DS (Sec A)']).map((cls) => (
              <span
                key={cls}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
              >
                {cls}
              </span>
            ))}
          </div>
        </div>
      </div>

      <DataTable
        title="Pending Leave Requests"
        subtitle="Review student reasons, inspect supporting proofs, and forward recommendations to HOD."
        data={pendingQueue}
        columns={requestColumns}
        searchKeys={['leaveCode', 'studentName', 'registerNumber', 'reason']}
        searchPlaceholder="Search student, register no., or reason..."
        emptyTitle="All caught up!"
        emptyDescription="There are no pending leave requests in your queue."
      />
    </div>
  );

  return (
    <DashboardLayout
      roleLabel="Faculty"
      title="Faculty Advisor Portal"
      subtitle={`${user?.fullName} • ${user?.department}`}
      navItems={navItems}
      notifications={notifications}
      onMarkNotificationRead={handleMarkRead}
    >
      <Routes>
        <Route index element={overviewView} />
        <Route
          path="requests"
          element={
            <DataTable
              title="All Assigned Leave Requests"
              subtitle="Filter by status, leave type, or search by student."
              data={requests}
              columns={requestColumns}
              searchKeys={['leaveCode', 'studentName', 'registerNumber', 'reason']}
              searchPlaceholder="Search requests..."
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  options: [
                    { value: 'SUBMITTED', label: 'Submitted' },
                    { value: 'FACULTY_APPROVED', label: 'Faculty Recommended' },
                    { value: 'HOD_APPROVED', label: 'HOD Approved' },
                    { value: 'FACULTY_REJECTED', label: 'Faculty Rejected' },
                  ],
                },
                {
                  key: 'leaveType',
                  label: 'Type',
                  options: [
                    { value: 'Medical', label: 'Medical' },
                    { value: 'Personal', label: 'Personal' },
                    { value: 'Academic', label: 'Academic' },
                    { value: 'Emergency', label: 'Emergency' },
                  ],
                },
              ]}
            />
          }
        />
        <Route
          path="students"
          element={
            <DataTable
              title="Assigned Students Directory"
              subtitle="Monitor student attendance percentages, leave balances, and risk categories."
              data={INITIAL_STUDENTS}
              columns={studentColumns}
              searchKeys={['name', 'registerNumber', 'className']}
              searchPlaceholder="Search by name, register no., or class..."
              filters={[
                {
                  key: 'riskLevel',
                  label: 'Risk',
                  options: [
                    { value: 'LOW', label: 'Low Risk' },
                    { value: 'MEDIUM', label: 'Medium Risk' },
                    { value: 'HIGH', label: 'High Risk' },
                  ],
                },
              ]}
            />
          }
        />
        <Route
          path="alerts"
          element={
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <strong>Policy Notice:</strong> Flagged patterns are surfaced for manual verification only. Never automatically penalize a student without reviewing supporting evidence.
              </div>
              <DataTable
                title="Suspicious & Repeated Reason Alerts"
                subtitle="Applications flagged for repeated similar reasons (>3) or attendance shortage."
                data={suspiciousAlerts}
                columns={requestColumns}
                searchKeys={['studentName', 'registerNumber', 'reason']}
              />
            </div>
          }
        />
        <Route
          path="history"
          element={
            <DataTable
              title="Leave Review History"
              subtitle="Previously reviewed leave applications and remarks."
              data={processedHistory}
              columns={requestColumns}
              searchKeys={['leaveCode', 'studentName', 'reason']}
            />
          }
        />
        <Route
          path="notifications"
          element={
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Faculty Notifications</h3>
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
        canVerify
        onVerifyDocument={handleVerifyDocument}
      />

      <Modal
        open={Boolean(reasonModalLeave)}
        onClose={() => setReasonModalLeave(null)}
        title="Repeated & Similar Reason History"
        subtitle={reasonModalLeave ? `${reasonModalLeave.studentName} (${reasonModalLeave.registerNumber})` : ''}
      >
        {reasonModalLeave && (
          <div className="space-y-4">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              <p className="font-semibold">Flagged Indicators (Manual Review Recommended):</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {reasonModalLeave.suspiciousNotes?.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Matching Historical Submissions
              </p>
              <ul className="mt-2 space-y-2">
                {(reasonModalLeave.similarReasonMatches || []).map((item, idx) => (
                  <li key={idx} className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={reviewDialog.open}
        onClose={() => setReviewDialog({ open: false, leave: null, decision: null })}
        onConfirm={handleConfirmReview}
        title={reviewDialog.decision === 'APPROVE' ? 'Recommend Leave Approval' : 'Reject Leave Application'}
        message={
          reviewDialog.leave
            ? `Confirm ${reviewDialog.decision === 'APPROVE' ? 'recommending' : 'rejecting'} ${reviewDialog.leave.leaveCode} for ${reviewDialog.leave.studentName} (${reviewDialog.leave.leaveDays} days)?`
            : ''
        }
        confirmLabel={reviewDialog.decision === 'APPROVE' ? 'Confirm Approve' : 'Confirm Reject'}
        tone={reviewDialog.decision === 'APPROVE' ? 'primary' : 'danger'}
        showRemarks
        remarksRequired={reviewDialog.decision === 'REJECT'}
      />
    </DashboardLayout>
  );
}
