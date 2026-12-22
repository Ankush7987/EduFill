import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CalendarPlus,
  CheckCircle2,
  Crown,
  Download,
  EyeOff,
  IndianRupee,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { auth } from '../../../firebase';
import { formatApiError, getApiBaseUrl } from '../../../utils/apiBase';

const API_BASE = getApiBaseUrl();

const TOOL_CATALOG = [
  { id: 'photo-date', label: 'Name & Date Generator', desc: 'Passport/Postcard strip & white bg' },
  { id: 'resizer', label: 'Photo & Sign Resizer', desc: 'Exact KB resize & compression' },
  { id: 'pdf-maker', label: 'Image to PDF Maker', desc: 'Multi-page KB/MB & HD PDF' },
  { id: 'pdf-merger', label: 'PDF Merger', desc: 'Combine multiple PDFs & ranges' },
];

function formatInr(paise) {
  const rs = Number(paise || 0) / 100;
  return `₹${rs.toLocaleString('en-IN', {
    minimumFractionDigits: rs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function ToolsSubscriptionTab() {
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [grantBusy, setGrantBusy] = useState(false);
  const [rowBusyUid, setRowBusyUid] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  const [stats, setStats] = useState({
    activeCount: 0,
    expiredCount: 0,
    revokedCount: 0,
    totalTrackedUsers: 0,
    totalDownloads: 0,
    totalRevenuePaise: 0,
  });
  const [subscribers, setSubscribers] = useState([]);

  const [configForm, setConfigForm] = useState({
    enabled: true,
    planName: 'Edufills Smart Tools Pro',
    tagline: 'Unlimited HD downloads across all 4 Smart Exam Form Tools',
    monthlyPriceRupees: '49',
    durationDays: '30',
    freeTrialDownloads: '0',
    blurLockedPreviews: true,
    lockedTools: TOOL_CATALOG.map((t) => t.id),
  });

  const [grantForm, setGrantForm] = useState({
    emailOrUid: '',
    days: '30',
    note: 'Granted via Admin Control Panel',
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const getAuthHeaders = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Admin Firebase session required.');
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/api/tools-subscription/admin/overview`, {
        headers,
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Failed to load (${res.status})`);
      }

      const cfg = json.config || {};
      setConfigForm({
        enabled: cfg.enabled !== false,
        planName: cfg.planName || 'Edufills Smart Tools Pro',
        tagline: cfg.tagline || 'Unlimited HD downloads across all 4 Smart Exam Form Tools',
        monthlyPriceRupees: String(Math.round(Number(cfg.monthlyPricePaise || 4900) / 100)),
        durationDays: String(cfg.durationDays ?? 30),
        freeTrialDownloads: String(cfg.freeTrialDownloads ?? 0),
        blurLockedPreviews: cfg.blurLockedPreviews !== false,
        lockedTools: Array.isArray(cfg.lockedTools) ? cfg.lockedTools : TOOL_CATALOG.map((t) => t.id),
      });
      setStats(json.stats || {});
      setSubscribers(Array.isArray(json.subscribers) ? json.subscribers : []);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Could not load Smart Tools subscription dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleToggleToolLock = (toolId) => {
    setConfigForm((prev) => {
      const has = prev.lockedTools.includes(toolId);
      return {
        ...prev,
        lockedTools: has ? prev.lockedTools.filter((id) => id !== toolId) : [...prev.lockedTools, toolId],
      };
    });
  };

  const handleSaveConfig = async (e) => {
    e?.preventDefault();
    const rupees = Number(configForm.monthlyPriceRupees);
    const days = Number(configForm.durationDays);
    const freeTrial = Number(configForm.freeTrialDownloads);

    if (!Number.isFinite(rupees) || rupees < 1 || rupees > 50000) {
      showToast('error', 'Monthly fee must be between ₹1 and ₹50,000.');
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      showToast('error', 'Duration must be between 1 and 365 days.');
      return;
    }
    if (!Number.isInteger(freeTrial) || freeTrial < 0 || freeTrial > 100) {
      showToast('error', 'Free trial downloads must be 0 or higher.');
      return;
    }

    setSavingConfig(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/api/tools-subscription/admin/config`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: configForm.enabled,
          planName: configForm.planName.trim(),
          tagline: configForm.tagline.trim(),
          monthlyPricePaise: Math.round(rupees * 100),
          durationDays: days,
          freeTrialDownloads: freeTrial,
          blurLockedPreviews: configForm.blurLockedPreviews,
          lockedTools: configForm.lockedTools,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Failed to update settings.');
      }
      showToast('success', 'Smart Tools subscription settings saved & live on Mobile App!');
      await loadOverview();
    } catch (err) {
      showToast('error', formatApiError(err, 'Unable to save subscription config.'));
    } finally {
      setSavingConfig(false);
    }
  };

  const handleGrantPro = async (e) => {
    e.preventDefault();
    if (!grantForm.emailOrUid.trim()) {
      showToast('error', 'Enter student email address or Firebase UID.');
      return;
    }
    const days = Number(grantForm.days || 30);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      showToast('error', 'Enter validity between 1 and 365 days.');
      return;
    }
    setGrantBusy(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/api/tools-subscription/admin/grant`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailOrUid: grantForm.emailOrUid.trim(),
          days,
          note: grantForm.note.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Failed to grant Pro pass.');
      }
      showToast('success', json.message || 'Pro pass granted!');
      setGrantForm({ emailOrUid: '', days: '30', note: 'Granted via Admin Control Panel' });
      await loadOverview();
    } catch (err) {
      showToast('error', formatApiError(err, 'Could not grant subscription.'));
    } finally {
      setGrantBusy(false);
    }
  };

  const handleSubscriberAction = async (uid, action) => {
    setRowBusyUid(`${uid}:${action}`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/api/tools-subscription/admin/${encodeURIComponent(uid)}/status`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, days: Number(configForm.durationDays || 30) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Action failed.');
      }
      showToast(
        'success',
        action === 'extend'
          ? `Extended Pro Pass (+${configForm.durationDays} days)`
          : action === 'reset-trial'
            ? 'Free trial downloads reset'
            : 'Subscription revoked'
      );
      await loadOverview();
    } catch (err) {
      showToast('error', formatApiError(err, 'Failed to update subscriber.'));
    } finally {
      setRowBusyUid('');
    }
  };

  const filteredSubscribers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return subscribers.filter((sub) => {
      if (statusFilter !== 'all' && sub.effectiveStatus !== statusFilter) return false;
      if (q) {
        const hay = `${sub.uid || ''} ${sub.email || ''} ${sub.name || ''} ${sub.phone || ''} ${sub.lastPaymentId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subscribers, searchTerm, statusFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-black ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-red-600 text-white border-red-500'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <Crown size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900">Smart Tools Pro Subscription</h1>
            <p className="text-xs sm:text-sm font-semibold text-gray-500 mt-0.5">
              Control blurred output previews, monthly pricing, free trial downloads &amp; active student passes across all 4 Mobile Tools.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-black text-gray-700 self-start"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-sm font-bold text-red-700">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black text-gray-400 uppercase">
            <span>Active Pro Users</span>
            <Users size={16} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-gray-900 mt-2">{stats.activeCount || 0}</div>
          <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
            {stats.expiredCount || 0} expired • {stats.revokedCount || 0} revoked
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black text-gray-400 uppercase">
            <span>Monthly Plan Price</span>
            <IndianRupee size={16} className="text-amber-600" />
          </div>
          <div className="text-2xl font-black text-gray-900 mt-2">
            ₹{configForm.monthlyPriceRupees}
            <span className="text-xs font-bold text-gray-500"> / {configForm.durationDays}d</span>
          </div>
          <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
            {configForm.enabled ? 'Paywall Active' : 'Currently Free for All'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black text-gray-400 uppercase">
            <span>Pro Revenue</span>
            <Sparkles size={16} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-gray-900 mt-2">
            {formatInr(stats.totalRevenuePaise || 0)}
          </div>
          <p className="text-[11px] font-semibold text-gray-500 mt-0.5">Verified Razorpay collections</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black text-gray-400 uppercase">
            <span>Total Downloads</span>
            <Download size={16} className="text-teal-600" />
          </div>
          <div className="text-2xl font-black text-gray-900 mt-2">{stats.totalDownloads || 0}</div>
          <p className="text-[11px] font-semibold text-gray-500 mt-0.5">Across all 4 Smart Tools</p>
        </div>
      </div>

      {/* Config + Manual Grant Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.45fr_1fr] gap-5">
        {/* Left: Subscription Settings */}
        <form onSubmit={handleSaveConfig} className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-base font-black text-gray-900">Plan &amp; Paywall Controls</h2>
              <p className="text-xs font-semibold text-gray-500">
                Changes reflect immediately in the Mobile App without an app update.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={configForm.enabled}
                onChange={(e) => setConfigForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="w-4 h-4 accent-emerald-600"
              />
              <span className="text-xs font-black text-gray-800 flex items-center gap-1.5">
                {configForm.enabled ? <Lock size={14} className="text-emerald-600" /> : <Unlock size={14} className="text-gray-400" />}
                {configForm.enabled ? 'Subscription Required' : 'All Tools Free'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5">Plan Name</label>
              <input
                type="text"
                value={configForm.planName}
                onChange={(e) => setConfigForm((p) => ({ ...p, planName: e.target.value }))}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5">Monthly Price (₹)</label>
              <input
                type="number"
                min="1"
                max="50000"
                value={configForm.monthlyPriceRupees}
                onChange={(e) => setConfigForm((p) => ({ ...p, monthlyPriceRupees: e.target.value }))}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-black outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5">Validity Duration (Days)</label>
              <input
                type="number"
                min="1"
                max="365"
                value={configForm.durationDays}
                onChange={(e) => setConfigForm((p) => ({ ...p, durationDays: e.target.value }))}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5">
                Free Trial Downloads (0 = Blur &amp; Lock on 1st Download)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={configForm.freeTrialDownloads}
                onChange={(e) => setConfigForm((p) => ({ ...p, freeTrialDownloads: e.target.value }))}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-bold outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-black text-gray-700 mb-1.5">Plan Subtitle / Tagline</label>
              <input
                type="text"
                value={configForm.tagline}
                onChange={(e) => setConfigForm((p) => ({ ...p, tagline: e.target.value }))}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-sm font-semibold outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-2xl bg-amber-50/70 border border-amber-200 px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={configForm.blurLockedPreviews}
              onChange={(e) => setConfigForm((p) => ({ ...p, blurLockedPreviews: e.target.checked }))}
              className="w-4 h-4 accent-amber-600"
            />
            <div className="flex-1">
              <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <EyeOff size={14} className="text-amber-700" />
                Lightly Blur Generated Output Previews Until Subscribed
              </div>
              <p className="text-[11px] font-semibold text-amber-800">
                Students can complete all tool steps &amp; generate output; final preview stays lightly blurred until Pro Pass is active.
              </p>
            </div>
          </label>

          <div>
            <span className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-2">
              Tools Requiring Monthly Pro Pass
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TOOL_CATALOG.map((tool) => {
                const checked = configForm.lockedTools.includes(tool.id);
                return (
                  <label
                    key={tool.id}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked ? 'bg-emerald-50/70 border-emerald-200' : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleToolLock(tool.id)}
                      className="mt-0.5 w-4 h-4 accent-emerald-600"
                    />
                    <div>
                      <div className="text-xs font-black text-gray-900">{tool.label}</div>
                      <div className="text-[11px] font-semibold text-gray-500">{tool.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm disabled:opacity-60"
            >
              {savingConfig ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {savingConfig ? 'Saving Settings...' : 'Save Subscription Settings'}
            </button>
          </div>
        </form>

        {/* Right: Grant / Extend Student Pro Pass Manually */}
        <form onSubmit={handleGrantPro} className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4 h-fit">
          <div className="flex items-center gap-2.5 border-b border-gray-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UserPlus size={18} />
            </div>
            <div>
              <h2 className="text-base font-black text-gray-900">Grant / Extend Pro Pass</h2>
              <p className="text-[11px] font-semibold text-gray-500">
                Activate unlimited tools access for any student manually.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-gray-700 mb-1.5">
              Student Registered Email or Firebase UID
            </label>
            <input
              type="text"
              required
              value={grantForm.emailOrUid}
              onChange={(e) => setGrantForm((p) => ({ ...p, emailOrUid: e.target.value }))}
              placeholder="student@gmail.com or uid..."
              className="w-full rounded-xl border-2 border-gray-200 focus:border-indigo-500 px-3.5 py-2.5 text-sm font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-gray-700 mb-1.5">Grant Validity (Days)</label>
            <input
              type="number"
              min="1"
              max="365"
              value={grantForm.days}
              onChange={(e) => setGrantForm((p) => ({ ...p, days: e.target.value }))}
              className="w-full rounded-xl border-2 border-gray-200 focus:border-indigo-500 px-3.5 py-2.5 text-sm font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-gray-700 mb-1.5">Admin Note</label>
            <input
              type="text"
              value={grantForm.note}
              onChange={(e) => setGrantForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="Offline camp pass / Support bonus"
              className="w-full rounded-xl border-2 border-gray-200 focus:border-indigo-500 px-3.5 py-2.5 text-sm font-semibold outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={grantBusy}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black disabled:opacity-60"
          >
            {grantBusy ? <Loader2 size={15} className="animate-spin" /> : <Crown size={15} className="text-amber-400" />}
            {grantBusy ? 'Granting Access...' : 'Activate Pro Pass Now'}
          </button>
        </form>
      </div>

      {/* Subscribers Table */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-gray-900">
              Tool Subscribers &amp; Trial Usage ({filteredSubscribers.length})
            </h2>
            <p className="text-xs font-semibold text-gray-500">
              Manage active passes, extend expiry dates, reset trials, or revoke access.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search email, name, UID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none focus:border-emerald-500"
              />
            </div>

            {['all', 'active', 'expired', 'revoked'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black capitalize ${
                  statusFilter === st
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs font-bold text-gray-400 flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading subscribers...
          </div>
        ) : filteredSubscribers.length === 0 ? (
          <div className="py-10 text-center text-xs font-bold text-gray-400">
            No matching Smart Tools subscribers found yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-[10px] font-black uppercase tracking-wider text-gray-500">
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Source / Paid</th>
                  <th className="py-3 px-3">Valid Until</th>
                  <th className="py-3 px-3">Downloads</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSubscribers.map((sub) => {
                  const statusBadge =
                    sub.effectiveStatus === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : sub.effectiveStatus === 'expired'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : sub.effectiveStatus === 'revoked'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200';
                  return (
                    <tr key={sub.uid} className="hover:bg-gray-50/60">
                      <td className="py-3 px-3">
                        <div className="font-black text-gray-900">{sub.name || sub.email || 'Student'}</div>
                        <div className="text-[11px] font-semibold text-gray-500">
                          {sub.email || sub.uid}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase ${statusBadge}`}>
                          {sub.effectiveStatus} {sub.daysLeft > 0 ? `• ${sub.daysLeft}d left` : ''}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-gray-700">
                        {sub.grantedBy || '—'} {sub.pricePaidPaise > 0 ? `(${formatInr(sub.pricePaidPaise)})` : ''}
                      </td>
                      <td className="py-3 px-3 font-semibold text-gray-600">
                        {formatDate(sub.expiresAt)}
                      </td>
                      <td className="py-3 px-3 font-black text-gray-800">
                        {sub.totalDownloadsCount || 0}
                        <span className="text-[10px] font-semibold text-gray-400 ml-1">
                          (trial: {sub.freeDownloadsUsed || 0})
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={rowBusyUid === `${sub.uid}:extend`}
                            onClick={() => handleSubscriberAction(sub.uid, 'extend')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-black"
                            title={`Extend by +${configForm.durationDays} days`}
                          >
                            <CalendarPlus size={12} /> +{configForm.durationDays}d
                          </button>
                          <button
                            type="button"
                            disabled={rowBusyUid === `${sub.uid}:reset-trial`}
                            onClick={() => handleSubscriberAction(sub.uid, 'reset-trial')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black"
                            title="Reset free trial download counter"
                          >
                            <RotateCcw size={12} /> Trial
                          </button>
                          {sub.effectiveStatus === 'active' && (
                            <button
                              type="button"
                              disabled={rowBusyUid === `${sub.uid}:revoke`}
                              onClick={() => handleSubscriberAction(sub.uid, 'revoke')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-black"
                              title="Revoke Pro access"
                            >
                              <Ban size={12} /> Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
