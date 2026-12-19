import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Loader2,
  Sparkles,
  Trophy,
  MapPin,
  Target,
  CheckCircle,
  AlertCircle,
  Calculator,
  BookOpen,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  UserRound,
  Smartphone,
  GraduationCap,
  Building2,
  ChevronDown,
  ChevronRight,
  Award,
  BarChart3,
  Check,
  Home,
  Stethoscope,
  Percent,
  SlidersHorizontal,
  Database,
  Lock,
  BadgeCheck,
  Bookmark,
  HelpCircle,
  X,
  ArrowUpDown,
  Info,
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import SEO from './SEO';
import Header from './home/Header';
import { getApiBaseUrl } from '../utils/apiBase';
import {
  CATEGORY_OPTIONS,
  STATE_DISTRICTS,
  calculateEstimatedRankFromMarks,
  calculateEstimatedRankFromPercentile,
  mergeCoursesList,
  mergeStatesList,
} from '../utils/predictorMath';

const TIER_STYLES = {
  high: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-500',
    text: 'text-emerald-700',
    soft: 'bg-emerald-50 border-emerald-200',
  },
  good: {
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    bar: 'bg-blue-500',
    text: 'text-blue-700',
    soft: 'bg-blue-50 border-blue-200',
  },
  borderline: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    text: 'text-amber-700',
    soft: 'bg-amber-50 border-amber-200',
  },
};

