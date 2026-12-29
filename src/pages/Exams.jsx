import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Building2,
  Calendar,
  Clock,
  Globe,
  GraduationCap,
  Info,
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
  extractHttpsHost,
  extractShortFeeRange,
  formatExamDate,
  getDeadlineUrgency,
  getDisplayStatus,
  getPrimaryCategory,
  getStatusBadgeMeta,
  slugify,
} from '../utils/examFormatters';

const API_BASE = getApiBaseUrl();
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

const FILTER_CHIPS = [
  { id: 'All', label: 'All Exams', type: 'all' },
  { id: 'Open', label: 'Open Now', type: 'status' },
  { id: 'Upcoming', label: 'Upcoming', type: 'status' },
  { id: 'Entrance', label: 'Entrance', type: 'category' },
  { id: 'Sarkari', label: 'Sarkari', type: 'category' },
  { id: 'Board', label: 'Board', type: 'category' },
];

export default function Exams() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [authUser, setAuthUser] = useState(null);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [activeChip, setActiveChip] = useState(() => searchParams.get('filter') || 'All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [savingId, setSavingId] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => setAuthUser(user || null));
    return () => unsub();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const next = {};
    if (activeChip !== 'All') next.filter = activeChip;
    if (debouncedSearch) next.search = debouncedSearch;
    setSearchParams(next, { replace: true });
  }, [activeChip, debouncedSearch, setSearchParams]);

  const activeChipMeta = useMemo(
    () => FILTER_CHIPS.find((c) => c.id === activeChip) || FILTER_CHIPS[0],
    [activeChip]
  );

  const fetchExams = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers = {};
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken().catch(() => null);
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const params = { page, limit: 15 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (activeChipMeta.type === 'category') params.category = activeChipMeta.id;
      if (activeChipMeta.type === 'status') params.status = activeChipMeta.id;

      const res = await axios.get(`${API_BASE}/api/exams`, { headers, params });
      const items = Array.isArray(res.data)
        ? res.data
        : res.data?.items || res.data?.exams || res.data?.data || [];

      setExams(items);
      setTotalCount(res.data?.total ?? items.length);
      setTotalPages(res.data?.totalPages ?? 1);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Unable to load exams right now.', API_BASE));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, activeChipMeta, authUser?.uid]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  const handleToggleSave = async (event, exam) => {
    event.preventDefault();
    event.stopPropagation();

    if (!auth.currentUser) {
      showToast('info', 'Please sign in via Vault to bookmark exams.');
      navigate('/vault');
      return;
    }

    const id = exam._id || exam.id;
    const wasSaved = Boolean(exam.isSaved);
    setSavingId(id);
    setExams((prev) => prev.map((e) => ((e._id || e.id) === id ? { ...e, isSaved: !wasSaved } : e)));

    try {
      const token = await auth.currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      if (wasSaved) {
        await axios.delete(`${API_BASE}/api/exams/${id}/save`, { headers });
        showToast('success', 'Removed from Saved Exams.');
      } else {
        await axios.post(`${API_BASE}/api/exams/${id}/save`, {}, { headers });
        showToast('success', 'Exam saved to your profile!');
      }
    } catch (err) {
      setExams((prev) => prev.map((e) => ((e._id || e.id) === id ? { ...e, isSaved: wasSaved } : e)));
      showToast('error', formatApiError(err, 'Could not update bookmark.', API_BASE));
    } finally {
      setSavingId(null);
    }
  };

  const EXAMS_FAQS = useMemo(
    () => [
      {
        question: 'How can I check an exam last date, fee, and official link on Edufills?',
        answer:
          'Open any exam card to view its application window, category-wise fee structure, eligibility criteria, required documents, and direct HTTPS link to the official conducting portal.',
      },
      {
        question: 'Is Edufills a government exam website?',
        answer:
          'No. Edufills is an independent Indian student assistance platform. Every notification links back to the respective conducting board or recruitment website so students can verify official notices directly.',
      },
      {
        question: 'Can an Edufills expert help fill my exam application form?',
        answer:
          'Yes. You can connect via Live Expert Connect or book a dedicated time slot via Book Slot to get guided form-filling assistance with live stage tracking and explicit consent before document sharing.',
      },
    ],
    []
  );

  const examsSchema = useMemo(() => {
    const itemListElements = (exams || []).slice(0, 20).map((exam, idx) => {
      const slug = exam.slug || slugify(exam.seoTitle || exam.title) || exam._id || exam.id;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        name: exam.title,
        url: `${SITE_URL}/exam/${slug}`,
      };
    });

    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: 'Latest Exams & Application Dates 2027 | Edufills',
          url: `${SITE_URL}/exams`,
          description:
            'Explore live entrance, Sarkari, board, and university exam alerts with structured dates, fee breakdown, eligibility, and official portal links.',
        },
        ...(itemListElements.length > 0
          ? [
              {
                '@type': 'ItemList',
                name: 'Active Exam Notifications on Edufills',
                numberOfItems: itemListElements.length,
                itemListElement: itemListElements,
              },
            ]
          : []),
        {
          '@type': 'FAQPage',
          mainEntity: EXAMS_FAQS.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
          })),
        },
      ],
    };
  }, [EXAMS_FAQS, exams]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans pb-24 lg:pb-0">
      <SEO
        title="Latest Exams & Application Dates 2027 | Edufills"
        description="Check active Entrance, Sarkari, Board, University, and State exam deadlines, application fees, eligibility, and verified official links on Edufills (Edufill)."
        url="/exams"
        keywords="latest exams 2027, entrance exams 2027, sarkari exam forms, application last date, exam fee, eligibility, Edufills, Edufill"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Latest Exams', url: '/exams' },
        ]}
        schema={examsSchema}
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
        {/* Clean Hero Header */}
        <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white py-10 sm:py-14 px-4 md:px-8 border-b border-emerald-900/30">
          <div className="absolute -top-24 right-0 w-80 h-80 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
          <div className="relative max-w-[1400px] mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-black uppercase tracking-widest px-3.5 py-1.5 rounded-full mb-4">
                <GraduationCap size={14} /> Structured Exam Tracker
              </div>
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
                Latest Exams &amp; Admission Alerts
              </h1>
              <p className="text-slate-300 text-sm sm:text-base font-medium mt-3 leading-relaxed">
                Clean application timelines, category-wise fees, eligibility highlights, and direct official links on Edufills (Edufill)—without clutter.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl px-4 py-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">Active Exams</p>
                <p className="text-lg sm:text-xl font-black text-white">
                  {totalCount} {totalCount === 1 ? 'Exam' : 'Exams'}
                </p>
              </div>
              <Link
                to="/results"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm px-5 py-3.5 rounded-2xl shadow-lg inline-flex items-center gap-2 transition"
              >
                Exam Results <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* Search + Filter Chips */}
        <section className="max-w-[1400px] mx-auto px-4 md:px-8 -mt-6 relative z-10">
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-lg shadow-slate-900/5 p-4 sm:p-5 space-y-3.5">
            <div className="relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search exam title, conducting body (NTA, SSC, CBSE, UPSC) or qualification..."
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {FILTER_CHIPS.map((chip) => {
                  const active = activeChip === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setActiveChip(chip.id);
                        setPage(1);
                      }}
                      className={`shrink-0 px-4 py-2 rounded-full text-xs font-black border transition ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-300 hover:text-emerald-700'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {!loading && !errorMsg && (
                <p className="text-xs font-black text-gray-500 shrink-0">
                  Showing {exams.length} of {totalCount} {totalCount === 1 ? 'exam' : 'exams'}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Exams Grid */}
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
                    <div className="h-4 w-3/5 rounded-lg bg-gray-100" />
                  </div>
                  <div className="h-14 w-full rounded-2xl bg-gray-100" />
                </div>
              ))}
            </div>
          ) : errorMsg ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center max-w-xl mx-auto shadow-sm space-y-4">
              <AlertCircle size={40} className="mx-auto text-red-500" />
              <h2 className="text-lg font-black text-gray-900">Could not load exams</h2>
              <p className="text-xs sm:text-sm font-semibold text-gray-600">{errorMsg}</p>
              <button
                type="button"
                onClick={fetchExams}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black"
              >
                <RefreshCcw size={14} /> Retry
              </button>
            </div>
          ) : exams.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center max-w-xl mx-auto shadow-sm space-y-4">
              <GraduationCap size={44} className="mx-auto text-emerald-500 opacity-80" />
              <h2 className="text-xl font-black text-gray-900">No exams match your filter</h2>
              <p className="text-xs sm:text-sm font-medium text-gray-500">
                Try clearing your search or switching back to All Exams.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setActiveChip('All');
                  setPage(1);
                }}
                className="px-5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-black"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
                {exams.map((exam) => {
                  const id = exam._id || exam.id;
                  const slugOrId = exam.slug || slugify(exam.title) || id;
                  const detailHref = `/exam/${slugOrId}`;
                  const statusLabel = getDisplayStatus(exam);
                  const statusMeta = getStatusBadgeMeta(statusLabel);
                  const urgencyText = getDeadlineUrgency(exam.lastDate || exam.lastDateToApply, statusLabel);
                  const primaryCat = getPrimaryCategory(exam.category);
                  const qualSubtitle = String(exam.qualification || exam.eligibility || exam.minMarksOrStream || '').trim();
                  const vacancyText = String(exam.vacancy || exam.totalVacancies || exam.seats || '').trim();
                  const summaryText = String(
                    exam.description || exam.shortDescription || exam.overview || exam.shortInfo || qualSubtitle || ''
                  ).trim();
                  const bodyName = exam.conductingBody || exam.board || exam.department || 'Conducting Authority';
                  const lastDateLabel = formatExamDate(exam.lastDate || exam.lastDateToApply, 'To be announced');
                  const examDateLabel = formatExamDate(exam.examDate, 'To be announced');
                  const shortFee = extractShortFeeRange(exam);
                  const officialDomain =
                    exam.officialSourceDomain ||
                    extractHttpsHost(exam.officialUrl || exam.applyOnlineLink || exam.officialLink || exam.officialWebsite);

                  return (
                    <article
                      key={id}
                      className="group bg-white rounded-3xl border border-gray-200 hover:border-emerald-400 shadow-sm hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-200 p-5 sm:p-6 flex flex-col justify-between"
                    >
                      <Link to={detailHref} className="block focus:outline-none">
                        {/* Top Row: Conducting Authority + Category + Live Status */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-black max-w-[190px]">
                              <Building2 size={12} className="text-slate-500 shrink-0" />
                              <span className="truncate">{bodyName}</span>
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-black">
                              {primaryCat}
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-black shrink-0 ${statusMeta.pill}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                            {statusMeta.label}
                          </span>
                        </div>

                        {/* Urgency Banner if Closing Soon */}
                        {urgencyText && (
                          <div className="mb-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-black">
                            <Clock size={12} className="shrink-0" />
                            <span>Closing Soon: {urgencyText}</span>
                          </div>
                        )}

                        {/* Exam Title & Clean Overview */}
                        <h2 className="text-lg sm:text-xl font-black text-gray-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">
                          {exam.title}
                        </h2>

                        {summaryText && (
                          <p className="mt-2 text-xs sm:text-sm font-medium text-gray-600 leading-relaxed line-clamp-2 min-h-[2.5rem]">
                            {summaryText}
                          </p>
                        )}

                        {/* Clear 2x2 Key Facts Grid (Zero Truncation Stress) */}
                        <div className="mt-4 grid grid-cols-2 gap-2.5">
                          <div className="rounded-2xl bg-gray-50 border border-gray-100 px-3.5 py-2.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                              <Calendar size={11} className="text-red-500 shrink-0" /> Last Date
                            </p>
                            <p className={`text-xs sm:text-sm font-black mt-0.5 ${urgencyText ? 'text-red-600' : 'text-gray-900'}`}>
                              {lastDateLabel}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-gray-50 border border-gray-100 px-3.5 py-2.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                              Exam Date
                            </p>
                            <p className="text-xs sm:text-sm font-black text-gray-900 mt-0.5">
                              {examDateLabel}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-gray-50 border border-gray-100 px-3.5 py-2.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                              Application Fee
                            </p>
                            <p className="text-xs sm:text-sm font-black text-emerald-700 mt-0.5">
                              {shortFee}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-gray-50 border border-gray-100 px-3.5 py-2.5 min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                              {vacancyText ? 'Seats / Posts' : 'Eligibility'}
                            </p>
                            <p className="text-xs sm:text-sm font-black text-gray-900 mt-0.5 truncate">
                              {vacancyText || qualSubtitle || 'Check Details'}
                            </p>
                          </div>
                        </div>

                        {/* Verified Official Domain Line */}
                        {officialDomain && (
                          <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                            <Globe size={13} className="text-blue-600 shrink-0" />
                            <span>Official Portal:</span>
                            <span className="font-black text-gray-800 truncate">{officialDomain}</span>
                          </div>
                        )}
                      </Link>

                      {/* Card Footer: Distinct Save, View Details & Assisted Fill Buttons */}
                      <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingId === id}
                          onClick={(e) => handleToggleSave(e, exam)}
                          title={exam.isSaved ? 'Remove from Saved Exams' : 'Save Exam'}
                          aria-label={exam.isSaved ? 'Remove bookmark' : 'Save exam'}
                          className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition shrink-0 ${
                            exam.isSaved
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                              : 'bg-gray-50 border-gray-200 text-gray-500 hover:text-emerald-600 hover:border-emerald-200'
                          }`}
                        >
                          <Bookmark size={16} className={exam.isSaved ? 'fill-emerald-600' : ''} />
                        </button>

                        <Link
                          to={detailHref}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-black transition"
                        >
                          View Details <ArrowRight size={14} />
                        </Link>

                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/live-connect?exam=${encodeURIComponent(exam.title || '')}&examId=${encodeURIComponent(id || '')}`
                            )
                          }
                          title="Get guided form-filling assistance from an Edufills expert (₹50 service fee + official exam fee)"
                          className="inline-flex items-center justify-center px-3 py-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white text-xs font-black transition shrink-0"
                        >
                          Form Help
                        </button>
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

          {/* Visible AEO FAQ + Cross-Linking */}
          <section
            aria-label="Exam Alerts Frequently Asked Questions"
            className="mt-10 rounded-3xl bg-white border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-base sm:text-lg font-black text-gray-900">
                Exam Forms &amp; Application FAQs
              </h2>
              <div className="flex flex-wrap gap-2 text-xs font-black">
                <Link to="/college-predictor" className="text-emerald-700 hover:underline">
                  College Predictor
                </Link>
                <span className="text-gray-300">|</span>
                <Link to="/results" className="text-emerald-700 hover:underline">
                  Exam Results
                </Link>
                <span className="text-gray-300">|</span>
                <Link to="/tools" className="text-emerald-700 hover:underline">
                  Photo &amp; PDF Tools
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {EXAMS_FAQS.map((faq) => (
                <article key={faq.question} className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                  <h3 className="text-xs sm:text-sm font-black text-gray-900 mb-1.5">{faq.question}</h3>
                  <p className="text-xs text-gray-600 font-medium leading-relaxed">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Non-Government Official Source Disclaimer */}
          <div className="mt-6 rounded-3xl bg-white border border-gray-200 p-4 sm:p-5 flex items-start gap-3 shadow-sm">
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ShieldAlert size={18} />
            </div>
            <div className="text-xs font-medium text-gray-600 leading-relaxed">
              <p className="font-black text-gray-900 mb-0.5 flex items-center gap-1.5">
                Official Source Disclaimer <Info size={13} className="text-gray-400" />
              </p>
              Edufills is an independent student platform and is not affiliated with any government ministry, board, or recruitment agency. Always verify dates, fees, and eligibility directly on the linked official portal.{' '}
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
