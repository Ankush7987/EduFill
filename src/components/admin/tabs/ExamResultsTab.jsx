import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Archive,
  Award,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareWarning,
  Pin,
  Plus,
  RefreshCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { auth } from '../../../firebase';
import { formatApiError, getApiBaseUrl } from '../../../utils/apiBase';
import ResultFormModal from '../ResultFormModal';
import QuickResultStatusModal from '../QuickResultStatusModal';

const API_BASE = getApiBaseUrl();

const CATEGORIES = ['All', 'Board', 'Entrance', 'Sarkari', 'University', 'State'];
const STATUSES = ['All', 'Expected', 'Out Now', 'Server Slow', 'Link Updated'];
const STATES = ['All', 'Published', 'Draft', 'Archived'];

const STATUS_BADGE_MAP = {
  'Out Now': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Expected: 'bg-amber-50 text-amber-700 border-amber-200',
  'Server Slow': 'bg-red-50 text-red-700 border-red-200',
  'Link Updated': 'bg-blue-50 text-blue-700 border-blue-200',
};

function formatResultDate(item) {
  if (item.resultDate) {
    const d = new Date(item.resultDate);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  return item.tentativeDateText || 'TBA';
}

export default function ExamResultsTab({ initialRouteMode = null, initialEditId = null, onRouteReset = null }) {
  const [results, setResults] = useState([]);
  const [stats, setStats] = useState({ total: 0, outNow: 0, expected: 0, serverSlowOrDrafts: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingResult, setEditingResult] = useState(null);
  const [savingForm, setSavingForm] = useState(false);

  const [quickStatusTarget, setQuickStatusTarget] = useState(null);
  const [savingQuickStatus, setSavingQuickStatus] = useState(false);

  const [inlineBusyId, setInlineBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const getAuthHeaders = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Admin session expired. Please sign in again.');
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_BASE}/api/admin/results`, {
        headers,
        params: {
          page,
          limit: 15,
          search: debouncedSearch || undefined,
          category: categoryFilter !== 'All' ? categoryFilter : undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          state: stateFilter !== 'All' ? stateFilter : undefined,
        },
      });
      setResults(res.data?.results || []);
      setStats(res.data?.stats || { total: 0, outNow: 0, expected: 0, serverSlowOrDrafts: 0 });
      setTotalPages(res.data?.totalPages || 1);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Could not load exam results.', API_BASE));
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, page, debouncedSearch, categoryFilter, statusFilter, stateFilter]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    if (initialRouteMode === 'new') {
      setEditingResult(null);
      setFormModalOpen(true);
    } else if (initialRouteMode === 'edit' && initialEditId && results.length > 0) {
      const match = results.find((r) => r._id === initialEditId || r.slug === initialEditId);
      if (match) {
        setEditingResult(match);
        setFormModalOpen(true);
      }
    }
  }, [initialRouteMode, initialEditId, results]);

  const handleSaveForm = async (payload) => {
    setSavingForm(true);
    try {
      const headers = await getAuthHeaders();
      let response;
      if (editingResult?._id) {
        response = await axios.put(`${API_BASE}/api/admin/results/${editingResult._id}`, payload, { headers });
        const notified = Boolean(response?.data?.notificationTriggered || payload.sendAutoNotification);
        showToast(
          'success',
          payload.isPublished
            ? notified
              ? 'Exam result updated & automatic notification triggered.'
              : 'Exam result updated (notification skipped).'
            : 'Saved as draft.'
        );
      } else {
        response = await axios.post(`${API_BASE}/api/admin/results`, payload, { headers });
        const notified = Boolean(response?.data?.notificationTriggered || payload.sendAutoNotification);
        showToast(
          'success',
          payload.isPublished
            ? notified
              ? 'Exam result published & automatic notification triggered!'
              : 'Exam result published (notification skipped).'
            : 'Saved as draft.'
        );
      }
      setFormModalOpen(false);
      setEditingResult(null);
      if (onRouteReset) onRouteReset();
      await fetchResults();
    } catch (err) {
      showToast('error', formatApiError(err, 'Failed to save exam result.', API_BASE));
    } finally {
      setSavingForm(false);
    }
  };

  const handleInlinePatch = async (result, patchPayload, successText) => {
    const previous = results;
    setInlineBusyId(result._id);
    setResults((prev) => prev.map((r) => (r._id === result._id ? { ...r, ...patchPayload } : r)));

    try {
      const headers = await getAuthHeaders();
      const res = await axios.patch(`${API_BASE}/api/admin/results/${result._id}/status`, patchPayload, { headers });
      if (res.data?.result) {
        setResults((prev) =>
          prev.map((r) => (r._id === result._id ? { ...r, ...res.data.result } : r))
        );
      }
      showToast('success', successText);
      fetchResults();
    } catch (err) {
      setResults(previous);
      showToast('error', formatApiError(err, 'Update failed. Rolled back.', API_BASE));
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleQuickStatusSave = async (resultId, payload) => {
    setSavingQuickStatus(true);
    try {
      const headers = await getAuthHeaders();
      const response = await axios.patch(`${API_BASE}/api/admin/results/${resultId}/status`, payload, { headers });
      const notified = Boolean(response?.data?.notificationTriggered || payload.sendAutoNotification);
      setQuickStatusTarget(null);
      showToast(
        'success',
        notified
          ? 'Result status updated & automatic notification triggered.'
          : 'Result-day status & links updated (notification skipped).'
      );
      await fetchResults();
    } catch (err) {
      showToast('error', formatApiError(err, 'Quick update failed.', API_BASE));
    } finally {
      setSavingQuickStatus(false);
    }
  };

  const handleDuplicate = async (result) => {
    setInlineBusyId(result._id);
    try {
      const headers = await getAuthHeaders();
      await axios.post(`${API_BASE}/api/admin/results/${result._id}/duplicate`, {}, { headers });
      showToast('success', `Duplicated "${result.title}" as Draft.`);
      await fetchResults();
    } catch (err) {
      showToast('error', formatApiError(err, 'Duplicate failed.', API_BASE));
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleArchiveOrDelete = async (permanent = false) => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const headers = await getAuthHeaders();
      await axios.delete(
        `${API_BASE}/api/admin/results/${deleteTarget._id}${permanent ? '?permanent=true' : ''}`,
        { headers }
      );
      showToast('success', permanent ? 'Result permanently deleted.' : 'Result archived.');
      setDeleteTarget(null);
      await fetchResults();
    } catch (err) {
      showToast('error', formatApiError(err, 'Action failed.', API_BASE));
    } finally {
      setDeleting(false);
    }
  };

  const showSavedCountCol = results.some((r) => typeof r.savedCount === 'number');

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-black ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-red-600 text-white border-red-500'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <Award size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900">Exam Results Management</h1>
            <p className="text-xs sm:text-sm font-semibold text-gray-500 mt-0.5">
              Publish &amp; manage official exam results synced with Edufills Web &amp; Mobile App.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchResults}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-black text-gray-700"
          >
            <RefreshCcw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingResult(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md"
          >
            <Plus size={16} /> Add Exam Result
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Total Results" value={stats.total} tone="slate" />
        <StatCard label="Out Now" value={stats.outNow} tone="emerald" />
        <StatCard label="Expected" value={stats.expected} tone="amber" />
        <StatCard label="Server Slow / Drafts" value={stats.serverSlowOrDrafts} tone="rose" />
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title, board, domain..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-gray-200 focus:border-emerald-500 text-xs font-bold outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-gray-200 px-3.5 py-2.5 text-xs font-bold outline-none bg-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>Category: {c}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-gray-200 px-3.5 py-2.5 text-xs font-bold outline-none bg-white"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>Status: {s}</option>
          ))}
        </select>

        <select
          value={stateFilter}
          onChange={(e) => {
            setStateFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-gray-200 px-3.5 py-2.5 text-xs font-bold outline-none bg-white"
        >
          {STATES.map((st) => (
            <option key={st} value={st}>Visibility: {st}</option>
          ))}
        </select>
      </div>

      {/* Table / States */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-14 rounded-2xl bg-gray-100 animate-pulse" />
            ))}
          </div>
        ) : errorMsg ? (
          <div className="p-12 text-center space-y-4">
            <AlertCircle size={40} className="mx-auto text-red-500" />
            <p className="text-sm font-black text-gray-800">{errorMsg}</p>
            <button
              type="button"
              onClick={fetchResults}
              className="px-5 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-black"
            >
              Retry
            </button>
          </div>
        ) : results.length === 0 ? (
          <div className="p-14 text-center space-y-4">
            <Award size={44} className="mx-auto text-emerald-500/60" />
            <div>
              <h3 className="text-lg font-black text-gray-900">No Exam Results Found</h3>
              <p className="text-xs font-semibold text-gray-500 mt-1">
                Create your first verified exam result entry with official HTTPS links.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingResult(null);
                setFormModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black shadow-md"
            >
              <Plus size={15} /> Add First Result
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-black uppercase tracking-widest text-gray-500">
                  <th className="p-4">Result &amp; Board</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Quick Status</th>
                  <th className="p-4">Official Source</th>
                  <th className="p-4">Date</th>
                  {showSavedCountCol && <th className="p-4 text-center">Saved</th>}
                  <th className="p-4 text-center">Pin / Live</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {results.map((item) => {
                  const busy = inlineBusyId === item._id;
                  return (
                    <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-4">
                        <div className="flex items-start gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-black text-gray-900">{item.title}</p>
                              {item.isPinned && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black">
                                  <Pin size={10} /> Pinned
                                </span>
                              )}
                              {item.isArchived && (
                                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-black">
                                  Archived
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-gray-500 mt-0.5">{item.board}</p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-black">
                          {item.category}
                        </span>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <select
                            disabled={busy}
                            value={item.status}
                            onChange={(e) =>
                              handleInlinePatch(item, { status: e.target.value }, `Status changed to ${e.target.value}`)
                            }
                            className={`rounded-xl border px-2.5 py-1.5 text-xs font-black outline-none cursor-pointer ${
                              STATUS_BADGE_MAP[item.status] || 'bg-gray-50 text-gray-700 border-gray-200'
                            }`}
                          >
                            {STATUSES.filter((s) => s !== 'All').map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                          {busy && <Loader2 size={14} className="animate-spin text-emerald-600" />}
                        </div>
                      </td>

                      <td className="p-4">
                        <span className="text-xs font-mono font-bold text-gray-700">
                          {item.officialSourceDomain}
                        </span>
                      </td>

                      <td className="p-4 text-xs font-bold text-gray-700 whitespace-nowrap">
                        {formatResultDate(item)}
                      </td>

                      {showSavedCountCol && (
                        <td className="p-4 text-center">
                          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-black">
                            {item.savedCount ?? 0}
                          </span>
                        </td>
                      )}

                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleInlinePatch(
                                item,
                                { isPinned: !item.isPinned },
                                !item.isPinned ? 'Pinned to top' : 'Unpinned'
                              )
                            }
                            className={`p-2 rounded-lg border transition-colors ${
                              item.isPinned
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : 'bg-white text-gray-400 border-gray-200 hover:text-gray-700'
                            }`}
                            title={item.isPinned ? 'Unpin' : 'Pin to top'}
                          >
                            <Pin size={14} />
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleInlinePatch(
                                item,
                                { isPublished: !item.isPublished },
                                !item.isPublished ? 'Published live' : 'Moved to Draft'
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 ${
                              item.isPublished
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                            title="Toggle Published / Draft"
                          >
                            {item.isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                            {item.isPublished ? 'Live' : 'Draft'}
                          </button>
                        </div>
                      </td>

                      <td className="p-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQuickStatusTarget(item)}
                            className="p-2 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
                            title="Quick Result-Day Update"
                          >
                            <MessageSquareWarning size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingResult(item);
                              setFormModalOpen(true);
                            }}
                            className="p-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
                            title="Edit Result"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDuplicate(item)}
                            className="p-2 rounded-lg bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200"
                            title="Duplicate as Draft"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"
                            title="Archive / Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
            <p className="text-xs font-bold text-gray-500">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 rounded-xl border border-gray-300 bg-white text-xs font-black disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3.5 py-1.5 rounded-xl border border-gray-300 bg-white text-xs font-black disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <ResultFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingResult(null);
          if (onRouteReset) onRouteReset();
        }}
        initialData={editingResult}
        onSave={handleSaveForm}
        saving={savingForm}
      />

      {/* Quick Result-Day Status Modal */}
      <QuickResultStatusModal
        result={quickStatusTarget}
        onClose={() => setQuickStatusTarget(null)}
        onSave={handleQuickStatusSave}
        saving={savingQuickStatus}
      />

      {/* Archive / Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Archive size={22} />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900">Archive or Delete Result?</h3>
                <p className="text-xs font-semibold text-gray-500 mt-1">
                  &ldquo;{deleteTarget.title}&rdquo; — Archive hides it safely; Permanent Delete removes it and user bookmarks.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-black text-gray-700"
              >
                Cancel
              </button>
              {!deleteTarget.isArchived && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleArchiveOrDelete(false)}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black"
                >
                  Archive
                </button>
              )}
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleArchiveOrDelete(true)}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black"
              >
                {deleting ? 'Deleting...' : 'Permanent Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, tone }) {
  const styles = {
    slate: 'bg-white border-gray-200 text-slate-900',
    emerald: 'bg-emerald-50/70 border-emerald-200 text-emerald-800',
    amber: 'bg-amber-50/70 border-amber-200 text-amber-800',
    rose: 'bg-rose-50/70 border-rose-200 text-rose-800',
  }[tone];

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${styles}`}>
      <p className="text-[11px] font-black uppercase tracking-wider opacity-75">{label}</p>
      <p className="text-2xl sm:text-3xl font-black mt-1">{value ?? 0}</p>
    </div>
  );
}
