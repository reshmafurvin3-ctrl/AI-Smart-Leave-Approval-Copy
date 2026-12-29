import { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Trash2, Upload } from 'lucide-react';

const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function LeaveApplicationForm({ remainingBalance = 9.5, onSubmitLeave }) {
  const fileInputRef = useRef(null);
  const [form, setForm] = useState({
    leaveType: 'Medical',
    durationType: 'FULL_DAY',
    startDate: '',
    endDate: '',
    emergencyMode: 'NORMAL',
    reason: '',
    additionalDescription: '',
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const isHalfDay = form.durationType !== 'FULL_DAY';

  const calculatedDays = useMemo(() => {
    if (!form.startDate) return 0;
    if (isHalfDay) return 0.5;
    if (!form.endDate) return 0;
    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  }, [form.startDate, form.endDate, isHalfDay]);

  function updateField(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'durationType' && value !== 'FULL_DAY' && prev.startDate) {
        next.endDate = prev.startDate;
      }
      if (name === 'startDate' && next.durationType !== 'FULL_DAY') {
        next.endDate = value;
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setFeedback(null);
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setErrors((prev) => ({ ...prev, document: 'Only PDF, JPG, JPEG, or PNG files are allowed.' }));
      event.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrors((prev) => ({ ...prev, document: 'Supporting document must be 5 MB or smaller.' }));
      event.target.value = '';
      return;
    }
    setSelectedFile(file);
    setErrors((prev) => ({ ...prev, document: undefined }));
  }

  function clearFile() {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validate() {
    const nextErrors = {};
    if (!form.startDate) nextErrors.startDate = 'From date is required.';
    if (!isHalfDay && !form.endDate) nextErrors.endDate = 'To date is required.';
    if (form.startDate && !isHalfDay && form.endDate && new Date(form.endDate) < new Date(form.startDate)) {
      nextErrors.endDate = 'To date cannot be earlier than From date.';
    }
    if (!form.reason.trim() || form.reason.trim().length < 8) {
      nextErrors.reason = 'Please provide a clear reason (at least 8 characters).';
    }
    if (form.leaveType === 'Medical' && !selectedFile) {
      nextErrors.document = 'Supporting medical proof is required for Medical leave.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await new Promise((r) => setTimeout(r, 350));
      const newEntry = {
        ...form,
        endDate: isHalfDay ? form.startDate : form.endDate,
        leaveDays: calculatedDays,
        documentName: selectedFile ? selectedFile.name : null,
        documentType: selectedFile ? selectedFile.type : null,
        documentSizeKb: selectedFile ? Math.max(1, Math.round(selectedFile.size / 1024)) : 0,
      };
      await onSubmitLeave?.(newEntry);
      setFeedback({
        type: 'success',
        text: `Leave application submitted (${calculatedDays} ${calculatedDays === 1 ? 'day' : 'days'}) added to this local preview only.`,
      });
      setForm({
        leaveType: 'Medical',
        durationType: 'FULL_DAY',
        startDate: '',
        endDate: '',
        emergencyMode: 'NORMAL',
        reason: '',
        additionalDescription: '',
      });
      clearFile();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to submit leave application.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="text-base font-semibold text-slate-900">New Leave Application</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Available policy balance: <strong className="text-slate-800">{remainingBalance} days</strong>. Supports full-day, half-day sessions, and emergency escalation.
        </p>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="leaveType" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Leave Type
            </label>
            <select
              id="leaveType"
              value={form.leaveType}
              onChange={(e) => updateField('leaveType', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="Medical">Medical</option>
              <option value="Personal">Personal</option>
              <option value="Family">Family</option>
              <option value="Academic">Academic / On-Duty</option>
              <option value="Emergency">Emergency</option>
            </select>
          </div>

          <div>
            <label htmlFor="durationType" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Duration Mode
            </label>
            <select
              id="durationType"
              value={form.durationType}
              onChange={(e) => updateField('durationType', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="FULL_DAY">Full Day</option>
              <option value="HALF_DAY_AM">Half Day — Morning Session</option>
              <option value="HALF_DAY_PM">Half Day — Afternoon Session</option>
            </select>
          </div>

          <div>
            <label htmlFor="emergencyMode" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Priority Level
            </label>
            <select
              id="emergencyMode"
              value={form.emergencyMode}
              onChange={(e) => updateField('emergencyMode', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="NORMAL">Standard Review</option>
              <option value="EMERGENCY">Emergency (Immediate Alert)</option>
            </select>
          </div>

          <div>
            <label htmlFor="startDate" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              From Date
            </label>
            <input
              id="startDate"
              type="date"
              value={form.startDate}
              onChange={(e) => updateField('startDate', e.target.value)}
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                errors.startDate
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {errors.startDate && <p className="mt-1 text-xs font-medium text-rose-600">{errors.startDate}</p>}
          </div>

          <div>
            <label htmlFor="endDate" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              To Date
            </label>
            <input
              id="endDate"
              type="date"
              disabled={isHalfDay}
              value={isHalfDay ? form.startDate : form.endDate}
              onChange={(e) => updateField('endDate', e.target.value)}
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500 ${
                errors.endDate
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {errors.endDate && <p className="mt-1 text-xs font-medium text-rose-600">{errors.endDate}</p>}
          </div>

          <div className="flex flex-col justify-end">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                Computed Duration
              </span>
              <p className="text-base font-bold text-indigo-950">
                {calculatedDays} {calculatedDays === 1 ? 'Day' : 'Days'}
              </p>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="reason" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Reason for Leave <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="reason"
            rows={3}
            value={form.reason}
            onChange={(e) => updateField('reason', e.target.value)}
            placeholder="Describe the reason clearly (e.g., viral fever with doctor consultation, IEEE symposium participation)..."
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              errors.reason
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
            }`}
          />
          {errors.reason && <p className="mt-1 text-xs font-medium text-rose-600">{errors.reason}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Supporting Document {form.leaveType === 'Medical' && <span className="text-rose-500">* (Required for Medical)</span>}
          </label>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
            <input
              ref={fileInputRef}
              id="leave-proof-upload"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="hidden"
            />
            <label
              htmlFor="leave-proof-upload"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
            >
              <Upload className="h-4 w-4" />
              {selectedFile ? 'Replace File' : 'Upload Proof'}
            </label>

            {selectedFile ? (
              <div className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <FileText className="h-4 w-4 text-indigo-600" />
                  <span className="font-medium">{selectedFile.name}</span>
                  <span className="text-slate-400">({Math.max(1, Math.round(selectedFile.size / 1024))} KB)</span>
                </div>
                <button
                  type="button"
                  onClick={clearFile}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-500">PDF, JPG, JPEG, or PNG up to 5 MB.</span>
            )}
          </div>
          {errors.document && <p className="mt-1 text-xs font-medium text-rose-600">{errors.document}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Add to preview'}
          </button>
        </div>
      </form>
    </div>
  );
}
