import React, { useMemo } from 'react';
import {
  Search,
  CalendarDays,
  X,
  FileText,
  Upload,
  Check,
  Send,
  Phone,
  CheckCircle,
  Clock,
  Download,
  ExternalLink,
  Users,
} from 'lucide-react';
import {
  ACTIVE_STATUSES,
  exportStudentsCsv,
  formatCurrency,
  formatDateLabel,
  formatPhoneDisplay,
  formatSlotDisplay,
  formatSourceBadge,
  formatStatusMeta,
  getStudentAppNumberClean,
  getStudentTokenClean,
} from './agentFormatters';

export default function QueueWorkspaceTab({
  mode, // 'active' | 'history'
  loading,
  students,
  dateFilter,
  setDateFilter,
  customDate,
  setCustomDate,
  searchTerm,
  setSearchTerm,
  todayStr,
  yesterdayStr,
  hasAnyDocuments,
  onOpenWorkbench,
  onOpenPaymentModal,
  onSendWhatsappToken,
  onMarkDone,
  onUploadDocs,
}) {
  const scopedStudents = useMemo(() => {
    const byMode = students.filter((s) =>
      mode === 'active'
        ? ACTIVE_STATUSES.includes(s?.status)
        : !ACTIVE_STATUSES.includes(s?.status)
    );

    const byDate = byMode.filter((s) => {
      if (dateFilter === 'all') return true;
      const d = String(s?.slotDate || s?.selectedDate || '').slice(0, 10);
      if (dateFilter === 'today') return d === todayStr;
      if (dateFilter === 'yesterday') return d === yesterdayStr;
      if (dateFilter === 'custom' && customDate) return d === customDate;
      return true;
    });

    if (!searchTerm.trim()) return byDate;
    const term = searchTerm.trim().toLowerCase();
    return byDate.filter((s) =>
      [
        s?.fullName,
        s?.mobile,
        s?.phone,
        s?.exam,
        s?.category,
        s?.institute,
        s?.applicationNumber,
        s?.tokenNumber,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    );
  }, [customDate, dateFilter, mode, searchTerm, students, todayStr, yesterdayStr]);

  const isHistory = mode === 'history';
  const hasFilter = Boolean(searchTerm.trim()) || dateFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* Filter & Export Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {isHistory ? 'Completed & Closed Forms' : 'Active Student Queue'}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
              {isHistory
                ? 'Audit completed submissions, verified payments, and application numbers.'
                : 'Click any row to open the Form Workbench for documents, fee verification, and submission.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
              {scopedStudents.length} {scopedStudents.length === 1 ? 'Record' : 'Records'}
            </span>
            {isHistory && scopedStudents.length > 0 && (
              <button
                type="button"
                onClick={() => exportStudentsCsv(scopedStudents, `edufills-${todayStr}.csv`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs"
              >
                <Download size={13} /> Export CSV
              </button>
            )}
          </div>
        </div>

        {/* Search + Date Pills */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md sm:hidden">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search student, exam, phone..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-8 text-xs font-semibold outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All Dates' },
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setDateFilter(pill.id);
                  setCustomDate('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  dateFilter === pill.id
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                }`}
              >
                {pill.label}
              </button>
            ))}

            <label
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer relative transition-all ${
                dateFilter === 'custom'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
              }`}
            >
              <CalendarDays size={13} />
              <span>{dateFilter === 'custom' && customDate ? formatDateLabel(customDate) : 'Pick Date'}</span>
              <input
                type="date"
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value);
                  setDateFilter(e.target.value ? 'custom' : 'all');
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>

            {hasFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setDateFilter('all');
                  setCustomDate('');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 hover:bg-rose-100"
              >
                <X size={12} /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table / Card List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400 font-semibold text-sm">
          Syncing student records...
        </div>
      ) : scopedStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <Users className="mx-auto text-slate-300 mb-3" size={32} />
          <p className="text-base font-black text-slate-800">
            {hasFilter ? 'No matching student forms' : isHistory ? 'No completed forms yet' : 'Active queue is clear'}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {hasFilter
              ? 'Try clearing your search or date filter.'
              : isHistory
                ? 'Completed forms with application numbers appear here automatically.'
                : 'Accept a Live Request or claim a student from Slot Pool to begin.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Candidate</th>
                  <th className="py-3.5 px-4">Exam &amp; Schedule</th>
                  <th className="py-3.5 px-4">Fee Status</th>
                  <th className="py-3.5 px-4">Stage</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {scopedStudents.map((student) => {
                  const st = formatStatusMeta(student?.status);
                  const token = getStudentTokenClean(student);
                  const appNo = getStudentAppNumberClean(student);
                  const hasDocs = hasAnyDocuments(student?.documents, student?.vaultDocuments);
                  const isPaid = String(student?.paymentStatus || '').toLowerCase() === 'paid';
                  const feeVal = Number(student?.paymentAmount || 0);
                  const dateLabel = formatDateLabel(student?.slotDate || student?.selectedDate);

                  return (
                    <tr
                      key={`${student?.collectionName || 'q'}_${student?.id}`}
                      onClick={() => onOpenWorkbench(student)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      {/* 1. Candidate */}
                      <td className="py-4 px-5 align-middle">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-black flex items-center justify-center shrink-0">
                            {(student?.fullName || 'S').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-900 truncate max-w-[180px]">
                                {student?.fullName || 'Student'}
                              </p>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                {student?.category || 'General'}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Phone size={11} className="text-slate-400" /> {formatPhoneDisplay(student?.mobile)}
                              </span>
                              {token && (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
                                  {token}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Exam & Schedule */}
                      <td className="py-4 px-4 align-middle">
                        <p className="font-bold text-slate-800 truncate max-w-[220px]" title={student?.exam}>
                          {student?.exam || 'Exam Form'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 mt-1">
                          <span className="text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-bold">
                            {formatSourceBadge(student)}
                          </span>
                          <span>{formatSlotDisplay(student)}</span>
                          {dateLabel ? <span>• {dateLabel}</span> : null}
                        </div>
                      </td>

                      {/* 3. Fee */}
                      <td className="py-4 px-4 align-middle" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onOpenPaymentModal(student)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {isPaid ? <CheckCircle size={13} /> : <Clock size={13} />}
                          {isPaid ? `Paid ${feeVal > 0 ? formatCurrency(feeVal) : ''}` : feeVal > 0 ? `Due ${formatCurrency(feeVal)}` : 'Collect Fee'}
                        </button>
                      </td>

                      {/* 4. Stage */}
                      <td className="py-4 px-4 align-middle">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${st.badgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`}></span>
                          {st.label}
                        </span>
                        {appNo && (
                          <p className="text-[11px] font-bold text-indigo-700 mt-1">App No: {appNo}</p>
                        )}
                      </td>

                      {/* 5. Quick Actions */}
                      <td className="py-4 px-5 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => (hasDocs ? onOpenWorkbench(student) : onUploadDocs(student))}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                              hasDocs
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-100'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                            title={hasDocs ? 'Inspect Documents' : 'Upload Documents'}
                          >
                            {hasDocs ? <FileText size={13} /> : <Upload size={13} />}
                            <span className="hidden xl:inline">{hasDocs ? 'Docs' : 'Upload'}</span>
                          </button>

                          {student?.status !== 'Absent' && student?.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => onSendWhatsappToken(student)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                student?.tokenWhatsappSent
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-green-600 text-white border-green-600 hover:bg-green-700'
                              }`}
                              title="Send Digital Token via WhatsApp"
                            >
                              <Send size={12} />
                              <span className="hidden xl:inline">{student?.tokenWhatsappSent ? 'Sent' : 'WA'}</span>
                            </button>
                          )}

                          {ACTIVE_STATUSES.includes(student?.status) && (
                            <button
                              type="button"
                              onClick={() => onMarkDone(student)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all"
                            >
                              <Check size={13} /> Done
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onOpenWorkbench(student)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                            title="Open Form Workbench"
                          >
                            <ExternalLink size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
