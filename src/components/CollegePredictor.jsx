import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  Building2,
  CheckCircle2,
  ChevronRight,
  Compass,
  Database,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Loader2,
  MapPin,
  Minus,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import SEO from './SEO';
import Header from './home/Header';
import { getApiBaseUrl } from '../utils/apiBase';
import { calculateEstimatedRankFromMarks } from '../utils/predictorMath';
import { getReadingTheme, setReadingTheme, subscribeReadingTheme } from '../utils/theme';

const DEFAULT_EXAMS = ['NEET', '12th Board Marks'];
const DEFAULT_CATEGORIES = ['General', 'OBC', 'EWS', 'SC', 'ST'];
const DEFAULT_QUOTAS = ['All Quotas', 'All India', 'Home State', 'Deemed / Paid', 'NRI'];

const PREDICTOR_FAQS = [
  {
    question: 'How does the Edufills 5-Year College Predictor work?',
    answer:
      'Edufills compares your entered Rank or Marks against stored 5-year category and quota cutoff records (2022-2026), computes a 5-year average closing cutoff, and classifies eligible colleges as Safe, Target, or Dream along with TOUGHER, EASIER, or STABLE competition trends.',
  },
  {
    question: 'What is the difference between Safe, Target, and Dream colleges?',
    answer:
      'Safe colleges fall comfortably within historical closing ranks/marks, Target colleges sit close to recent closing trends where focused counselling choices matter, and Dream colleges represent selected or aspirational options near higher cutoff thresholds.',
  },
  {
    question: 'Can I predict colleges using expected marks instead of an All India Rank?',
    answer:
      'Yes. Switch to the Marks / Number-wise tab and enter your expected score; Edufills maps your score against its stored historical rank-marks curve before filtering colleges matching your exam, category, quota, state, and city filters.',
  },
  {
    question: 'Are cutoff trends and official college website links included?',
    answer:
      'Yes. Clicking any predicted college card opens its 2022-2026 yearly cutoff table, 5-year average, and a direct Visit College Website button pointing to the stored official institution URL. Always verify final seat allotment rules with MCC or your state counselling portal.',
  },
];

const SAFETY_STYLES = {
  Safe: {
    light: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dark: 'bg-emerald-950/70 text-emerald-300 border-emerald-800',
    dot: 'bg-emerald-500',
  },
  Target: {
    light: 'bg-blue-100 text-blue-800 border-blue-200',
    dark: 'bg-blue-950/70 text-blue-300 border-blue-800',
    dot: 'bg-blue-500',
  },
  Dream: {
    light: 'bg-amber-100 text-amber-800 border-amber-200',
    dark: 'bg-amber-950/70 text-amber-300 border-amber-800',
    dot: 'bg-amber-500',
  },
};

function isValidHttpUrl(url) {
  return /^https?:\/\/.+/i.test(String(url || '').trim());
}

function matchesPredictorExam(colExam = '', selectedExam = '') {
  const a = String(colExam || '').toLowerCase();
  const b = String(selectedExam || '').toLowerCase();
  if (!b || b === 'all') return true;
  if (/12|board|percent/.test(b)) return /12|board|percent/.test(a);
  if (/neet/.test(b)) return /neet/.test(a);
  return a === b || a.includes(b);
}

function resolveCollegeWebsiteUrl(col = {}) {
  const raw =
    col.officialWebsiteUrl || col.websiteUrl || col.website || col.url || '';
  if (isValidHttpUrl(raw)) {
    return { url: String(raw).trim(), isDirect: true };
  }
  const q = [col.collegeName || col.name || 'College', col.city, col.state, 'official website']
    .filter(Boolean)
    .join(' ');
  return {
    url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
    isDirect: false,
  };
}

function normalizePredictApiResponse(data, reqMeta) {
  const rawList = Array.isArray(data?.colleges) ? data.colleges : [];
  let safeCount = 0;
  let targetCount = 0;
  let dreamCount = 0;

  const normalizedColleges = rawList.map((col, idx) => {
    // Handle both v2 CollegeCutoff schema and legacy flat College schema gracefully
    const isV2 = Boolean(col.collegeName || col.yearlyCutoffs || col.safetyCategory);
    if (isV2) {
      const sc = col.safetyCategory || 'Target';
      if (sc === 'Safe') safeCount++;
      else if (sc === 'Dream') dreamCount++;
      else targetCount++;
      return {
        ...col,
        id: String(col.id || col._id || idx),
        collegeName: col.collegeName || col.name || 'Medical College',
        state: col.state || '',
        district: col.district || col.state || '',
        city: col.city || col.state || '',
        examName: col.examName || col.exam || reqMeta.examName,
        officialWebsiteUrl: col.officialWebsiteUrl || '',
        yearlyCutoffs: Array.isArray(col.yearlyCutoffs) ? col.yearlyCutoffs : [],
        categoryAverageCutoff: col.categoryAverageCutoff || col.averageCutoff || { rank: 0, marks: 0 },
        averageCutoff: col.averageCutoff || col.categoryAverageCutoff || { rank: 0, marks: 0 },
        trend: col.trend || 'STABLE',
        safetyCategory: sc,
      };
    }

    // Legacy fallback normalization
    const tier = col.chanceTier === 'high' ? 'Safe' : col.chanceTier === 'borderline' ? 'Dream' : 'Target';
    if (tier === 'Safe') safeCount++;
    else if (tier === 'Dream') dreamCount++;
    else targetCount++;

    const cutoffNum = Number(col.currentCutoff || col.cutoffs?.[reqMeta.category] || 0);
    const isBoard = String(col.exam || reqMeta.examName).includes('12');
    const avgObj = { rank: isBoard ? 0 : cutoffNum, marks: isBoard ? cutoffNum : 0 };

    return {
      id: String(col.id || col._id || idx),
      collegeName: `${col.name || 'Institute'}${col.course ? ` (${col.course})` : ''}`,
      district: col.state || 'India',
      city: col.state || 'India',
      examName: col.exam || reqMeta.examName,
      officialWebsiteUrl: '',
      yearlyCutoffs: [
        {
          year: 2025,
          categoryCutoffs: [
            {
              category: col.category || reqMeta.category,
              quota: reqMeta.quota || 'All India',
              openingRank: !isBoard && cutoffNum > 0 ? Math.max(1, Math.round(cutoffNum * 0.45)) : 0,
              closingRank: !isBoard ? cutoffNum : 0,
              closingMarks: isBoard ? cutoffNum : 0,
            },
          ],
        },
      ],
      averageCutoff: avgObj,
      categoryAverageCutoff: avgObj,
      latestCutoff: { year: 2025, rank: avgObj.rank, marks: avgObj.marks },
      trend: 'STABLE',
      safetyCategory: tier,
    };
  });

  const s = data?.summary || {};
  return {
    ...data,
    mode: data?.mode || reqMeta.mode,
    examName: data?.examName || reqMeta.examName,
    value: data?.value ?? reqMeta.value,
    category: data?.category || reqMeta.category,
    quota: data?.quota || reqMeta.quota,
    totalFound: Number(data?.totalFound ?? normalizedColleges.length),
    summary: {
      totalFound: Number(s.totalFound ?? data?.totalFound ?? normalizedColleges.length),
      safeCount: Number(s.safeCount ?? s.highCount ?? safeCount),
      targetCount: Number(s.targetCount ?? s.goodCount ?? targetCount),
      dreamCount: Number(s.dreamCount ?? s.borderlineCount ?? dreamCount),
    },
    colleges: normalizedColleges,
  };
}

function TrendBadge({ trend, isDark }) {
  if (trend === 'TOUGHER') {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${
          isDark
            ? 'bg-rose-950/70 text-rose-300 border-rose-800'
            : 'bg-rose-50 text-rose-700 border-rose-200'
        }`}
      >
        <TrendingUp size={12} /> TOUGHER
      </span>
    );
  }
  if (trend === 'EASIER') {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${
          isDark
            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
        }`}
      >
        <TrendingDown size={12} /> EASIER
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${
        isDark
          ? 'bg-slate-800 text-slate-300 border-slate-700'
          : 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      <Minus size={12} /> STABLE
    </span>
  );
}

