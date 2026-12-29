import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeIndianRupee,
  Bookmark,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileCheck2,
  Globe,
  GraduationCap,
  Layers,
  Share2,
  ShieldAlert,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { auth } from '../firebase';
import SEO from '../components/SEO';
import Header from '../components/home/Header';
import Footer from '../components/Footer';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';
import {
  buildDatesTimeline,
  extractHttpsHost,
  extractShortFeeRange,
  formatExamDate,
  getDeadlineUrgency,
  getDisplayStatus,
  getPrimaryCategory,
  getStatusBadgeMeta,
  isSafeHttpsUrl,
  parseKVField,
  parseListField,
} from '../utils/examFormatters';
import { buildExamAutoSeo, buildExamFaqs } from '../utils/examSeoHelpers';

const API_BASE = getApiBaseUrl();
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

const TONE_DOT = {
  red: 'bg-red-500 ring-red-100',
  emerald: 'bg-emerald-500 ring-emerald-100',
  blue: 'bg-blue-500 ring-blue-100',
  amber: 'bg-amber-500 ring-amber-100',
  purple: 'bg-purple-500 ring-purple-100',
  indigo: 'bg-indigo-500 ring-indigo-100',
  slate: 'bg-slate-600 ring-slate-200',
};

function SectionCard({ id, icon: Icon, title, sub, children, accent = 'emerald' }) {
  const iconTone =
    accent === 'amber'
      ? 'bg-amber-50 border-amber-200 text-amber-700'
      : accent === 'blue'
        ? 'bg-blue-50 border-blue-200 text-blue-700'
        : accent === 'purple'
          ? 'bg-purple-50 border-purple-200 text-purple-700'
          : 'bg-emerald-50 border-emerald-200 text-emerald-700';

  return (
    <section
      id={id}
      className="scroll-mt-28 rounded-3xl border border-gray-200 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex items-start gap-3 border-b border-gray-100 px-5 sm:px-6 py-4">
        <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${iconTone}`}>
          <Icon size={19} />
        </div>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-black text-gray-900">{title}</h2>
          {sub && <p className="text-xs font-semibold text-gray-500 mt-0.5">{sub}</p>}
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function readSsrExam(examKey) {
  if (typeof document === 'undefined' || !examKey) return null;
  try {
    const el = document.getElementById('__EDUFILLS_SSR_DATA__');
    if (!el?.textContent) return null;
    const parsed = JSON.parse(el.textContent);
    if (parsed?.type !== 'exam' || !parsed?.item) return null;
    const item = parsed.item;
    const keyLower = String(examKey).toLowerCase();
    if (
      String(parsed.slug || '').toLowerCase() === keyLower ||
      String(item.slug || '').toLowerCase() === keyLower ||
      String(item._id || item.id || '').toLowerCase() === keyLower
    ) {
      return item;
    }
    return null;
  } catch {
    return null;
  }
}

export default function ExamDetails() {
  const params = useParams();
  const navigate = useNavigate();
  const examKey = params.slug || params.idOrSlug || params.id;
  const ssrInitialExam = useMemo(() => readSsrExam(examKey), [examKey]);

  const [authUser, setAuthUser] = useState(null);
  const [exam, setExam] = useState(() => ssrInitialExam);
  const [status, setStatus] = useState(() => (ssrInitialExam ? 'success' : 'loading'));
  const [errorMsg, setErrorMsg] = useState('');
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [fillOptionsOpen, setFillOptionsOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const requestIdRef = useRef(0);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => setAuthUser(user || null));
    return () => unsub();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    const controller = new AbortController();
    const currentId = requestIdRef.current + 1;
    requestIdRef.current = currentId;

    const loadExam = async () => {
      if (!examKey) {
        setStatus('not-found');
        return;
      }

      try {
        if (!readSsrExam(examKey)) {
          setStatus('loading');
        }
        setErrorMsg('');
        const headers = {};
        if (auth.currentUser) {
          const token = await auth.currentUser.getIdToken().catch(() => null);
          if (token) headers.Authorization = `Bearer ${token}`;
        }

        const res = await axios.get(`${API_BASE}/api/exams/${encodeURIComponent(examKey)}`, {
          headers,
          signal: controller.signal,
        });

        if (controller.signal.aborted || requestIdRef.current !== currentId) return;

        const data = res.data?.data || res.data?.exam || res.data;
        if (data && (data._id || data.title)) {
          setExam(data);
          setStatus('success');
        } else {
          setStatus('not-found');
        }
      } catch (err) {
        if (controller.signal.aborted || requestIdRef.current !== currentId) return;
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        const httpStatus = err?.response?.status;
        if (readSsrExam(examKey) && httpStatus !== 404) {
          return;
        }
        setErrorMsg(formatApiError(err, 'Exam details could not be loaded.', API_BASE));
        setStatus(httpStatus === 404 ? 'not-found' : 'error');
      }
    };

    loadExam();
    return () => controller.abort();
  }, [examKey, authUser?.uid]);

  const handleToggleSave = async () => {
    if (!exam?._id) return;
    if (!auth.currentUser) {
      showToast('info', 'Please sign in via Vault to save this exam.');
      navigate('/vault');
      return;
    }

    const wasSaved = Boolean(exam.isSaved);
    setSavingBookmark(true);
    setExam((prev) => (prev ? { ...prev, isSaved: !wasSaved } : prev));

    try {
      const token = await auth.currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      if (wasSaved) {
        await axios.delete(`${API_BASE}/api/exams/${exam._id}/save`, { headers });
        showToast('success', 'Removed from Saved Exams.');
      } else {
        await axios.post(`${API_BASE}/api/exams/${exam._id}/save`, {}, { headers });
        showToast('success', 'Exam saved to your profile!');
      }
    } catch (err) {
      setExam((prev) => (prev ? { ...prev, isSaved: wasSaved } : prev));
      showToast('error', formatApiError(err, 'Could not update bookmark.', API_BASE));
    } finally {
      setSavingBookmark(false);
    }
  };

  const handleShare = async () => {
    if (!exam) return;
    const shareUrl = window.location.href;
    const shareText = `${exam.title} (${exam.conductingBody || exam.department || ''}) — Dates, Eligibility & Official Portal on Edufills:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: exam.title, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        showToast('success', 'Exam link copied to clipboard!');
      }
    } catch {
      // dismissed cleanly
    }
  };

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const timelineDates = useMemo(() => buildDatesTimeline(exam || {}), [exam]);
  const feeRows = useMemo(
    () =>
      Array.isArray(exam?.feeBreakdown) && exam.feeBreakdown.length
        ? exam.feeBreakdown.map((r) => ({ label: r.label, value: r.amount }))
        : parseKVField(exam?.fees || exam?.applicationFee, 'Category'),
    [exam]
  );
  const ageRows = useMemo(() => {
    const rows = [];
    if (exam?.ageLimit) {
      const parsed = parseKVField(exam.ageLimit, 'Age Limit');
      rows.push(...(parsed.length ? parsed : [{ label: 'Age Limit', value: exam.ageLimit }]));
    }
    if (exam?.ageRelaxation) {
      rows.push({ label: 'Age Relaxation', value: exam.ageRelaxation });
    }
    return rows;
  }, [exam]);

  const eligibilityItems = useMemo(
    () => parseListField(exam?.qualification || exam?.eligibility),
    [exam]
  );
  const selectionSteps = useMemo(() => {
    const steps = parseListField(exam?.selectionProcess);
    return steps.length ? steps : parseListField(exam?.howToApply);
  }, [exam]);
  const patternRows = useMemo(() => parseKVField(exam?.examPattern, 'Pattern'), [exam]);
  const syllabusList = useMemo(() => parseListField(exam?.syllabusHighlights), [exam]);
  const docsList = useMemo(() => parseListField(exam?.documentsRequired), [exam]);
  const instructionList = useMemo(
    () =>
      parseListField(
        Array.isArray(exam?.keyInstructions) && exam.keyInstructions.length
          ? exam.keyInstructions
          : exam?.importantInstructions
      ),
    [exam]
  );

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <Header currentUser={authUser} />
        <div className="flex-1 max-w-5xl w-full mx-auto px-4 py-10 space-y-5">
          <div className="h-52 rounded-3xl bg-white border border-gray-200 animate-pulse" />
          <div className="h-64 rounded-3xl bg-white border border-gray-200 animate-pulse" />
        </div>
        {fillOptionsOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFillOptionsOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-gray-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-950 text-white p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  Fill Exam via Edufills
                </p>
                <h3 className="text-lg font-black mt-0.5 leading-snug">{exam.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setFillOptionsOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs font-semibold text-gray-600">
                Choose how you want our expert to fill this exam form (your selected exam will be pre-filled automatically):
              </p>

              <button
                type="button"
                onClick={() => {
                  setFillOptionsOpen(false);
                  navigate(
                    `/live-connect?exam=${encodeURIComponent(exam?.title || '')}&examId=${encodeURIComponent(
                      exam?._id || exam?.id || ''
                    )}`
                  );
                }}
                className="w-full text-left p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 hover:border-emerald-500 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-black text-sm text-emerald-900">
                    <Zap size={17} className="text-emerald-600" /> Fill Form Now (Live Expert)
                  </span>
                  <span className="text-xs font-black text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                    Select →
                  </span>
                </div>
                <p className="text-xs font-semibold text-emerald-800/80 mt-1">
                  Connect live with an Edufills agent right away, confirm your category fee + fillup charge, and submit.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFillOptionsOpen(false);
                  navigate(
                    `/book-slot?exam=${encodeURIComponent(exam?.title || '')}&examId=${encodeURIComponent(
                      exam?._id || exam?.id || ''
                    )}`
                  );
                }}
                className="w-full text-left p-4 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-400 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-black text-sm text-slate-900">
                    <Calendar size={17} className="text-slate-700" /> Book Slot for Fill Form
                  </span>
                  <span className="text-xs font-black text-slate-700 group-hover:translate-x-0.5 transition-transform">
                    Select →
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-600 mt-1">
                  Pick your preferred date &amp; time slot, check category fee breakdown, and lock your appointment.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <SEO
          title="Exam Details | Edufills"
          description="Check verified exam dates, eligibility, fees, and official links on Edufills."
          url={examKey ? `/exam/${examKey}` : '/exams'}
        />
        <Header currentUser={authUser} />
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
          <h1 className="text-2xl font-black text-gray-900">Unable to Refresh Exam Details</h1>
          <p className="mt-2 max-w-md text-sm font-semibold text-gray-500">
            {errorMsg || 'Temporary connection issue while loading this exam.'}
          </p>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-black text-white hover:bg-emerald-700"
            >
              Retry
            </button>
            <Link
              to="/exams"
              className="rounded-2xl border border-gray-200 bg-white px-6 py-3 text-sm font-black text-gray-700 hover:bg-gray-50"
            >
              All Exams
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (status === 'not-found' || !exam) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <SEO
          title="Exam Not Found | Edufills"
          description="The requested exam could not be found or is no longer active."
          url={examKey ? `/exam/${examKey}` : '/exams'}
          noindex={true}
        />
        <Header currentUser={authUser} />
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
          <h1 className="text-2xl font-black text-gray-900">Exam Not Available</h1>
          <p className="mt-2 max-w-md text-sm font-semibold text-gray-500">
            {errorMsg || 'This exam alert could not be found or has been archived.'}
          </p>
          <Link
            to="/exams"
            className="mt-5 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-black text-white hover:bg-emerald-700"
          >
            Back to All Exams
          </Link>
        </main>
        {fillOptionsOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFillOptionsOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-gray-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-950 text-white p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  Fill Exam via Edufills
                </p>
                <h3 className="text-lg font-black mt-0.5 leading-snug">{exam.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setFillOptionsOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs font-semibold text-gray-600">
                Choose how you want our expert to fill this exam form (your selected exam will be pre-filled automatically):
              </p>

              <button
                type="button"
                onClick={() => {
                  setFillOptionsOpen(false);
                  navigate(
                    `/live-connect?exam=${encodeURIComponent(exam?.title || '')}&examId=${encodeURIComponent(
                      exam?._id || exam?.id || ''
                    )}`
                  );
                }}
                className="w-full text-left p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 hover:border-emerald-500 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-black text-sm text-emerald-900">
                    <Zap size={17} className="text-emerald-600" /> Fill Form Now (Live Expert)
                  </span>
                  <span className="text-xs font-black text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                    Select →
                  </span>
                </div>
                <p className="text-xs font-semibold text-emerald-800/80 mt-1">
                  Connect live with an Edufills agent right away, confirm your category fee + fillup charge, and submit.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFillOptionsOpen(false);
                  navigate(
                    `/book-slot?exam=${encodeURIComponent(exam?.title || '')}&examId=${encodeURIComponent(
                      exam?._id || exam?.id || ''
                    )}`
                  );
                }}
                className="w-full text-left p-4 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-400 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-black text-sm text-slate-900">
                    <Calendar size={17} className="text-slate-700" /> Book Slot for Fill Form
                  </span>
                  <span className="text-xs font-black text-slate-700 group-hover:translate-x-0.5 transition-transform">
                    Select →
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-600 mt-1">
                  Pick your preferred date &amp; time slot, check category fee breakdown, and lock your appointment.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
      </div>
    );
  }

  const displayStatus = getDisplayStatus(exam);
  const statusMeta = getStatusBadgeMeta(displayStatus);
  const urgencyText = getDeadlineUrgency(exam.lastDate || exam.lastDateToApply, displayStatus);
  const bodyName = exam.conductingBody || exam.board || exam.department;
  const primaryCat = getPrimaryCategory(exam.category);
  const lastDateLabel = formatExamDate(exam.lastDate || exam.lastDateToApply);
  const examDateLabel = formatExamDate(exam.examDate);
  const shortFee = extractShortFeeRange(exam);
  const shortQual = eligibilityItems[0] || exam.minMarksOrStream || '';
  const vacancyText = String(exam.vacancy || exam.totalVacancies || exam.seats || '').trim();
  const overviewText = String(exam.description || exam.shortDescription || exam.overview || exam.shortInfo || '').trim();

  const rawOfficialUrl =
    exam.officialUrl || exam.applyOnlineLink || exam.officialLink || exam.officialWebsite || '';
  const safeOfficialUrl = isSafeHttpsUrl(rawOfficialUrl) ? rawOfficialUrl.trim() : '';
  const officialDomain = exam.officialSourceDomain || extractHttpsHost(safeOfficialUrl);

  const extraLinks = [
    ['Download Official Notification', exam.notificationLink],
    ['Download Syllabus', exam.syllabusLink],
  ].filter(([, url]) => isSafeHttpsUrl(url));

  const cleanSlug = exam.slug || examKey || exam._id || '';
  const canonicalUrl = `${SITE_URL}/exam/${cleanSlug}`;
  const seoFallback = buildExamAutoSeo(exam, null, SITE_URL);
  const examFaqs = buildExamFaqs(exam);

  const examSchemas = [];
  if (String(primaryCat || '').toLowerCase() === 'sarkari') {
    examSchemas.push({
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: exam.title,
      description: exam.metaDescription || overviewText || seoFallback.metaDescription,
      hiringOrganization: {
        '@type': 'Organization',
        name: bodyName || 'Conducting Authority',
      },
      datePosted: exam.postDate || exam.createdAt,
      ...(exam.lastDate || exam.lastDateToApply
        ? { validThrough: exam.lastDate || exam.lastDateToApply }
        : {}),
      ...(exam.notificationNumber || cleanSlug
        ? {
            identifier: {
              '@type': 'PropertyValue',
              name: bodyName || 'Conducting Authority',
              value: exam.notificationNumber || cleanSlug,
            },
          }
        : {}),
      employmentType: 'FULL_TIME',
      url: canonicalUrl,
      jobLocation: {
        '@type': 'Place',
        address: { '@type': 'PostalAddress', addressCountry: 'IN' },
      },
    });
  }
  if (examFaqs.length > 0) {
    examSchemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: examFaqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  const jumpTabs = [
    { id: 'section-dates', label: 'Dates', show: timelineDates.length > 0 },
    { id: 'section-eligibility', label: 'Eligibility', show: eligibilityItems.length > 0 || ageRows.length > 0 || Boolean(exam.minMarksOrStream) },
    { id: 'section-fees', label: 'Fees', show: feeRows.length > 0 || Boolean(exam.paymentMode) },
    {
      id: 'section-pattern-docs',
      label: 'Pattern & Docs',
      show: selectionSteps.length > 0 || patternRows.length > 0 || syllabusList.length > 0 || docsList.length > 0,
    },
    { id: 'section-faqs', label: 'FAQs', show: examFaqs.length > 0 },
  ].filter((t) => t.show);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans pb-24 lg:pb-0">
      <SEO
        title={exam.seoTitle || seoFallback.seoTitle || `${exam.title} | Edufills`}
        description={exam.metaDescription || overviewText || seoFallback.metaDescription}
        keywords={exam.keywords || seoFallback.keywords}
        url={`/exam/${cleanSlug}`}
        canonical={canonicalUrl}
        image={exam.ogImage || `${SITE_URL}/seo-banner.jpg`}
        type="article"
        robots={exam.robots || undefined}
        publishedTime={exam.postDate || exam.createdAt}
        modifiedTime={exam.updatedAt || exam.postDate || exam.createdAt}
        section={primaryCat}
        tags={[exam.title, bodyName, primaryCat, 'Edufills', 'Edufill'].filter(Boolean)}
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Latest Exams', url: '/exams' },
          { name: exam.title, url: `/exam/${cleanSlug}` },
        ]}
        schema={examSchemas}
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

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-6 sm:py-9 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/exams"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-black text-gray-700 hover:text-emerald-700 bg-white border border-gray-200 px-4 py-2 rounded-2xl shadow-sm transition"
          >
            <ArrowLeft size={15} /> Back to Exams
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingBookmark}
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-black transition ${
                exam.isSaved
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Bookmark size={14} className={exam.isSaved ? 'fill-emerald-600 text-emerald-600' : ''} />
              {exam.isSaved ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-black transition"
            >
              <Share2 size={14} /> Share
            </button>
          </div>
        </div>

        {/* Hero Summary Card */}
        <section className="rounded-3xl border border-gray-200 bg-white p-5 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {bodyName && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-black">
                  <Building2 size={13} className="text-slate-500" /> {bodyName}
                </span>
              )}
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-xs font-black">
                {primaryCat}
              </span>
            </div>

            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black ${statusMeta.pill}`}>
              <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
              {statusMeta.label}
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-gray-900 leading-tight">
              {exam.title}
            </h1>
            {overviewText && (
              <p className="mt-3 text-sm sm:text-base font-medium text-gray-600 leading-relaxed">
                {overviewText}
              </p>
            )}
          </div>

          {urgencyText && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2.5 text-red-800 text-xs sm:text-sm font-black">
              <Clock size={17} className="text-red-600 shrink-0" />
              <span>
                Application deadline closing soon: <strong>{urgencyText}</strong>
                {lastDateLabel ? ` (${lastDateLabel})` : ''}
              </span>
            </div>
          )}

          {/* 2x2 Quick Highlights Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              lastDateLabel ? { label: 'Last Date', value: lastDateLabel, tone: 'text-red-600' } : null,
              examDateLabel ? { label: 'Exam Date', value: examDateLabel, tone: 'text-gray-900' } : null,
              shortFee && shortFee !== 'Check Official' ? { label: 'Application Fee', value: shortFee, tone: 'text-emerald-700' } : null,
              shortQual ? { label: 'Eligibility', value: shortQual, tone: 'text-gray-900' } : null,
            ]
              .filter(Boolean)
              .map((box) => (
                <div key={box.label} className="rounded-2xl bg-gray-50 border border-gray-100 p-3.5 min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{box.label}</p>
                  <p className={`text-xs sm:text-sm font-black mt-1 line-clamp-2 ${box.tone}`}>{box.value}</p>
                </div>
              ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              {safeOfficialUrl && (
                <a
                  href={safeOfficialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-md shadow-emerald-600/20 transition"
                >
                  Visit Official Portal <ExternalLink size={16} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setFillOptionsOpen(true)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-black shadow-md transition"
              >
                <Zap size={16} className="text-amber-300" />
                Fill Exam via Edufills
              </button>
            </div>
            {officialDomain && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600">
                <Globe size={14} className="text-blue-600" />
                Official Domain: <strong className="text-gray-900">{officialDomain}</strong>
              </span>
            )}
          </div>
        </section>

        {/* Quick Section Jump Bar */}
        {jumpTabs.length > 1 && (
          <nav
            aria-label="Exam sections"
            className="sticky top-[68px] z-30 bg-white/95 backdrop-blur-md border border-gray-200 rounded-2xl p-2 shadow-sm flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {jumpTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => scrollToSection(t.id)}
                className="shrink-0 px-4 py-2 rounded-xl text-xs font-black text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 transition"
              >
                {t.label}
              </button>
            ))}
          </nav>
        )}

        {/* Vacancy Highlight Banner */}
        {vacancyText && (
          <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-5 sm:p-6 shadow-md flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Users size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-widest text-emerald-100">
                  Total Vacancies / Seats
                </p>
                <p className="text-lg sm:text-xl font-black mt-0.5 break-words">{vacancyText}</p>
              </div>
            </div>
          </div>
        )}

        {/* 1. Visual Vertical Important Dates Timeline */}
        {timelineDates.length > 0 && (
          <SectionCard
            id="section-dates"
            icon={Calendar}
            title="Important Dates Timeline"
            sub="Key schedule milestones verified from the official notification."
            accent="blue"
          >
            <div className="relative pl-4 sm:pl-6 space-y-4 before:content-[''] before:absolute before:left-[7px] sm:before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
              {timelineDates.map((item, idx) => (
                <div key={`${item.label}-${idx}`} className="relative flex items-center justify-between gap-3 pl-4">
                  <span
                    className={`absolute -left-[13px] sm:-left-[17px] w-3 h-3 rounded-full ring-4 ${
                      TONE_DOT[item.tone] || TONE_DOT.slate
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-bold text-gray-800">{item.label}</span>
                  <span className="shrink-0 px-3 py-1 rounded-xl bg-gray-100 text-gray-900 text-xs font-black">
                    {item.date}
                  </span>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {/* 2. Application Fee Table */}
        {(feeRows.length > 0 || exam.paymentMode) && (
          <SectionCard
            id="section-fees"
            icon={BadgeIndianRupee}
            title="Application Fee Breakdown"
            sub="Category-wise fee & accepted payment methods."
            accent="emerald"
          >
            {feeRows.length > 0 && (
              <div className="overflow-hidden rounded-2xl border border-gray-200">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-gray-50 border-b border-gray-200 text-[11px] font-black uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Fee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                    {feeRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 font-bold text-gray-800">{row.label}</td>
                        <td className="px-4 py-3 font-black text-emerald-700 text-right">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {exam.paymentMode && (
              <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800">
                <CheckCircle2 size={14} /> Payment Modes: {exam.paymentMode}
              </div>
            )}
          </SectionCard>
        )}

        {/* 3. Eligibility & Age Limit */}
        {(eligibilityItems.length > 0 || exam.minMarksOrStream || ageRows.length > 0) && (
          <SectionCard
            id="section-eligibility"
            icon={GraduationCap}
            title="Eligibility & Age Limit"
            sub="Educational requirements, minimum marks, and age rules."
            accent="purple"
          >
            <div className="space-y-5">
              {eligibilityItems.length > 0 && (
                <ul className="space-y-2.5">
                  {eligibilityItems.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-gray-800 leading-relaxed">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}

              {(exam.minMarksOrStream || ageRows.length > 0) && (
                <div className="overflow-hidden rounded-2xl border border-gray-200">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <tbody className="divide-y divide-gray-100">
                      {exam.minMarksOrStream && (
                        <tr>
                          <td className="px-4 py-3 font-bold text-gray-500 w-2/5">Minimum Marks / Stream</td>
                          <td className="px-4 py-3 font-black text-gray-900">{exam.minMarksOrStream}</td>
                        </tr>
                      )}
                      {ageRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-3 font-bold text-gray-500 w-2/5">{row.label}</td>
                          <td className="px-4 py-3 font-black text-gray-900">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </SectionCard>
        )}

        {/* 4. Pattern, Selection Process, Syllabus & Docs */}
        {(selectionSteps.length > 0 || patternRows.length > 0 || syllabusList.length > 0 || docsList.length > 0) && (
          <div id="section-pattern-docs" className="scroll-mt-28 space-y-6">
            {selectionSteps.length > 0 && (
              <SectionCard icon={ClipboardCheck} title="Selection Process" sub="Step-by-step stages from application to selection." accent="emerald">
                <ol className="space-y-3">
                  {selectionSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-gray-800 leading-relaxed pt-1">{step}</p>
                    </li>
                  ))}
                </ol>
              </SectionCard>
            )}

            {patternRows.length > 0 && (
              <SectionCard icon={Layers} title="Exam Pattern" sub="Scheme of examination, questions & marking." accent="blue">
                <div className="overflow-hidden rounded-2xl border border-gray-200">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <tbody className="divide-y divide-gray-100">
                      {patternRows.map((row, idx) => (
                        <tr key={idx}>
                          {row.label !== 'Pattern' && (
                            <td className="px-4 py-3 font-bold text-gray-500 w-2/5">{row.label}</td>
                          )}
                          <td className="px-4 py-3 font-black text-gray-900">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            )}

            {syllabusList.length > 0 && (
              <SectionCard icon={BookOpen} title="Syllabus Highlights" sub="Core topics covered in the examination." accent="purple">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {syllabusList.map((topic, idx) => (
                    <li key={idx} className="flex items-start gap-2 rounded-2xl bg-purple-50/70 border border-purple-100 p-3 text-xs sm:text-sm font-bold text-gray-800">
                      <CheckCircle2 size={15} className="text-purple-600 shrink-0 mt-0.5" />
                      <span>{topic}</span>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            )}

            {docsList.length > 0 && (
              <SectionCard icon={FileCheck2} title="Documents Required Checklist" sub="Keep these scanned documents ready before applying." accent="emerald">
                <div className="flex flex-wrap gap-2">
                  {docsList.map((doc, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black"
                    >
                      <CheckCircle2 size={13} /> {doc}
                    </span>
                  ))}
                </div>
              </SectionCard>
            )}
          </div>
        )}

        {/* Key Instructions Warning Callout */}
        {instructionList.length > 0 && (
          <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-black text-amber-900 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-700" /> Important Instructions
            </h2>
            <ul className="space-y-2">
              {instructionList.map((inst, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-amber-900 leading-relaxed">
                  <span className="font-black">•</span>
                  <span>{inst}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Visible Exam FAQs & Related Edufills Resources */}
        {examFaqs.length > 0 && (
          <SectionCard
            id="section-faqs"
            icon={BookOpen}
            title={`Quick Answers & ${exam.title} FAQs`}
            sub="Direct verified answers compiled from this exam notice for quick reference."
            accent="blue"
          >
            <div className="space-y-3">
              {examFaqs.map((faq) => (
                <article key={faq.question} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <h3 className="text-xs sm:text-sm font-black text-gray-900">{faq.question}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm font-medium text-gray-700 leading-relaxed">
                    {faq.answer}
                  </p>
                </article>
              ))}
            </div>
          </SectionCard>
        )}

        <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm sm:text-base font-black text-gray-900 mb-3">
            Related Student Tools &amp; Portals on Edufills (Edufill)
          </h2>
          <div className="flex flex-wrap gap-2 text-xs font-black">
            <Link to="/exams" className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 transition">All Active Exams</Link>
            <Link to="/results" className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 transition">Exam Results</Link>
            <Link to="/college-predictor" className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 transition">5-Year College Predictor</Link>
            <Link to="/mock-test" className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 transition">PYQ Mock Tests</Link>
            <Link to="/tools/photo-date" className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 transition">Name &amp; Date on Photo</Link>
            <Link to="/tools/resizer" className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 transition">Photo &amp; Sign Resizer</Link>
          </div>
        </section>

        {/* Official Links + Disclaimer */}
        <section className="rounded-3xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {safeOfficialUrl && (
              <a
                href={safeOfficialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-md transition"
              >
                Visit Official Portal <ExternalLink size={16} />
              </a>
            )}
            {extraLinks.map(([label, url]) => (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-900 text-xs font-black transition"
              >
                {label} <ExternalLink size={14} />
              </a>
            ))}
            <button
              type="button"
              onClick={() => setFillOptionsOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-black shadow-md transition"
            >
              <Zap size={15} className="text-amber-300" /> Fill Exam via Edufills
            </button>
          </div>

          <div className="pt-4 border-t border-gray-100 flex items-start gap-3 text-xs font-medium text-gray-600">
            <ShieldAlert size={18} className="text-gray-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Disclaimer:</strong> Edufills aggregates official exam information for student convenience and is not a government entity.{' '}
              {officialDomain ? (
                <>
                  Official details should always be verified directly on <strong>{officialDomain}</strong>.
                </>
              ) : (
                'Always verify details on the official exam portal.'
              )}{' '}
              <Link to="/disclaimer" className="text-emerald-700 font-bold hover:underline">
                Full Disclaimer
              </Link>
            </p>
          </div>
        </section>
      </main>

      {fillOptionsOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFillOptionsOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-gray-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-950 text-white p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  Fill Exam via Edufills
                </p>
                <h3 className="text-lg font-black mt-0.5 leading-snug">{exam.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setFillOptionsOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs font-semibold text-gray-600">
                Choose how you want our expert to fill this exam form (your selected exam will be pre-filled automatically):
              </p>

              <button
                type="button"
                onClick={() => {
                  setFillOptionsOpen(false);
                  navigate(
                    `/live-connect?exam=${encodeURIComponent(exam?.title || '')}&examId=${encodeURIComponent(
                      exam?._id || exam?.id || ''
                    )}`
                  );
                }}
                className="w-full text-left p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 hover:border-emerald-500 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-black text-sm text-emerald-900">
                    <Zap size={17} className="text-emerald-600" /> Fill Form Now (Live Expert)
                  </span>
                  <span className="text-xs font-black text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                    Select →
                  </span>
                </div>
                <p className="text-xs font-semibold text-emerald-800/80 mt-1">
                  Connect live with an Edufills agent right away, confirm your category fee + fillup charge, and submit.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFillOptionsOpen(false);
                  navigate(
                    `/book-slot?exam=${encodeURIComponent(exam?.title || '')}&examId=${encodeURIComponent(
                      exam?._id || exam?.id || ''
                    )}`
                  );
                }}
                className="w-full text-left p-4 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-400 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-black text-sm text-slate-900">
                    <Calendar size={17} className="text-slate-700" /> Book Slot for Fill Form
                  </span>
                  <span className="text-xs font-black text-slate-700 group-hover:translate-x-0.5 transition-transform">
                    Select →
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-600 mt-1">
                  Pick your preferred date &amp; time slot, check category fee breakdown, and lock your appointment.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