export default function CollegePredictor({ autoFillMobile = '', autoFillName = '' }) {
  const navigate = useNavigate();
  const apiBase = useMemo(() => getApiBaseUrl(), []);

  const [admissionMode, setAdmissionMode] = useState('NEET');
  const [inputMode, setInputMode] = useState('rank'); // 'rank' | 'score' | 'percentile' | 'percentage'

  const [finderForm, setFinderForm] = useState({
    name: autoFillName || '',
    inputValue: '',
    category: 'General',
    state: 'All India (Any State)',
    district: 'All Districts',
    dream: 'All Colleges',
    course: 'All',
    mobile: autoFillMobile || '',
  });

  const [meta, setMeta] = useState({
    totalColleges: null,
    byExam: { NEET: null, '12th': null },
    coursesByExam: { NEET: [], '12th': [] },
    statesByExam: { NEET: [], '12th': [] },
  });

  const [isPredicting, setIsPredicting] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [availableInstitutions, setAvailableInstitutions] = useState(['All Colleges']);
  const [isFetchingColleges, setIsFetchingColleges] = useState(false);

  // Results exploration controls
  const [tierFilter, setTierFilter] = useState('all'); // 'all' | 'high' | 'good' | 'borderline' | 'saved'
  const [resultSearch, setResultSearch] = useState('');
  const [sortBy, setSortBy] = useState('best_fit'); // 'best_fit' | 'cutoff'
  const [shortlistedIds, setShortlistedIds] = useState([]);
  const [selectedCollege, setSelectedCollege] = useState(null);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const dropdownCache = useRef({});

  const theme =
    admissionMode === '12th'
      ? {
          main: 'indigo',
          text: 'text-indigo-600',
          darkText: 'text-indigo-950',
          bg: 'bg-indigo-600',
          hover: 'hover:bg-indigo-700',
          soft: 'bg-indigo-50',
          border: 'border-indigo-100',
          ring: 'focus:ring-indigo-500/15',
          gradient: 'from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700',
        }
      : {
          main: 'emerald',
          text: 'text-emerald-700',
          darkText: 'text-emerald-950',
          bg: 'bg-[#095954]',
          hover: 'hover:bg-[#074743]',
          soft: 'bg-emerald-50/80',
          border: 'border-emerald-100',
          ring: 'focus:ring-emerald-500/15',
          gradient: 'from-[#095954] to-[#0D8A80] hover:from-[#074743] hover:to-[#096E66]',
        };

  // Fetch live MongoDB counts, states & courses
  useEffect(() => {
    let active = true;
    fetch(`${apiBase}/api/colleges/meta`)
      .then((r) => r.json())
      .then((d) => {
        if (active && d?.success) {
          setMeta({
            totalColleges: d.totalColleges ?? null,
            byExam: d.byExam || { NEET: null, '12th': null },
            coursesByExam: d.coursesByExam || { NEET: [], '12th': [] },
            statesByExam: d.statesByExam || { NEET: [], '12th': [] },
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiBase]);

  const handleModeSwitch = (mode) => {
    setAdmissionMode(mode);
    setInputMode(mode === 'NEET' ? 'rank' : 'percentage');
    setFinderForm((prev) => ({ ...prev, inputValue: '', course: 'All', dream: 'All Colleges' }));
    setPredictionResult(null);
    setTierFilter('all');
    setResultSearch('');
  };

  useEffect(() => {
    const cacheKey = `${admissionMode}-${finderForm.course}-${finderForm.state}-${finderForm.district}-${finderForm.category}`;

    const fetchDynamicColleges = async () => {
      if (dropdownCache.current[cacheKey]) {
        setAvailableInstitutions(['All Colleges', ...dropdownCache.current[cacheKey]]);
        return;
      }

      setIsFetchingColleges(true);
      try {
        const response = await fetch(`${apiBase}/api/colleges/dropdown`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            exam: admissionMode,
            course: finderForm.course,
            state: finderForm.state,
            district: finderForm.district,
            category: finderForm.category,
          }),
        });
        const data = await response.json();
        if (data.success && Array.isArray(data.names)) {
          dropdownCache.current[cacheKey] = data.names;
          setAvailableInstitutions(['All Colleges', ...data.names]);

          if (finderForm.dream !== 'All Colleges' && !data.names.includes(finderForm.dream)) {
            setFinderForm((prev) => ({ ...prev, dream: 'All Colleges' }));
          }
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsFetchingColleges(false);
      }
    };

    const timer = setTimeout(() => {
      fetchDynamicColleges();
    }, 280);

    return () => clearTimeout(timer);
  }, [apiBase, finderForm.course, finderForm.state, finderForm.district, finderForm.category, admissionMode]);

  const uniqueStates = useMemo(
    () => mergeStatesList(meta.statesByExam?.[admissionMode] || []),
    [meta.statesByExam, admissionMode]
  );

  const courses = useMemo(
    () => mergeCoursesList(admissionMode, meta.coursesByExam?.[admissionMode] || []),
    [meta.coursesByExam, admissionMode]
  );

  const currentDistricts =
    finderForm.state === 'All India (Any State)' ? [] : STATE_DISTRICTS[finderForm.state] || [];

  // Live rank preview when entering Marks or Percentile
  const liveEstimatedRank = useMemo(() => {
    const val = parseFloat(finderForm.inputValue);
    if (!Number.isFinite(val) || val <= 0 || admissionMode !== 'NEET') return null;
    if (inputMode === 'score' && val <= 720) return calculateEstimatedRankFromMarks(val);
    if (inputMode === 'percentile' && val <= 100) return calculateEstimatedRankFromPercentile(val);
    return null;
  }, [finderForm.inputValue, admissionMode, inputMode]);

  const handleStateChange = (e) => {
    setFinderForm({ ...finderForm, state: e.target.value, district: 'All Districts' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!finderForm.name.trim() || finderForm.mobile.replace(/\D/g, '').length !== 10) {
      return alert('Please enter your full name and a valid 10-digit WhatsApp number.');
    }

    const rawValue = parseFloat(finderForm.inputValue);
    if (Number.isNaN(rawValue) || rawValue <= 0) {
      return alert('Please enter a valid positive number.');
    }

    let finalValueToPredict = rawValue;
    let isEstimated = false;

    if (admissionMode === 'NEET') {
      if (inputMode === 'score') {
        if (rawValue > 720) return alert('NEET score cannot exceed 720.');
        finalValueToPredict = calculateEstimatedRankFromMarks(rawValue);
        isEstimated = true;
      } else if (inputMode === 'percentile') {
        if (rawValue > 100) return alert('NEET percentile cannot exceed 100.');
        finalValueToPredict = calculateEstimatedRankFromPercentile(rawValue);
        isEstimated = true;
      }
    } else if (rawValue > 100) {
      return alert('12th Board Percentage cannot exceed 100%.');
    }

    setIsPredicting(true);
    setTierFilter('all');
    setResultSearch('');

    try {
      const response = await fetch(`${apiBase}/api/colleges/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam: admissionMode,
          rank: finalValueToPredict,
          category: finderForm.category,
          course: finderForm.course,
          dream: finderForm.dream,
          state: finderForm.state,
          district: finderForm.district,
          limit: 60,
        }),
      });

      const data = await response.json();
      let resultData = {
        success: false,
        isFallback: false,
        fallbackReason: null,
        title: '',
        message: '',
        colleges: [],
        summary: null,
        dreamCheck: null,
        userValue: finalValueToPredict,
        isEstimated,
        score: rawValue,
        inputMode,
      };

      if (data.success && Array.isArray(data.colleges) && data.colleges.length > 0) {
        const valText =
          admissionMode === '12th'
            ? `${finalValueToPredict}%`
            : `AIR ${finalValueToPredict.toLocaleString()}`;
        const totalMatched = data.summary?.totalMatched ?? data.totalFound ?? data.colleges.length;

        resultData = {
          success: true,
          isFallback: Boolean(data.isFallback),
          fallbackReason: data.fallbackReason || null,
          title: data.isFallback ? 'Alternative Options Found' : 'Your College Match Report',
          message: data.isFallback
            ? `Your exact filter had no direct seat match at ${isEstimated ? `Est. ${valText}` : valText}. Showing ${data.colleges.length} best alternative matches from our database:`
            : `Found ${totalMatched} matching ${totalMatched === 1 ? 'college' : 'colleges'} in MongoDB for ${isEstimated ? `Est. ${valText}` : valText} (${finderForm.category}). Showing top ${data.colleges.length} ranked matches:`,
          colleges: data.colleges,
          summary: data.summary || null,
          dreamCheck: data.dreamCheck || null,
          userValue: finalValueToPredict,
          isEstimated,
          score: rawValue,
          inputMode,
        };
      } else {
        resultData.dreamCheck = data.dreamCheck || null;
      }

      addDoc(collection(db, 'Predictor_Requests'), {
        ...finderForm,
        studentName: finderForm.name.trim(),
        mobile: finderForm.mobile.replace(/\D/g, '').slice(-10),
        admissionMode,
        predictedValue: finalValueToPredict,
        inputMethod: inputMode,
        result: resultData.success
          ? resultData.isFallback
            ? 'Fallback Options'
            : 'Colleges Found'
          : 'No Options Found',
        status: 'New Request',
        source: 'Website',
        timestamp: serverTimestamp(),
      }).catch(() => {});

      setPredictionResult(resultData);
    } catch (error) {
      alert('Server connection failed. Please check your internet or make sure backend is running.');
    } finally {
      setIsPredicting(false);
    }
  };

  const toggleShortlist = (id) => {
    setShortlistedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activeDbCount = meta.byExam?.[admissionMode];
  const liveCountBadge =
    typeof activeDbCount === 'number' && activeDbCount > 0
      ? `${activeDbCount.toLocaleString()} ${admissionMode} Cutoffs`
      : typeof meta.totalColleges === 'number' && meta.totalColleges > 0
      ? `${meta.totalColleges.toLocaleString()} Indexed Colleges`
      : 'Live MongoDB Cutoffs';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans overflow-x-clip pb-20 lg:pb-0">
      <SEO
        title="Free NEET & 12th Board College Predictor 2026 | Edufills"
        description="Enter your expected score, percentile, or rank to instantly predict your dream medical or graduation college with exact MongoDB closing cutoffs across General, OBC, EWS, SC & ST."
        keywords="NEET college predictor 2026, 12th board college predictor, MBBS college predictor, B.Sc admission predictor, cutoff rank predictor, Edufills"
        url="/college-predictor"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'College Predictor', url: '/college-predictor' },
        ]}
        schema={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Edufills College Predictor 2026',
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
          url: 'https://edufills.com/college-predictor',
          description:
            'Predict MBBS, BDS, B.Sc Nursing, and graduation colleges using NEET score, percentile, AIR, or 12th board percentage.',
        }}
      />

      <div className="sticky top-0 z-[90]">
        <Header currentUser={null} onOpenFeedback={() => {}} />
      </div>

      <main className="relative flex-1 bg-[#F8FAFC]">
        <div className="hidden sm:block absolute -top-28 left-10 h-72 w-72 rounded-full bg-emerald-100 blur-3xl pointer-events-none" />
        <div className="hidden sm:block absolute top-16 right-0 h-80 w-80 rounded-full bg-blue-100/80 blur-3xl pointer-events-none" />

        <div className="relative w-full">
          {/* LEFT BRANDING */}
          <aside className="relative px-4 md:px-8 pt-5 pb-3 sm:py-8 lg:fixed lg:left-0 lg:top-[65px] lg:h-[calc(100vh-65px)] lg:w-[40%] lg:overflow-hidden lg:border-r lg:border-gray-100 lg:bg-gradient-to-br lg:from-white lg:via-emerald-50/60 lg:to-blue-50/70 lg:px-8 xl:px-12 lg:py-10">
            <div className="hidden lg:block absolute -top-24 -left-24 h-72 w-72 rounded-full bg-emerald-200/40 blur-3xl pointer-events-none" />
            <div className="hidden lg:block absolute bottom-0 right-0 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl pointer-events-none" />
            <div className="relative z-10 max-w-2xl mx-auto lg:max-w-none">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-[10.5px] font-black uppercase tracking-widest text-[#095954] shadow-sm mb-3 sm:mb-5">
                <Sparkles size={14} className="text-emerald-600" />
                Live Cutoff Database • Verified
              </div>

              <h1 className="text-[1.85rem] min-[380px]:text-[2.15rem] sm:text-5xl lg:text-[3.6rem] font-black text-gray-950 leading-[1.08] tracking-tight mb-3 sm:mb-5">
                Predict Your <br className="hidden sm:block" />
                <span className="text-[#095954]">Best-Fit College</span> Accurately.
              </h1>

              <p className="text-xs sm:text-base lg:text-base text-gray-600 font-semibold leading-relaxed max-w-xl mb-4 sm:mb-6">
                NEET AIR, Score, Percentile ya 12th Board Percentage ke basis par exact closing cutoffs, admission chance % aur category-wise comparison dekhein.
              </p>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-2 sm:mb-6">
                <TrustMini icon={<Database size={16} />} title={liveCountBadge} text="Live MongoDB" />
                <TrustMini icon={<Target size={16} />} title="5 Categories" text="UR/OBC/EWS/SC/ST" />
                <TrustMini icon={<ShieldCheck size={16} />} title="100% Free" text="Instant Insights" />
              </div>

              <div className="hidden sm:block rounded-[1.5rem] border border-emerald-100 bg-white/90 p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-[#095954] flex items-center justify-center shrink-0">
                    <Lock size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-gray-950">Exact Closing Cutoffs</h3>
                    <p className="text-xs font-semibold text-gray-500 leading-relaxed mt-1">
                      Every result is fetched directly from our indexed college cutoff database and shows your exact rank margin.
                    </p>
                  </div>
                </div>
              </div>

              <div className="hidden lg:block mt-5 rounded-[1.5rem] border border-white/80 bg-white/75 p-4 shadow-sm backdrop-blur">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Need Counselling Help?</p>
                    <p className="text-sm font-black text-gray-900 mt-1">Book a zero-wait form & counselling slot anytime.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/book-slot')}
                    className="h-11 px-4 rounded-xl bg-[#095954] text-white text-xs font-black flex items-center gap-1.5 hover:bg-[#074743] transition"
                  >
                    Book Slot <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* RIGHT FORM / RESULT CARD */}
          <section className="relative w-full px-3 sm:px-6 md:px-8 py-3 sm:py-8 lg:ml-[40%] lg:w-[60%] lg:min-h-[calc(100vh-65px)] lg:px-8 xl:px-12 lg:py-10">
            <div className="w-full max-w-3xl mx-auto">
              <div className="w-full rounded-[2rem] bg-white border border-gray-100 shadow-[0_22px_65px_rgba(15,23,42,0.09)] overflow-hidden">
                {!predictionResult ? (
                  <div className="p-4 sm:p-6 lg:p-7">
                    <div className="flex items-start justify-between gap-3 mb-6">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-[#095954] mb-1">
                          Smart Admission Engine
                        </p>
                        <h2 className="text-2xl sm:text-3xl font-black text-gray-950">College Predictor</h2>
                        <p className="text-xs sm:text-sm text-gray-500 font-semibold mt-1">
                          Enter your score or rank to compare against verified closing cutoffs.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setHowItWorksOpen(true)}
                          className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-[#095954] hover:bg-emerald-100 transition"
                        >
                          <HelpCircle size={14} />
                          How it works
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/')}
                          className="hidden sm:flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-black text-gray-600 hover:bg-gray-50"
                        >
                          <Home size={14} />
                          Home
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                      {/* ADMISSION MODE */}
                      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-gray-100 p-1.5">
                        <ModeButton
                          active={admissionMode === 'NEET'}
                          onClick={() => handleModeSwitch('NEET')}
                          icon={<Stethoscope size={17} />}
                          title="Medical"
                          subtitle="NEET UG"
                          color="emerald"
                        />
                        <ModeButton
                          active={admissionMode === '12th'}
                          onClick={() => handleModeSwitch('12th')}
                          icon={<BookOpen size={17} />}
                          title="UG Admission"
                          subtitle="12th Board"
                          color="indigo"
                        />
                      </div>

                      {/* BASIC DETAILS */}
                      <FormSection title="Student Details" icon={<UserRound size={16} />}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <InputField
                            label="Student Name"
                            required
                            value={finderForm.name}
                            onChange={(value) => setFinderForm({ ...finderForm, name: value })}
                            placeholder="Your full name"
                            icon={<UserRound size={16} />}
                          />
                          <InputField
                            label="WhatsApp No."
                            required
                            type="tel"
                            maxLength="10"
                            value={finderForm.mobile}
                            onChange={(value) =>
                              setFinderForm({
                                ...finderForm,
                                mobile: value.replace(/\D/g, '').slice(0, 10),
                              })
                            }
                            placeholder="10-digit number"
                            icon={<Smartphone size={16} />}
                          />
                        </div>
                      </FormSection>

                      {/* LOCATION */}
                      <FormSection title="Location Preference" icon={<MapPin size={16} />}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <SelectField label="State Priority" value={finderForm.state} onChange={handleStateChange}>
                            {uniqueStates.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </SelectField>

                          <SelectField
                            label="District / City"
                            value={finderForm.district}
                            onChange={(e) => setFinderForm({ ...finderForm, district: e.target.value })}
                            disabled={finderForm.state === 'All India (Any State)' || currentDistricts.length === 0}
                          >
                            <option value="All Districts">All Districts</option>
                            {currentDistricts.map((dist) => (
                              <option key={dist} value={dist}>
                                {dist}
                              </option>
                            ))}
                          </SelectField>
                        </div>
                      </FormSection>

                      {/* COURSE */}
                      <FormSection title="Course Preference" icon={<GraduationCap size={16} />}>
                        <div className="flex flex-wrap gap-2">
                          {courses.map((course) => (
                            <button
                              key={course}
                              type="button"
                              onClick={() => setFinderForm({ ...finderForm, course })}
                              className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all border ${
                                finderForm.course === course
                                  ? `${theme.bg} text-white border-transparent shadow-md`
                                  : 'bg-white text-gray-600 hover:bg-gray-50 border-gray-200'
                              }`}
                            >
                              {course}
                            </button>
                          ))}
                        </div>
                      </FormSection>

                      {/* CATEGORY + COLLEGE */}
                      <FormSection title="Category & Target College" icon={<SlidersHorizontal size={16} />}>
                        <div className="grid grid-cols-1 sm:grid-cols-[0.8fr_1.2fr] gap-4">
                          <SelectField
                            label="Category"
                            value={finderForm.category}
                            onChange={(e) => setFinderForm({ ...finderForm, category: e.target.value })}
                          >
                            {CATEGORY_OPTIONS.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </SelectField>

                          <SelectField
                            label="Target College (Optional)"
                            value={finderForm.dream}
                            onChange={(e) => setFinderForm({ ...finderForm, dream: e.target.value })}
                            loading={isFetchingColleges}
                          >
                            {availableInstitutions.length === 1 ? (
                              <option value="All Colleges">All Colleges</option>
                            ) : (
                              availableInstitutions.map((inst, idx) => (
                                <option key={idx} value={inst}>
                                  {inst}
                                </option>
                              ))
                            )}
                          </SelectField>
                        </div>
                      </FormSection>

                      {/* SCORE/RANK/PERCENTILE */}
                      <div className={`rounded-[1.5rem] border ${theme.border} ${theme.soft} p-4 sm:p-5`}>
                        {admissionMode === 'NEET' && (
                          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white p-1.5 border border-emerald-100 shadow-sm mb-4">
                            <button
                              type="button"
                              onClick={() => {
                                setInputMode('rank');
                                setFinderForm({ ...finderForm, inputValue: '' });
                              }}
                              className={`py-2.5 text-xs sm:text-sm font-black rounded-lg transition-all ${
                                inputMode === 'rank'
                                  ? 'bg-[#095954] text-white shadow'
                                  : 'text-gray-500 hover:text-[#095954]'
                              }`}
                            >
                              By Rank (AIR)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInputMode('score');
                                setFinderForm({ ...finderForm, inputValue: '' });
                              }}
                              className={`py-2.5 text-xs sm:text-sm font-black rounded-lg transition-all flex items-center justify-center gap-1 ${
                                inputMode === 'score'
                                  ? 'bg-[#095954] text-white shadow'
                                  : 'text-gray-500 hover:text-[#095954]'
                              }`}
                            >
                              <Calculator size={14} /> By Marks
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInputMode('percentile');
                                setFinderForm({ ...finderForm, inputValue: '' });
                              }}
                              className={`py-2.5 text-xs sm:text-sm font-black rounded-lg transition-all ${
                                inputMode === 'percentile'
                                  ? 'bg-[#095954] text-white shadow'
                                  : 'text-gray-500 hover:text-[#095954]'
                              }`}
                            >
                              Percentile
                            </button>
                          </div>
                        )}

                        <label className={`block text-xs font-black mb-3 uppercase tracking-widest text-center ${theme.darkText}`}>
                          {admissionMode === '12th'
                            ? 'Enter 12th Board Percentage (%)'
                            : inputMode === 'rank'
                            ? 'Enter All India Rank (AIR)'
                            : inputMode === 'score'
                            ? 'Enter Expected NEET Score (Out of 720)'
                            : 'Enter NEET Percentile (0 - 100)'}
                        </label>

                        <div className="relative">
                          <input
                            type="number"
                            step={admissionMode === '12th' || inputMode === 'percentile' ? '0.01' : '1'}
                            required
                            value={finderForm.inputValue}
                            onChange={(e) => setFinderForm({ ...finderForm, inputValue: e.target.value })}
                            className={`w-full rounded-2xl border-2 bg-white px-5 py-4 text-center text-3xl sm:text-4xl font-black tracking-widest outline-none transition-all shadow-inner ${theme.darkText} ${theme.border} focus:border-emerald-500 focus:ring-4 ${theme.ring}`}
                            placeholder={
                              admissionMode === '12th'
                                ? '88.50'
                                : inputMode === 'rank'
                                ? '15400'
                                : inputMode === 'score'
                                ? '640'
                                : '98.50'
                            }
                          />
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300">
                            {admissionMode === '12th' || inputMode === 'percentile' ? (
                              <Percent size={24} />
                            ) : (
                              <BarChart3 size={24} />
                            )}
                          </div>
                        </div>

                        {liveEstimatedRank !== null && (
                          <div className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-[#095954] bg-white/90 border border-emerald-200 rounded-xl py-2 px-3">
                            <Sparkles size={14} />
                            <span>
                              Estimated AIR: <strong className="font-black">~{liveEstimatedRank.toLocaleString()}</strong> (used for cutoff matching)
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={isPredicting || isFetchingColleges}
                        className={`w-full bg-gradient-to-r ${theme.gradient} disabled:opacity-70 text-white font-black py-4 sm:py-5 rounded-2xl shadow-xl transition-all hover:scale-[1.01] active:scale-95 flex justify-center items-center gap-3 text-base sm:text-lg`}
                      >
                        {isPredicting ? (
                          <>
                            <Loader2 className="animate-spin" size={22} /> Analyzing Live Database...
                          </>
                        ) : (
                          <>
                            <Search size={22} /> Predict My Colleges
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                ) : (
                  <ResultView
                    predictionResult={predictionResult}
                    admissionMode={admissionMode}
                    finderForm={finderForm}
                    setPredictionResult={setPredictionResult}
                    tierFilter={tierFilter}
                    setTierFilter={setTierFilter}
                    resultSearch={resultSearch}
                    setResultSearch={setResultSearch}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    shortlistedIds={shortlistedIds}
                    toggleShortlist={toggleShortlist}
                    onSelectCollege={setSelectedCollege}
                  />
                )}
              </div>

              <section className="py-8 sm:py-10 w-full">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <InfoStrip
                    icon={<BadgeCheck size={22} />}
                    title="MongoDB Cutoff Matching"
                    text="Every closing rank & percentage comes directly from our live college database."
                  />
                  <InfoStrip
                    icon={<Building2 size={22} />}
                    title="All-Category Breakdown"
                    text="Tap any college card to view General, OBC, EWS, SC & ST closing cutoffs."
                  />
                  <InfoStrip
                    icon={<Award size={22} />}
                    title="Counselling Ready"
                    text="Shortlist top options and book a slot with an Edufills expert when ready."
                  />
                </div>
              </section>
            </div>
          </section>
        </div>
      </main>

      {/* COLLEGE DETAIL MODAL */}
      {selectedCollege && (
        <CollegeDetailModal
          college={selectedCollege}
          admissionMode={admissionMode}
          userValue={predictionResult?.userValue}
          isEstimated={predictionResult?.isEstimated}
          isSaved={shortlistedIds.includes(selectedCollege.id)}
          onToggleSave={() => toggleShortlist(selectedCollege.id)}
          onClose={() => setSelectedCollege(null)}
          onBookSlot={() => {
            setSelectedCollege(null);
            navigate('/book-slot');
          }}
        />
      )}

      {/* HOW IT WORKS MODAL */}
      {howItWorksOpen && (
        <HowItWorksModal onClose={() => setHowItWorksOpen(false)} />
      )}
    </div>
  );
}

function ModeButton({ active, onClick, icon, title, subtitle, color }) {
  const activeClass =
    color === 'emerald'
      ? 'bg-white text-[#095954] shadow-sm'
      : 'bg-white text-indigo-700 shadow-sm';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-3 py-3 text-left transition-all flex items-center justify-center sm:justify-start gap-3 ${
        active ? activeClass : 'text-gray-500 hover:text-gray-800'
      }`}
    >
      <span
        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
          active ? (color === 'indigo' ? 'bg-indigo-50' : 'bg-emerald-50') : 'bg-white/70'
        }`}
      >
        {icon}
      </span>
      <span>
        <span className="block text-xs sm:text-sm font-black">{title}</span>
        <span className="block text-[10px] font-bold opacity-70">{subtitle}</span>
      </span>
    </button>
  );
}

