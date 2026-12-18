import React, { useMemo, useState, useCallback } from 'react';
import {
  Radio,
  PlusCircle,
  Download,
  Filter,
  Search,
  Calendar,
  UserCircle,
  X,
  Users,
  Clock,
  CheckCircle,
  IndianRupee,
  Edit,
  FileText,
  Upload,
  MessageCircle,
  Trash2,
  Loader2,
  ArrowUpRight,
  Maximize2,
  ArrowLeft,
  Zap,
  Building,
  FileWarning,
  Sparkles,
  UserCheck,
  TrendingUp,
  Check,
  CreditCard,
  Shield,
  CalendarDays,
  ChevronRight,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  formatCurrency,
  formatDateLabel,
  formatPhoneDisplay,
  formatSlotDisplay,
  formatStatusMeta,
  getStudentAppNumberClean,
  getStudentTokenClean,
} from '../../agent/agentFormatters';

const toMillisSafe = (ts) => {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts.seconds) return ts.seconds * 1000;
  if (typeof ts === 'string' || typeof ts === 'number') {
    const p = Date.parse(ts);
    return Number.isNaN(p) ? 0 : p;
  }
  return 0;
};

const formatRelativeTime = (ts) => {
  const ms = toMillisSafe(ts);
  if (!ms) return 'Recent';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

const getBookingSourceLabel = (b = {}) => {
  if (b.collectionName === 'Slot_Bookings') return 'Booked Slots';
  if (b.collectionName === 'Ribosome_Students') return 'Ribosome';
  if (b.collectionName === 'Unacademy_Students') return 'Unacademy';
  if (b.liveRequestId) return 'Live Connect';
  const inst = String(b.institute || '').trim();
  return inst && !/^online/i.test(inst) ? inst : 'Online Portal';
};

export default function DashboardTab({
  bookings,
  loading,
  filteredBookings,
  activeFilter,
  setActiveFilter,
  searchQuery,
  setSearchQuery,
  dateFilter,
  setDateFilter,
  agentFilter,
  setAgentFilter,
  allAgentsList,
  clearFilters,
  exportToExcel,
  pendingCount,
  completedCount,
  totalPaidAmount,
  setIsWalkInModalOpen,
  setSelectedStudent,
  setDocsModalOpen,
  setUploadTarget,
  setIsUploadModalOpen,
  markAsCompleted,
  deleteBooking,
  openPaymentModal,
  openFormDetailsModal,
  employees = [],
  campRequests = [],
  missingRequests = [],
  registeredUsers = [],
  predictorLeads = [],
  setActiveTab,
}) {
  const [isViewAllOpen, setIsViewAllOpen] = useState(false);
  const [scrollLimit, setScrollLimit] = useState(25);
  const [statusQuickFilter, setStatusQuickFilter] = useState('All'); // All | Pending | Completed

  const displayBookings = useMemo(() => {
    if (statusQuickFilter === 'Pending') {
      return filteredBookings.filter((b) => !['Completed', 'Cancelled', 'Absent'].includes(b.status));
    }
    if (statusQuickFilter === 'Completed') {
      return filteredBookings.filter((b) => b.status === 'Completed');
    }
    return filteredBookings;
  }, [filteredBookings, statusQuickFilter]);

  const handleScroll = useCallback(
    (e) => {
      const { scrollTop, scrollHeight, clientHeight } = e.target;
      if (scrollHeight - scrollTop <= clientHeight + 120 && scrollLimit < displayBookings.length) {
        setScrollLimit((prev) => prev + 25);
      }
    },
    [displayBookings.length, scrollLimit]
  );

  // Operational pulse counts across entire platform
  const onlineExperts = useMemo(
    () => employees.filter((e) => e.active !== false && e.isLiveOnline && e.liveStatus === 'online'),
    [employees]
  );
  const activeAgents = useMemo(
    () => employees.filter((e) => e.active !== false),
    [employees]
  );
  const newCampCount = useMemo(
    () => campRequests.filter((c) => c.status === 'New Request').length,
    [campRequests]
  );
  const pendingMissingCount = useMemo(
    () => missingRequests.filter((m) => m.status !== 'Resolved').length,
    [missingRequests]
  );
  const newPredictorCount = useMemo(
    () => predictorLeads.filter((p) => p.status !== 'Contacted' && p.status !== 'Resolved').length,
    [predictorLeads]
  );
  const paidCount = useMemo(
    () => filteredBookings.filter((b) => String(b.paymentStatus || '').toLowerCase() === 'paid').length,
    [filteredBookings]
  );
  const completionRate = useMemo(() => {
    if (!filteredBookings.length) return 0;
    return Math.round((completedCount / filteredBookings.length) * 100);
  }, [completedCount, filteredBookings.length]);

  // 1. Source Distribution Donut Data
  const pieChartData = useMemo(() => {
    if (!filteredBookings.length) return [];
    const counts = {};
    filteredBookings.forEach((b) => {
      const label = getBookingSourceLabel(b);
      counts[label] = (counts[label] || 0) + 1;
    });
    const palette = ['#10B981', '#3B82F6', '#6366F1', '#F59E0B', '#EC4899', '#14B8A6'];
    return Object.entries(counts)
      .map(([name, value], index) => ({
        name,
        value,
        color: palette[index % palette.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredBookings]);

  const totalPieValue = pieChartData.reduce((acc, c) => acc + c.value, 0);

  // 2. Real Date-Wise Applications & Revenue Trend
  const trendChartData = useMemo(() => {
    if (!filteredBookings.length) return [];
    const map = {};
    filteredBookings.forEach((b) => {
      const dateStr = String(b.slotDate || b.selectedDate || '').slice(0, 10);
      if (!dateStr) return;
      if (!map[dateStr]) {
        map[dateStr] = {
          rawDate: dateStr,
          date: formatDateLabel(dateStr).replace(/,\s*\d{4}$/, '') || dateStr,
          total: 0,
          completed: 0,
          slots: 0,
        };
      }
      map[dateStr].total += 1;
      if (b.status === 'Completed') map[dateStr].completed += 1;
      if (b.collectionName === 'Slot_Bookings') map[dateStr].slots += 1;
    });

    return Object.values(map)
      .sort((a, b) => a.rawDate.localeCompare(b.rawDate))
      .slice(-7);
  }, [filteredBookings]);

  // 3. Real Live Activity Stream (Zero hardcoded fake logs)
  const liveActivityFeed = useMemo(() => {
    const events = [];
    bookings.slice(0, 6).forEach((b) => {
      const ts = b.updatedAt || b.timestamp || b.createdAt;
      const isPaid = String(b.paymentStatus || '').toLowerCase() === 'paid';
      events.push({
        id: `bk-${b.collectionName}-${b.id}`,
        title:
          b.status === 'Completed'
            ? `Form submitted • ${b.fullName}`
            : isPaid
              ? `Payment verified (${formatCurrency(b.paymentAmount)}) • ${b.fullName}`
              : b.collectionName === 'Slot_Bookings'
                ? `New slot booked • ${b.fullName}`
                : `New application • ${b.fullName}`,
        subtitle: `${b.exam || 'Exam Form'} • ${getBookingSourceLabel(b)}`,
        timeLabel: formatRelativeTime(ts),
        sortMs: toMillisSafe(ts),
        tone:
          b.status === 'Completed'
            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
            : isPaid
              ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
              : 'bg-blue-50 text-blue-600 border-blue-200',
        icon: b.status === 'Completed' ? CheckCircle : isPaid ? IndianRupee : CalendarDays,
        onClick: () => openFormDetailsModal?.(b),
      });
    });

    campRequests.slice(0, 3).forEach((c) => {
      events.push({
        id: `camp-${c.id}`,
        title: `Camp request • ${c.instituteName || 'Institute'}`,
        subtitle: c.status || 'New Request',
        timeLabel: formatRelativeTime(c.timestamp),
        sortMs: toMillisSafe(c.timestamp),
        tone: 'bg-violet-50 text-violet-600 border-violet-200',
        icon: Building,
        onClick: () => setActiveTab?.('camps'),
      });
    });

    missingRequests.slice(0, 3).forEach((m) => {
      events.push({
        id: `miss-${m.id}`,
        title: `Missing alert • ${m.studentName || m.examName || 'Student'}`,
        subtitle: m.status || 'Open Alert',
        timeLabel: formatRelativeTime(m.timestamp),
        sortMs: toMillisSafe(m.timestamp),
        tone: 'bg-amber-50 text-amber-600 border-amber-200',
        icon: FileWarning,
        onClick: () => setActiveTab?.('missing'),
      });
    });

    return events.sort((a, b) => b.sortMs - a.sortMs).slice(0, 6);
  }, [bookings, campRequests, missingRequests, openFormDetailsModal, setActiveTab]);

  // --- Clean Scannable Table Row ---
  const renderTableRow = (booking) => {
    const hasDocs = Boolean(booking.documents && Object.values(booking.documents).some(Boolean));
    const st = formatStatusMeta(booking.status);
    const token = getStudentTokenClean(booking);
    const appNo = getStudentAppNumberClean(booking);
    const isPaid = String(booking.paymentStatus || '').toLowerCase() === 'paid';
    const feeVal = Number(booking.paymentAmount || 0);
    const isPending = !['Completed', 'Cancelled', 'Absent'].includes(booking.status);

    return (
      <tr
        key={`${booking.collectionName || 'col'}_${booking.id}`}
        className="hover:bg-slate-50/90 transition-colors border-b border-slate-100 last:border-b-0"
      >
        {/* 1. Candidate */}
        <td className="py-3.5 px-4 align-middle">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-black text-sm flex items-center justify-center shrink-0">
              {(booking.fullName || 'S').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 text-sm truncate max-w-[175px]">
                {booking.fullName || 'Student'}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] font-medium text-slate-500">
                <span>{formatPhoneDisplay(booking.mobile)}</span>
                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-bold text-[10px]">
                  {booking.category || 'General'}
                </span>
              </div>
              {booking.assignedTo && booking.assignedTo !== 'Unassigned' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded mt-1">
                  <UserCheck size={10} /> {booking.assignedTo}
                </span>
              )}
            </div>
          </div>
        </td>

        {/* 2. Exam & Source */}
        <td className="py-3.5 px-3.5 align-middle">
          <p className="font-bold text-slate-900 text-sm truncate max-w-[190px]" title={booking.exam}>
            {booking.exam || 'Exam Form'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
            <span className="font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded">
              {getBookingSourceLabel(booking)}
            </span>
            {token && (
              <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
                {token}
              </span>
            )}
          </div>
        </td>

        {/* 3. Schedule */}
        <td className="py-3.5 px-3.5 align-middle">
          <p className="font-bold text-slate-800 text-xs">
            {formatDateLabel(booking.slotDate || booking.selectedDate) || 'Instant'}
          </p>
          <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mt-1">
            <Clock size={11} className="text-slate-400" /> {formatSlotDisplay(booking)}
          </p>
        </td>

        {/* 4. Status & Payment */}
        <td className="py-3.5 px-3.5 align-middle">
          <div className="flex flex-col items-start gap-1.5">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.badgeClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
              {st.label}
            </span>
            <button
              type="button"
              onClick={() => openPaymentModal(booking)}
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border transition-colors ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              {isPaid ? `Paid ${feeVal > 0 ? formatCurrency(feeVal) : ''}` : feeVal > 0 ? `Due ${formatCurrency(feeVal)}` : 'Mark Paid'}
              <Edit size={10} />
            </button>
            {appNo && <span className="text-[10px] font-bold text-indigo-700">ID: {appNo}</span>}
          </div>
        </td>

        {/* 5. Always-Visible Clean Actions */}
        <td className="py-3.5 px-4 align-middle text-right">
          <div className="inline-flex items-center justify-end gap-1.5">
            {hasDocs ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedStudent(booking);
                  setDocsModalOpen(true);
                }}
                className="p-2 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white border border-indigo-100 transition-colors"
                title="View Documents"
              >
                <FileText size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setUploadTarget(booking);
                  setIsUploadModalOpen(true);
                }}
                className="p-2 rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-900 hover:text-white border border-slate-200 transition-colors"
                title="Upload Documents"
              >
                <Upload size={14} />
              </button>
            )}

            {typeof openFormDetailsModal === 'function' && (
              <button
                type="button"
                onClick={() => openFormDetailsModal(booking)}
                className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white border border-blue-100 transition-colors"
                title="Application No, Status & Remarks"
              >
                <Edit size={14} />
              </button>
            )}

            {isPending && (
              <button
                type="button"
                onClick={() => markAsCompleted(booking.id, booking.collectionName)}
                className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 transition-colors"
                title="Mark Filled & Complete"
              >
                <Check size={14} />
              </button>
            )}

            <a
              href={`https://wa.me/91${String(booking.mobile || '').replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Hello ${booking.fullName || 'Student'}, regarding your ${booking.exam || 'exam'} form on Edufills:`)}`}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-lg bg-green-50 text-green-700 hover:bg-green-600 hover:text-white border border-green-200 transition-colors"
              title="WhatsApp Candidate"
            >
              <MessageCircle size={14} />
            </a>

            <button
              type="button"
              onClick={() => deleteBooking(booking.id, booking.collectionName)}
              className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white border border-rose-200 transition-colors"
              title="Delete Record"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  // --- Fullscreen Ledger View ---
  if (isViewAllOpen) {
    return (
      <div className="h-[calc(100vh-110px)] flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden animate-in fade-in">
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsViewAllOpen(false)}
              className="px-3 py-2 bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-xl font-bold text-xs flex items-center gap-1.5"
            >
              <ArrowLeft size={15} /> Back to Command Center
            </button>
            <div>
              <h2 className="text-lg font-black text-slate-900">Full Applications Ledger</h2>
              <p className="text-xs font-semibold text-slate-500">
                Showing {Math.min(scrollLimit, displayBookings.length)} of {displayBookings.length} records
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
          >
            <Download size={14} /> Export Filtered CSV
          </button>
        </div>

        <div className="flex-1 overflow-y-auto" onScroll={handleScroll}>
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] font-black uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Candidate</th>
                <th className="py-3.5 px-3.5">Exam &amp; Source</th>
                <th className="py-3.5 px-3.5">Schedule</th>
                <th className="py-3.5 px-3.5">Stage &amp; Fee</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayBookings.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-12 text-center text-slate-500 font-bold">
                    No records match current filters.
                  </td>
                </tr>
              ) : (
                displayBookings.slice(0, scrollLimit).map(renderTableRow)
              )}
            </tbody>
          </table>
          {scrollLimit < displayBookings.length && (
            <div className="p-5 flex justify-center items-center text-blue-600 font-bold text-xs gap-2">
              <Loader2 className="animate-spin" size={16} /> Loading more records...
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      {/* 1. Executive Header + Quick Commands */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Executive Command Center
            </h1>
            <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full text-[11px] font-bold">
              <Radio size={12} className="text-emerald-500 animate-pulse" /> Real-Time Sync
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Monitor applications, booked slots, expert capacity, revenue, and operational alerts in one workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab?.('payments')}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-all"
          >
            <CreditCard size={14} className="text-indigo-600" /> Payments &amp; Payouts
          </button>
          <button
            type="button"
            onClick={() => setIsWalkInModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-black shadow-sm transition-all active:scale-95"
          >
            <PlusCircle size={15} /> Add Walk-in
          </button>
          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-black shadow-sm transition-all active:scale-95"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* 2. Platform Operational Pulse Strip (Clickable Drilldowns) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: 'Online Experts Live',
            val: `${onlineExperts.length} / ${activeAgents.length}`,
            icon: Zap,
            color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
            tab: 'agentTracker',
          },
          {
            label: 'Camp Requests',
            val: newCampCount > 0 ? `${newCampCount} New` : `${campRequests.length} Total`,
            icon: Building,
            color: newCampCount > 0 ? 'text-indigo-600 bg-indigo-50 border-indigo-200' : 'text-slate-600 bg-slate-50 border-slate-200',
            tab: 'camps',
          },
          {
            label: 'Missing Doc Alerts',
            val: `${pendingMissingCount} Open`,
            icon: FileWarning,
            color: pendingMissingCount > 0 ? 'text-rose-600 bg-rose-50 border-rose-200' : 'text-slate-600 bg-slate-50 border-slate-200',
            tab: 'missing',
          },
          {
            label: 'AI Predictor Leads',
            val: newPredictorCount > 0 ? `${newPredictorCount} New` : `${predictorLeads.length} Total`,
            icon: Sparkles,
            color: 'text-amber-600 bg-amber-50 border-amber-200',
            tab: 'predictor',
          },
          {
            label: 'Registered Students',
            val: registeredUsers.length.toLocaleString('en-IN'),
            icon: Users,
            color: 'text-blue-600 bg-blue-50 border-blue-200',
            tab: 'registeredUsers',
          },
        ].map((pill) => {
          const Icon = pill.icon;
          return (
            <button
              key={pill.label}
              type="button"
              onClick={() => setActiveTab?.(pill.tab)}
              className="text-left bg-white hover:bg-slate-50/80 border border-slate-200/80 hover:border-slate-300 rounded-xl p-3.5 shadow-xs transition-all flex items-center justify-between gap-2.5 group"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 truncate">
                  {pill.label}
                </p>
                <p className="text-sm font-black text-slate-900 mt-0.5 truncate">{pill.val}</p>
              </div>
              <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${pill.color}`}>
                <Icon size={15} />
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Executive KPI Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                Total Applications
              </p>
              <p className="text-3xl font-black text-slate-900 mt-1.5 tracking-tight">
                {filteredBookings.length}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <Users size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Booked Slots: {bookings.filter((b) => b.collectionName === 'Slot_Bookings').length}</span>
            <span className="text-emerald-600 font-bold inline-flex items-center gap-0.5">
              <ArrowUpRight size={13} /> Synced
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                Active In-Queue
              </p>
              <p className="text-3xl font-black text-slate-900 mt-1.5 tracking-tight">{pendingCount}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center">
              <Clock size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Awaiting expert completion</span>
            <button
              type="button"
              onClick={() => setStatusQuickFilter('Pending')}
              className="text-amber-700 font-bold hover:underline"
            >
              Filter Pending
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                Forms Completed
              </p>
              <p className="text-3xl font-black text-slate-900 mt-1.5 tracking-tight">{completedCount}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Completion Rate</span>
            <span className="text-emerald-700 font-black">{completionRate}%</span>
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#0B1220] to-[#172947] rounded-2xl border border-slate-800 p-5 shadow-md text-white flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                Verified Revenue
              </p>
              <p className="text-3xl font-black text-white mt-1.5 tracking-tight">
                {formatCurrency(totalPaidAmount)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 text-emerald-300 flex items-center justify-center">
              <IndianRupee size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>{paidCount} paid applications</span>
            <button
              type="button"
              onClick={() => setActiveTab?.('payments')}
              className="text-emerald-300 font-bold hover:text-emerald-200 inline-flex items-center gap-0.5"
            >
              Ledger <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <TrendingUp size={18} className="text-emerald-600" />
                Applications Volume &amp; Fulfillment
              </h2>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                Daily submissions vs completed forms across all centers
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-bold text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Total
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Completed
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            {trendChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChartData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminTotalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="adminDoneGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  />
                  <Area type="monotone" dataKey="total" name="Total Bookings" stroke="#3B82F6" strokeWidth={2.5} fill="url(#adminTotalGrad)" />
                  <Area type="monotone" dataKey="completed" name="Completed" stroke="#10B981" strokeWidth={2.5} fill="url(#adminDoneGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs font-bold text-slate-400">
                Waiting for date-indexed bookings
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">Source Breakdown</h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">Distribution across channels &amp; institutes</p>
          </div>

          <div className="relative h-48 my-2">
            {pieChartData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={78}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieChartData.map((entry, idx) => (
                        <Cell key={`cell-${idx}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [`${value} applications`, name]}
                      contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', fontWeight: 700, fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-black text-slate-900">{totalPieValue}</span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Forms</span>
                </div>
              </>
            ) : (
              <div className="h-full rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs font-bold text-slate-400">
                No source data yet
              </div>
            )}
          </div>

          <div className="space-y-2">
            {pieChartData.slice(0, 4).map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2 text-slate-600 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="text-slate-900 font-black">
                  {item.value}{' '}
                  <span className="text-slate-400 font-medium">
                    ({totalPieValue ? Math.round((item.value / totalPieValue) * 100) : 0}%)
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Operational Split: Filterable Ledger + Live Activity & Experts On Duty */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Recent Applications Ledger */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
          {/* Filters Toolbar */}
          <div className="p-5 border-b border-slate-200/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Filter size={16} className="text-blue-600" /> Applications Control Table
                </h2>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  Showing {Math.min(10, displayBookings.length)} of {displayBookings.length} filtered applications
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(searchQuery || dateFilter || activeFilter !== 'All' || agentFilter !== 'All' || statusQuickFilter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      clearFilters();
                      setStatusQuickFilter('All');
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 hover:bg-rose-100 flex items-center gap-1"
                  >
                    <X size={12} /> Reset Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setScrollLimit(25);
                    setIsViewAllOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center gap-1.5"
                >
                  <Maximize2 size={13} /> Full Ledger
                </button>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                {['All', 'Slot Bookings', 'Ribosome', 'Unacademy', 'Others'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeFilter === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['All', 'Pending', 'Completed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusQuickFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      statusQuickFilter === st
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search name, phone, token, exam..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              <div className="relative">
                <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={dateFilter ? 'date' : 'text'}
                  placeholder="Filter by date..."
                  onFocus={(e) => { e.target.type = 'date'; }}
                  onBlur={(e) => { if (!e.target.value) e.target.type = 'text'; }}
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 cursor-pointer"
                />
              </div>

              <div className="relative">
                <UserCircle size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={agentFilter}
                  onChange={(e) => setAgentFilter(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 cursor-pointer appearance-none"
                >
                  <option value="All">All Experts</option>
                  {allAgentsList.map((name, i) => (
                    <option key={i} value={name}>{name}</option>
                  ))}
                  <option value="Unassigned">Unassigned</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Candidate</th>
                  <th className="py-3 px-3.5">Exam &amp; Source</th>
                  <th className="py-3 px-3.5">Schedule</th>
                  <th className="py-3 px-3.5">Stage &amp; Fee</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5" className="p-10 text-center text-slate-500 font-bold text-sm">
                      <Loader2 className="animate-spin inline mr-2" size={16} /> Syncing live applications...
                    </td>
                  </tr>
                ) : displayBookings.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-10 text-center text-slate-500 font-bold text-sm">
                      No matching records found.
                    </td>
                  </tr>
                ) : (
                  displayBookings.slice(0, 10).map(renderTableRow)
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Real-Time Activity Stream + Experts On Duty */}
        <div className="xl:col-span-4 space-y-5">
          {/* Live Activity Feed */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Real-Time Activity</h3>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Live Feed
              </span>
            </div>

            {liveActivityFeed.length === 0 ? (
              <p className="text-xs text-slate-400 font-semibold py-6 text-center">No recent events recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {liveActivityFeed.map((ev) => {
                  const Icon = ev.icon;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={ev.onClick}
                      className="w-full text-left flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all"
                    >
                      <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${ev.tone}`}>
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">{ev.title}</p>
                        <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">{ev.subtitle}</p>
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 shrink-0 mt-0.5">{ev.timeLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Experts On Duty */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Shield size={16} className="text-indigo-600" /> Experts Capacity
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab?.('agentTracker')}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Tracker →
              </button>
            </div>

            {activeAgents.length === 0 ? (
              <p className="text-xs text-slate-400 font-semibold py-4 text-center">No active agents configured.</p>
            ) : (
              <div className="space-y-2.5">
                {activeAgents.slice(0, 5).map((emp) => {
                  const isOnline = Boolean(emp.isLiveOnline && emp.liveStatus === 'online');
                  const isBusy = Boolean(emp.isBusy || emp.busy);
                  return (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/70"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{emp.name}</p>
                        <p className="text-[11px] font-medium text-slate-500 truncate">
                          {emp.institute || 'Online Expert'}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                          emp.onBreak
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : isBusy
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : isOnline
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {emp.onBreak ? 'On Break' : isBusy ? 'In Form' : isOnline ? 'Live Free' : 'Offline'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