const CollegeResultCard = memo(function CollegeResultCard({
  col,
  isDark,
  cardSurface,
  mutedText,
  onOpenDetails,
}) {
  const sStyle = SAFETY_STYLES[col.safetyCategory] || SAFETY_STYLES.Target;
  const badgeCls = isDark ? sStyle.dark : sStyle.light;
  const resolvedSite = resolveCollegeWebsiteUrl(col);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetails(col)}
      onKeyDown={(evt) => {
        if (evt.key === 'Enter' || evt.key === ' ') {
          evt.preventDefault();
          onOpenDetails(col);
        }
      }}
      className={`w-full text-left rounded-2xl sm:rounded-3xl border p-4 sm:p-5 shadow-sm hover:shadow-lg hover:border-emerald-500/60 transition-all cursor-pointer group active:scale-[0.995] ${cardSurface}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] font-black border ${badgeCls}`}
          >
            <span className={`w-2 h-2 rounded-full ${sStyle.dot}`} />
            {col.safetyCategory === 'Safe' ? 'Safe (Confirmed)' : col.safetyCategory}
          </span>
          {col.course && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                isDark
                  ? 'bg-indigo-950/60 border-indigo-800 text-indigo-300'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700'
              }`}
            >
              {col.course}
            </span>
          )}
          {col.isUserDream && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                col.dreamEligible
                  ? 'bg-amber-400/20 border-amber-400 text-amber-700 dark:text-amber-300'
                  : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-gray-100 border-gray-300 text-gray-700'
              }`}
            >
              <Star size={10} className="fill-current" />
              {col.dreamEligible ? 'Dream • Eligible!' : 'Dream Pick'}
            </span>
          )}
          <TrendBadge trend={col.trend} isDark={isDark} />
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-[#095954] border border-emerald-200 text-[11px] font-black shrink-0 whitespace-nowrap group-hover:bg-[#095954] group-hover:text-white transition-colors">
          5-Yr Details <ChevronRight size={13} />
        </span>
      </div>

      <h3 className="text-[15px] sm:text-lg font-black leading-snug mb-1 break-words">
        {col.collegeName}
      </h3>
      <p className={`text-[11px] sm:text-xs font-semibold flex items-start gap-1.5 mb-3 ${mutedText}`}>
        <MapPin size={13} className="shrink-0 mt-0.5" />
        <span className="leading-snug">
          {Array.from(new Set([col.city, col.district, col.state].filter(Boolean))).join(', ') || 'India'} •{' '}
          {col.examName}
        </span>
      </p>

      <div
        className={`grid grid-cols-3 gap-1.5 sm:gap-2.5 rounded-2xl p-2.5 sm:p-3 border ${
          isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-gray-50 border-gray-200/70'
        }`}
      >
        <div className="text-center sm:text-left">
          <p className={`text-[9px] sm:text-[10px] font-black uppercase tracking-tight ${mutedText}`}>
            5-Yr Avg Rank
          </p>
          <p className="text-xs sm:text-sm font-black mt-0.5 truncate">
            {col.categoryAverageCutoff?.rank > 0
              ? `#${col.categoryAverageCutoff.rank.toLocaleString('en-IN')}`
              : '—'}
          </p>
        </div>
        <div className="text-center sm:text-left border-x border-gray-200/60 dark:border-slate-700/60 px-1 sm:border-x-0 sm:px-0">
          <p className={`text-[9px] sm:text-[10px] font-black uppercase tracking-tight ${mutedText}`}>
            5-Yr Avg Marks
          </p>
          <p className="text-xs sm:text-sm font-black text-emerald-600 mt-0.5 truncate">
            {col.categoryAverageCutoff?.marks > 0 ? col.categoryAverageCutoff.marks : '—'}
          </p>
        </div>
        <div className="text-center sm:text-left">
          <p className={`text-[9px] sm:text-[10px] font-black uppercase tracking-tight ${mutedText}`}>
            {col.latestCutoff?.year || 2026} Cutoff
          </p>
          <p className="text-[11px] sm:text-xs font-bold mt-0.5 truncate">
            {col.latestCutoff?.rank
              ? `#${col.latestCutoff.rank.toLocaleString('en-IN')}`
              : col.latestCutoff?.marks
                ? `${col.latestCutoff.marks}%`
                : '—'}
          </p>
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-dashed border-gray-200/70 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        <span className="inline-flex items-center gap-1 font-extrabold text-[#095954] dark:text-emerald-400">
          View 2022–2026 Cutoffs
        </span>
        <a
          href={resolvedSite.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(evt) => evt.stopPropagation()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-black hover:underline shrink-0"
        >
          {resolvedSite.isDirect ? 'Website' : 'Search'} <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
});

const WEB_PAGE_SIZE = 10;

