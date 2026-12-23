import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bookmark,
  Calendar,
  ExternalLink,
  Globe,
  Info,
  Pin,
  RefreshCcw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import SEO from '../components/SEO';
import Header from '../components/home/Header';
import Footer from '../components/Footer';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';
import {
  RESULT_CATEGORIES,
  RESULT_STATUSES,
  formatResultDisplayDate,
  getStatusBadgeStyle,
  isSafeHttpsUrl,
} from '../utils/resultHelpers';

const API_BASE = getApiBaseUrl();
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

export default function Results() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [authUser, setAuthUser] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || 'All');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [savingId, setSavingId] = useState(null);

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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const next = {};
    if (category !== 'All') next.category = category;
    if (statusFilter !== 'All') next.status = statusFilter;
    if (debouncedSearch) next.search = debouncedSearch;
    setSearchParams(next, { replace: true });
  }, [category, statusFilter, debouncedSearch, setSearchParams]);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers = {};
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken().catch(() => null);
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const res = await axios.get(`${API_BASE}/api/results`, {
        headers,
        params: {
          page,
          limit: 12,
          category: category !== 'All' ? category : undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          search: debouncedSearch || undefined,
        },
      });

      setResults(res.data?.results || []);
      setTotalPages(res.data?.totalPages || 1);
      setTotalCount(res.data?.total || 0);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Unable to load exam results right now.', API_BASE));
    } finally {
      setLoading(false);
    }
  }, [page, category, statusFilter, debouncedSearch, authUser?.uid]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const handleToggleSave = async (event, item) => {
    event.preventDefault();
    event.stopPropagation();

    if (!auth.currentUser) {
      showToast('info', 'Please sign in to save and track this result.');
      navigate('/vault');
      return;
    }

    const wasSaved = Boolean(item.isSaved);
    setSavingId(item._id);
    setResults((prev) =>
      prev.map((r) => (r._id === item._id ? { ...r, isSaved: !wasSaved } : r))
    );

    try {
      const token = await auth.currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      if (wasSaved) {
        await axios.delete(`${API_BASE}/api/results/${item._id}/save`, { headers });
        showToast('success', 'Removed from Saved Results.');
      } else {
        await axios.post(`${API_BASE}/api/results/${item._id}/save`, {}, { headers });
        showToast('success', 'Saved! Track this result from your account.');
      }
    } catch (err) {
      setResults((prev) =>
        prev.map((r) => (r._id === item._id ? { ...r, isSaved: wasSaved } : r))
      );
      showToast('error', formatApiError(err, 'Could not update saved state.', API_BASE));
    } finally {
      setSavingId(null);
    }
  };

  const RESULTS_FAQS = useMemo(
    () => [
      {
        question: 'Where do the result buttons on Edufills redirect?',
        answer:
          'Every result card and detail page on Edufills links directly to the conducting board, commission, or university official HTTPS website (such as .gov.in, .nic.in, or official .ac.in portals) and displays the exact officialSourceDomain.',
      },
      {
        question: 'What details should I keep ready before checking my exam result?',
        answer:
          'Keep your Roll Number, Application/Registration Number, Date of Birth, and Admit Card handy. Each Edufills result detail page lists the required credentials specific to that examination.',
      },
      {
        question: 'Why does an official result server load slowly right after declaration?',
        answer:
          'High simultaneous student traffic on board or NTA servers often causes temporary slowdowns on declaration day. When alternate official mirror servers are published by the authority, Edufills lists them clearly on the result detail page.',
      },
    ],
    []
  );

  const resultsSchema = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: 'Latest Exam Results 2026 | Edufills',
          url: `${SITE_URL}/results`,
          description:
            'Check latest CBSE, NTA, SSC, State Board, Sarkari and University exam results via verified official .gov.in and .nic.in portal links on Edufills.',
        },
        {
          '@type': 'FAQPage',
          mainEntity: RESULTS_FAQS.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
          })),
        },
      ],
    }),
    [RESULTS_FAQS]
  );

  const hasActiveFilters = category !== 'All' || statusFilter !== 'All' || Boolean(debouncedSearch);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans pb-24 lg:pb-0">
      <SEO
        title="Latest Exam Results 2026 — Board, Entrance & Sarkari Direct Official Links | Edufills"
        description="Track declared and upcoming Board, NEET, JEE, CUET, SSC, Railway, University and State exam results with direct official server links and step-by-step guides."
        url="/results"
        keywords="exam results 2026, board results, sarkari result links, CBSE result, NTA result, university result, official result link, Edufills"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Exam Results', url: '/results' },
        ]}
        schema={resultsSchema}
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
          <Sparkles size={15} className="shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      <main className="flex-1 w-full">
        {/* Hero Header */}
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 text-white py-10 sm:py-14 px-4 md:px-8 border-b border-emerald-900/40">
          <div className="absolute -top-24 right-0 w-80 h-80 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

          <div className="relative max-w-[1400px] mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-black uppercase tracking-widest px-3.5 py-1.5 rounded-full mb-4">
                <Award size={14} /> Official Result Portal Directory
              </div>
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
                Latest Exam Results &amp; Direct Official Links
              </h1>
              <p className="text-slate-300 text-sm sm:text-base font-medium mt-3 leading-relaxed">
                Fast access to declared &amp; upcoming Board, Entrance, Sarkari, and University results with verified official server links and step-by-step instructions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl px-4 py-3 text-left">
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">Active Tracker</p>
                <p className="text-lg sm:text-xl font-black text-white">
                  {totalCount} {totalCount === 1 ? 'Result' : 'Results'}
                </p>
              </div>
              <Link
                to="/exams"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm px-5 py-3.5 rounded-2xl shadow-lg inline-flex items-center gap-2 transition"
              >
                Explore Active Forms <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* Search & Responsive Filters */}
        <section className="max-w-[1400px] mx-auto px-4 md:px-8 -mt-6 relative z-10">
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-lg shadow-slate-900/5 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
              <div className="relative flex-1">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search CBSE, JEE Main, SSC CGL, State Board or official domain..."
                  className="w-full pl-11 pr-10 py-3 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-emerald-500 outline-none text-sm font-semibold text-gray-900 transition"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-gray-200/80 hover:bg-gray-300 flex items-center justify-center text-gray-600"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
                {RESULT_STATUSES.map((st) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStatusFilter(st);
                        setPage(1);
                      }}
                      className={`shrink-0 px-3.5 py-2.5 rounded-2xl text-xs font-black border transition ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {st === 'All' ? 'All Status' : st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar border-t border-gray-100 pt-3">
              {RESULT_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setPage(1);
                    }}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-black transition border ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300 hover:text-emerald-700'
                    }`}
                  >
                    {cat === 'All' ? 'All Categories' : cat}
                  </button>
                );
              })}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                    setCategory('All');
                    setStatusFilter('All');
                    setPage(1);
                  }}
                  className="ml-auto shrink-0 text-xs font-black text-red-600 hover:text-red-700 px-3 py-2 rounded-full bg-red-50 border border-red-100"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Results Grid */}
        <section className="max-w-[1400px] mx-auto px-4 md:px-8 py-8 sm:py-10">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-3xl bg-white border border-gray-200 p-5 animate-pulse flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <div className="h-6 w-24 rounded-full bg-gray-100" />
                      <div className="h-6 w-20 rounded-full bg-gray-100" />
                    </div>
                    <div className="h-6 w-4/5 rounded-xl bg-gray-100" />
                    <div className="h-4 w-1/2 rounded-lg bg-gray-100" />
                  </div>
                  <div className="h-10 w-full rounded-2xl bg-gray-100" />
                </div>
              ))}
            </div>
          ) : errorMsg ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center max-w-xl mx-auto shadow-sm space-y-4">
              <AlertCircle size={40} className="mx-auto text-red-500" />
              <h2 className="text-lg font-black text-gray-900">Unable to load exam results</h2>
              <p className="text-xs sm:text-sm font-semibold text-gray-600">{errorMsg}</p>
              <button
                type="button"
                onClick={fetchResults}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black"
              >
                <RefreshCcw size={14} /> Retry
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-10 sm:p-14 text-center max-w-xl mx-auto shadow-sm space-y-4">
              <Award size={44} className="mx-auto text-emerald-500 opacity-80" />
              <h2 className="text-xl font-black text-gray-900">No exam results match your filter</h2>
              <p className="text-xs sm:text-sm font-medium text-gray-500">
                {hasActiveFilters
                  ? 'Try clearing your search or switching category/status filters.'
                  : 'New board, entrance, and government exam result links will appear here as soon as they are published.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setCategory('All');
                    setStatusFilter('All');
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-black"
                >
                  Show All Results
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {results.map((item) => {
                  const statusMeta = getStatusBadgeStyle(item.status);
                  const detailHref = `/results/${item.slug || item._id}`;
                  const primaryLink =
                    (item.officialLinks || []).find((l) => l.isPrimary && isSafeHttpsUrl(l.url)) ||
                    (item.officialLinks || []).find((l) => isSafeHttpsUrl(l.url));

                  return (
                    <article
                      key={item._id}
                      onClick={() => navigate(detailHref)}
                      className="group bg-white rounded-3xl border border-gray-200/90 hover:border-emerald-300 shadow-sm hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-200 p-5 flex flex-col cursor-pointer"
                    >
                      {/* Top badges */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-black">
                            {item.category}
                          </span>
                          {item.isPinned && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black uppercase">
                              <Pin size={10} /> Pinned
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-black ${statusMeta.pill}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                            {statusMeta.label}
                          </span>

                          <button
                            type="button"
                            disabled={savingId === item._id}
                            onClick={(e) => handleToggleSave(e, item)}
                            aria-label={item.isSaved ? 'Remove from saved results' : 'Save result'}
                            className={`w-8 h-8 rounded-full border flex items-center justify-center transition ${
                              item.isSaved
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                                : 'bg-gray-50 border-gray-200 text-gray-400 hover:text-emerald-600 hover:border-emerald-200'
                            }`}
                          >
                            <Bookmark size={14} className={item.isSaved ? 'fill-emerald-600' : ''} />
                          </button>
                        </div>
                      </div>

                      {/* Title & Board */}
                      <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 mb-1">
                        {item.board}
                      </p>
                      <h2 className="text-base sm:text-lg font-black text-gray-900 group-hover:text-emerald-700 transition-colors leading-snug mb-2">
                        {item.title}
                      </h2>

                      {item.shortNote && (
                        <p className="text-xs font-semibold text-amber-800 bg-amber-50/80 border border-amber-100 rounded-2xl px-3 py-2 mb-3 line-clamp-2">
                          {item.shortNote}
                        </p>
                      )}

                      {/* Meta */}
                      <div className="mt-auto pt-3 border-t border-gray-100 space-y-2 text-xs font-semibold text-gray-600">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar size={13} className="text-emerald-600 shrink-0" />
                            {formatResultDisplayDate(item)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 truncate max-w-[160px]">
                            <Globe size={12} className="text-blue-600 shrink-0" />
                            {item.officialSourceDomain}
                          </span>
                        </div>

                        {Array.isArray(item.requiredCredentials) && item.requiredCredentials.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {item.requiredCredentials.slice(0, 3).map((cred) => (
                              <span
                                key={cred}
                                className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-700 text-[10px] font-bold"
                              >
                                {cred}
                              </span>
                            ))}
                            {item.requiredCredentials.length > 3 && (
                              <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-500 text-[10px] font-bold">
                                +{item.requiredCredentials.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Card Actions */}
                      <div className="mt-4 flex items-center gap-2">
                        <Link
                          to={detailHref}
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-black transition"
                        >
                          Links &amp; Steps <ArrowRight size={13} />
                        </Link>
                        {primaryLink && (item.status === 'Out Now' || item.status === 'Link Updated') && (
                          <a
                            href={primaryLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-black transition shrink-0"
                            title={`Open ${primaryLink.label || 'Official Link'}`}
                          >
                            Official <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2.5 rounded-2xl border border-gray-200 bg-white text-xs font-black text-gray-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs font-black text-gray-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-4 py-2.5 rounded-2xl border border-gray-200 bg-white text-xs font-black text-gray-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}

          {/* Visible AEO FAQ + Next-Step Links */}
          <section
            aria-label="Exam Results Frequently Asked Questions"
            className="mt-10 rounded-3xl bg-white border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-base sm:text-lg font-black text-gray-900">
                Checking Exam Results — Common Questions
              </h2>
              <div className="flex flex-wrap gap-2 text-xs font-black">
                <Link to="/college-predictor" className="text-emerald-700 hover:underline">
                  College Predictor
                </Link>
                <span className="text-gray-300">|</span>
                <Link to="/exams" className="text-emerald-700 hover:underline">
                  Upcoming Exams
                </Link>
                <span className="text-gray-300">|</span>
                <Link to="/tools" className="text-emerald-700 hover:underline">
                  Document Tools
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {RESULTS_FAQS.map((faq) => (
                <article key={faq.question} className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                  <h3 className="text-xs sm:text-sm font-black text-gray-900 mb-1.5">{faq.question}</h3>
                  <p className="text-xs text-gray-600 font-medium leading-relaxed">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Official-Source Non-Government Disclaimer */}
          <div className="mt-6 rounded-3xl bg-white border border-gray-200 p-4 sm:p-5 flex items-start gap-3 shadow-sm">
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ShieldAlert size={18} />
            </div>
            <div className="text-xs font-medium text-gray-600 leading-relaxed">
              <p className="font-black text-gray-900 mb-0.5 flex items-center gap-1.5">
                Official Source Disclaimer <Info size={13} className="text-gray-400" />
              </p>
              Edufills is an independent student support platform and is not affiliated with any government board or examination body. We only link to official exam websites (such as <code>.gov.in</code>, <code>.nic.in</code>, or <code>.ac.in</code>) and never store your roll numbers or marksheets without your consent.{' '}
              <Link to="/disclaimer" className="font-bold text-emerald-700 hover:underline">
                Read Full Disclaimer
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