function TrustMini({ icon, title, text }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-3.5 sm:p-4 shadow-sm">
      <div className="mb-2.5 h-9 w-9 rounded-xl bg-emerald-50 text-[#095954] flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-xs sm:text-sm font-black text-gray-950 leading-tight">{title}</h3>
      <p className="mt-1 text-[11px] font-semibold text-gray-500">{text}</p>
    </div>
  );
}

function FormSection({ title, icon, children }) {
  return (
    <div className="rounded-[1.35rem] border border-gray-100 bg-gray-50/70 p-4">
      <div className="mb-3 flex items-center gap-2 text-gray-700">
        <span className="h-8 w-8 rounded-xl bg-white border border-gray-100 text-[#095954] flex items-center justify-center">
          {icon}
        </span>
        <h3 className="text-sm font-black">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function InputField({ label, value, onChange, placeholder, icon, type = 'text', maxLength, required }) {
  return (
    <div>
      <label className="block text-[10px] font-black text-gray-500 mb-1.5 uppercase tracking-widest ml-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">{icon}</span>
        <input
          type={type}
          maxLength={maxLength}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-3.5 outline-none font-bold text-gray-800 transition-all bg-white focus:border-[#095954] focus:ring-2 focus:ring-emerald-100"
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}

function SelectField({ label, value, onChange, disabled, loading, children }) {
  return (
    <div>
      <label className="flex items-center justify-between text-[10px] font-black text-gray-500 mb-1.5 uppercase tracking-widest ml-1">
        <span>{label}</span>
        {loading && <Loader2 size={12} className="animate-spin text-[#095954]" />}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={onChange}
          disabled={disabled}
          className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-3.5 pr-9 outline-none bg-white font-bold text-sm cursor-pointer disabled:opacity-50 text-gray-800 transition-all focus:border-[#095954] focus:ring-2 focus:ring-emerald-100"
        >
          {children}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
      </div>
    </div>
  );
}

function ResultView({
  predictionResult,
  admissionMode,
  finderForm,
  setPredictionResult,
  tierFilter,
  setTierFilter,
  resultSearch,
  setResultSearch,
  sortBy,
  setSortBy,
  shortlistedIds,
  toggleShortlist,
  onSelectCollege,
}) {
  const summary = predictionResult.summary || {};
  const dreamCheck = predictionResult.dreamCheck;

  const filteredColleges = useMemo(() => {
    let list = [...(predictionResult.colleges || [])];
    if (tierFilter === 'saved') {
      list = list.filter((c) => shortlistedIds.includes(c.id));
    } else if (tierFilter !== 'all') {
      list = list.filter((c) => c.chanceTier === tierFilter);
    }
    if (resultSearch.trim()) {
      const q = resultSearch.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.name?.toLowerCase().includes(q) ||
          c.state?.toLowerCase().includes(q) ||
          c.course?.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'cutoff') {
      list.sort((a, b) =>
        admissionMode === '12th'
          ? b.currentCutoff - a.currentCutoff
          : a.currentCutoff - b.currentCutoff
      );
    } else {
      list.sort((a, b) => (b.chancePercent || 0) - (a.chancePercent || 0));
    }
    return list;
  }, [predictionResult.colleges, tierFilter, resultSearch, sortBy, shortlistedIds, admissionMode]);

  return (
    <div className="p-4 sm:p-6 lg:p-7">
      {predictionResult.success ? (
        <div>
          {/* HEADER SUMMARY */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${
                  predictionResult.isFallback
                    ? 'bg-amber-100 text-amber-600 border border-amber-200'
                    : 'bg-emerald-100 text-[#095954] border border-emerald-200'
                }`}
              >
                {predictionResult.isFallback ? <AlertTriangle size={28} /> : <Trophy size={28} />}
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-gray-950">{predictionResult.title}</h3>
                <p className="text-xs font-semibold text-gray-500 mt-0.5">
                  {finderForm.category} • {finderForm.course} • {finderForm.state}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start sm:items-end">
              <span
                className={`text-xs font-black uppercase tracking-wider px-3.5 py-2 rounded-xl border ${
                  admissionMode === '12th'
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                    : 'bg-emerald-50 border-emerald-200 text-[#095954]'
                }`}
              >
                {admissionMode === '12th'
                  ? `Percentage: ${predictionResult.userValue}%`
                  : `${predictionResult.isEstimated ? 'Est. ' : ''}AIR: ${predictionResult.userValue.toLocaleString()}`}
              </span>
              {predictionResult.isEstimated && (
                <span className="text-[11px] font-bold text-gray-500 mt-1">
                  From {predictionResult.score} {predictionResult.inputMode === 'percentile' ? '%ile' : 'Marks'}
                </span>
              )}
            </div>
          </div>

          <div
            className={`text-xs sm:text-sm font-bold mb-5 leading-relaxed p-3.5 rounded-2xl border ${
              predictionResult.isFallback
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-emerald-50/70 text-emerald-950 border-emerald-200'
            }`}
          >
            {predictionResult.message}
          </div>

          {/* DREAM COLLEGE EXACT CHECK */}
          {dreamCheck?.found && (
            <div
              className={`mb-5 rounded-2xl p-4 border ${
                dreamCheck.qualified
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">
                    Target College Verdict
                  </p>
                  <h4 className="text-sm sm:text-base font-black text-gray-950">{dreamCheck.name}</h4>
                  <p className="text-xs font-semibold text-gray-600 mt-0.5">
                    {dreamCheck.course} • {dreamCheck.state} • {dreamCheck.category} Cutoff:{' '}
                    <strong className="text-gray-900">
                      {dreamCheck.currentCutoff > 0
                        ? `${dreamCheck.currentCutoff.toLocaleString()}${admissionMode === '12th' ? '%' : ''}`
                        : 'N/A'}
                    </strong>
                  </p>
                </div>
                <span
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                    dreamCheck.qualified
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {dreamCheck.qualified
                    ? 'Qualified ✓'
                    : dreamCheck.gap !== null
                    ? `Short by ${dreamCheck.gap.toLocaleString()}${admissionMode === '12th' ? '%' : ' ranks'}`
                    : 'No Cutoff Data'}
                </span>
              </div>
            </div>
          )}

          {/* KPI STRIP */}
          <div className="grid grid-cols-4 gap-2 mb-5">
            <KpiTile label="DB Matches" value={summary.totalMatched ?? predictionResult.colleges.length} tone="slate" />
            <KpiTile label="High Chance" value={summary.highCount ?? 0} tone="emerald" />
            <KpiTile label="Good Match" value={summary.goodCount ?? 0} tone="blue" />
            <KpiTile label="Borderline" value={summary.borderlineCount ?? 0} tone="amber" />
          </div>

          {/* SEARCH + FILTER + SORT */}
          <div className="bg-gray-50 rounded-2xl p-3.5 sm:p-4 mb-5 border border-gray-200 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={resultSearch}
                  onChange={(e) => setResultSearch(e.target.value)}
                  placeholder="Filter by college name, state, or course..."
                  className="w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm font-semibold text-gray-800 outline-none focus:border-[#095954]"
                />
              </div>
              <button
                type="button"
                onClick={() => setSortBy((s) => (s === 'best_fit' ? 'cutoff' : 'best_fit'))}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-black text-gray-700 hover:bg-gray-100 shrink-0"
              >
                <ArrowUpDown size={14} />
                Sort: {sortBy === 'best_fit' ? 'Best Chance' : 'Cutoff'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: `All (${predictionResult.colleges.length})` },
                { key: 'high', label: `High (${summary.highCount ?? 0})` },
                { key: 'good', label: `Good (${summary.goodCount ?? 0})` },
                { key: 'borderline', label: `Borderline (${summary.borderlineCount ?? 0})` },
                { key: 'saved', label: `Shortlisted (${shortlistedIds.length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTierFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${
                    tierFilter === tab.key
                      ? 'bg-[#095954] text-white shadow-sm'
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 max-h-[560px] overflow-y-auto pr-1 pt-1">
              {filteredColleges.length > 0 ? (
                filteredColleges.map((col) => (
                  <CollegeCard
                    key={col.id}
                    col={col}
                    admissionMode={admissionMode}
                    isSaved={shortlistedIds.includes(col.id)}
                    onToggleSave={() => toggleShortlist(col.id)}
                    onOpenDetail={() => onSelectCollege(col)}
                  />
                ))
              ) : (
                <div className="py-10 text-center bg-white rounded-xl border border-gray-200">
                  <p className="text-sm font-black text-gray-700">No colleges match this filter.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setTierFilter('all');
                      setResultSearch('');
                    }}
                    className="mt-2 text-xs font-black text-[#095954] underline"
                  >
                    Reset result filters
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <NoOptionsView
          predictionResult={predictionResult}
          finderForm={finderForm}
          admissionMode={admissionMode}
        />
      )}

      <div className="bg-gray-50 text-gray-500 p-3.5 rounded-xl mb-5 flex items-center justify-center gap-2.5 border border-gray-200">
        <Info size={15} className="text-[#095954] shrink-0" />
        <p className="text-[11px] font-bold">
          Tap any college card to compare General, OBC, EWS, SC & ST closing cutoffs from MongoDB.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setPredictionResult(null)}
        className="w-full bg-gray-950 hover:bg-black text-white font-black py-4 rounded-2xl transition-all active:scale-95 text-base shadow-xl flex items-center justify-center gap-3"
      >
        <RefreshCw size={18} /> {predictionResult?.success ? 'Predict Again / Edit Filters' : 'Modify Search Filters'}
      </button>
    </div>
  );
}

function KpiTile({ label, value, tone }) {
  const styles = {
    slate: 'bg-gray-50 border-gray-200 text-gray-900',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    blue: 'bg-blue-50 border-blue-200 text-blue-800',
    amber: 'bg-amber-50 border-amber-200 text-amber-800',
  }[tone];

  return (
    <div className={`rounded-xl border p-2.5 text-center ${styles}`}>
      <p className="text-lg sm:text-xl font-black leading-none">{value}</p>
      <p className="text-[10px] font-bold opacity-80 mt-1 truncate">{label}</p>
    </div>
  );
}

function CollegeCard({ col, admissionMode, isSaved, onToggleSave, onOpenDetail }) {
  const tier = col.chanceTier || (col.probability?.includes('Safe') ? 'high' : 'borderline');
  const style = TIER_STYLES[tier] || TIER_STYLES.good;
  const pct = col.chancePercent || (tier === 'high' ? 92 : tier === 'good' ? 78 : 60);
  const marginText =
    admissionMode === '12th'
      ? `+${col.rankMargin ?? 0}% above cutoff`
      : `${(col.rankMargin ?? 0).toLocaleString()} ranks safer`;

  return (
    <div
      onClick={onOpenDetail}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpenDetail()}
      className="bg-white border border-gray-200 hover:border-[#095954] rounded-2xl p-4 text-left shadow-sm hover:shadow-md transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${style.badge}`}>
              {col.probability} ({pct}%)
            </span>
            {col.instituteType && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200">
                {col.instituteType}
              </span>
            )}
          </div>
          <h4 className="font-black text-base sm:text-lg text-gray-950 leading-snug group-hover:text-[#095954] transition-colors">
            {col.name}
          </h4>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave();
          }}
          className={`p-2 rounded-xl border transition shrink-0 ${
            isSaved
              ? 'bg-emerald-50 border-emerald-300 text-[#095954]'
              : 'bg-gray-50 border-gray-200 text-gray-400 hover:text-gray-700'
          }`}
          aria-label="Shortlist college"
        >
          <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3 text-xs font-bold text-gray-600">
        <span className="inline-flex items-center gap-1 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100">
          <MapPin size={12} className="text-gray-400" /> {col.state}
        </span>
        <span className="inline-flex items-center gap-1 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100">
          <GraduationCap size={12} className="text-gray-400" /> {col.course}
        </span>
        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] ${style.soft} ${style.text}`}>
          {marginText}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 bg-gray-50 rounded-xl p-3 border border-gray-100">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 mb-1">
            <span>Admission Probability</span>
            <span className={`font-black ${style.text}`}>{pct}%</span>
          </div>
          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="text-right shrink-0 pl-3 border-l border-gray-200">
          <p className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
            {col.category} Cutoff
          </p>
          <p className="text-lg sm:text-xl font-black text-gray-950">
            {col.currentCutoff > 0
              ? `${col.currentCutoff.toLocaleString()}${admissionMode === '12th' ? '%' : ''}`
              : 'N/A'}
          </p>
        </div>
      </div>
    </div>
  );
}

function CollegeDetailModal({
  college,
  admissionMode,
  userValue,
  isEstimated,
  isSaved,
  onToggleSave,
  onClose,
  onBookSlot,
}) {
  const cutoffs = college.cutoffs || {};
  const cats = ['General', 'OBC', 'EWS', 'SC', 'ST'];
  const tier = college.chanceTier || 'good';
  const style = TIER_STYLES[tier] || TIER_STYLES.good;

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl border border-gray-100 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="p-5 border-b border-gray-100 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-md border ${style.badge}`}>
                {college.probability} • {college.chancePercent || 75}%
              </span>
              {college.instituteType && (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-md bg-gray-100 text-gray-700">
                  {college.instituteType}
                </span>
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-black text-gray-950 leading-snug">{college.name}</h3>
            <p className="text-xs font-bold text-gray-500 mt-1">
              {college.course} • {college.state} • {college.exam || admissionMode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-3.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                Your {admissionMode === '12th' ? 'Score' : isEstimated ? 'Est. AIR' : 'AIR'}
              </p>
              <p className="text-xl font-black text-gray-950 mt-1">
                {userValue ? `${Number(userValue).toLocaleString()}${admissionMode === '12th' ? '%' : ''}` : '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#095954]">
                {college.category} Closing Cutoff
              </p>
              <p className="text-xl font-black text-[#095954] mt-1">
                {college.currentCutoff > 0
                  ? `${college.currentCutoff.toLocaleString()}${admissionMode === '12th' ? '%' : ''}`
                  : 'N/A'}
              </p>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2.5">
              All-Category Closing Cutoffs (Database)
            </h4>
            <div className="grid grid-cols-5 gap-2">
              {cats.map((c) => {
                const val = Number(cutoffs[c] || 0);
                const isActive = college.category === c;
                return (
                  <div
                    key={c}
                    className={`rounded-xl p-2.5 text-center border ${
                      isActive
                        ? 'bg-[#095954] border-[#095954] text-white'
                        : 'bg-gray-50 border-gray-200 text-gray-800'
                    }`}
                  >
                    <p className={`text-[10px] font-black ${isActive ? 'text-emerald-100' : 'text-gray-400'}`}>
                      {c}
                    </p>
                    <p className="text-xs sm:text-sm font-black mt-1">
                      {val > 0 ? `${val.toLocaleString()}${admissionMode === '12th' ? '%' : ''}` : '—'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-blue-50/70 border border-blue-100 p-3.5 text-xs font-semibold text-blue-900 leading-relaxed">
            Cutoffs are fetched directly from Edufills MongoDB college records based on previous counselling data. Final seat allotment depends on current year counselling rounds and choice filling.
          </div>
        </div>

        <div className="p-4 border-t border-gray-100 flex gap-2.5 bg-gray-50">
          <button
            type="button"
            onClick={onToggleSave}
            className="px-4 py-3 rounded-xl border border-gray-200 bg-white text-xs font-black text-gray-800 flex items-center gap-1.5 hover:bg-gray-100"
          >
            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? 'Shortlisted' : 'Shortlist'}
          </button>
          <button
            type="button"
            onClick={onBookSlot}
            className="flex-1 py-3 rounded-xl bg-[#095954] hover:bg-[#074743] text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md"
          >
            Book Counselling / Form Slot <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

function HowItWorksModal({ onClose }) {
  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-lg font-black text-gray-950">How College Predictor Works</h3>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-3.5 text-xs sm:text-sm text-gray-600 font-semibold">
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-100">
            <p className="font-black text-[#095954] mb-1">1. Live MongoDB Cutoff Comparison</p>
            <p>Your rank (or 12th %) is compared directly against verified category-wise closing cutoffs stored in our database.</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-100">
            <p className="font-black text-blue-900 mb-1">2. Smart Chance Tiers</p>
            <p>
              <strong>High Chance:</strong> Rank is 28%+ better than closing cutoff.{' '}
              <strong>Good Chance:</strong> 10–28% margin.{' '}
              <strong>Borderline:</strong> Within 10% of closing cutoff.
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-100">
            <p className="font-black text-amber-900 mb-1">3. Marks & Percentile Estimation</p>
            <p>If you enter NEET marks or percentile, we estimate your All India Rank first and clearly display the estimated AIR before matching.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 rounded-xl bg-gray-950 text-white font-black text-sm mt-2"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}

function NoOptionsView({ predictionResult, finderForm, admissionMode }) {
  const dreamCheck = predictionResult.dreamCheck;
  return (
    <div className="text-center pb-2">
      <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-red-100 shadow-sm">
        <AlertCircle size={34} />
      </div>
      <h3 className="text-2xl font-black text-gray-950 mb-3">No Direct Match Found</h3>

      <div className="bg-white rounded-2xl p-5 border border-gray-200 text-left mb-5 shadow-sm">
        <p className="text-gray-600 text-sm font-medium leading-relaxed mb-4">
          <span className="font-black text-gray-900 text-base block mb-1">
            Hi {finderForm.name.split(' ')[0] || 'Student'},
          </span>
          Based on our live MongoDB cutoffs for <b>{finderForm.category}</b> at{' '}
          <b>
            {admissionMode === '12th'
              ? `${predictionResult.userValue}%`
              : predictionResult.isEstimated
              ? `Estimated AIR ${predictionResult.userValue.toLocaleString()}`
              : `AIR ${predictionResult.userValue.toLocaleString()}`}
          </b>
          , no colleges matched your selected filters.
        </p>

        {dreamCheck?.found && (
          <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs font-bold text-amber-900">
            {dreamCheck.name} ({dreamCheck.category}) closing cutoff is{' '}
            {dreamCheck.currentCutoff > 0
              ? `${dreamCheck.currentCutoff.toLocaleString()}${admissionMode === '12th' ? '%' : ''}`
              : 'N/A'}
            .
          </div>
        )}

        <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
          <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">
            Try These Next Steps
          </h4>
          <ul className="space-y-2 text-xs sm:text-sm text-gray-700 font-bold">
            <li>• Switch Course Preference to <b>All</b> or explore BDS / B.Sc. Nursing.</li>
            <li>• Change State Priority to <b>All India (Any State)</b> for wider options.</li>
            <li>• Book a counselling slot for personalized state & deemed college guidance.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function InfoStrip({ icon, title, text }) {
  return (
    <div className="rounded-[1.5rem] border border-gray-100 bg-white p-5 shadow-sm flex items-start gap-4">
      <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-[#095954] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-black text-gray-950 mb-1">{title}</h3>
        <p className="text-xs font-semibold text-gray-500 leading-relaxed">{text}</p>
      </div>
    </div>
  );
}
