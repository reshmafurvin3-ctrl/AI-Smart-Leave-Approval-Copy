const VARIANT_STYLES = {
  SUBMITTED: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  UNDER_REVIEW: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  FACULTY_APPROVED: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  HOD_APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  FACULTY_REJECTED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  HOD_REJECTED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  REJECTED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  LOW: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  MEDIUM: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  HIGH: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  EMERGENCY: 'bg-rose-100 text-rose-800 ring-rose-600/30',
  VERIFIED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  WARNING: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  DELAYED_SLA: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  INFO: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  SUCCESS: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

const LABEL_MAP = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  FACULTY_APPROVED: 'Faculty Recommended',
  HOD_APPROVED: 'Approved',
  FACULTY_REJECTED: 'Rejected (Faculty)',
  HOD_REJECTED: 'Rejected (HOD)',
  FULL_DAY: 'Full Day',
  HALF_DAY_AM: 'Half Day (Morning)',
  HALF_DAY_PM: 'Half Day (Afternoon)',
  DELAYED_SLA: 'SLA Overdue',
};

export default function StatusBadge({ value, label, className = '' }) {
  const key = String(value || 'INFO').toUpperCase();
  const styles = VARIANT_STYLES[key] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  const text = label || LABEL_MAP[key] || key.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles} ${className}`}
    >
      {text}
    </span>
  );
}
