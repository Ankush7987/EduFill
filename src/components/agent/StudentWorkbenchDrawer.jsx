import React from 'react';
import {
  X,
  Phone,
  Send,
  Bell,
  FileText,
  Eye,
  Download,
  Upload,
  CheckCircle,
  Clock,
  IndianRupee,
  Edit,
  Check,
  UserCheck,
  Ban,
  CalendarDays,
  Loader2,
} from 'lucide-react';
import {
  ACTIVE_STATUSES,
  DOCUMENT_ITEMS,
  formatCurrency,
  formatDateLabel,
  formatPhoneDisplay,
  formatSlotDisplay,
  formatSourceBadge,
  formatStatusMeta,
  getStudentAppNumberClean,
  getStudentTokenClean,
  isImageUrl,
} from './agentFormatters';
import FormSessionChat from '../FormSessionChat';

export default function StudentWorkbenchDrawer({
  student,
  isOnlineAgent,
  normalizeDocuments,
  extractDocumentUrl,
  replacingDoc,
  onClose,
  onOpenPaymentModal,
  onSendWhatsappToken,
  onSendReminder,
  onDownloadDoc,
  onReplaceFileChange,
  onOpenUploadModal,
  onEditAppNumber,
  onMarkArrived,
  onMarkAbsent,
  onMarkDone,
}) {
  if (!student) return null;

  const docsMap = normalizeDocuments(student?.documents, student?.vaultDocuments);
  const availableDocs = DOCUMENT_ITEMS.map((item) => ({
    ...item,
    url: extractDocumentUrl(docsMap?.[item.key]),
  })).filter((d) => Boolean(d.url));

  const isPaid = String(student?.paymentStatus || '').toLowerCase() === 'paid';
  const feeAmount = Number(student?.paymentAmount || 0);
  const formFeeRs = Math.round(Number(student?.formFeePaise || 0) / 100);
  const fillupRs = Math.round(Number(student?.fillupChargePaise || 0) / 100);
  const token = getStudentTokenClean(student);
  const appNo = getStudentAppNumberClean(student);
  const statusMeta = formatStatusMeta(student?.status);
  const isActive = ACTIVE_STATUSES.includes(student?.status);
  const isCompleted = student?.status === 'Completed';

  const progressSteps = [
    { label: 'Assigned', done: true },
    { label: 'Documents', done: availableDocs.length > 0 },
    { label: 'Fee Settled', done: isPaid },
    { label: 'Form Filled', done: isCompleted },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs animate-in fade-in">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-200/80 flex items-start justify-between gap-4 bg-slate-50/70">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white font-black text-lg flex items-center justify-center shadow-sm shrink-0">
              {(student?.fullName || 'S').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 truncate">
                  {student?.fullName || 'Student'}
                </h3>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-500 mt-1">
                <span>{student?.exam || 'Exam Form'}</span>
                <span>•</span>
                <span>{student?.category || 'General'}</span>
                <span>•</span>
                <span className="text-indigo-700 font-bold">{formatSourceBadge(student)}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                  <CalendarDays size={12} className="text-blue-600" />
                  {formatDateLabel(student?.slotDate || student?.selectedDate)} • {formatSlotDisplay(student)}
                </span>
                {token && (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    Token: {token}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Workbench Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 4-Stage Progress Bar */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
            <div className="grid grid-cols-4 gap-2">
              {progressSteps.map((step, i) => (
                <div key={step.label} className="flex flex-col items-center text-center">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black border ${
                      step.done
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-400 border-slate-300'
                    }`}
                  >
                    {step.done ? <Check size={13} /> : i + 1}
                  </div>
                  <span
                    className={`text-[11px] font-bold mt-1.5 ${
                      step.done ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Communication Quick Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => student?.mobile && window.open(`tel:${student.mobile}`)}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
            >
              <Phone size={14} className="text-slate-600" />
              {formatPhoneDisplay(student?.mobile)}
            </button>
            <button
              type="button"
              onClick={() => onSendWhatsappToken(student)}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                student?.tokenWhatsappSent
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-green-600 text-white border-green-600 hover:bg-green-700'
              }`}
            >
              <Send size={13} />
              {student?.tokenWhatsappSent ? 'Token Sent on WA ✓' : 'Send Token on WA'}
            </button>
            <button
              type="button"
              onClick={() =>
                onSendReminder(student?.mobile, student?.fullName, student?.reportingTime || formatSlotDisplay(student))
              }
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors"
            >
              <Bell size={13} className="text-amber-600" /> Send WA Reminder
            </button>
          </div>

          {/* Payment & Fee Breakdown Card */}
          <div className="rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white shadow-xs">
            <div className="space-y-1">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Fee &amp; Payment Verification
              </p>
              <div className="flex items-center gap-2.5">
                <span className="text-xl font-black text-slate-900">
                  {feeAmount > 0 ? formatCurrency(feeAmount) : formFeeRs + fillupRs > 0 ? formatCurrency(formFeeRs + fillupRs) : 'Fee To Be Set'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                    isPaid
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {isPaid ? <CheckCircle size={12} /> : <Clock size={12} />}
                  {isPaid ? 'Paid & Verified' : 'Payment Due'}
                </span>
              </div>
              {formFeeRs > 0 || fillupRs > 0 ? (
                <p className="text-xs font-medium text-slate-500">
                  Official Form Fee: {formatCurrency(formFeeRs)} • Service Charge: {formatCurrency(fillupRs)}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => onOpenPaymentModal(student)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 ${
                isPaid
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
              }`}
            >
              <IndianRupee size={14} />
              {isPaid ? 'View / Update Fee' : 'Collect / Verify Fee'}
            </button>
          </div>

          {/* Documents Workbench Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <FileText size={16} className="text-indigo-600" />
                Candidate Documents ({availableDocs.length})
              </h4>
              <button
                type="button"
                onClick={() => onOpenUploadModal(student)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 text-xs font-bold"
              >
                <Upload size={13} /> Upload Docs
              </button>
            </div>

            {availableDocs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
                <p className="text-sm font-bold text-slate-700">No documents attached yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload scanned photo, signature, Aadhaar, or marksheets directly for this candidate.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availableDocs.map((docItem) => {
                  const isImg = isImageUrl(docItem.url);
                  const isBusy = replacingDoc === docItem.key;
                  return (
                    <div
                      key={docItem.key}
                      className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        {isImg ? (
                          <a href={docItem.url} target="_blank" rel="noreferrer" className="shrink-0">
                            <img
                              src={docItem.url}
                              alt={docItem.label}
                              className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white"
                            />
                          </a>
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                            <FileText size={20} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-900 truncate">{docItem.label}</p>
                          <p className="text-[11px] font-medium text-slate-500">
                            {isImg ? 'Image Ready' : 'PDF Document'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={docItem.url}
                          target="_blank"
                          rel="noreferrer"
                          className="py-1.5 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1"
                        >
                          <Eye size={12} /> View
                        </a>
                        <button
                          type="button"
                          onClick={() => onDownloadDoc(docItem.url, docItem.label, student?.fullName)}
                          className="py-1.5 px-2 rounded-lg bg-blue-50 border border-blue-100 hover:bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center justify-center gap-1"
                        >
                          <Download size={12} /> Save
                        </button>
                        <label className="py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                          {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                          Crop
                          <input
                            type="file"
                            className="hidden"
                            accept="image/*,application/pdf"
                            onChange={(e) => onReplaceFileChange(e, docItem.key)}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Progress & Secure Student Chat */}
          <FormSessionChat
            bookingId={String(
              student?.liveRequestId ||
                student?.backendRequestId ||
                student?.bookingId ||
                student?.id ||
                ''
            )}
            bookingCollection={
              student?.liveRequestId || student?.backendRequestId
                ? 'LiveRequest'
                : student?.collectionName || 'Slot_Bookings'
            }
            firestoreDocId={String(
              student?.firebaseRequestId || student?.liveRequestId || student?.id || ''
            )}
            role="agent"
            counterpartName={student?.fullName || 'Student'}
          />

          {/* Application Number Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Official Application Number
              </p>
              <p className="text-sm font-black text-slate-900 mt-0.5">
                {appNo || 'Not entered yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEditAppNumber(student)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              <Edit size={13} /> {appNo ? 'Edit No.' : 'Add No.'}
            </button>
          </div>
        </div>

        {/* Sticky Footer Completion Actions */}
        <div className="px-6 py-4 border-t border-slate-200/80 bg-slate-50/90 flex flex-wrap items-center justify-between gap-3">
          {!isOnlineAgent && student?.status === 'Pending' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onMarkArrived(student?.id, student?.collectionName)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold"
              >
                <UserCheck size={14} /> Mark Arrived
              </button>
              <button
                type="button"
                onClick={() => onMarkAbsent(student?.id, student?.collectionName)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
              >
                <Ban size={14} /> Absent
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold"
            >
              Close Workbench
            </button>
          )}

          {isActive && (
            <button
              type="button"
              onClick={() => onMarkDone(student)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-md transition-all active:scale-95"
            >
              <CheckCircle size={16} /> Complete &amp; Mark Done
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
