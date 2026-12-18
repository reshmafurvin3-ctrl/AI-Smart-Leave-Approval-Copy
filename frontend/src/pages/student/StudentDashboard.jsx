import { useMemo, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import {
  Bell,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  ShieldAlert,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { INITIAL_LEAVE_APPLICATIONS, INITIAL_NOTIFICATIONS } from '../../data/mockData';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import LeaveApplicationForm from '../../components/leave/LeaveApplicationForm';
import LeaveCalendar from '../../components/leave/LeaveCalendar';
import DocumentPreviewModal from '../../components/leave/DocumentPreviewModal';

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [requests, setRequests] = useState(() =>
    INITIAL_LEAVE_APPLICATIONS.filter((item) => item.studentId === 'stu-1')
  );
  const [notifications, setNotifications] = useState(() =>
    INITIAL_NOTIFICATIONS.filter((item) => item.role === 'student')
  );
  const [selectedDocLeave, setSelectedDocLeave] = useState(null);

  const attendance = user?.attendance || {
    percentage: 81.4,
    totalWorkingDays: 102,
    presentDays: 83,
    absentDays: 19,
  };
  const balance = user?.leaveBalance || { entitledDays: 15, usedDays: 5.5, remainingDays: 9.5 };
  const riskPreview = user?.aiRiskPreview || {
    isPreview: true,
    riskLevel: 'MEDIUM',
    note: 'Sample UI Preview — Trained ML model connects in Phase 7.',
    factors: ['Attendance is 81.4%, close to the 75% threshold'],
    preventiveAction: 'Attend upcoming classes consistently.',
  };

  const latestPending = useMemo(
    () => requests.find((r) => ['SUBMITTED', 'UNDER_REVIEW', 'FACULTY_APPROVED'].includes(r.status)) || requests[0],
    [requests]
  );

  function handleMarkNotificationRead(id) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  function handleNewLeaveSubmit(entry) {
    const nextCode = `LV-2026-00${108 + requests.length}`;
    const created = {
      id: `lv-local-${Date.now()}`,
      leaveCode: nextCode,
      studentId: 'stu-1',
      studentName: user?.fullName || 'Aarav Sharma',
      registerNumber: user?.registerNumber || '2024-AIDS-014',
      className: user?.className || 'III Year — Sec A',
      attendancePct: attendance.percentage,
      ...entry,
      status: 'SUBMITTED',
      riskLevel: riskPreview.riskLevel,
      documentVerified: entry.documentName ? 'PENDING' : 'NOT_REQUIRED',
      facultyRemarks: '',
      hodRemarks: '',
      submittedAt: 'Just now',
      aiPreview: {
        isPreview: true,
        approvalLikelihood: entry.emergencyMode === 'EMERGENCY' ? 85 : 74,
        confidence: 79,
        recommendation: 'Preview estimate — final trained model connects in Phase 7.',
      },
    };
    setRequests((prev) => [created, ...prev]);
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        role: 'student',
        title: 'Leave Application Submitted',
        message: `${nextCode} (${entry.leaveType}, ${entry.leaveDays} days) has been submitted for Faculty review.`,
        category: entry.emergencyMode === 'EMERGENCY' ? 'EMERGENCY' : 'INFO',
        timestamp: 'Just now',
        read: false,
      },
      ...prev,
    ]);
  }

  const navItems = [
    { to: '/student', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/student/apply', label: 'Apply Leave', icon: FilePlus2 },
    { to: '/student/history', label: 'Leave History', icon: History },
    { to: '/student/calendar', label: 'Leave Calendar', icon: CalendarDays },
    {
      to: '/student/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: notifications.filter((n) => !n.read).length,
    },
    { to: '/student/profile', label: 'My Profile', icon: User },
  ];

  const historyColumns = [
    {
      key: 'leaveCode',
      label: 'Leave ID',
      sortable: true,
      render: (r) => <span className="font-semibold text-slate-900">{r.leaveCode}</span>,
    },
    {
      key: 'leaveType',
      label: 'Type & Session',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.leaveType}</p>
          <p className="text-xs text-slate-500">{r.durationType.replace(/_/g, ' ')}</p>
        </div>
      ),
    },
    {
      key: 'startDate',
      label: 'Dates',
      sortable: true,
      render: (r) => (
        <div>
          <p className="text-slate-800">{r.startDate === r.endDate ? r.startDate : `${r.startDate} → ${r.endDate}`}</p>
          <p className="text-xs text-slate-500">{r.leaveDays} {r.leaveDays === 1 ? 'day' : 'days'}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (r) => <p className="max-w-xs text-xs leading-relaxed text-slate-600">{r.reason}</p>,
    },
    {
      key: 'status',
      label: 'Approval Status',
      sortable: true,
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge value={r.status} />
          {(r.hodRemarks || r.facultyRemarks) && (
            <p className="max-w-xs text-[11px] text-slate-500">{r.hodRemarks || r.facultyRemarks}</p>
          )}
        </div>
      ),
    },
    {
      key: 'documentName',
      label: 'Document',
      render: (r) =>
        r.documentName ? (
          <button
            type="button"
            onClick={() => setSelectedDocLeave(r)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <FileText className="h-3.5 w-3.5" /> View
          </button>
        ) : (
          <span className="text-xs text-slate-400">None</span>
        ),
    },
  ];

  const overviewView = (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Attendance"
          value={`${attendance.percentage}%`}
          subtitle={`${attendance.presentDays} present / ${attendance.totalWorkingDays} working days`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Total Leaves Taken"
          value={`${balance.usedDays} Days`}
          subtitle={`Out of ${balance.entitledDays} policy days`}
          icon={Clock}
          tone="indigo"
        />
        <StatCard
          title="Remaining Leave"
          value={`${balance.remainingDays} Days`}
          subtitle="Configurable institutional policy"
          icon={FileCheck2}
          tone="sky"
        />
        <StatCard
          title="Student Risk Status"
          value={riskPreview.riskLevel}
          subtitle="Sample UI preview (Phase 7 ML)"
          icon={ShieldAlert}
          tone={riskPreview.riskLevel === 'HIGH' ? 'rose' : riskPreview.riskLevel === 'MEDIUM' ? 'amber' : 'emerald'}
          badge={<StatusBadge value={riskPreview.riskLevel} />}
        />
      </div>

      {/* AI Prediction + Risk Insights Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">AI Leave Approval Prediction</h3>
                <p className="text-xs text-slate-500">Advisory decision support — Faculty &amp; HOD retain final authority</p>
              </div>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-600/20">
              Preview Placeholder (Phase 7 ML)
            </span>
          </div>

          {latestPending ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Latest Request: {latestPending.leaveCode}</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {latestPending.leaveType} ({latestPending.startDate})
                  </p>
                </div>
                <StatusBadge value={latestPending.status} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">Estimated Approval Likelihood</p>
                  <p className="mt-1 text-2xl font-bold text-indigo-700">
                    {latestPending.aiPreview?.approvalLikelihood ?? 75}%
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${latestPending.aiPreview?.approvalLikelihood ?? 75}%` }}
                    />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">Model Confidence (Mock Preview)</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {latestPending.aiPreview?.confidence ?? 80}%
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {latestPending.aiPreview?.recommendation}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Submit a leave request to view advisory indicators.</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-base font-semibold text-slate-900">Attendance Risk &amp; Profile</h3>
            <StatusBadge value={riskPreview.riskLevel} />
          </div>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Register No.</dt>
              <dd className="font-semibold text-slate-900">{user?.registerNumber}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Department</dt>
              <dd className="font-semibold text-slate-900">{user?.department}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Class Advisor</dt>
              <dd className="font-semibold text-slate-900">{user?.mentorName}</dd>
            </div>
          </dl>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
            <p className="font-semibold">Preventive Recommendation ({riskPreview.note})</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-amber-800">
              {riskPreview.factors.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
            <p className="mt-2 font-medium">{riskPreview.preventiveAction}</p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/student/apply')}
            className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Apply for Leave
          </button>
        </div>
      </div>

      {/* Recent Leave History */}
      <DataTable
        title="Recent Leave Applications & Status"
        subtitle="Track approvals from submission through Faculty and HOD review."
        data={requests}
        columns={historyColumns}
        searchKeys={['leaveCode', 'leaveType', 'reason']}
        searchPlaceholder="Search by ID, type, or reason..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: [
              { value: 'SUBMITTED', label: 'Submitted' },
              { value: 'FACULTY_APPROVED', label: 'Faculty Recommended' },
              { value: 'HOD_APPROVED', label: 'Approved' },
              { value: 'FACULTY_REJECTED', label: 'Rejected' },
            ],
          },
        ]}
      />
    </div>
  );

  return (
    <DashboardLayout
      roleLabel="Student"
      title="Student Portal"
      subtitle={`${user?.fullName} • ${user?.registerNumber} • ${user?.className || user?.department}`}
      navItems={navItems}
      notifications={notifications}
      onMarkNotificationRead={handleMarkNotificationRead}
    >
      <Routes>
        <Route index element={overviewView} />
        <Route
          path="apply"
          element={
            <div className="mx-auto max-w-4xl space-y-6">
              <LeaveApplicationForm
                remainingBalance={balance.remainingDays}
                onSubmitLeave={handleNewLeaveSubmit}
              />
            </div>
          }
        />
        <Route
          path="history"
          element={
            <DataTable
              title="Complete Leave Application History"
              subtitle="Filter by leave type or approval status."
              data={requests}
              columns={historyColumns}
              searchKeys={['leaveCode', 'leaveType', 'reason']}
              searchPlaceholder="Search leave history..."
              filters={[
                {
                  key: 'leaveType',
                  label: 'Type',
                  options: [
                    { value: 'Medical', label: 'Medical' },
                    { value: 'Personal', label: 'Personal' },
                    { value: 'Family', label: 'Family' },
                    { value: 'Academic', label: 'Academic' },
                  ],
                },
                {
                  key: 'status',
                  label: 'Status',
                  options: [
                    { value: 'SUBMITTED', label: 'Submitted' },
                    { value: 'FACULTY_APPROVED', label: 'Faculty Recommended' },
                    { value: 'HOD_APPROVED', label: 'Approved' },
                    { value: 'FACULTY_REJECTED', label: 'Rejected' },
                  ],
                },
              ]}
            />
          }
        />
        <Route path="calendar" element={<LeaveCalendar leaveRequests={requests} />} />
        <Route
          path="notifications"
          element={
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Notifications</h3>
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
                        onClick={() => handleMarkNotificationRead(n.id)}
                        className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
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
        <Route
          path="profile"
          element={
            <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Student Academic Profile</h3>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Full Name</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{user?.fullName}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Register Number</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{user?.registerNumber}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Department &amp; Class</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{user?.department} ({user?.className})</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Institutional Email</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{user?.email}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Faculty Advisor</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{user?.mentorName}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Leave Entitlement Policy</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{balance.entitledDays} Days (Configurable)</p>
                </div>
              </div>
            </div>
          }
        />
      </Routes>

      <DocumentPreviewModal
        open={Boolean(selectedDocLeave)}
        onClose={() => setSelectedDocLeave(null)}
        leave={selectedDocLeave}
      />
    </DashboardLayout>
  );
}
