import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  KeyRound,
  ListChecks,
  Pin,
  RefreshCcw,
  Share2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { auth } from '../firebase';
import SEO from '../components/SEO';
import Header from '../components/home/Header';
import Footer from '../components/Footer';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';
import {
  formatResultDisplayDate,
  formatUpdatedTimestamp,
  getStatusBadgeStyle,
  isSafeHttpsUrl,
} from '../utils/resultHelpers';

const API_BASE = getApiBaseUrl();
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

export default function ResultDetails() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();

  const [authUser, setAuthUser] = useState(null);
  const ssrResult = useMemo(() => {
    if (typeof document === 'undefined' || !idOrSlug) return null;
    try {
      const el = document.getElementById('__EDUFILLS_SSR_DATA__');
      if (!el?.textContent) return null;
      const parsed = JSON.parse(el.textContent);
      if (parsed?.type !== 'result' || !parsed?.item) return null;
      const keyLower = String(idOrSlug).toLowerCase();
      if (
        String(parsed.slug || '').toLowerCase() === keyLower ||
        String(parsed.item.slug || '').toLowerCase() === keyLower ||
        String(parsed.item._id || '').toLowerCase() === keyLower
      ) {
        return parsed.item;
      }
      return null;
    } catch {
      return null;
    }
  }, [idOrSlug]);

  const [result, setResult] = useState(() => ssrResult);
  const [loading, setLoading] = useState(() => !ssrResult);
  const [errorMsg, setErrorMsg] = useState('');
  const [isExplicitNotFound, setIsExplicitNotFound] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user || null);
    });
    return () => unsub();
  }, []);

  const fetchDetail = useCallback(async () => {
    if (!idOrSlug) return;
    if (!ssrResult) setLoading(true);
    setErrorMsg('');
    setIsExplicitNotFound(false);
    try {
      const headers = {};
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken().catch(() => null);
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      const res = await axios.get(`${API_BASE}/api/results/${encodeURIComponent(idOrSlug)}`, {
        headers,
      });
      const data = res.data?.result || res.data?.data || null;
      setResult(data);
      if (!data) setIsExplicitNotFound(true);

      // Clear unseen update indicator if already saved by signed-in user
      if (data?._id && data.isSaved && auth.currentUser) {
        const token = await auth.currentUser.getIdToken().catch(() => null);
        if (token) {
          axios
            .patch(`${API_BASE}/api/results/${data._id}/seen`, {}, { headers: { Authorization: `Bearer ${token}` } })
            .catch(() => {});
        }
      }
    } catch (err) {
      const httpStatus = err?.response?.status;
      if (ssrResult && httpStatus !== 404) {
        return;
      }
      setIsExplicitNotFound(httpStatus === 404);
      setErrorMsg(formatApiError(err, 'Could not load this exam result.', API_BASE));
    } finally {
      setLoading(false);
    }
  }, [idOrSlug, authUser?.uid, ssrResult]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleToggleSave = async () => {
    if (!result?._id) return;
    if (!auth.currentUser) {
      showToast('info', 'Please sign in via Vault to save this result.');
      navigate('/vault');
      return;
    }

    const wasSaved = Boolean(result.isSaved);
    setSavingBookmark(true);
    setResult((prev) => (prev ? { ...prev, isSaved: !wasSaved } : prev));

    try {
      const token = await auth.currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      if (wasSaved) {
        await axios.delete(`${API_BASE}/api/results/${result._id}/save`, { headers });
        showToast('success', 'Removed from Saved Results.');
      } else {
        await axios.post(`${API_BASE}/api/results/${result._id}/save`, {}, { headers });
        showToast('success', 'Result saved for quick tracking!');
      }
    } catch (err) {
      setResult((prev) => (prev ? { ...prev, isSaved: wasSaved } : prev));
      showToast('error', formatApiError(err, 'Could not update bookmark.', API_BASE));
    } finally {
      setSavingBookmark(false);
    }
  };

  const handleShare = async () => {
    if (!result) return;
    const shareUrl = window.location.href;
    const shareText = `${result.title} (${result.board}) — Status: ${result.status}. Check official link on Edufills:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: result.title, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        showToast('success', 'Result link copied to clipboard!');
      }
    } catch {
      // User dismissed share dialog cleanly
    }
  };

  const statusMeta = useMemo(() => getStatusBadgeStyle(result?.status), [result?.status]);
  const validLinks = useMemo(
    () => (result?.officialLinks || []).filter((link) => isSafeHttpsUrl(link?.url)),
    [result?.officialLinks]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans pb-24 lg:pb-0">
      <SEO
        title={result ? `${result.title} (${result.status}) | Edufills Results` : 'Exam Result Details | Edufills'}
        description={
          result
            ? `Check ${result.title} by ${result.board}. Official source: ${result.officialSourceDomain}. Required credentials and step-by-step instructions.`
            : 'Check official exam result links and instructions on Edufills.'
        }
        keywords={
          result
            ? `${result.title}, ${result.board || ''}, exam result, official result link, Edufills`
            : 'exam results, official result link, Edufills'
        }
        url={`/results/${result?.slug || idOrSlug || ''}`}
        canonical={`${SITE_URL}/results/${result?.slug || idOrSlug || ''}`}
        noindex={isExplicitNotFound}
        type="article"
        breadcrumbs={
          result
            ? [
                { name: 'Home', url: '/' },
                { name: 'Exam Results', url: '/results' },
                { name: result.title, url: `/results/${result.slug || idOrSlug || ''}` },
              ]
            : undefined
        }
      />

      <Header currentUser={authUser} />

      {toast && (
        <div
          className={`fixed top-20 right-4 z-[90] max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-black ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-500'
              : toast.type === 'info'
                ? 'bg-slate-900 text-white border-slate-700'
                : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          <Sparkles size={15} />
          <span>{toast.message}</span>
        </div>
      )}

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 sm:py-10">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            to="/results"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-black text-gray-700 hover:text-emerald-700 bg-white border border-gray-200 px-4 py-2 rounded-2xl shadow-sm transition"
          >
            <ArrowLeft size={15} /> Back to All Results
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-44 rounded-3xl bg-white border border-gray-200 animate-pulse" />
            <div className="h-64 rounded-3xl bg-white border border-gray-200 animate-pulse" />
          </div>
        ) : errorMsg || !result ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4 shadow-sm">
            <AlertCircle size={42} className="mx-auto text-red-500" />
            <h1 className="text-xl font-black text-gray-900">Result Not Available</h1>
            <p className="text-xs sm:text-sm font-semibold text-gray-500">
              {errorMsg || 'This exam result could not be found or has not been published yet.'}
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={fetchDetail}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-black"
              >
                <RefreshCcw size={14} /> Retry
              </button>
              <Link
                to="/results"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-black"
              >
                All Results
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Summary Card */}
            <section className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-7 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-black">
                    {result.category}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black ${statusMeta.pill}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
                    {statusMeta.label}
                  </span>
                  {result.isPinned && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-black">
                      <Pin size={11} /> Featured
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingBookmark}
                    onClick={handleToggleSave}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-black transition ${
                      result.isSaved
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <Bookmark size={14} className={result.isSaved ? 'fill-emerald-600 text-emerald-600' : ''} />
                    {result.isSaved ? 'Saved' : 'Save Result'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-black transition"
                  >
                    <Share2 size={14} /> Share
                  </button>
                </div>
              </div>

              <p className="text-xs font-black uppercase tracking-wider text-emerald-700 mb-1">
                {result.board}
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight mb-4">
                {result.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-semibold text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={15} className="text-emerald-600" />
                  {formatResultDisplayDate(result)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe size={15} className="text-blue-600" />
                  Official Source: <strong className="text-gray-900">{result.officialSourceDomain}</strong>
                </span>
                {result.lastStatusChangedAt && (
                  <span className="inline-flex items-center gap-1.5 text-gray-500">
                    <Clock size={14} />
                    Updated {formatUpdatedTimestamp(result.lastStatusChangedAt)}
                  </span>
                )}
              </div>

              {result.shortNote && (
                <div
                  className={`mt-5 rounded-2xl border p-4 flex items-start gap-3 ${
                    result.status === 'Server Slow'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider mb-0.5">Live Notice</p>
                    <p className="text-xs sm:text-sm font-semibold leading-relaxed">{result.shortNote}</p>
                  </div>
                </div>
              )}
            </section>

            {/* 2-Column Responsive Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Official Links + Steps */}
              <div className="lg:col-span-7 space-y-6">
                <section className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                      <Award size={19} className="text-emerald-600" /> Official Result Links
                    </h2>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      HTTPS Verified
                    </span>
                  </div>

                  {validLinks.length === 0 ? (
                    <p className="text-xs font-semibold text-gray-500 bg-gray-50 rounded-2xl p-4">
                      Official portal link will be activated here once announced.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {validLinks.map((link, idx) => {
                        const working = link.isWorking !== false;
                        return (
                          <a
                            key={`${link.url}-${idx}`}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex items-center justify-between gap-3 p-4 rounded-2xl border transition ${
                              working
                                ? link.isPrimary
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-md shadow-emerald-600/15'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-black">
                                  {link.label || `Official Server ${idx + 1}`}
                                </span>
                                {link.isPrimary && (
                                  <span
                                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                      working ? 'bg-white/20 text-white' : 'bg-amber-200 text-amber-900'
                                    }`}
                                  >
                                    Primary
                                  </span>
                                )}
                                {!working && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-red-600 text-white">
                                    Server Slow / Heavy Load
                                  </span>
                                )}
                              </div>
                              <p
                                className={`text-[11px] font-medium truncate mt-0.5 ${
                                  working ? 'text-white/80' : 'text-amber-800'
                                }`}
                              >
                                {link.url}
                              </p>
                            </div>
                            <ExternalLink size={18} className="shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </section>

                {Array.isArray(result.stepsToCheck) && result.stepsToCheck.length > 0 && (
                  <section className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm">
                    <h2 className="text-lg font-black text-gray-900 flex items-center gap-2 mb-4">
                      <ListChecks size={19} className="text-blue-600" /> How to Check Your Result
                    </h2>
                    <ol className="space-y-3">
                      {result.stepsToCheck.map((step, index) => (
                        <li key={index} className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                            {index + 1}
                          </span>
                          <p className="text-xs sm:text-sm font-semibold text-gray-700 leading-relaxed">
                            {step}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
              </div>

              {/* Right: Credentials + Helpful CTAs */}
              <div className="lg:col-span-5 space-y-6">
                {Array.isArray(result.requiredCredentials) && result.requiredCredentials.length > 0 && (
                  <section className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm">
                    <h2 className="text-base sm:text-lg font-black text-gray-900 flex items-center gap-2 mb-3">
                      <KeyRound size={18} className="text-purple-600" /> Keep These Ready
                    </h2>
                    <p className="text-xs font-medium text-gray-500 mb-3">
                      You will need the following details on the official portal:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.requiredCredentials.map((cred) => (
                        <span
                          key={cred}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-800 text-xs font-black"
                        >
                          <CheckCircle2 size={13} /> {cred}
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                <section className="bg-gradient-to-br from-emerald-50 to-blue-50 rounded-3xl border border-emerald-200 p-5 sm:p-6 space-y-3">
                  <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
                    <GraduationCap size={18} className="text-emerald-700" /> Next Steps After Result
                  </h2>
                  <p className="text-xs font-medium text-gray-600 leading-relaxed">
                    Check college cutoffs, resize documents, or get live guidance for upcoming counselling &amp; admission forms.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 pt-1">
                    <Link
                      to="/college-predictor"
                      className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white border border-emerald-200 text-xs font-black text-gray-900 hover:border-emerald-400 transition"
                    >
                      <span>Check College Predictor</span>
                      <ArrowRight size={14} className="text-emerald-600" />
                    </Link>
                    <Link
                      to="/tools"
                      className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white border border-blue-200 text-xs font-black text-gray-900 hover:border-blue-400 transition"
                    >
                      <span>PDF &amp; Marksheet Document Tools</span>
                      <ArrowRight size={14} className="text-blue-600" />
                    </Link>
                  </div>
                </section>

                <div className="bg-white rounded-3xl border border-gray-200 p-4 flex items-start gap-3">
                  <ShieldAlert size={18} className="text-gray-500 shrink-0 mt-0.5" />
                  <p className="text-[11px] font-medium text-gray-600 leading-relaxed">
                    <strong>Disclaimer:</strong> Edufills redirects you directly to official board/university websites. We do not scrape, store, or process roll numbers or personal result data.{' '}
                    <Link to="/disclaimer" className="text-emerald-700 font-bold hover:underline">
                      Read Disclaimer
                    </Link>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