export default function CollegePredictor({ autoFillMobile = '', autoFillName = '' }) {
  const navigate = useNavigate();
  const apiBase = useMemo(() => getApiBaseUrl(), []);

  const [isDark, setIsDark] = useState(() => getReadingTheme() === 'night');

  useEffect(() => {
    return subscribeReadingTheme((nextTheme) => {
      setIsDark(nextTheme === 'night');
    });
  }, []);

  // Core Form States
  const [mode, setMode] = useState('rank'); // 'rank' | 'marks'
  const [examName, setExamName] = useState('NEET');
  const [courseFilter, setCourseFilter] = useState('All Courses');
  const [inputValue, setInputValue] = useState('');
  const [category, setCategory] = useState('General');
  const [quota, setQuota] = useState('All Quotas');
  const [stateFilter, setStateFilter] = useState('');
  const [cityOrDistrict, setCityOrDistrict] = useState('');
  const [modalAllCategories, setModalAllCategories] = useState(false);
  const [studentName, setStudentName] = useState(autoFillName || '');
  const [studentMobile, setStudentMobile] = useState(autoFillMobile || '');

  // Dream Colleges (All-DB Multi-Select)
  const [dreamCollegeIds, setDreamCollegeIds] = useState(() => {
    try {
      const saved = localStorage.getItem('edufill_dream_college_ids');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [dreamModalOpen, setDreamModalOpen] = useState(false);
  const [directoryColleges, setDirectoryColleges] = useState([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [dreamSearch, setDreamSearch] = useState('');
  const [dreamModalCourse, setDreamModalCourse] = useState('All Courses');

  // Metadata from MongoDB
  const [facets, setFacets] = useState({
    totalCollegeCutoffs: null,
    exams: DEFAULT_EXAMS,
    courses: [],
    coursesByExam: {},
    categories: DEFAULT_CATEGORIES,
    quotas: DEFAULT_QUOTAS,
    states: [],
    statesByExam: {},
    citiesByState: {},
    citiesByExamAndState: {},
    districts: [],
    cities: [],
  });

  // Result States & Infinite Scroll Pagination
  const [isPredicting, setIsPredicting] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isFilteringServer, setIsFilteringServer] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [predictionResult, setPredictionResult] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [allUnfilteredLoaded, setAllUnfilteredLoaded] = useState(false);
  const [safetyFilter, setSafetyFilter] = useState('All'); // 'All' | 'Safe' | 'Target' | 'Dream'
  const [resultSearch, setResultSearch] = useState('');
  const [sortBy, setSortBy] = useState('safety'); // 'safety' | 'rank' | 'marks'
  const [selectedCollege, setSelectedCollege] = useState(null);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const resultsRef = useRef(null);
  const loadMoreSentinelRef = useRef(null);
  const detailCacheRef = useRef(new Map());
  const lastQueryPayloadRef = useRef(null);
  const searchDebounceRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('edufill_dream_college_ids', JSON.stringify(dreamCollegeIds));
    } catch {}
  }, [dreamCollegeIds]);

  const openDreamSelector = useCallback(async () => {
    setDreamModalOpen(true);
    if (directoryColleges.length > 0 || directoryLoading) return;
    setDirectoryLoading(true);
    try {
      const r = await fetch(`${apiBase}/api/colleges/directory`);
      const d = await r.json().catch(() => null);
      if (d?.success && Array.isArray(d.colleges)) {
        setDirectoryColleges(d.colleges);
      }
    } catch {
    } finally {
      setDirectoryLoading(false);
    }
  }, [apiBase, directoryColleges.length, directoryLoading]);

  const toggleDreamCollege = useCallback((id) => {
    setDreamCollegeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  useEffect(() => {
    if (!selectedCollege && !howItWorksOpen && !dreamModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (evt) => {
      if (evt.key === 'Escape') {
        setSelectedCollege(null);
        setHowItWorksOpen(false);
        setDreamModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedCollege, howItWorksOpen, dreamModalOpen]);

  useEffect(() => {
    let active = true;
    fetch(`${apiBase}/api/colleges/meta`)
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.success) return;
        const cf = data.cutoffFacets || {};
        setFacets({
          totalCollegeCutoffs: cf.totalCollegeCutoffs ?? data.totalColleges ?? null,
          exams: cf.exams?.length ? cf.exams : DEFAULT_EXAMS,
          courses: cf.courses || [],
          coursesByExam: cf.coursesByExam || {},
          categories: cf.categories?.length ? cf.categories : DEFAULT_CATEGORIES,
          quotas: cf.quotas?.length
            ? ['All Quotas', ...cf.quotas.filter((q) => !/^all\s*quotas?$/i.test(q))]
            : DEFAULT_QUOTAS,
          states: cf.states || [],
          statesByExam: cf.statesByExam || {},
          citiesByState: cf.citiesByState || {},
          citiesByExamAndState: cf.citiesByExamAndState || {},
          districts: cf.districts || [],
          cities: cf.cities || [],
        });
        if (cf.exams?.length && !cf.exams.includes(examName)) {
          setExamName(cf.exams[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiBase]);

  const executePredictFetch = useCallback(
    async ({
      basePayload,
      reqMeta,
      targetPage = 1,
      nextSafety = 'All',
      nextSort = 'safety',
      nextSearch = '',
      append = false,
    }) => {
      const res = await fetch(`${apiBase}/api/colleges/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...basePayload,
          page: targetPage,
          limit: WEB_PAGE_SIZE,
          compact: true,
          safetyFilter: nextSafety,
          sortBy: nextSort,
          search: nextSearch.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || `Prediction failed (${res.status})`);
      }

      const normalized = normalizePredictApiResponse(data, reqMeta);
      const pag = data?.pagination || {};
      const nextHasMore =
        typeof pag.hasMore === 'boolean'
          ? pag.hasMore
          : normalized.colleges.length >= WEB_PAGE_SIZE &&
            (Number(data?.summary?.totalFound || 0) > targetPage * WEB_PAGE_SIZE);

      setPage(targetPage);
      setHasMore(nextHasMore);
      if (nextSafety === 'All' && !nextSearch.trim() && !nextHasMore) {
        setAllUnfilteredLoaded(true);
      } else if (nextSafety === 'All' && !nextSearch.trim() && nextHasMore) {
        setAllUnfilteredLoaded(false);
      }

      if (append) {
        setPredictionResult((prev) => {
          if (!prev) return normalized;
          const seen = new Set((prev.colleges || []).map((c) => c.id));
          const extra = (normalized.colleges || []).filter((c) => !seen.has(c.id));
          return {
            ...prev,
            ...normalized,
            colleges: [...(prev.colleges || []), ...extra],
          };
        });
      } else {
        setPredictionResult(normalized);
      }
      return normalized;
    },
    [apiBase]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const numVal = parseFloat(inputValue);
    if (!Number.isFinite(numVal) || numVal <= 0) {
      setErrorMsg(
        mode === 'rank'
          ? 'Please enter a valid positive Rank (e.g. 6800).'
          : 'Please enter valid Marks / Score greater than 0 (e.g. 635).'
      );
      return;
    }

    if (mode === 'marks' && examName.toUpperCase().includes('NEET') && numVal > 720) {
      setErrorMsg('NEET score cannot exceed 720 marks.');
      return;
    }
    if (mode === 'marks' && /12th|board/i.test(examName) && numVal > 100) {
      setErrorMsg('12th Board percentage cannot exceed 100.');
      return;
    }

    setIsPredicting(true);
    setSafetyFilter('All');
    setResultSearch('');
    setSortBy('safety');
    setAllUnfilteredLoaded(false);

    try {
      const legacyMappedRank =
        mode === 'marks' && examName.toUpperCase().includes('NEET')
          ? calculateEstimatedRankFromMarks(numVal)
          : numVal;

      const basePayload = {
        examName,
        course: courseFilter,
        mode,
        value: numVal,
        exam: /12/i.test(examName) ? '12th' : 'NEET',
        rank: legacyMappedRank,
        category,
        quota,
        state: stateFilter.trim(),
        district: cityOrDistrict.trim(),
        city: cityOrDistrict.trim(),
        dreamCollegeIds,
      };
      const reqMeta = { examName, mode, value: numVal, category, quota };
      lastQueryPayloadRef.current = { basePayload, reqMeta };

      const normalized = await executePredictFetch({
        basePayload,
        reqMeta,
        targetPage: 1,
        nextSafety: 'All',
        nextSort: 'safety',
        nextSearch: '',
        append: false,
      });

      setTimeout(() => {
        resultsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      }, 100);

      // Optional non-blocking lead analytics save if student filled contact fields
      if (studentName.trim() && studentMobile.replace(/\D/g, '').length === 10) {
        addDoc(collection(db, 'Predictor_Requests'), {
          studentName: studentName.trim(),
          mobile: studentMobile.replace(/\D/g, ''),
          exam: examName,
          mode,
          value: numVal,
          category,
          quota,
          state: stateFilter.trim() || 'All India',
          district: cityOrDistrict.trim() || 'Any',
          city: cityOrDistrict.trim() || 'Any',
          totalFound: normalized?.totalFound || 0,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      setErrorMsg(
        err?.message === 'Failed to fetch'
          ? `Unable to reach backend at ${apiBase}. Please retry in a moment.`
          : err?.message || 'Prediction failed.'
      );
    } finally {
      setIsPredicting(false);
    }
  };

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || isPredicting || isFilteringServer || !hasMore || !lastQueryPayloadRef.current) return;
    setIsLoadingMore(true);
    try {
      const { basePayload, reqMeta } = lastQueryPayloadRef.current;
      await executePredictFetch({
        basePayload,
        reqMeta,
        targetPage: page + 1,
        nextSafety: safetyFilter,
        nextSort: sortBy,
        nextSearch: resultSearch,
        append: true,
      });
    } catch {
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, isPredicting, isFilteringServer, hasMore, page, safetyFilter, sortBy, resultSearch, executePredictFetch]);

  const applyServerFilterOrSort = useCallback(
    async ({ nextSafety = safetyFilter, nextSort = sortBy, nextSearch = resultSearch }) => {
      if (allUnfilteredLoaded || !lastQueryPayloadRef.current) return;
      setIsFilteringServer(true);
      try {
        const { basePayload, reqMeta } = lastQueryPayloadRef.current;
        await executePredictFetch({
          basePayload,
          reqMeta,
          targetPage: 1,
          nextSafety,
          nextSort,
          nextSearch,
          append: false,
        });
      } catch {
      } finally {
        setIsFilteringServer(false);
      }
    },
    [allUnfilteredLoaded, safetyFilter, sortBy, resultSearch, executePredictFetch]
  );

  const handleSafetyChange = useCallback(
    (nextChip) => {
      setSafetyFilter(nextChip);
      applyServerFilterOrSort({ nextSafety: nextChip, nextSort: sortBy, nextSearch: resultSearch });
    },
    [sortBy, resultSearch, applyServerFilterOrSort]
  );

  const handleSortCycle = useCallback(() => {
    const nextSort =
      sortBy === 'safety'
        ? 'closest'
        : sortBy === 'closest'
          ? 'rank'
          : sortBy === 'rank'
            ? 'marks'
            : 'safety';
    setSortBy(nextSort);
    applyServerFilterOrSort({ nextSafety: safetyFilter, nextSort, nextSearch: resultSearch });
  }, [sortBy, safetyFilter, resultSearch, applyServerFilterOrSort]);

  const handleSearchChange = useCallback(
    (val) => {
      setResultSearch(val);
      if (allUnfilteredLoaded || !lastQueryPayloadRef.current) return;
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = setTimeout(() => {
        applyServerFilterOrSort({ nextSafety: safetyFilter, nextSort: sortBy, nextSearch: val });
      }, 280);
    },
    [allUnfilteredLoaded, safetyFilter, sortBy, applyServerFilterOrSort]
  );

  const handleOpenCollegeDetails = useCallback(
    async (col) => {
      setModalAllCategories(false);
      const cachedFull = detailCacheRef.current.get(col.id);
      if (cachedFull) {
        setSelectedCollege({ ...col, yearlyCutoffs: cachedFull.yearlyCutoffs || col.yearlyCutoffs });
        return;
      }

      // Open immediately with in-memory matchedYearlyCutoffs (0ms!)
      setSelectedCollege(col);

      // Prefetch full 5-year all-category breakdown quietly if compact list omitted it
      if ((!col.yearlyCutoffs || col.yearlyCutoffs.length === 0) && /^[0-9a-fA-F]{24}$/.test(String(col.id))) {
        setIsDetailLoading(true);
        try {
          const r = await fetch(`${apiBase}/api/colleges/cutoff-detail/${col.id}`);
          const d = await r.json().catch(() => null);
          if (d?.success && d?.college) {
            detailCacheRef.current.set(col.id, d.college);
            setSelectedCollege((prev) =>
              prev && prev.id === col.id
                ? {
                    ...prev,
                    yearlyCutoffs: d.college.yearlyCutoffs || prev.yearlyCutoffs,
                    officialWebsiteUrl: d.college.officialWebsiteUrl || prev.officialWebsiteUrl,
                  }
                : prev
            );
          }
        } catch {
        } finally {
          setIsDetailLoading(false);
        }
      }
    },
    [apiBase]
  );

  useEffect(() => {
    const el = loadMoreSentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, handleLoadMore]);

  const availableStatesForExam = useMemo(() => {
    const byEx = facets.statesByExam?.[examName];
    if (Array.isArray(byEx) && byEx.length > 0) return byEx;
    return facets.states || [];
  }, [facets, examName]);

  const availableCitiesForState = useMemo(() => {
    if (stateFilter) {
      const byExSt = facets.citiesByExamAndState?.[examName]?.[stateFilter];
      if (Array.isArray(byExSt) && byExSt.length > 0) return byExSt;
      const bySt = facets.citiesByState?.[stateFilter];
      if (Array.isArray(bySt) && bySt.length > 0) return bySt;
      return [];
    }
    return facets.cities || [];
  }, [facets, examName, stateFilter]);

  const availableCoursesForExam = useMemo(() => {
    const byEx = facets.coursesByExam?.[examName];
    if (Array.isArray(byEx) && byEx.length > 0) return byEx;
    return facets.courses || [];
  }, [facets, examName]);

  const filteredDirectoryColleges = useMemo(() => {
    const q = dreamSearch.trim().toLowerCase();
    return directoryColleges.filter((c) => {
      if (!matchesPredictorExam(c.examName, examName)) {
        return false;
      }
      if (dreamModalCourse !== 'All Courses' && String(c.course || '') !== dreamModalCourse) {
        return false;
      }
      if (!q) return true;
      return `${c.collegeName} ${c.course || ''} ${c.state} ${c.city} ${c.district}`
        .toLowerCase()
        .includes(q);
    });
  }, [directoryColleges, examName, dreamSearch, dreamModalCourse]);

  const activeExamDreamCount = useMemo(() => {
    if (!directoryColleges.length) return dreamCollegeIds.length;
    const validIds = new Set(
      directoryColleges.filter((c) => matchesPredictorExam(c.examName, examName)).map((c) => c.id)
    );
    return dreamCollegeIds.filter((id) => validIds.has(id)).length;
  }, [directoryColleges, dreamCollegeIds, examName]);

  const filteredColleges = useMemo(() => {
    const list = predictionResult?.colleges || [];
    const q = resultSearch.trim().toLowerCase();

    const filtered = list.filter((c) => {
      if (safetyFilter === 'MyDream') {
        if (c.safetyCategory !== 'Dream') return false;
      } else if (safetyFilter !== 'All' && c.safetyCategory !== safetyFilter) {
        return false;
      }
      if (!q) return true;
      return `${c.collegeName} ${c.course || ''} ${c.state} ${c.city} ${c.district} ${c.examName}`.toLowerCase().includes(q);
    });

    const sorted = [...filtered];
    if (sortBy === 'closest') {
      sorted.sort((a, b) => Math.abs(Number(a.margin || 0)) - Math.abs(Number(b.margin || 0)));
    } else if (sortBy === 'rank') {
      sorted.sort(
        (a, b) =>
          (Number(a.categoryAverageCutoff?.rank) || Number.MAX_SAFE_INTEGER) -
          (Number(b.categoryAverageCutoff?.rank) || Number.MAX_SAFE_INTEGER)
      );
    } else if (sortBy === 'marks') {
      sorted.sort(
        (a, b) =>
          Number(b.categoryAverageCutoff?.marks || 0) - Number(a.categoryAverageCutoff?.marks || 0)
      );
    }
    return sorted;
  }, [predictionResult, safetyFilter, resultSearch, sortBy]);

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-gray-200/80 text-gray-900';
  const inputSurface = isDark
    ? 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder:text-slate-400 focus:border-emerald-400'
    : 'bg-gray-50/70 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[#095954]';
  const mutedText = isDark ? 'text-slate-400' : 'text-gray-500';

  return (
    <div
      className={`min-h-screen font-sans antialiased transition-colors duration-200 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-[#F8F9FB] text-gray-900'
      }`}
    >
      <SEO
        title="5-Year College Predictor (2022–2026) | Rank & Marks Wise | Edufills"
        description="Predict Safe, Target & Dream colleges with 5-year historical cutoffs (2022–2026), competition trend badges, and direct official college links."
        keywords="NEET College Predictor 2026, 5 year cutoff predictor, Safe Target Dream colleges, Rank wise Marks wise college predictor"
        url="/college-predictor"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'College Predictor', url: '/college-predictor' },
        ]}
        schema={[
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'Edufills 5-Year College Predictor',
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web, Android',
            url: 'https://edufills.com/college-predictor',
            description:
              'Rank-wise and Marks-wise college cutoff predictor covering 2022-2026 counselling records with Safe, Target, and Dream classification.',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: PREDICTOR_FAQS.map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
              },
            })),
          },
        ]}
      />

      <Header />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#071F1D] via-[#095954] to-[#0D3B66] text-white">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 pb-10 sm:pt-9 sm:pb-14">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 sm:mb-5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] sm:text-xs font-extrabold tracking-wide backdrop-blur-sm">
              <Sparkles size={13} className="text-emerald-300 shrink-0" />
              <span>5-Year Cutoff Engine (2022–2026)</span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
              {facets.totalCollegeCutoffs !== null && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-black text-emerald-100">
                  <Database size={12} className="shrink-0" />
                  <span>{facets.totalCollegeCutoffs} Colleges</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  const nextIsDark = !isDark;
                  setIsDark(nextIsDark);
                  setReadingTheme(nextIsDark ? 'night' : 'day');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold min-h-[30px]"
                title="Toggle Dark / Light Theme"
              >
                {isDark ? <Sun size={13} /> : <Moon size={13} />}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHowItWorksOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold min-h-[30px]"
              >
                <HelpCircle size={13} /> Guide
              </button>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight max-w-3xl">
            Predict Your <span className="text-emerald-300">Safe, Target &amp; Dream</span> Colleges
          </h1>
          <p className="mt-2 sm:mt-3 text-xs sm:text-base text-slate-200 max-w-2xl font-medium leading-relaxed">
            Compare Rank or Marks against 5 years of verified cutoffs (2022–2026) across India.
          </p>
        </div>
      </section>

      {/* Main Content Workspace (pb-24 clears mobile bottom quick-action bar cleanly) */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 -mt-5 sm:-mt-7 pb-24 lg:pb-16 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* Left Form Panel */}
          <div className={`lg:col-span-5 rounded-2xl sm:rounded-3xl border shadow-xl p-4 sm:p-7 ${cardSurface}`}>
            {/* 2 Clear Tabs: Rank-wise vs Marks/Number-wise */}
            <div
              className={`grid grid-cols-2 gap-1.5 sm:gap-2 p-1.5 rounded-2xl border mb-4 sm:mb-6 ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-gray-100 border-gray-200'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('rank');
                  setInputValue('');
                  setErrorMsg('');
                }}
                className={`py-2.5 sm:py-3 px-2 sm:px-3 rounded-xl font-black text-[11px] sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all ${
                  mode === 'rank'
                    ? 'bg-[#095954] text-white shadow-md'
                    : isDark
                      ? 'text-slate-300 hover:bg-slate-700'
                      : 'text-gray-600 hover:bg-white/70'
                }`}
              >
                <Trophy size={15} className="shrink-0" /> Rank-wise
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('marks');
                  setInputValue('');
                  setErrorMsg('');
                }}
                className={`py-2.5 sm:py-3 px-2 sm:px-3 rounded-xl font-black text-[11px] sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all ${
                  mode === 'marks'
                    ? 'bg-[#095954] text-white shadow-md'
                    : isDark
                      ? 'text-slate-300 hover:bg-slate-700'
                      : 'text-gray-600 hover:bg-white/70'
                }`}
              >
                <Award size={15} className="shrink-0" /> Marks / Score-wise
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Exam Selector */}
              <div>
                <label className={`block text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                  Exam *
                </label>
                <div className="flex flex-wrap gap-2">
                  {facets.exams.map((ex) => {
                    const active = examName === ex;
                    return (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => {
                          setExamName(ex);
                          setCourseFilter('All Courses');
                          setDreamModalCourse('All Courses');
                          setStateFilter('');
                          setCityOrDistrict('');
                          if (/12th|board/i.test(ex)) setMode('marks');
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-black border transition-all ${
                          active
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                            : isDark
                              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                              : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-indigo-300'
                        }`}
                      >
                        {ex}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Course / Stream Selector (MBBS, BDS, BAMS, etc. from DB) */}
              {availableCoursesForExam.length > 0 && (
                <div>
                  <label className={`block text-[11px] sm:text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                    Course / College Type
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {['All Courses', ...availableCoursesForExam].map((cr) => {
                      const active = courseFilter === cr;
                      return (
                        <button
                          key={cr}
                          type="button"
                          onClick={() => setCourseFilter(cr)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all ${
                            active
                              ? 'bg-[#095954] border-[#095954] text-white shadow-sm'
                              : isDark
                                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                                : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-emerald-400'
                          }`}
                        >
                          {cr}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Rank / Marks Value Input */}
              <div>
                <label className={`block text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                  {mode === 'rank' ? `Your ${examName} Rank *` : `Your ${examName} Marks / Score *`}
                </label>
                <input
                  type="number"
                  step={mode === 'marks' ? '0.1' : '1'}
                  min="1"
                  required
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={
                    mode === 'rank'
                      ? 'e.g. 6800'
                      : /12th|board/i.test(examName)
                        ? 'e.g. 82.5 (12th %)'
                        : 'e.g. 635 (NEET Marks)'
                  }
                  className={`w-full rounded-2xl border-2 px-4 py-3.5 text-lg font-black outline-none transition-colors ${inputSurface}`}
                />
                {mode === 'marks' && !/12th|board/i.test(examName) && (
                  <p className={`text-[11px] font-bold mt-1.5 ${mutedText}`}>
                    System calculates your estimated Rank from database marks-to-rank averages, then predicts colleges rank-wise.
                  </p>
                )}
              </div>

              {/* Category & Quota */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                <div>
                  <label className={`block text-[11px] sm:text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`w-full rounded-xl border-2 px-3 py-2.5 min-h-[44px] text-base sm:text-sm font-bold outline-none ${inputSurface}`}
                  >
                    {facets.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block text-[11px] sm:text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                    Quota
                  </label>
                  <select
                    value={quota}
                    onChange={(e) => setQuota(e.target.value)}
                    className={`w-full rounded-xl border-2 px-3 py-2.5 min-h-[44px] text-base sm:text-sm font-bold outline-none ${inputSurface}`}
                  >
                    {facets.quotas.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Cascading State -> District / City Selectors (All-India DB driven) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                <div>
                  <label className={`block text-[11px] sm:text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                    State (India)
                  </label>
                  <select
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value);
                      setCityOrDistrict('');
                    }}
                    className={`w-full rounded-xl border-2 px-3 py-2.5 min-h-[44px] text-base sm:text-sm font-bold outline-none ${inputSurface}`}
                  >
                    <option value="">
                      All India ({availableStatesForExam.length} States)
                    </option>
                    {availableStatesForExam.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block text-[11px] sm:text-xs font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                    District / City
                  </label>
                  <select
                    value={cityOrDistrict}
                    onChange={(e) => setCityOrDistrict(e.target.value)}
                    className={`w-full rounded-xl border-2 px-3 py-2.5 min-h-[44px] text-base sm:text-sm font-bold outline-none ${inputSurface}`}
                  >
                    <option value="">
                      {stateFilter
                        ? `All Cities in ${stateFilter} (${availableCitiesForState.length})`
                        : `All Cities (${availableCitiesForState.length})`}
                    </option>
                    {availableCitiesForState.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Optional Student Info for Counselling Lead */}
              {!autoFillMobile && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                      Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Student Name"
                      className={`w-full rounded-xl border px-3 py-2.5 min-h-[42px] text-base sm:text-xs font-semibold outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                      WhatsApp (Optional)
                    </label>
                    <input
                      type="tel"
                      value={studentMobile}
                      onChange={(e) => setStudentMobile(e.target.value)}
                      placeholder="10-digit number"
                      className={`w-full rounded-xl border px-3 py-2.5 min-h-[42px] text-base sm:text-xs font-semibold outline-none ${inputSurface}`}
                    />
                  </div>
                </div>
              )}

              {/* Dream Colleges Selector (Multi-select from All DB Colleges) */}
              <div
                className={`rounded-2xl border p-3.5 ${
                  isDark ? 'bg-amber-950/20 border-amber-800/60' : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Star size={14} className="text-amber-500 fill-amber-500 shrink-0" />
                      <span className="text-xs font-black">Dream Colleges Shortlist</span>
                    </div>
                    <p className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>
                      {activeExamDreamCount > 0
                        ? `${activeExamDreamCount} ${examName} Dream College${activeExamDreamCount > 1 ? 's' : ''} selected — matching ones go to Dream tab`
                        : `Pick ${examName} colleges from DB; eligible ones appear in Dream`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openDreamSelector}
                    className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shrink-0 shadow-sm transition-colors"
                  >
                    {activeExamDreamCount > 0 ? `Edit (${activeExamDreamCount})` : 'Select'}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs font-bold flex items-start gap-2 ${
                    isDark
                      ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isPredicting}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#095954] to-[#0D8A80] hover:opacity-95 disabled:opacity-60 text-white font-black text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
              >
                {isPredicting ? <Loader2 size={18} className="animate-spin" /> : <Compass size={18} />}
                {isPredicting ? 'Analyzing 5-Year Cutoffs...' : 'Predict Safe, Target & Dream Colleges'}
              </button>
            </form>
          </div>

          {/* Right Results Workspace */}
          <div ref={resultsRef} className="lg:col-span-7 space-y-5">
            {isPredicting ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className={`rounded-3xl border p-6 animate-pulse ${cardSurface}`}>
                    <div className={`h-5 w-1/3 rounded-lg mb-3 ${isDark ? 'bg-slate-800' : 'bg-gray-200'}`} />
                    <div className={`h-6 w-3/4 rounded-lg mb-4 ${isDark ? 'bg-slate-800' : 'bg-gray-200'}`} />
                    <div className={`h-14 w-full rounded-2xl ${isDark ? 'bg-slate-800' : 'bg-gray-100'}`} />
                  </div>
                ))}
              </div>
            ) : !predictionResult ? (
              <div className={`rounded-3xl border shadow-sm p-8 sm:p-10 text-center ${cardSurface}`}>
                <div
                  className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${
                    isDark ? 'bg-emerald-950 text-emerald-400' : 'bg-emerald-50 text-[#095954]'
                  }`}
                >
                  <GraduationCap size={34} />
                </div>
                <h2 className="text-2xl font-black mb-2">Ready to Analyze 5-Year Cutoffs</h2>
                <p className={`text-sm font-medium max-w-md mx-auto leading-relaxed ${mutedText}`}>
                  Select <strong>Rank-wise</strong> or <strong>Marks / Number-wise</strong> on the left and enter your score to unlock personalized <strong>Safe / Target / Dream</strong> predictions with 2022–2026 trends.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-7 text-left">
                  <div
                    className={`p-4 rounded-2xl border ${
                      isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-emerald-50/70 border-emerald-100'
                    }`}
                  >
                    <ShieldCheck size={20} className="text-emerald-600 mb-2" />
                    <p className="font-black text-xs">Safe / Target / Dream</p>
                    <p className={`text-[11px] mt-1 ${mutedText}`}>
                      Classified against both 5-year averages and yearly closing cutoffs.
                    </p>
                  </div>
                  <div
                    className={`p-4 rounded-2xl border ${
                      isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-blue-50/70 border-blue-100'
                    }`}
                  >
                    <TrendingUp size={20} className="text-blue-600 mb-2" />
                    <p className="font-black text-xs">Auto Trend Detection</p>
                    <p className={`text-[11px] mt-1 ${mutedText}`}>
                      See instantly whether cutoffs are getting TOUGHER, EASIER, or STABLE.
                    </p>
                  </div>
                  <div
                    className={`p-4 rounded-2xl border ${
                      isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-amber-50/70 border-amber-100'
                    }`}
                  >
                    <ExternalLink size={20} className="text-amber-600 mb-2" />
                    <p className="font-black text-xs">Verified Official Links</p>
                    <p className={`text-[11px] mt-1 ${mutedText}`}>
                      Inspect 2022–2026 tables &amp; visit official college websites in 1 click.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Top Summary Bar */}
                <div className={`rounded-2xl sm:rounded-3xl border shadow-sm p-4 sm:p-5 space-y-3.5 sm:space-y-4 ${cardSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-black leading-snug">
                        {predictionResult.totalFound} Colleges Matched ({predictionResult.examName})
                      </h2>
                      <p className={`text-[11px] sm:text-xs font-semibold mt-0.5 leading-relaxed ${mutedText}`}>
                        Mode: {predictionResult.mode === 'rank' ? `Rank #${Number(predictionResult.value).toLocaleString('en-IN')}` : `${predictionResult.value} Marks`}
                        {predictionResult.calculatedRank ? ` (DB Rank: #${Number(predictionResult.calculatedRank).toLocaleString('en-IN')})` : ''}
                        {' '}• {predictionResult.category} • {predictionResult.quota}
                        {predictionResult.state ? ` • ${predictionResult.state}` : ''}
                      </p>
                      {predictionResult.calculatedRank > 0 && (
                        <div
                          className={`mt-2 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black border leading-snug ${
                            isDark
                              ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-[#095954]'
                          }`}
                        >
                          <Award size={13} className="shrink-0" />
                          <span>
                            {predictionResult.value} Marks → Rank #{Number(predictionResult.calculatedRank).toLocaleString('en-IN')} (5-Yr DB)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Safe / Target / Dream Summary Counters */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    {[
                      {
                        key: 'Safe',
                        count: predictionResult.summary?.safeCount || 0,
                        cls: isDark
                          ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800',
                      },
                      {
                        key: 'Target',
                        count: predictionResult.summary?.targetCount || 0,
                        cls: isDark
                          ? 'bg-blue-950/60 border-blue-800 text-blue-300'
                          : 'bg-blue-50 border-blue-200 text-blue-800',
                      },
                      {
                        key: 'Dream',
                        count: predictionResult.summary?.dreamCount || 0,
                        cls: isDark
                          ? 'bg-amber-950/60 border-amber-800 text-amber-300'
                          : 'bg-amber-50 border-amber-200 text-amber-800',
                      },
                    ].map((tile) => (
                      <button
                        key={tile.key}
                        type="button"
                        onClick={() =>
                          handleSafetyChange(safetyFilter === tile.key ? 'All' : tile.key)
                        }
                        className={`rounded-2xl border p-2.5 sm:p-3.5 text-center transition-all ${tile.cls} ${
                          safetyFilter === tile.key ? 'ring-2 ring-offset-1 ring-emerald-500' : ''
                        }`}
                      >
                        <div className="text-xl sm:text-2xl font-black">{tile.count}</div>
                        <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider mt-0.5">
                          {tile.key}
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Filter Chips + Search + Sort */}
                  <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-1">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {['All', 'Safe', 'Target', 'Dream'].map((chip) => {
                        const active = safetyFilter === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleSafetyChange(chip)}
                            className={`px-3.5 py-2 sm:py-1.5 rounded-xl text-xs font-black border whitespace-nowrap shrink-0 transition-all ${
                              active
                                ? chip === 'Dream'
                                  ? 'bg-amber-500 border-amber-500 text-white'
                                  : 'bg-[#095954] border-[#095954] text-white'
                                : isDark
                                  ? 'bg-slate-800 border-slate-700 text-slate-300'
                                  : 'bg-gray-50 border-gray-200 text-gray-700'
                            }`}
                          >
                            {chip === 'Safe'
                              ? 'Safe (Easy)'
                              : chip === 'Target'
                                ? 'Target (Best)'
                                : chip === 'Dream' && activeExamDreamCount > 0
                                  ? `Dream (${predictionResult?.summary?.dreamCount ?? 0})`
                                  : chip}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-1 gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                          type="text"
                          value={resultSearch}
                          onChange={(e) => handleSearchChange(e.target.value)}
                          placeholder="Search college, city, state..."
                          className={`w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl border text-base sm:text-xs font-semibold outline-none ${inputSurface}`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSortCycle}
                        className={`px-3 py-2 min-h-[40px] rounded-xl border text-xs font-black flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-200'
                            : 'bg-gray-50 border-gray-200 text-gray-700'
                        }`}
                      >
                        <ArrowUpDown size={13} />
                        {sortBy === 'safety'
                          ? 'High to Low'
                          : sortBy === 'closest'
                            ? 'Closest Fit'
                            : sortBy === 'rank'
                              ? 'Rank'
                              : 'Marks'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* College Cards List (10-at-a-time Real-Time Infinite Scroll) */}
                {isFilteringServer ? (
                  <div className="space-y-3.5">
                    {[1, 2, 3].map((idx) => (
                      <div key={idx} className={`rounded-3xl border p-5 animate-pulse ${cardSurface}`}>
                        <div className="h-5 w-32 bg-gray-200 dark:bg-slate-800 rounded-full mb-3" />
                        <div className="h-6 w-3/4 bg-gray-200 dark:bg-slate-800 rounded-lg mb-2" />
                        <div className="h-14 w-full bg-gray-200 dark:bg-slate-800 rounded-2xl" />
                      </div>
                    ))}
                  </div>
                ) : filteredColleges.length === 0 ? (
                  <div className={`rounded-3xl border p-8 text-center ${cardSurface}`}>
                    <AlertCircle size={32} className="mx-auto text-amber-500 mb-3" />
                    <h3 className="font-black text-lg">
                      {predictionResult?.totalFound === 0
                        ? 'No Eligible Colleges Found at This Score / Rank'
                        : 'No Matching Colleges Found'}
                    </h3>
                    <p className={`text-xs mt-1 max-w-md mx-auto ${mutedText}`}>
                      {predictionResult?.totalFound === 0
                        ? 'Your entered marks or rank did not meet the closing cutoff of colleges in the selected filters. Try clearing State, District/City, or Course filters, or switching Quota to All Quotas.'
                        : 'Try clearing District/City filters, selecting All Quotas, or switching filters.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {filteredColleges.map((col, idx) => (
                      <CollegeResultCard
                        key={`${col.id}_${idx}`}
                        col={col}
                        isDark={isDark}
                        cardSurface={cardSurface}
                        mutedText={mutedText}
                        onOpenDetails={handleOpenCollegeDetails}
                      />
                    ))}

                    {hasMore && (
                      <div ref={loadMoreSentinelRef} className="py-4 flex flex-col items-center gap-2">
                        <button
                          type="button"
                          onClick={handleLoadMore}
                          disabled={isLoadingMore}
                          className={`px-5 py-2.5 rounded-xl border text-xs font-black inline-flex items-center gap-2 transition-all ${
                            isDark
                              ? 'bg-slate-900 border-slate-700 text-emerald-300 hover:bg-slate-800'
                              : 'bg-white border-emerald-200 text-[#095954] hover:bg-emerald-50 shadow-sm'
                          }`}
                        >
                          {isLoadingMore ? (
                            <>
                              <Loader2 size={14} className="animate-spin" /> Loading next 10 colleges...
                            </>
                          ) : (
                            <>Load More Colleges ({filteredColleges.length} loaded)</>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Visible AEO FAQ & Counselling Cross-Links (100% parity with FAQPage JSON-LD) */}
        <section
          aria-label="College Predictor Frequently Asked Questions"
          className={`mt-8 rounded-3xl border p-5 sm:p-7 ${cardSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                Quick Answers &amp; Predictor Guide
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Understand how 5-year cutoffs, rank estimates, and official links work before counselling.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <Link
                to="/exams"
                className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 hover:underline"
              >
                Exam Alerts
              </Link>
              <Link
                to="/mock-test"
                className="px-3 py-1.5 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 hover:underline"
              >
                PYQ Mock Tests
              </Link>
              <Link
                to="/book-slot"
                className="px-3 py-1.5 rounded-xl bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 hover:underline"
              >
                Book Form Slot
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PREDICTOR_FAQS.map((faq) => (
              <article
                key={faq.question}
                className={`rounded-2xl border p-4 ${
                  isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-gray-50/70 border-gray-200'
                }`}
              >
                <h3 className="text-sm font-black leading-snug mb-1.5">{faq.question}</h3>
                <p className={`text-xs leading-relaxed ${mutedText}`}>{faq.answer}</p>
              </article>
            ))}
          </div>

          <p className={`text-[11px] mt-4 pt-3 border-t ${isDark ? 'border-slate-800' : 'border-gray-200'} ${mutedText}`}>
            Note: Edufills is an independent platform (not affiliated with MCC, NMC, NTA, or any government body). Cutoff predictions are historical guidance estimates —{' '}
            <Link to="/disclaimer" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
              read full disclaimer
            </Link>
            .
          </p>
        </section>
      </main>

      {/* College Details Modal rendered via React Portal above all stacking contexts */}
      {selectedCollege &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedCollege.collegeName}
            onClick={() => setSelectedCollege(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 9999 }}
            className="bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(evt) => evt.stopPropagation()}
              className={`w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl border max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden ${cardSurface}`}
            >
            <div className="w-12 h-1.5 rounded-full bg-gray-300 dark:bg-slate-700 mx-auto mt-2.5 mb-1 shrink-0 sm:hidden" />
            <div
              className={`px-4 py-3.5 sm:p-5 border-b flex items-start justify-between gap-3 ${
                isDark ? 'border-slate-800' : 'border-gray-100'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] font-black border ${
                      (SAFETY_STYLES[selectedCollege.safetyCategory] || SAFETY_STYLES.Target)[
                        isDark ? 'dark' : 'light'
                      ]
                    }`}
                  >
                    {selectedCollege.safetyCategory}
                  </span>
                  <TrendBadge trend={selectedCollege.trend} isDark={isDark} />
                  <span
                    className={`px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] font-black ${
                      isDark ? 'bg-indigo-950 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                    }`}
                  >
                    {selectedCollege.examName}
                  </span>
                </div>
                <h3 className="text-base sm:text-xl font-black leading-snug break-words">
                  {selectedCollege.collegeName}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {[
                    selectedCollege.city && `City: ${selectedCollege.city}`,
                    selectedCollege.district && selectedCollege.district !== selectedCollege.city && `Dist: ${selectedCollege.district}`,
                    selectedCollege.state && `State: ${selectedCollege.state}`,
                  ]
                    .filter(Boolean)
                    .map((locChip) => (
                      <span
                        key={locChip}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-300'
                            : 'bg-gray-50 border-gray-200 text-gray-700'
                        }`}
                      >
                        <MapPin size={10} className="text-emerald-600 shrink-0" />
                        {locChip}
                      </span>
                    ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCollege(null)}
                aria-label="Close modal"
                className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${
                  isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 sm:space-y-5 custom-scrollbar">
              {/* Highlighted 5-Year Average Card */}
              <div
                className={`rounded-2xl border p-3.5 sm:p-4 grid grid-cols-2 gap-3 sm:gap-4 ${
                  isDark
                    ? 'bg-emerald-950/40 border-emerald-800'
                    : 'bg-emerald-50 border-emerald-200'
                }`}
              >
                <div>
                  <p className={`text-[10px] font-black uppercase ${isDark ? 'text-emerald-300' : 'text-[#095954]'}`}>
                    5-Year Avg Rank
                  </p>
                  <p className={`text-xl sm:text-2xl font-black mt-0.5 sm:mt-1 ${isDark ? 'text-white' : 'text-[#095954]'}`}>
                    {selectedCollege.categoryAverageCutoff?.rank > 0
                      ? `#${selectedCollege.categoryAverageCutoff.rank.toLocaleString('en-IN')}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className={`text-[10px] font-black uppercase ${isDark ? 'text-emerald-300' : 'text-[#095954]'}`}>
                    5-Year Avg Marks
                  </p>
                  <p className={`text-xl sm:text-2xl font-black mt-0.5 sm:mt-1 ${isDark ? 'text-white' : 'text-[#095954]'}`}>
                    {selectedCollege.categoryAverageCutoff?.marks > 0
                      ? selectedCollege.categoryAverageCutoff.marks
                      : '—'}
                  </p>
                </div>
              </div>

              {/* Complete 5-Year Cutoff History (Mobile Stacked Cards + Desktop Table) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <h4 className={`text-[11px] sm:text-xs font-black uppercase tracking-wider ${mutedText}`}>
                    5-Year Cutoffs (2022–2026)
                  </h4>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setModalAllCategories(false)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                        !modalAllCategories
                          ? 'bg-[#095954] border-[#095954] text-white'
                          : isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-300'
                            : 'bg-gray-100 border-gray-200 text-gray-600'
                      }`}
                    >
                      {category} Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalAllCategories(true)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                        modalAllCategories
                          ? 'bg-[#095954] border-[#095954] text-white'
                          : isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-300'
                            : 'bg-gray-100 border-gray-200 text-gray-600'
                      }`}
                    >
                      All Categories {isDetailLoading ? '...' : ''}
                    </button>
                  </div>
                </div>

                {(() => {
                  const rawYears =
                    Array.isArray(selectedCollege.yearlyCutoffs) && selectedCollege.yearlyCutoffs.length > 0
                      ? [...selectedCollege.yearlyCutoffs].sort((a, b) => Number(b.year || 0) - Number(a.year || 0))
                      : Array.isArray(selectedCollege.matchedYearlyCutoffs)
                        ? selectedCollege.matchedYearlyCutoffs.map((r) => ({
                            year: r.year,
                            categoryCutoffs: [r],
                          }))
                        : [];

                  if (rawYears.length === 0) {
                    return (
                      <div className={`border rounded-2xl p-5 text-center text-xs font-semibold ${mutedText} ${isDark ? 'border-slate-800' : 'border-gray-200'}`}>
                        Upload the 5-year JSON in Admin Panel to populate 2022–2026 rows.
                      </div>
                    );
                  }

                  const expandedRows = rawYears.flatMap((yrObj) => {
                    const rows = Array.isArray(yrObj?.categoryCutoffs) ? yrObj.categoryCutoffs : [];
                    const filteredRows = modalAllCategories
                      ? rows
                      : rows.filter(
                          (c) => String(c.category || '').toLowerCase() === category.toLowerCase()
                        );
                    const displayRows = filteredRows.length > 0 ? filteredRows : rows;
                    return displayRows.map((c, idx) => ({
                      key: `${yrObj.year}_${idx}`,
                      year: yrObj.year,
                      category: c.category || category,
                      quota: c.quota || 'All India',
                      openingRank: Number(c.openingRank) || 0,
                      closingRank: Number(c.closingRank) || 0,
                      closingMarks: Number(c.closingMarks) || 0,
                      highlighted:
                        String(c.category || '').toLowerCase() === category.toLowerCase() &&
                        (quota === 'All Quotas' ||
                          String(c.quota || '').toLowerCase() === quota.toLowerCase()),
                    }));
                  });

                  return (
                    <>
                      {/* Mobile Zero-Horizontal-Scroll Stacked Year Cards */}
                      <div className="space-y-2.5 sm:hidden">
                        {expandedRows.map((row) => (
                          <div
                            key={row.key}
                            className={`rounded-2xl border p-3 ${
                              row.highlighted
                                ? isDark
                                  ? 'bg-emerald-950/35 border-emerald-700'
                                  : 'bg-emerald-50/70 border-emerald-200'
                                : isDark
                                  ? 'bg-slate-800/60 border-slate-700'
                                  : 'bg-white border-gray-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="px-2.5 py-0.5 rounded-lg bg-[#095954] text-white text-xs font-black">
                                {row.year}
                              </span>
                              <span className={`text-[11px] font-bold truncate ${mutedText}`}>
                                {row.category} • {row.quota}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div className={`rounded-xl p-2 text-center ${isDark ? 'bg-slate-900/70' : 'bg-gray-50'}`}>
                                <p className={`text-[9px] font-black uppercase ${mutedText}`}>Open Rank</p>
                                <p className="text-xs font-black mt-0.5">
                                  {row.openingRank > 0 ? row.openingRank.toLocaleString('en-IN') : '—'}
                                </p>
                              </div>
                              <div className={`rounded-xl p-2 text-center ${isDark ? 'bg-slate-900/70' : 'bg-gray-50'}`}>
                                <p className={`text-[9px] font-black uppercase ${mutedText}`}>Close Rank</p>
                                <p className="text-xs font-black mt-0.5">
                                  {row.closingRank > 0 ? row.closingRank.toLocaleString('en-IN') : '—'}
                                </p>
                              </div>
                              <div className={`rounded-xl p-2 text-center ${isDark ? 'bg-slate-900/70' : 'bg-gray-50'}`}>
                                <p className={`text-[9px] font-black uppercase ${mutedText}`}>Close Marks</p>
                                <p className="text-xs font-black text-emerald-600 mt-0.5">
                                  {row.closingMarks > 0 ? row.closingMarks : '—'}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Tablet / Desktop Clean Full Table */}
                      <div
                        className={`hidden sm:block border rounded-2xl overflow-hidden ${
                          isDark ? 'border-slate-800' : 'border-gray-200'
                        }`}
                      >
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className={isDark ? 'bg-slate-800 text-slate-300' : 'bg-gray-50 text-gray-600'}>
                            <tr className="font-black uppercase">
                              <th className="py-2.5 px-3">Year</th>
                              <th className="py-2.5 px-3">Category / Quota</th>
                              <th className="py-2.5 px-3 text-right">Open Rank</th>
                              <th className="py-2.5 px-3 text-right">Close Rank</th>
                              <th className="py-2.5 px-3 text-right">Close Marks</th>
                            </tr>
                          </thead>
                          <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-gray-100'}`}>
                            {expandedRows.map((row) => (
                              <tr
                                key={row.key}
                                className={
                                  row.highlighted
                                    ? isDark
                                      ? 'bg-emerald-950/30 font-bold'
                                      : 'bg-emerald-50/50 font-bold'
                                    : ''
                                }
                              >
                                <td className="py-2.5 px-3 font-black">{row.year}</td>
                                <td className="py-2.5 px-3">
                                  {row.category} • <span className={mutedText}>{row.quota}</span>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  {row.openingRank > 0 ? row.openingRank.toLocaleString('en-IN') : '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-black">
                                  {row.closingRank > 0 ? row.closingRank.toLocaleString('en-IN') : '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-black text-emerald-600">
                                  {row.closingMarks > 0 ? row.closingMarks : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Footer with Visit College Website + Book Slot (safe-area padded on mobile) */}
            {(() => {
              const site = resolveCollegeWebsiteUrl(selectedCollege);
              return (
                <div
                  className={`px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-4 border-t flex flex-col sm:flex-row gap-2 sm:gap-2.5 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-gray-50 border-gray-100'
                  }`}
                >
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-3.5 sm:py-3 px-4 rounded-xl bg-[#095954] hover:bg-[#074743] text-white text-sm font-black flex items-center justify-center gap-2 shadow-md"
                  >
                    <ExternalLink size={16} />
                    {site.isDirect ? 'Visit College Website' : 'Search Official College Website'}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCollege(null);
                      navigate('/book-slot');
                    }}
                    className={`px-5 py-3 rounded-xl border text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        : 'bg-white border-gray-200 text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    Book Counselling <ChevronRight size={15} />
                  </button>
                </div>
              );
            })()}
            </div>
          </div>,
          document.body
        )}

      {/* How It Works Modal */}
      {howItWorksOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setHowItWorksOpen(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 9999 }}
            className="bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(evt) => evt.stopPropagation()}
              className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden ${cardSurface}`}
            >
            <div className={`p-5 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-gray-100'}`}>
              <h3 className="text-lg font-black">How 5-Year Predictor Works</h3>
              <button
                type="button"
                onClick={() => setHowItWorksOpen(false)}
                className="p-2 rounded-full hover:bg-gray-100/20"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs sm:text-sm font-medium leading-relaxed">
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-emerald-50 border-emerald-100'}`}>
                <p className="font-black mb-1">1. Rank-wise &amp; Marks-wise Comparison</p>
                <p className={mutedText}>Evaluates your score against both the 5-Year Average and 2022–2026 annual closing cutoffs.</p>
              </div>
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-blue-50 border-blue-100'}`}>
                <p className="font-black mb-1">2. Safe, Target &amp; Dream Tiers</p>
                <p className={mutedText}><strong>Safe:</strong> Better than avg &amp; latest cutoff. <strong>Target:</strong> Within historical range. <strong>Dream:</strong> Aspirational reach.</p>
              </div>
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-rose-50 border-rose-100'}`}>
                <p className="font-black mb-1">3. Competition Trends</p>
                <p className={mutedText}>Compares recent years against older years to flag TOUGHER, EASIER, or STABLE admission trends.</p>
              </div>
              <button
                type="button"
                onClick={() => setHowItWorksOpen(false)}
                className="w-full py-3 rounded-xl bg-[#095954] text-white font-black text-sm mt-2"
              >
                Got It
              </button>
            </div>
            </div>
          </div>,
          document.body
        )}

      {/* Dream Colleges Multi-Select Directory Modal */}
      {dreamModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setDreamModalOpen(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 9999 }}
            className="bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(evt) => evt.stopPropagation()}
              className={`w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden ${cardSurface}`}
            >
              <div className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 ${isDark ? 'border-slate-800' : 'border-gray-100'}`}>
                <div>
                  <div className="flex items-center gap-1.5">
                    <Star size={16} className="text-amber-500 fill-amber-500" />
                    <h3 className="text-base sm:text-lg font-black">Select {examName} Dream Colleges</h3>
                  </div>
                  <p className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>
                    Showing {examName} colleges only ({activeExamDreamCount} selected). Selected ones your rank qualifies for appear in Dream!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDreamModalOpen(false)}
                  className="p-2 rounded-full hover:bg-gray-100/20 shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className={`p-3.5 sm:p-4 border-b space-y-2.5 ${isDark ? 'border-slate-800' : 'border-gray-100'}`}>
                <div className="relative">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={dreamSearch}
                    onChange={(e) => setDreamSearch(e.target.value)}
                    placeholder="Search AIIMS, KGMU, BAMS, Dental, city or state..."
                    className={`w-full pl-9 pr-9 py-2.5 min-h-[42px] rounded-xl border text-base sm:text-sm font-semibold outline-none ${inputSurface}`}
                  />
                  {dreamSearch && (
                    <button
                      type="button"
                      onClick={() => setDreamSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {availableCoursesForExam.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {['All Courses', ...availableCoursesForExam].map((cr) => (
                      <button
                        key={cr}
                        type="button"
                        onClick={() => setDreamModalCourse(cr)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-black border whitespace-nowrap shrink-0 ${
                          dreamModalCourse === cr
                            ? 'bg-[#095954] border-[#095954] text-white'
                            : isDark
                              ? 'bg-slate-800 border-slate-700 text-slate-300'
                              : 'bg-gray-50 border-gray-200 text-gray-700'
                        }`}
                      >
                        {cr}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2">
                {directoryLoading ? (
                  <div className="py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-[#095954] mb-2" />
                    <p className={`text-xs font-bold ${mutedText}`}>Loading all database colleges...</p>
                  </div>
                ) : filteredDirectoryColleges.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className={`text-xs font-bold ${mutedText}`}>No colleges match your search.</p>
                  </div>
                ) : (
                  filteredDirectoryColleges.slice(0, 150).map((col) => {
                    const checked = dreamCollegeIds.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => toggleDreamCollege(col.id)}
                        className={`w-full text-left p-3 rounded-2xl border flex items-center gap-3 transition-all ${
                          checked
                            ? isDark
                              ? 'bg-amber-950/35 border-amber-600'
                              : 'bg-amber-50 border-amber-400'
                            : isDark
                              ? 'bg-slate-800/50 border-slate-800 hover:border-slate-600'
                              : 'bg-gray-50/70 border-gray-200 hover:border-emerald-300'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-amber-500 border-amber-500 text-white'
                              : isDark
                                ? 'border-slate-600'
                                : 'border-gray-300 bg-white'
                          }`}
                        >
                          {checked && <CheckCircle2 size={14} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-black truncate">{col.collegeName}</p>
                          <p className={`text-[11px] font-semibold truncate ${mutedText}`}>
                            {col.course} • {[col.city, col.state].filter(Boolean).join(', ') || 'India'}
                            {col.averageCutoff?.rank > 0
                              ? ` • Avg Rank #${col.averageCutoff.rank.toLocaleString('en-IN')}`
                              : col.averageCutoff?.marks > 0
                                ? ` • Avg Marks ${col.averageCutoff.marks}`
                                : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className={`p-3.5 sm:p-4 border-t flex items-center justify-between gap-2 ${isDark ? 'border-slate-800 bg-slate-900' : 'border-gray-100 bg-gray-50'}`}>
                <button
                  type="button"
                  onClick={() => setDreamCollegeIds([])}
                  disabled={dreamCollegeIds.length === 0}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-black text-rose-600 disabled:opacity-40"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setDreamModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-[#095954] text-white text-xs sm:text-sm font-black shadow-sm"
                >
                  Done ({dreamCollegeIds.length} Selected)
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
