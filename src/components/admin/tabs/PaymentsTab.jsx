import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  Banknote,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  Filter,
  GraduationCap,
  History,
  IndianRupee,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../../../firebase';
import { formatApiError, getApiBaseUrl } from '../../../utils/apiBase';

const API_BASE = getApiBaseUrl();

function formatInr(paise) {
  const inr = Number(paise || 0) / 100;
  return `₹${inr.toLocaleString('en-IN', {
    minimumFractionDigits: inr % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatIst(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getIstKeyOffset(offsetDays = 0) {
  const dt = new Date(Date.now() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function getIstMonthStartKey() {
  const today = getIstKeyOffset(0);
  return `${today.slice(0, 7)}-01`;
}

const STATUS_BADGE = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  created: 'bg-amber-50 text-amber-700 border-amber-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  refunded: 'bg-purple-50 text-purple-700 border-purple-200',
};

const SOURCE_BADGE = {
  online: 'bg-sky-50 text-sky-700 border-sky-200',
  'counter-cash': 'bg-amber-50 text-amber-800 border-amber-200',
  'counter-upi': 'bg-teal-50 text-teal-800 border-teal-200',
};

export default function PaymentsTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  // Organized Workspace Sub-Tabs
  const [activeSection, setActiveSection] = useState('transactions');

  // Rich Filters & Pagination for High Daily Volume
  const [datePreset, setDatePreset] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [instituteFilter, setInstituteFilter] = useState('All');
  const [agentFilter, setAgentFilter] = useState('all');
  const [examFilter, setExamFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Payout Config
  const [payoutRupeesInput, setPayoutRupeesInput] = useState('50');
  const [savingConfig, setSavingConfig] = useState(false);

  // Live Website Exam Fee Catalog & Per-Exam Editor
  const [examFees, setExamFees] = useState([]);
  const [examFeesError, setExamFeesError] = useState('');
  const [feeCategories, setFeeCategories] = useState(['General', 'OBC', 'EWS', 'SC', 'ST', 'Female / PwD']);
  const [defaultFillupRupees, setDefaultFillupRupees] = useState('50');
  const [examFeeDrafts, setExamFeeDrafts] = useState({});
  const [savingExamId, setSavingExamId] = useState('');
  const [examSearchTerm, setExamSearchTerm] = useState('');
  const [examConfigFilter, setExamConfigFilter] = useState('all');
  const [addExamModalOpen, setAddExamModalOpen] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamFillup, setNewExamFillup] = useState('50');
  const [newExamCatFees, setNewExamCatFees] = useState({
    General: '1700',
    OBC: '1600',
    EWS: '1600',
    SC: '1000',
    ST: '1000',
    'Female / PwD': '1000',
  });

  // Custom Shareable Payment Requests
  const [customRequests, setCustomRequests] = useState([]);
  const [customReqStatusFilter, setCustomReqStatusFilter] = useState('all');
  const [customReqSearch, setCustomReqSearch] = useState('');
  const [customReqModalOpen, setCustomReqModalOpen] = useState(false);
  const [creatingCustomReq, setCreatingCustomReq] = useState(false);
  const [latestCreatedReq, setLatestCreatedReq] = useState(null);
  const [customReqForm, setCustomReqForm] = useState({
    examId: '',
    title: '',
    category: 'General',
    formFeeRupees: '',
    fillupChargeRupees: '50',
    studentName: '',
    studentPhone: '',
    note: '',
  });

  // Counter Payment Modal
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterForm, setCounterForm] = useState({
    bookingId: '',
    bookingCollection: '',
    source: 'counter-cash',
    amountRupees: '',
    note: '',
  });
  const [submittingCounter, setSubmittingCounter] = useState(false);

  // Refund Modal
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundRupees, setRefundRupees] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  // Inspector / Audit Modal
  const [auditTarget, setAuditTarget] = useState(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPayouts, setExportingPayouts] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const getAuthHeader = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Admin/Staff Firebase session required.');
    }
    const token = await currentUser.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }, []);

  const buildFilterQueryString = useCallback(
    (includePagination = true) => {
      const params = new URLSearchParams();
      if (dateFilter) params.set('date', dateFilter);
      if (!dateFilter && startDate) params.set('startDate', startDate);
      if (!dateFilter && endDate) params.set('endDate', endDate);
      if (instituteFilter && instituteFilter !== 'All') params.set('institute', instituteFilter);
      if (agentFilter && agentFilter !== 'all') params.set('agent', agentFilter);
      if (examFilter && examFilter !== 'all') params.set('exam', examFilter);
      if (categoryFilter && categoryFilter !== 'all') params.set('category', categoryFilter);
      if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
      if (sourceFilter && sourceFilter !== 'all') params.set('source', sourceFilter);
      if (sortBy && sortBy !== 'newest') params.set('sortBy', sortBy);
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (includePagination) {
        params.set('page', String(page));
        params.set('limit', String(pageSize));
      }
      return params.toString();
    },
    [
      dateFilter,
      startDate,
      endDate,
      instituteFilter,
      agentFilter,
      examFilter,
      categoryFilter,
      statusFilter,
      sourceFilter,
      sortBy,
      debouncedSearch,
      page,
      pageSize,
    ]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers = await getAuthHeader();
      const qs = buildFilterQueryString(true);
      const res = await fetch(`${API_BASE}/api/payments/dashboard/summary?${qs}`, {
        headers,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Failed to load payments (${res.status})`);
      }
      setData(json);
      if (typeof json.payoutPerFormPaise === 'number') {
        setPayoutRupeesInput(String(json.payoutPerFormPaise / 100));
      }
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to load payment dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [getAuthHeader, buildFilterQueryString]);

  const applyExamCatalogToState = useCallback((list, cats, defaultFillupPaise = 5000) => {
    setExamFees(list);
    setFeeCategories(cats);
    if (typeof defaultFillupPaise === 'number') {
      setDefaultFillupRupees(String(Math.round(defaultFillupPaise / 100)));
    }
    const nextDrafts = {};
    for (const item of list) {
      const catObj = {};
      for (const c of cats) {
        catObj[c] = String(Math.round(Number(item.categoryFeesPaise?.[c] || 0) / 100));
      }
      nextDrafts[item.examId] = {
        fillupChargeRupees: String(Math.round(Number(item.fillupChargePaise || 0) / 100)),
        categoryFeesRupees: catObj,
      };
    }
    setExamFeeDrafts(nextDrafts);
  }, []);

  const loadExamFees = useCallback(async () => {
    setExamFeesError('');
    const defaultCats = ['General', 'OBC', 'EWS', 'SC', 'ST', 'Female / PwD'];

    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/exam-fees`, { headers });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        const list = Array.isArray(json.exams) ? json.exams : [];
        const cats = Array.isArray(json.categories) && json.categories.length ? json.categories : defaultCats;
        applyExamCatalogToState(list, cats, json.defaultFillupChargePaise ?? 5000);
        return;
      }

      const authNotice = json?.message || `HTTP ${res.status}`;
      const pubRes = await fetch(`${API_BASE}/api/payments/pricing`, { cache: 'no-store' }).catch(() => null);
      const pubJson = await pubRes?.json().catch(() => ({}));
      if (pubRes?.ok && pubJson?.success && Array.isArray(pubJson.exams)) {
        const cats = Array.isArray(pubJson.categories) && pubJson.categories.length ? pubJson.categories : defaultCats;
        applyExamCatalogToState(pubJson.exams, cats, pubJson.defaultFillupChargePaise ?? 5000);
        setExamFeesError(`Showing live exams (${authNotice}).`);
        return;
      }

      const examsRes = await fetch(`${API_BASE}/api/exams?limit=100`, { cache: 'no-store' }).catch(() => null);
      const examsJson = await examsRes?.json().catch(() => ({}));
      const rawExams = Array.isArray(examsJson)
        ? examsJson
        : examsJson?.items || examsJson?.exams || examsJson?.data || [];

      if (examsRes?.ok && Array.isArray(rawExams)) {
        const parseInrPaise = (txt) => {
          const match = String(txt || '').replace(/,/g, '').match(/\d+/);
          return match ? Number(match[0]) * 100 : 18000;
        };
        const mapped = rawExams
          .filter((ex) => {
            if (ex.isPublished === false) return false;
            const st = String(ex.status || '').toLowerCase();
            const dst = String(ex.displayStatus || ex.stageStatus || '').toLowerCase();
            if (st === 'expired' || dst === 'closed') return false;
            return true;
          })
          .map((ex) => {
            const fb = Array.isArray(ex.feeBreakdown) ? ex.feeBreakdown : [];
            const catFees = {};
            for (const c of defaultCats) {
              const firstWord = c.split(/[\s/]+/)[0].toLowerCase();
              const matchedRow = fb.find((r) => String(r?.label || '').toLowerCase().includes(firstWord));
              catFees[c] = matchedRow ? parseInrPaise(matchedRow.amount) : parseInrPaise(ex.fees || ex.applicationFee);
            }
            return {
              examId: String(ex._id || ex.id || ''),
              slug: ex.slug || '',
              title: ex.title || ex.examName || 'Untitled Exam',
              category: ex.category || 'Sarkari',
              displayStatus: ex.displayStatus || 'Open',
              isPublished: ex.isPublished !== false,
              fillupChargePaise: 5000,
              categoryFeesPaise: catFees,
            };
          });
        applyExamCatalogToState(mapped, defaultCats, 5000);
        setExamFeesError(`Live exams loaded (${authNotice}). Deploy backend to enable saving custom fees.`);
      } else {
        setExamFeesError(authNotice);
      }
    } catch (err) {
      setExamFeesError(formatApiError(err, 'Unable to load live website exams.'));
    }
  }, [getAuthHeader, applyExamCatalogToState]);

  const loadCustomRequests = useCallback(async () => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/payment-requests`, { headers });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && Array.isArray(json.requests)) {
        setCustomRequests(json.requests);
      }
    } catch (_) {}
  }, [getAuthHeader]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadExamFees();
    loadCustomRequests();
  }, [loadExamFees, loadCustomRequests]);

  const applyDatePreset = (preset) => {
    setDatePreset(preset);
    setPage(1);
    if (preset === 'today') {
      const today = getIstKeyOffset(0);
      setDateFilter(today);
      setStartDate('');
      setEndDate('');
    } else if (preset === 'yesterday') {
      const yest = getIstKeyOffset(-1);
      setDateFilter(yest);
      setStartDate('');
      setEndDate('');
    } else if (preset === '7d') {
      setDateFilter('');
      setStartDate(getIstKeyOffset(-6));
      setEndDate(getIstKeyOffset(0));
    } else if (preset === 'month') {
      setDateFilter('');
      setStartDate(getIstMonthStartKey());
      setEndDate(getIstKeyOffset(0));
    } else {
      setDateFilter('');
      setStartDate('');
      setEndDate('');
    }
  };

  const resetAllFilters = () => {
    setDatePreset('all');
    setDateFilter('');
    setStartDate('');
    setEndDate('');
    setInstituteFilter('All');
    setAgentFilter('all');
    setExamFilter('all');
    setCategoryFilter('all');
    setSourceFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    dateFilter ||
      startDate ||
      endDate ||
      instituteFilter !== 'All' ||
      agentFilter !== 'all' ||
      examFilter !== 'all' ||
      categoryFilter !== 'all' ||
      sourceFilter !== 'all' ||
      statusFilter !== 'all' ||
      sortBy !== 'newest' ||
      searchInput
  );

  const handleCopyText = async (text, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(String(text || ''));
      showToast('success', `${label}: ${text}`);
    } catch (_) {
      showToast('error', `Copy manually: ${text}`);
    }
  };

  const handleCopyExamGeneralToAll = (examId) => {
    setExamFeeDrafts((prev) => {
      const cur = prev[examId] || { fillupChargeRupees: '50', categoryFeesRupees: {} };
      const genVal = cur.categoryFeesRupees?.General ?? '0';
      const nextCats = {};
      for (const cat of feeCategories) {
        nextCats[cat] = genVal;
      }
      return {
        ...prev,
        [examId]: {
          ...cur,
          categoryFeesRupees: nextCats,
        },
      };
    });
  };

  const getShareUrl = (sharePath) => {
    if (typeof window === 'undefined') return sharePath;
    return `${window.location.origin}${sharePath}`;
  };

  const handleCopyShareLink = async (reqItem) => {
    const url = getShareUrl(reqItem.sharePath || `/pay/${reqItem.requestId}`);
    await handleCopyText(url, `Copied link for ${reqItem.requestId}`);
  };

  const handleWhatsAppShare = (reqItem) => {
    const url = getShareUrl(reqItem.sharePath || `/pay/${reqItem.requestId}`);
    const totalStr = formatInr(reqItem.amountPaise);
    const msg = `Namaste${reqItem.studentName ? ` ${reqItem.studentName}` : ''}! Your Edufills payment request for *${reqItem.title}* (${reqItem.category || 'General'}) of *${totalStr}* (Form Fee ${formatInr(reqItem.formFeePaise)} + Fillup ${formatInr(reqItem.fillupChargePaise)}) is ready. Pay securely & get instant receipt here: ${url}`;
    const phoneDigits = String(reqItem.studentPhone || '').replace(/\D/g, '').slice(-10);
    const waUrl = phoneDigits.length === 10
      ? `https://wa.me/91${phoneDigits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async (reqItem) => {
    const url = getShareUrl(reqItem.sharePath || `/pay/${reqItem.requestId}`);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Edufills Payment Request — ${reqItem.title}`,
          text: `Pay ${formatInr(reqItem.amountPaise)} for ${reqItem.title} (${reqItem.category || 'General'})`,
          url,
        });
        return;
      } catch (_) {}
    }
    handleCopyShareLink(reqItem);
  };

  const handleCreateCustomRequest = async (e) => {
    e.preventDefault();
    if (!customReqForm.title.trim()) {
      showToast('error', 'Please enter a title or pick a live exam.');
      return;
    }
    const formFeePaise = Math.max(0, Math.round(Number(customReqForm.formFeeRupees || 0) * 100));
    const fillupChargePaise = Math.max(0, Math.round(Number(customReqForm.fillupChargeRupees || 0) * 100));
    if (formFeePaise + fillupChargePaise < 100) {
      showToast('error', 'Total amount (Form Fee + Fillup Charge) must be at least ₹1.');
      return;
    }

    setCreatingCustomReq(true);
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/payment-requests`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: customReqForm.examId,
          title: customReqForm.title.trim(),
          exam: customReqForm.title.trim(),
          category: customReqForm.category,
          formFeePaise,
          fillupChargePaise,
          studentName: customReqForm.studentName.trim(),
          studentPhone: customReqForm.studentPhone.trim(),
          note: customReqForm.note.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Unable to create payment request.');
      }
      setLatestCreatedReq(json.paymentRequest);
      showToast('success', `Custom Payment Link Created (${json.paymentRequest?.requestId})`);
      loadCustomRequests();
    } catch (err) {
      showToast('error', formatApiError(err, 'Unable to create custom payment request.'));
    } finally {
      setCreatingCustomReq(false);
    }
  };

  const handleCancelCustomRequest = async (requestId) => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(
        `${API_BASE}/api/payments/dashboard/payment-requests/${encodeURIComponent(requestId)}/cancel`,
        {
          method: 'PATCH',
          headers,
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Cancel failed.');
      showToast('success', `Cancelled ${requestId}`);
      loadCustomRequests();
    } catch (err) {
      showToast('error', formatApiError(err, 'Failed to cancel payment request.'));
    }
  };

  const handleExamDraftChange = (examId, field, value, categoryKey = null) => {
    setExamFeeDrafts((prev) => {
      const current = prev[examId] || { fillupChargeRupees: '50', categoryFeesRupees: {} };
      if (field === 'fillup') {
        return { ...prev, [examId]: { ...current, fillupChargeRupees: value } };
      }
      return {
        ...prev,
        [examId]: {
          ...current,
          categoryFeesRupees: { ...current.categoryFeesRupees, [categoryKey]: value },
        },
      };
    });
  };

  const handleSaveSingleExamFee = async (examItem) => {
    const draft = examFeeDrafts[examItem.examId];
    if (!draft) return;
    setSavingExamId(examItem.examId);
    try {
      const fillupChargePaise = Math.max(0, Math.round(Number(draft.fillupChargeRupees || 0) * 100));
      const categoryFeesPaise = {};
      for (const cat of feeCategories) {
        categoryFeesPaise[cat] = Math.max(0, Math.round(Number(draft.categoryFeesRupees?.[cat] || 0) * 100));
      }

      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/exam-fees`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: examItem.examId,
          slug: examItem.slug || '',
          title: examItem.title,
          fillupChargePaise,
          categoryFeesPaise,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Only admins can update exam pricing.');
      }
      showToast('success', `Saved fees & fillup charge for ${examItem.title}`);
      await loadExamFees();
    } catch (err) {
      showToast('error', formatApiError(err, 'Unable to save exam fee pricing.'));
    } finally {
      setSavingExamId('');
    }
  };

  const handleDeleteCustomExamFee = async (examItem) => {
    const id = String(examItem?.examId || '').trim();
    if (!id) return;
    setSavingExamId(id);
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/exam-fees/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Unable to remove exam fee schedule.');
      }
      showToast('success', `Removed fee schedule for ${examItem.title}`);
      await loadExamFees();
    } catch (err) {
      showToast('error', formatApiError(err, 'Failed to remove exam fee schedule.'));
    } finally {
      setSavingExamId('');
    }
  };

  const handleSaveCustomExamSchedule = async (e) => {
    e.preventDefault();
    const cleanTitle = newExamTitle.trim();
    if (!cleanTitle) {
      showToast('error', 'Enter exam name (e.g. NEET UG).');
      return;
    }
    const slug = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const examId = slug === 'neet-ug' || slug === 'neet' ? 'core:neet' : `custom:${slug}`;
    const fillupChargePaise = Math.max(0, Math.round(Number(newExamFillup || 0) * 100));
    const categoryFeesPaise = {};
    for (const cat of feeCategories) {
      categoryFeesPaise[cat] = Math.max(0, Math.round(Number(newExamCatFees?.[cat] || 0) * 100));
    }
    setSavingExamId(examId);
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/exam-fees`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId, slug, title: cleanTitle, fillupChargePaise, categoryFeesPaise }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Unable to save exam fee.');
      showToast('success', `Saved category fees & fillup charge for ${cleanTitle}`);
      setAddExamModalOpen(false);
      setNewExamTitle('');
      await loadExamFees();
    } catch (err) {
      showToast('error', formatApiError(err, 'Failed to save exam fees.'));
    } finally {
      setSavingExamId('');
    }
  };

  const handleSaveDefaultFillup = async () => {
    setSavingExamId('__default__');
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/exam-fees`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultFillupChargePaise: Math.max(0, Math.round(Number(defaultFillupRupees || 0) * 100)),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Update failed.');
      showToast('success', `Default Edufills fillup charge set to ₹${defaultFillupRupees}`);
      await loadExamFees();
    } catch (err) {
      showToast('error', formatApiError(err, 'Only admins can update default fillup fee.'));
    } finally {
      setSavingExamId('');
    }
  };

  const handleSavePayoutConfig = async (e) => {
    e.preventDefault();
    const rupees = Number(payoutRupeesInput);
    if (!Number.isFinite(rupees) || rupees < 0 || rupees > 10000) {
      showToast('error', 'Enter a valid payout between ₹0 and ₹10,000 per form.');
      return;
    }
    setSavingConfig(true);
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE}/api/payments/dashboard/config`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ payoutPerFormPaise: Math.round(rupees * 100) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Failed to update payout rate.');
      }
      showToast('success', `Staff payout updated to ${formatInr(json.payoutPerFormPaise)} / form.`);
      loadDashboard();
    } catch (err) {
      showToast('error', formatApiError(err, 'Only admins can update staff payout rates.'));
    } finally {
      setSavingConfig(false);
    }
  };

  const downloadAuthenticatedCsv = async (endpointPath, fallbackName, setBusy) => {
    setBusy(true);
    try {
      const headers = await getAuthHeader();
      const qs = buildFilterQueryString(false);
      const res = await fetch(`${API_BASE}${endpointPath}?${qs}`, { headers });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message || 'CSV export failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('success', `${fallbackName} downloaded.`);
    } catch (err) {
      showToast('error', formatApiError(err, 'Unable to export CSV.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRecordCounterPayment = async (e) => {
    e.preventDefault();
    if (!counterForm.bookingId.trim()) {
      showToast('error', 'Booking / Request ID is required.');
      return;
    }
    setSubmittingCounter(true);
    try {
      const headers = await getAuthHeader();
      const payload = {
        bookingId: counterForm.bookingId.trim(),
        source: counterForm.source,
        note: counterForm.note.trim() || 'Collected at counter',
      };
      if (counterForm.bookingCollection) {
        payload.bookingCollection = counterForm.bookingCollection;
      }
      if (counterForm.amountRupees !== '') {
        const rupees = Number(counterForm.amountRupees);
        if (!Number.isFinite(rupees) || rupees < 1) {
          throw new Error('Custom counter amount must be at least ₹1.');
        }
        payload.amountPaise = Math.round(rupees * 100);
      }

      const res = await fetch(`${API_BASE}/api/payments/counter-paid`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Failed to record counter payment.');
      }
      setCounterModalOpen(false);
      setCounterForm({
        bookingId: '',
        bookingCollection: '',
        source: 'counter-cash',
        amountRupees: '',
        note: '',
      });
      showToast('success', `Counter payment recorded: ${json.payment?.paymentId || ''}`);
      loadDashboard();
    } catch (err) {
      showToast('error', formatApiError(err, 'Failed to record counter payment.'));
    } finally {
      setSubmittingCounter(false);
    }
  };

  const handleSubmitRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    if (refundReason.trim().length < 3) {
      showToast('error', 'Please enter a refund reason (at least 3 characters).');
      return;
    }

    setSubmittingRefund(true);
    try {
      const headers = await getAuthHeader();
      const body = { reason: refundReason.trim() };
      if (refundRupees !== '') {
        const rupees = Number(refundRupees);
        if (!Number.isFinite(rupees) || rupees < 1) {
          throw new Error('Refund amount must be at least ₹1.');
        }
        body.amountPaise = Math.round(rupees * 100);
      }

      const res = await fetch(
        `${API_BASE}/api/payments/admin/${encodeURIComponent(refundTarget.paymentId)}/refund`,
        {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Refund failed.');
      }
      setRefundTarget(null);
      setRefundReason('');
      setRefundRupees('');
      showToast('success', `Refund processed (${json.refundId || json.payment?.refundId || 'Logged'}).`);
      loadDashboard();
    } catch (err) {
      showToast('error', formatApiError(err, 'Refund failed.'));
    } finally {
      setSubmittingRefund(false);
    }
  };

  const today = data?.todaySummary || {};
  const counts = data?.statusCounts || {};
  const recon = data?.reconciliation || {};
  const dailyBreakdown = Array.isArray(data?.dailyBreakdown) ? data.dailyBreakdown : [];
  const payouts = Array.isArray(data?.employeePayouts) ? data.employeePayouts : [];
  const payments = Array.isArray(data?.payments) ? data.payments : [];
  const institutes = Array.isArray(data?.institutes) ? data.institutes : ['All'];
  const agentsList = Array.isArray(data?.agents) ? data.agents : [];
  const examsList = Array.isArray(data?.exams) ? data.exams : [];
  const categoriesList = Array.isArray(data?.categories) ? data.categories : [];
  const pagination = data?.pagination || { page: 1, limit: pageSize, totalPages: 1, total: 0 };

  const filteredExamFees = useMemo(() => {
    const q = examSearchTerm.trim().toLowerCase();
    return examFees.filter((ex) => {
      if (q && !`${ex.title} ${ex.conductingBody || ''} ${ex.category || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      if (examConfigFilter === 'configured' && !ex.hasCustomConfig) return false;
      if (examConfigFilter === 'default' && ex.hasCustomConfig) return false;
      return true;
    });
  }, [examFees, examSearchTerm, examConfigFilter]);

  const filteredCustomRequests = useMemo(() => {
    const q = customReqSearch.trim().toLowerCase();
    return customRequests.filter((reqItem) => {
      if (customReqStatusFilter !== 'all' && reqItem.status !== customReqStatusFilter) return false;
      if (!q) return true;
      return `${reqItem.requestId} ${reqItem.title} ${reqItem.studentName || ''} ${reqItem.studentPhone || ''} ${reqItem.category || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [customRequests, customReqStatusFilter, customReqSearch]);

  const startItemIdx = pagination.total > 0 ? (pagination.page - 1) * (pagination.limit || pageSize) + 1 : 0;
  const endItemIdx = Math.min(pagination.total, pagination.page * (pagination.limit || pageSize));

  return (
    <div className="space-y-5 pb-12">
      {/* Command Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <ShieldCheck size={13} /> Server-Verified Billing &amp; Reconciliation
            </span>
            {data?.todayKey && (
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                IST Date: {data.todayKey}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Payments &amp; Staff Payouts</h1>
          <p className="text-xs sm:text-sm font-semibold text-gray-500 mt-1">
            High-volume ledger, daily IST reconciliation, unit economics (Form Fee vs Service Revenue) &amp; staff payroll.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setLatestCreatedReq(null);
              setCustomReqModalOpen(true);
            }}
            className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5"
          >
            <Link2 size={15} /> Create Payment Link
          </button>
          <button
            type="button"
            onClick={() => setCounterModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5"
          >
            <Plus size={15} /> Record Counter Pay
          </button>
          <button
            type="button"
            disabled={exportingCsv || loading}
            onClick={() =>
              downloadAuthenticatedCsv(
                '/api/payments/dashboard/export.csv',
                `edufills-payments-${data?.todayKey || 'export'}.csv`,
                setExportingCsv
              )
            }
            className="bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 font-black text-xs px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5 disabled:opacity-60"
          >
            <ArrowDownToLine size={15} />
            {exportingCsv ? 'Exporting...' : 'Export Ledger CSV'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadDashboard}
            className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-black text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs font-bold text-red-700 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {errorMsg}
          </span>
          <button
            type="button"
            onClick={loadDashboard}
            className="bg-white border border-red-200 px-3 py-1.5 rounded-lg"
          >
            Retry
          </button>
        </div>
      )}

      {/* Executive 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">
              Today&apos;s Collection (IST)
            </p>
            <p className="text-3xl font-black text-emerald-700 mt-1.5">
              {formatInr(today.collectionPaise)}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-gray-500">
            <span>{today.formsCount || 0} paid forms today</span>
            <span className="text-emerald-700">Fillup Rev: {formatInr(today.fillupRevenuePaise)}</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">
              Filtered Net Collection
            </p>
            <p className="text-3xl font-black text-gray-900 mt-1.5">{formatInr(recon.netCollectionPaise)}</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-gray-500">
            <span>Govt Fees: <strong className="text-gray-800">{formatInr(recon.formFeesTotalPaise)}</strong></span>
            <span>Edufills Fee: <strong className="text-emerald-700">{formatInr(recon.fillupRevenuePaise)}</strong></span>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between">
          <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">
            Status Health (Click to Filter)
          </p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {[
              { key: 'paid', label: 'Paid', count: counts.paid || 0, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { key: 'created', label: 'Pending', count: counts.created || 0, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
              { key: 'failed', label: 'Failed', count: counts.failed || 0, cls: 'bg-red-50 text-red-700 border-red-200' },
              { key: 'refunded', label: 'Refunded', count: counts.refunded || 0, cls: 'bg-purple-50 text-purple-700 border-purple-200' },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setStatusFilter(statusFilter === pill.key ? 'all' : pill.key);
                  setActiveSection('transactions');
                  setPage(1);
                }}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs font-black transition-all ${pill.cls} ${
                  statusFilter === pill.key ? 'ring-2 ring-gray-900/20' : 'hover:opacity-90'
                }`}
              >
                <span>{pill.label}</span>
                <span>{pill.count}</span>
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSavePayoutConfig}
          className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between"
        >
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1">
              <Settings2 size={12} /> Employee Payout Rate (₹/Form)
            </p>
            <div className="flex items-center gap-2 mt-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-gray-500">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  max="10000"
                  step="1"
                  value={payoutRupeesInput}
                  onChange={(e) => setPayoutRupeesInput(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-black text-gray-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={savingConfig}
                className="bg-gray-900 hover:bg-gray-800 text-white text-xs font-black px-3.5 py-2 rounded-xl disabled:opacity-60"
              >
                {savingConfig ? '...' : 'Save'}
              </button>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-gray-500">
            <span>Payable: <strong className="text-gray-900">{formatInr(data?.totalPayoutPaise)}</strong></span>
            <span
              className={
                (recon.netServiceMarginPaise ?? 0) >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }
            >
              Margin: {formatInr(recon.netServiceMarginPaise || 0)}
            </span>
          </div>
        </form>
      </div>

      {/* Workspace Sub-Navigation */}
      <div className="bg-white rounded-2xl border border-gray-200 p-2 shadow-sm flex flex-wrap gap-1.5">
        {[
          {
            id: 'transactions',
            label: 'Transactions Ledger',
            count: pagination.total || 0,
            icon: CreditCard,
          },
          {
            id: 'reconciliation',
            label: 'Daily Reconciliation',
            count: dailyBreakdown.length,
            icon: IndianRupee,
          },
          {
            id: 'payouts',
            label: 'Employee Payouts',
            count: payouts.length,
            icon: Users,
          },
          {
            id: 'examFees',
            label: 'Live Exam Fees',
            count: examFees.length,
            icon: GraduationCap,
          },
          {
            id: 'paymentLinks',
            label: 'Custom Payment Links',
            count: customRequests.filter((r) => r.status === 'pending').length || customRequests.length,
            icon: Link2,
          },
        ].map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`flex-1 min-w-[155px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
              }`}
            >
              <IconComp size={15} />
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  isActive ? 'bg-white/20 text-white' : 'bg-white text-gray-700 border border-gray-200'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: HIGH-VOLUME TRANSACTIONS LEDGER */}
      {activeSection === 'transactions' && (
        <div className="space-y-4">
          {/* Smart Multi-Dimensional Filter Panel */}
          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-black uppercase tracking-widest text-gray-400 mr-1 flex items-center gap-1">
                  <Calendar size={12} /> Quick Date:
                </span>
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'today', label: 'Today (IST)' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: '7d', label: 'Last 7 Days' },
                  { id: 'month', label: 'This Month' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyDatePreset(preset.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition-colors ${
                      datePreset === preset.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-black text-red-600 hover:underline flex items-center gap-1"
                >
                  <X size={13} /> Clear All Filters
                </button>
              )}
            </div>

            {/* Status Quick Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {[
                { key: 'all', label: `All (${counts.total || 0})` },
                { key: 'paid', label: `Paid (${counts.paid || 0})` },
                { key: 'created', label: `Pending (${counts.created || 0})` },
                { key: 'failed', label: `Failed (${counts.failed || 0})` },
                { key: 'refunded', label: `Refunded (${counts.refunded || 0})` },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-colors ${
                    statusFilter === st.key
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Primary Search & Facet Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search Pay ID, Booking ID, Razorpay ID, Exam, Staff..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                <option value="all">All Channels</option>
                <option value="online">Online (Razorpay)</option>
                <option value="counter">All Counter</option>
                <option value="counter-cash">Counter Cash</option>
                <option value="counter-upi">Counter UPI QR</option>
              </select>

              <select
                value={agentFilter}
                onChange={(e) => {
                  setAgentFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                <option value="all">All Staff ({agentsList.length})</option>
                {agentsList.map((ag) => (
                  <option key={`${ag.id}-${ag.name}`} value={ag.id || ag.name}>
                    {ag.name}
                  </option>
                ))}
              </select>

              <select
                value={examFilter}
                onChange={(e) => {
                  setExamFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                <option value="all">All Exams ({examsList.length})</option>
                {examsList.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                <option value="all">All Categories</option>
                {categoriesList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={instituteFilter}
                onChange={(e) => {
                  setInstituteFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                {institutes.map((inst) => (
                  <option key={inst} value={inst}>
                    {inst === 'All' ? 'All Institutes' : inst}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                <option value="newest">Sort: Newest</option>
                <option value="oldest">Sort: Oldest</option>
                <option value="amount_desc">Sort: Highest ₹</option>
                <option value="amount_asc">Sort: Lowest ₹</option>
              </select>
            </div>

            {/* Custom Exact Date / Range Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-gray-100 text-[11px] font-bold text-gray-500">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1"><Filter size={12} /> Exact Date:</span>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setStartDate('');
                    setEndDate('');
                    setDateFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px] text-gray-800"
                />
                <span className="text-gray-300">|</span>
                <span>Custom Range:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setDateFilter('');
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px] text-gray-800"
                />
                <span>to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setDateFilter('');
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px] text-gray-800"
                />
              </div>

              <div className="flex items-center gap-2">
                <span>Rows / page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px] font-black text-gray-800"
                >
                  {[25, 50, 100, 200].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Transactions Ledger Table */}
          <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <CreditCard size={18} className="text-emerald-600" /> Transactions Ledger ({pagination.total})
                </h2>
                <p className="text-[11px] font-semibold text-gray-500">
                  {pagination.total > 0
                    ? `Showing ${startItemIdx}–${endItemIdx} of ${pagination.total} matching payments`
                    : 'No records match active filters'}
                </p>
              </div>
              {loading && <Loader2 size={18} className="animate-spin text-emerald-600" />}
            </div>

            {payments.length === 0 && !loading ? (
              <div className="py-12 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <ClipboardList size={28} className="mx-auto text-gray-300 mb-2" />
                <p className="text-sm font-black text-gray-700">No transactions match current filters</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-3 text-xs font-black text-emerald-700 hover:underline"
                  >
                    Reset filters to see all transactions
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-400">
                      <th className="py-3 pr-4">Payment / Booking Ref</th>
                      <th className="py-3 pr-4">Exam / Institute</th>
                      <th className="py-3 pr-4">Staff</th>
                      <th className="py-3 pr-4">Source</th>
                      <th className="py-3 pr-4">Amount &amp; Split</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Timestamp (IST)</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.paymentId} className="border-b border-gray-50 hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-black text-gray-900">{p.paymentId}</span>
                            <button
                              type="button"
                              title="Copy Payment ID"
                              onClick={() => handleCopyText(p.paymentId, 'Payment ID')}
                              className="text-gray-400 hover:text-gray-700 p-0.5"
                            >
                              <Copy size={11} />
                            </button>
                          </div>
                          <div className="text-[11px] font-semibold text-gray-500">
                            Ref: {p.bookingId}
                          </div>
                          {p.razorpayPaymentId && (
                            <div className="text-[10px] font-mono text-sky-700">{p.razorpayPaymentId}</div>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="text-xs font-black text-gray-900">
                            {p.exam || p.serviceType}
                            {p.category ? (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">
                                {p.category}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] font-bold text-gray-500">{p.institute}</div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() => {
                              setAgentFilter(p.assignedAgentId || p.assignedAgentName || 'Unassigned');
                              setPage(1);
                            }}
                            title="Filter by this staff member"
                            className="text-gray-700 hover:text-emerald-700 hover:underline text-left"
                          >
                            {p.assignedAgentName || 'Unassigned'}
                          </button>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${
                              SOURCE_BADGE[p.source] || 'bg-gray-100 text-gray-700 border-gray-200'
                            }`}
                          >
                            {p.source}
                          </span>
                          {p.method && (
                            <div className="text-[10px] font-semibold text-gray-400 mt-0.5 uppercase">
                              {p.method}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-sm font-black text-gray-900">
                          {formatInr(p.amount)}
                          {(p.formFeePaise > 0 || p.fillupChargePaise > 0) && (
                            <div className="text-[10px] text-gray-500 font-bold">
                              Form {formatInr(p.formFeePaise)} + Fillup {formatInr(p.fillupChargePaise)}
                            </div>
                          )}
                          {p.status === 'refunded' && p.refundAmount > 0 && (
                            <div className="text-[10px] text-purple-700 font-bold">
                              Refunded {formatInr(p.refundAmount)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase ${
                              STATUS_BADGE[p.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                            }`}
                          >
                            {p.status === 'paid' && <CheckCircle2 size={11} />}
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-[11px] font-semibold text-gray-500">
                          {formatIst(p.paidAt || p.createdAt)}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setAuditTarget(p)}
                            className="inline-flex items-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-black px-2.5 py-1.5 rounded-lg"
                          >
                            <Eye size={12} /> Inspect
                          </button>
                          {p.status === 'paid' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(p);
                                setRefundReason('');
                                setRefundRupees(String(p.amount / 100));
                              }}
                              className="inline-flex items-center gap-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-black px-2.5 py-1.5 rounded-lg"
                            >
                              <RotateCcw size={12} /> Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-4 border-t border-gray-100 text-xs font-bold text-gray-600">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage(1)}
                    className="px-2.5 py-1.5 bg-gray-100 rounded-lg disabled:opacity-40"
                  >
                    First
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 bg-gray-100 rounded-lg disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1.5 bg-gray-100 rounded-lg disabled:opacity-40"
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage(pagination.totalPages)}
                    className="px-2.5 py-1.5 bg-gray-100 rounded-lg disabled:opacity-40"
                  >
                    Last
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: DAILY RECONCILIATION & DAY-BY-DAY LEDGER */}
      {activeSection === 'reconciliation' && (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest text-gray-500 flex items-center gap-2">
              <IndianRupee size={16} className="text-emerald-600" />
              Channel Reconciliation (Filtered Range)
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div className="bg-sky-50/70 border border-sky-100 rounded-2xl p-3.5">
                <p className="text-[10px] font-black uppercase text-sky-700">Online Gross</p>
                <p className="text-lg font-black text-sky-900 mt-1">{formatInr(recon.onlineGrossPaise)}</p>
              </div>
              <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-3.5">
                <p className="text-[10px] font-black uppercase text-amber-800">Counter Cash</p>
                <p className="text-lg font-black text-amber-900 mt-1">{formatInr(recon.counterCashPaise)}</p>
              </div>
              <div className="bg-teal-50/70 border border-teal-100 rounded-2xl p-3.5">
                <p className="text-[10px] font-black uppercase text-teal-800">Counter UPI QR</p>
                <p className="text-lg font-black text-teal-900 mt-1">{formatInr(recon.counterUpiPaise)}</p>
              </div>
              <div className="bg-orange-50/70 border border-orange-100 rounded-2xl p-3.5">
                <p className="text-[10px] font-black uppercase text-orange-800">Counter Subtotal</p>
                <p className="text-lg font-black text-orange-900 mt-1">{formatInr(recon.counterTotalPaise)}</p>
              </div>
              <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5">
                <p className="text-[10px] font-black uppercase text-purple-800">Refunds</p>
                <p className="text-lg font-black text-purple-900 mt-1">- {formatInr(recon.refundsTotalPaise)}</p>
              </div>
              <div className="bg-emerald-600 text-white rounded-2xl p-3.5 shadow-sm">
                <p className="text-[10px] font-black uppercase text-emerald-100">Net Collection</p>
                <p className="text-lg font-black mt-1">{formatInr(recon.netCollectionPaise)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-[10px] font-black uppercase text-gray-500">Govt Exam Form Fees (Pass-Through)</p>
                <p className="text-xl font-black text-gray-900 mt-1">{formatInr(recon.formFeesTotalPaise)}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="text-[10px] font-black uppercase text-emerald-800">Edufills Fillup Charge Revenue</p>
                <p className="text-xl font-black text-emerald-800 mt-1">{formatInr(recon.fillupRevenuePaise)}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-4">
                <p className="text-[10px] font-black uppercase text-slate-300">Net Margin (Fillup Rev − Staff Payout)</p>
                <p className="text-xl font-black mt-1">{formatInr(recon.netServiceMarginPaise || 0)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-black text-gray-900">Day-by-Day IST Collection Breakdown</h3>
                <p className="text-xs font-semibold text-gray-500">
                  Last 14 active days (IST). Click any date row to open that day&apos;s exact transactions.
                </p>
              </div>
            </div>

            {dailyBreakdown.length === 0 ? (
              <p className="text-xs font-semibold text-gray-400 py-4">No daily transaction data available yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-400">
                      <th className="py-2.5 pr-4">IST Date</th>
                      <th className="py-2.5 pr-4">Paid Forms</th>
                      <th className="py-2.5 pr-4">Online</th>
                      <th className="py-2.5 pr-4">Counter</th>
                      <th className="py-2.5 pr-4">Refunds</th>
                      <th className="py-2.5 pr-4">Fillup Rev</th>
                      <th className="py-2.5 pr-4">Net Collection</th>
                      <th className="py-2.5 text-right">Drill Down</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyBreakdown.map((day) => (
                      <tr key={day.dateKey} className="border-b border-gray-50 text-xs hover:bg-gray-50/70">
                        <td className="py-3 pr-4 font-black text-gray-900">
                          {day.dateKey}
                          {day.dateKey === data?.todayKey && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">
                              Today
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-bold text-gray-800">
                          {day.paidCount}
                          {day.failedCount > 0 && (
                            <span className="ml-1.5 text-[10px] text-red-600">({day.failedCount} failed)</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-bold text-sky-700">{formatInr(day.onlinePaise)}</td>
                        <td className="py-3 pr-4 font-bold text-amber-700">{formatInr(day.counterPaise)}</td>
                        <td className="py-3 pr-4 font-bold text-purple-700">{formatInr(day.refundsPaise)}</td>
                        <td className="py-3 pr-4 font-bold text-emerald-700">{formatInr(day.fillupRevenuePaise)}</td>
                        <td className="py-3 pr-4 font-black text-gray-900">{formatInr(day.netCollectionPaise)}</td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setDatePreset('custom');
                              setStartDate('');
                              setEndDate('');
                              setDateFilter(day.dateKey);
                              setPage(1);
                              setActiveSection('transactions');
                            }}
                            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1.5 rounded-lg text-[11px] font-black"
                          >
                            View Day →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: EMPLOYEE PAYOUTS & PAYROLL SHEET */}
      {activeSection === 'payouts' && (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
                <Users size={18} className="text-emerald-600" /> Per-Employee Form Payouts ({formatInr(data?.payoutPerFormPaise || 5000)}/form)
              </h2>
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                Calculated from paid forms only (refunded forms are excluded). Filtered total payable:{' '}
                <strong className="text-emerald-700">{formatInr(data?.totalPayoutPaise)}</strong>
              </p>
            </div>
            <button
              type="button"
              disabled={exportingPayouts || loading}
              onClick={() =>
                downloadAuthenticatedCsv(
                  '/api/payments/dashboard/payouts.csv',
                  `edufills-staff-payouts-${data?.todayKey || 'export'}.csv`,
                  setExportingPayouts
                )
              }
              className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 disabled:opacity-60 self-start sm:self-auto"
            >
              <ArrowDownToLine size={14} />
              {exportingPayouts ? 'Exporting...' : 'Export Staff Payroll CSV'}
            </button>
          </div>

          {payouts.length === 0 ? (
            <p className="text-xs font-semibold text-gray-400 py-4">No paid forms in current filter range.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    <th className="py-2.5 pr-4">Employee / Agent</th>
                    <th className="py-2.5 pr-4">Paid Forms</th>
                    <th className="py-2.5 pr-4">Online</th>
                    <th className="py-2.5 pr-4">Counter</th>
                    <th className="py-2.5 pr-4">Gross Collected</th>
                    <th className="py-2.5 pr-4">Fillup Rev</th>
                    <th className="py-2.5 pr-4 text-right">Staff Payout</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((emp) => (
                    <tr key={`${emp.agentId}-${emp.agentName}`} className="border-b border-gray-50 text-sm">
                      <td className="py-3 pr-4 font-black text-gray-900">{emp.agentName}</td>
                      <td className="py-3 pr-4 font-bold text-gray-800">{emp.paidFormsCount}</td>
                      <td className="py-3 pr-4 text-xs font-bold text-sky-700">{emp.onlineFormsCount}</td>
                      <td className="py-3 pr-4 text-xs font-bold text-amber-700">{emp.counterFormsCount}</td>
                      <td className="py-3 pr-4 font-bold text-gray-700">{formatInr(emp.collectedAmountPaise)}</td>
                      <td className="py-3 pr-4 text-xs font-bold text-emerald-700">
                        {formatInr(emp.fillupRevenuePaise || 0)}
                      </td>
                      <td className="py-3 pr-4 text-right font-black text-emerald-700">
                        {formatInr(emp.totalPayoutPaise)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAgentFilter(emp.agentId || emp.agentName);
                            setPage(1);
                            setActiveSection('transactions');
                          }}
                          className="text-xs font-black text-slate-700 hover:text-emerald-700 bg-gray-100 hover:bg-emerald-50 px-2.5 py-1 rounded-lg"
                        >
                          Forms →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: LIVE WEBSITE EXAMS — CATEGORY FEES & FILLUP CHARGES */}
      {activeSection === 'examFees' && (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
                <GraduationCap size={19} className="text-emerald-600" />
                Live Website Exams — Category Fees &amp; Fillup Charges ({examFees.length})
              </h2>
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                Set exact Form Fees per Category and Edufills Fillup Charge per live exam. Used automatically on Live Connect &amp; Slot Booking.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
                <span className="text-[11px] font-black text-gray-500">Default Fillup ₹</span>
                <input
                  type="number"
                  min="0"
                  value={defaultFillupRupees}
                  onChange={(e) => setDefaultFillupRupees(e.target.value)}
                  className="w-16 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-black text-gray-900"
                />
                <button
                  type="button"
                  disabled={savingExamId === '__default__'}
                  onClick={handleSaveDefaultFillup}
                  className="bg-gray-900 hover:bg-gray-800 text-white text-[11px] font-black px-2.5 py-1 rounded-lg disabled:opacity-50"
                >
                  Save
                </button>
              </div>

              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search live exam..."
                  value={examSearchTerm}
                  onChange={(e) => setExamSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
                />
              </div>

              <select
                value={examConfigFilter}
                onChange={(e) => setExamConfigFilter(e.target.value)}
                className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
              >
                <option value="all">All Exams</option>
                <option value="configured">Admin Configured Only</option>
                <option value="default">Default Fees Only</option>
              </select>

              <button
                type="button"
                onClick={() => setAddExamModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm"
              >
                <Plus size={14} /> Add / Configure Exam Fee
              </button>
            </div>
          </div>

          {examFeesError && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs font-bold text-amber-800 flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{examFeesError}</span>
            </div>
          )}

          {filteredExamFees.length === 0 ? (
            <p className="text-xs font-semibold text-gray-400 py-4">
              No exams match your filter. Add exams or click &ldquo;Add / Configure Exam Fee&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {filteredExamFees.map((examItem) => {
                const draft = examFeeDrafts[examItem.examId] || {
                  fillupChargeRupees: '50',
                  categoryFeesRupees: {},
                };
                const isSaving = savingExamId === examItem.examId;
                const fillupNum = Number(draft.fillupChargeRupees || 0);
                const genTotal = Number(draft.categoryFeesRupees?.General || 0) + fillupNum;
                const scTotal = Number(draft.categoryFeesRupees?.SC || 0) + fillupNum;

                return (
                  <div
                    key={examItem.examId}
                    className="rounded-2xl border border-gray-200 bg-gray-50/50 p-4 sm:p-5 space-y-4 hover:border-emerald-200 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-black text-sm text-gray-900">{examItem.title}</h3>
                        <p className="text-[11px] font-bold text-gray-500 mt-0.5">
                          {examItem.conductingBody ? `${examItem.conductingBody} • ` : ''}
                          {examItem.category} • {examItem.displayStatus}
                          {examItem.hasCustomConfig && (
                            <span className="ml-1.5 text-emerald-700 font-black">• Admin Configured ✓</span>
                          )}
                        </p>
                      </div>
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700">
                        Student Total: Gen ₹{genTotal} • SC ₹{scTotal}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-3 items-start">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-emerald-800 mb-1">
                          Edufills Fillup Charge (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={draft.fillupChargeRupees}
                          onChange={(e) => handleExamDraftChange(examItem.examId, 'fillup', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-lg text-sm font-black text-emerald-950"
                        />
                      </div>

                      <div className="bg-white border border-gray-200 rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                            Category-Wise Exam Form Fees (₹)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyExamGeneralToAll(examItem.examId)}
                            className="text-[10px] font-black text-emerald-700 hover:underline"
                          >
                            Copy General to All
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {feeCategories.map((cat) => (
                            <div key={cat}>
                              <label className="block text-[10px] font-bold text-gray-600 mb-0.5 truncate">
                                {cat} (₹)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={draft.categoryFeesRupees?.[cat] ?? '0'}
                                onChange={(e) => handleExamDraftChange(examItem.examId, 'cat', e.target.value, cat)}
                                className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-black text-gray-900"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      {String(examItem.examId || '').startsWith('custom:') && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleDeleteCustomExamFee(examItem)}
                          className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-black px-3 py-2 rounded-xl disabled:opacity-50"
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveSingleExamFee(examItem)}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2 rounded-xl shadow-sm disabled:opacity-50"
                      >
                        <Save size={13} /> {isSaving ? 'Saving Fees...' : 'Save Exam Fees'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 5: CUSTOM SHAREABLE PAYMENT LINKS */}
      {activeSection === 'paymentLinks' && (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
                <Link2 size={18} className="text-emerald-600" />
                Custom Payment Requests &amp; Direct Share Links ({customRequests.length})
              </h2>
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                Create custom fee links with Form Fee + Fillup Charge and share directly via WhatsApp or URL.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search ID, student, exam..."
                  value={customReqSearch}
                  onChange={(e) => setCustomReqSearch(e.target.value)}
                  className="pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
                />
              </div>
              {['all', 'pending', 'paid', 'cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setCustomReqStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black capitalize ${
                    customReqStatusFilter === st
                      ? 'bg-emerald-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {st}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setLatestCreatedReq(null);
                  setCustomReqModalOpen(true);
                }}
                className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-4 py-2 rounded-xl flex items-center gap-1.5"
              >
                <Plus size={14} /> New Link
              </button>
            </div>
          </div>

          {filteredCustomRequests.length === 0 ? (
            <p className="text-xs font-semibold text-gray-400 py-4">
              No payment requests match current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    <th className="py-2.5 pr-4">Request ID</th>
                    <th className="py-2.5 pr-4">Exam / Title</th>
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 pr-4">Amount Breakdown</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Share / Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomRequests.map((reqItem) => (
                    <tr key={reqItem.requestId} className="border-b border-gray-50 text-xs">
                      <td className="py-3 pr-4 font-mono font-black text-gray-900">{reqItem.requestId}</td>
                      <td className="py-3 pr-4">
                        <div className="font-black text-gray-900">{reqItem.title}</div>
                        <div className="text-[10px] font-bold text-gray-500">{reqItem.category}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs font-semibold text-gray-700">
                        {reqItem.studentName || 'Any Student'}
                        {reqItem.studentPhone ? <div className="text-[10px] text-gray-400">+91 {reqItem.studentPhone}</div> : null}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-black text-gray-900">{formatInr(reqItem.amountPaise)}</div>
                        <div className="text-[10px] font-bold text-gray-500">
                          Form {formatInr(reqItem.formFeePaise)} + Fillup {formatInr(reqItem.fillupChargePaise)}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase ${
                            reqItem.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : reqItem.status === 'cancelled'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {reqItem.status}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(reqItem)}
                          className="inline-flex items-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-800 font-black px-2.5 py-1.5 rounded-lg"
                        >
                          <Copy size={12} /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWhatsAppShare(reqItem)}
                          className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black px-2.5 py-1.5 rounded-lg"
                        >
                          <Send size={12} /> WhatsApp
                        </button>
                        <a
                          href={reqItem.sharePath || `/pay/${reqItem.requestId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-black px-2.5 py-1.5 rounded-lg"
                        >
                          <ExternalLink size={12} /> Open
                        </a>
                        {reqItem.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleCancelCustomRequest(reqItem.requestId)}
                            className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-black px-2.5 py-1.5 rounded-lg"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Record Counter Payment Modal */}
      {counterModalOpen && (
        <div className="fixed inset-0 z-50 bg-gray-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordCounterPayment}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <Banknote size={20} className="text-emerald-600" /> Record Counter Payment
              </h3>
              <button type="button" onClick={() => setCounterModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                Booking / Request ID *
              </label>
              <input
                type="text"
                required
                placeholder="Paste Firestore Doc ID or Live Request ID"
                value={counterForm.bookingId}
                onChange={(e) => setCounterForm({ ...counterForm, bookingId: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                  Counter Method *
                </label>
                <select
                  value={counterForm.source}
                  onChange={(e) => setCounterForm({ ...counterForm, source: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
                >
                  <option value="counter-cash">Counter Cash</option>
                  <option value="counter-upi">Counter UPI QR</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                  Amount (₹ optional)
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="Server default"
                  value={counterForm.amountRupees}
                  onChange={(e) => setCounterForm({ ...counterForm, amountRupees: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                Collection Hint (Optional)
              </label>
              <select
                value={counterForm.bookingCollection}
                onChange={(e) => setCounterForm({ ...counterForm, bookingCollection: e.target.value })}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
              >
                <option value="">Auto-detect booking collection</option>
                <option value="Ribosome_Students">Ribosome_Students</option>
                <option value="Unacademy_Students">Unacademy_Students</option>
                <option value="Other_Students">Other_Students</option>
                <option value="Live_Form_Requests">Live_Form_Requests</option>
                <option value="Applications">Applications</option>
                <option value="Slot_Bookings">Slot_Bookings</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                Staff Remark / Audit Note
              </label>
              <input
                type="text"
                placeholder="e.g. Received ₹230 cash at Ribosome desk"
                value={counterForm.note}
                onChange={(e) => setCounterForm({ ...counterForm, note: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={submittingCounter}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 rounded-xl disabled:opacity-60"
              >
                {submittingCounter ? 'Recording...' : 'Mark Paid at Counter'}
              </button>
              <button
                type="button"
                onClick={() => setCounterModalOpen(false)}
                className="px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs py-3 rounded-xl"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Refund Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-gray-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRefund}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-black text-gray-900">Issue Refund</h3>
              <button type="button" onClick={() => setRefundTarget(null)} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3 text-xs font-bold text-purple-900">
              Payment ID: <span className="font-mono">{refundTarget.paymentId}</span>
              <br />
              Original Amount: {formatInr(refundTarget.amount)} ({refundTarget.source})
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                Refund Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="1"
                max={refundTarget.amount / 100}
                step="0.01"
                value={refundRupees}
                onChange={(e) => setRefundRupees(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-black text-gray-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                Refund Reason (Audit Log) *
              </label>
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="Explain why refund is being issued..."
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={submittingRefund}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-black text-xs py-3 rounded-xl disabled:opacity-60"
              >
                {submittingRefund ? 'Processing Refund...' : 'Confirm Refund'}
              </button>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs py-3 rounded-xl"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transaction Inspector & Audit Log Modal */}
      {auditTarget && (
        <div
          className="fixed inset-0 z-50 bg-gray-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setAuditTarget(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  Transaction Inspector &amp; Audit Trail
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <h3 className="text-base font-mono font-black text-gray-900">{auditTarget.paymentId}</h3>
                  <button
                    type="button"
                    onClick={() => handleCopyText(auditTarget.paymentId, 'Payment ID')}
                    className="p-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-600"
                  >
                    <Copy size={12} />
                  </button>
                </div>
                <p className="text-xs font-semibold text-gray-500">
                  Booking Ref: <span className="font-mono font-bold text-gray-800">{auditTarget.bookingId}</span>
                </p>
              </div>
              <button type="button" onClick={() => setAuditTarget(null)} className="text-gray-400 hover:text-gray-700 p-1">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-400">Exam / Service</p>
                <p className="font-black text-gray-900 mt-0.5">{auditTarget.exam || auditTarget.serviceType}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-400">Category</p>
                <p className="font-black text-gray-900 mt-0.5">{auditTarget.category || 'General'}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-400">Status</p>
                <p className="font-black uppercase text-gray-900 mt-0.5">{auditTarget.status}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-400">Institute</p>
                <p className="font-bold text-gray-800 mt-0.5">{auditTarget.institute || 'Online'}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-400">Staff Member</p>
                <p className="font-bold text-gray-800 mt-0.5">{auditTarget.assignedAgentName || 'Unassigned'}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-400">Channel</p>
                <p className="font-bold text-gray-800 mt-0.5">{auditTarget.source} ({auditTarget.method || '—'})</p>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-3.5 text-xs space-y-1">
              <div className="flex justify-between font-bold text-gray-700">
                <span>Govt Exam Form Fee</span>
                <span>{formatInr(auditTarget.formFeePaise || 0)}</span>
              </div>
              <div className="flex justify-between font-bold text-gray-700">
                <span>Edufills Fillup Charge</span>
                <span>{formatInr(auditTarget.fillupChargePaise || 0)}</span>
              </div>
              <div className="border-t border-emerald-200 pt-1.5 flex justify-between font-black text-sm text-gray-900">
                <span>Total Amount</span>
                <span className="text-emerald-700">{formatInr(auditTarget.amount)}</span>
              </div>
            </div>

            {(auditTarget.razorpayOrderId || auditTarget.razorpayPaymentId || auditTarget.failureReason || auditTarget.refundId) && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] font-mono space-y-1 text-slate-700">
                {auditTarget.razorpayOrderId && <div>Order ID: {auditTarget.razorpayOrderId}</div>}
                {auditTarget.razorpayPaymentId && <div>Razorpay Pay ID: {auditTarget.razorpayPaymentId}</div>}
                {auditTarget.refundId && <div className="text-purple-700">Refund ID: {auditTarget.refundId} ({auditTarget.refundReason})</div>}
                {auditTarget.failureReason && <div className="text-red-700">Failure: {auditTarget.failureReason}</div>}
              </div>
            )}

            <div>
              <h4 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
                <History size={13} /> Audit History ({(auditTarget.auditLog || []).length})
              </h4>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {(auditTarget.auditLog || []).length === 0 ? (
                  <p className="text-xs font-semibold text-gray-400">No audit entries logged.</p>
                ) : (
                  auditTarget.auditLog.map((entry, idx) => (
                    <div key={idx} className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-black uppercase text-gray-900">{entry.action}</span>
                        <span className="text-[10px] font-bold text-gray-500">{formatIst(entry.at)}</span>
                      </div>
                      <p className="font-semibold text-gray-600 text-[11px]">
                        Actor: <span className="font-mono">{entry.actorUid}</span> ({entry.actorRole})
                        {entry.source ? ` • ${entry.source}` : ''}
                      </p>
                      {entry.reason && <p className="font-bold text-gray-800 text-[11px]">Note: {entry.reason}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>

            {auditTarget.status === 'paid' && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = auditTarget;
                    setAuditTarget(null);
                    setRefundTarget(target);
                    setRefundReason('');
                    setRefundRupees(String(target.amount / 100));
                  }}
                  className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-black px-4 py-2.5 rounded-xl"
                >
                  <RotateCcw size={13} /> Issue Refund for This Payment
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Shareable Payment Request Modal */}
      {customReqModalOpen && (
        <div className="fixed inset-0 z-50 bg-gray-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-gray-900">Create Custom Payment Request</h3>
                <p className="text-xs font-semibold text-gray-500">
                  Generate a Razorpay link &amp; share directly with student on WhatsApp or copy URL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomReqModalOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            {latestCreatedReq ? (
              <div className="space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1.5">
                  <div className="text-xs font-black text-emerald-800 uppercase tracking-wider">
                    Payment Link Ready ({latestCreatedReq.requestId})
                  </div>
                  <div className="font-black text-base text-gray-900">
                    {latestCreatedReq.title} • {formatInr(latestCreatedReq.amountPaise)}
                  </div>
                  <div className="text-xs font-bold text-gray-600">
                    Form {formatInr(latestCreatedReq.formFeePaise)} + Fillup {formatInr(latestCreatedReq.fillupChargePaise)}
                  </div>
                  <div className="mt-2 bg-white border border-emerald-200 rounded-xl px-3 py-2 font-mono text-xs text-gray-800 break-all">
                    {getShareUrl(latestCreatedReq.sharePath)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(latestCreatedReq)}
                    className="py-3 rounded-xl bg-gray-900 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Copy size={14} /> Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWhatsAppShare(latestCreatedReq)}
                    className="py-3 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Send size={14} /> Share WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNativeShare(latestCreatedReq)}
                    className="py-3 rounded-xl bg-sky-600 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Share2 size={14} /> Share
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setLatestCreatedReq(null)}
                  className="w-full py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-black"
                >
                  Create Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateCustomRequest} className="space-y-3.5">
                {examFees.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Quick Autofill from Live Exam (Optional)
                    </label>
                    <select
                      value={customReqForm.examId}
                      onChange={(e) => {
                        const chosen = examFees.find((ex) => ex.examId === e.target.value);
                        if (!chosen) {
                          setCustomReqForm((prev) => ({ ...prev, examId: '' }));
                          return;
                        }
                        const formPaise = Number(chosen.categoryFeesPaise?.[customReqForm.category] || 0);
                        setCustomReqForm((prev) => ({
                          ...prev,
                          examId: chosen.examId,
                          title: chosen.title,
                          formFeeRupees: String(Math.round(formPaise / 100)),
                          fillupChargeRupees: String(Math.round(Number(chosen.fillupChargePaise || 5000) / 100)),
                        }));
                      }}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-gray-900"
                    >
                      <option value="">-- Custom / Pick Live Exam --</option>
                      {examFees.map((ex) => (
                        <option key={ex.examId} value={ex.examId}>
                          {ex.title} ({ex.category})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Exam / Service Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={customReqForm.title}
                      onChange={(e) => setCustomReqForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="e.g. NEET UG 2026 Form Fee"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-gray-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Category
                    </label>
                    <select
                      value={customReqForm.category}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        const chosen = examFees.find((ex) => ex.examId === customReqForm.examId);
                        setCustomReqForm((prev) => ({
                          ...prev,
                          category: nextCat,
                          ...(chosen
                            ? {
                                formFeeRupees: String(
                                  Math.round(Number(chosen.categoryFeesPaise?.[nextCat] || 0) / 100)
                                ),
                              }
                            : {}),
                        }));
                      }}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-gray-900"
                    >
                      {feeCategories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Exam Form Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customReqForm.formFeeRupees}
                      onChange={(e) => setCustomReqForm((prev) => ({ ...prev, formFeeRupees: e.target.value }))}
                      placeholder="e.g. 1700"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-gray-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Edufills Fillup Charge (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customReqForm.fillupChargeRupees}
                      onChange={(e) => setCustomReqForm((prev) => ({ ...prev, fillupChargeRupees: e.target.value }))}
                      placeholder="e.g. 50"
                      className="w-full bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-emerald-900"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 flex items-center justify-between text-xs font-black text-emerald-900">
                  <span>Total Payable on Student Link:</span>
                  <span>
                    ₹
                    {Math.max(
                      0,
                      Number(customReqForm.formFeeRupees || 0) + Number(customReqForm.fillupChargeRupees || 0)
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Student Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={customReqForm.studentName}
                      onChange={(e) => setCustomReqForm((prev) => ({ ...prev, studentName: e.target.value }))}
                      placeholder="Aman Verma"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-gray-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                      Student WhatsApp (Optional)
                    </label>
                    <input
                      type="tel"
                      maxLength="10"
                      value={customReqForm.studentPhone}
                      onChange={(e) => setCustomReqForm((prev) => ({ ...prev, studentPhone: e.target.value }))}
                      placeholder="10-digit number"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-gray-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">
                    Note for Student (Optional)
                  </label>
                  <input
                    type="text"
                    value={customReqForm.note}
                    onChange={(e) => setCustomReqForm((prev) => ({ ...prev, note: e.target.value }))}
                    placeholder="e.g. Form correction / remaining balance"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-gray-900"
                  />
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={creatingCustomReq}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 rounded-xl shadow-md disabled:opacity-60"
                  >
                    {creatingCustomReq ? 'Creating Request Link...' : 'Create & Get Share Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomReqModalOpen(false)}
                    className="px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs py-3 rounded-xl"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Add / Configure Exam Fee Schedule Modal */}
      {addExamModalOpen && (
        <div className="fixed inset-0 z-50 bg-gray-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-gray-900">Configure Exam Fee Schedule</h3>
                <p className="text-xs font-semibold text-gray-500">
                  Add or update category-wise fees &amp; fillup charge (e.g. NEET UG, JEE Main, CUET UG).
                </p>
              </div>
              <button type="button" onClick={() => setAddExamModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveCustomExamSchedule} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">Exam Name *</label>
                <input
                  type="text"
                  required
                  value={newExamTitle}
                  onChange={(e) => setNewExamTitle(e.target.value)}
                  placeholder="e.g. NEET UG"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black uppercase text-emerald-700 mb-1">Edufills Fillup Charge (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={newExamFillup}
                  onChange={(e) => setNewExamFillup(e.target.value)}
                  className="w-full bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-emerald-900"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {feeCategories.map((cat) => (
                  <div key={cat}>
                    <label className="block text-[10px] font-bold text-gray-600 mb-0.5">{cat} (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={newExamCatFees[cat] ?? '0'}
                      onChange={(e) => setNewExamCatFees((prev) => ({ ...prev, [cat]: e.target.value }))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-black text-gray-900"
                    />
                  </div>
                ))}
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={Boolean(savingExamId)}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black py-3 rounded-xl disabled:opacity-60"
                >
                  {savingExamId ? 'Saving...' : 'Save Exam Fees'}
                </button>
                <button
                  type="button"
                  onClick={() => setAddExamModalOpen(false)}
                  className="px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-black py-3 rounded-xl"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
