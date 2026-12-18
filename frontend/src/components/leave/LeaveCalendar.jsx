import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CALENDAR_EVENTS } from '../../data/mockData';

const STATUS_DOT = {
  PRESENT: 'bg-emerald-500',
  ABSENT: 'bg-rose-500',
  PENDING_LEAVE: 'bg-amber-500',
  APPROVED_LEAVE: 'bg-sky-500',
  HOLIDAY: 'bg-slate-400',
};

export default function LeaveCalendar({ leaveRequests = [] }) {
  const [cursor, setCursor] = useState(new Date(2026, 11, 1)); // Dec 2026

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthName = cursor.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const eventMap = useMemo(() => {
    const map = new Map();
    for (const ev of CALENDAR_EVENTS) {
      map.set(ev.date, ev);
    }
    for (const req of leaveRequests) {
      if (req.startDate) {
        map.set(req.startDate, {
          date: req.startDate,
          status: req.status === 'HOD_APPROVED' ? 'APPROVED_LEAVE' : 'PENDING_LEAVE',
          label: `${req.leaveCode}: ${req.leaveType} (${req.status})`,
        });
      }
    }
    return map;
  }, [leaveRequests]);

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Attendance &amp; Leave Calendar</h3>
          <p className="text-xs text-slate-500">Monthly schedule tracking present sessions, absences, and leave requests.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            aria-label="Previous month"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-36 text-center text-sm font-semibold text-slate-900">{monthName}</span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            aria-label="Next month"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Pending Leave</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Approved Leave</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> Holiday</span>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="py-1">{day}</div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-2">
        {cells.map((day, idx) => {
          if (!day) return <div key={`empty-${idx}`} className="h-16 rounded-xl bg-slate-50/40" />;
          const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const ev = eventMap.get(iso);
          return (
            <div
              key={iso}
              title={ev?.label || 'Scheduled working day'}
              className="flex h-16 flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-2 text-left transition-colors hover:border-indigo-300"
            >
              <span className="text-xs font-semibold text-slate-800">{day}</span>
              {ev && (
                <div className="flex items-center gap-1">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[ev.status] || 'bg-slate-400'}`} />
                  <span className="truncate text-[10px] font-medium text-slate-600">{ev.status.replace(/_/g, ' ')}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
