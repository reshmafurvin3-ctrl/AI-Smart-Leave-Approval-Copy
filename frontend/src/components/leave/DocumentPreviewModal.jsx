import { CheckCircle2, FileText, ScanSearch, XCircle } from 'lucide-react';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

export default function DocumentPreviewModal({ open, onClose, leave, canVerify = false, onVerifyDocument }) {
  if (!leave) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Supporting Document Review"
      subtitle={`${leave.leaveCode} • ${leave.studentName} (${leave.registerNumber})`}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{leave.documentName || 'No document attached'}</p>
              <p className="text-xs text-slate-500">
                {leave.documentType || 'N/A'} • {leave.documentSizeKb ? `${leave.documentSizeKb} KB` : '0 KB'}
              </p>
            </div>
          </div>
          <StatusBadge value={leave.documentVerified || 'PENDING'} />
        </div>

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
            <ScanSearch className="h-4 w-4" />
            OCR &amp; Storage Preview
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Signed Supabase Storage URL retrieval and automated OCR text extraction will run via the Python FastAPI backend in Phases 4 &amp; 7.
          </p>
        </div>

        {canVerify && leave.documentName && leave.documentVerified === 'PENDING' && (
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => onVerifyDocument?.(leave.id, 'REJECTED')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <XCircle className="h-4 w-4" /> Reject Proof
            </button>
            <button
              type="button"
              onClick={() => onVerifyDocument?.(leave.id, 'VERIFIED')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" /> Verify Proof
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
