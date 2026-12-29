import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit2,
  FileText,
  Filter,
  Globe,
  Loader2,
  LockKeyhole,
  LogOut,
  Plus,
  RefreshCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';
import AutoNotificationCard from '../components/admin/AutoNotificationCard';
import {
  DISPLAY_STATUSES,
  EXAM_CATEGORIES,
  extractHttpsHost,
  extractShortFeeRange,
  getDisplayStatus,
  getPrimaryCategory,
  getStatusBadgeMeta,
  parseKVField,
  parseListField,
  slugify,
} from '../utils/examFormatters';
import { buildExamAutoSeo, evaluateExamSeoAudit } from '../utils/examSeoHelpers';

const API_BASE = getApiBaseUrl();
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');
const ADMIN_EMAILS = ['admin@edufill.com', 'officialankush84ya@gmail.com', 'ankushchaurasiya8@gmail.com'];
const MAX_IMPORT_FILE_SIZE = 300 * 1024;

const EXTRA_WEBSITE_TAGS = [
  'Government',
  'Banking',
  'Railway',
  'SSC',
  'Teaching',
  'Defence',
  'IT',
  'Private Jobs',
  'Entrance Exam',
  'Medical',
];

const DOCUMENT_PRESETS = [
  '10th Marksheet',
  '12th Marksheet',
  'Passport Photo & Signature',
  'Aadhaar Card / Valid ID',
  'Category / Caste Certificate',
  'EWS / Income Certificate',
  'PwD Certificate',
  'Domicile Certificate',
  'Graduation Marksheet',
];

const EXAM_IMPORT_TEMPLATE = {
  title: 'NEET UG 2027 Medical Entrance Exam',
  conductingBody: 'NTA',
  category: 'Entrance',
  displayStatus: 'Open',
  description: 'National Eligibility cum Entrance Test (NEET UG) for MBBS, BDS, and AYUSH admissions.',
  notificationNumber: 'NTA/NEET/2027/01',
  notificationDate: '2027-02-01',
  applicationStartDate: '2027-02-05',
  lastDate: '2027-03-07',
  feeLastDate: '2027-03-07',
  correctionWindow: '10 Mar – 12 Mar 2027',
  admitCardDate: '25 Apr 2027',
  examDate: '02 May 2027',
  importantDates: [{ label: 'Result Declaration', date: '14 Jun 2027' }],
  qualification: 'Class 12th Passed / Appearing with Physics, Chemistry, Biology/Biotechnology & English',
  minMarksOrStream: '50% aggregate in PCB (40% for SC/ST/OBC)',
  ageLimit: 'Minimum 17 years as on 31 Dec 2027 (No upper age limit)',
  ageRelaxation: 'Category relaxation applicable as per NMC / NTA norms',
  feeBreakdown: [
    { label: 'General', amount: '₹1,700' },
    { label: 'General-EWS / OBC-NCL', amount: '₹1,600' },
    { label: 'SC / ST / PwBD / Third Gender', amount: '₹1,000' },
  ],
  paymentMode: 'UPI, Debit/Credit Card, Net Banking',
  vacancy: '1,08,000+ MBBS & BDS Seats',
  selectionProcess: ['Online Application & Document Upload', 'Offline Pen-Paper OMR Exam', 'All India Rank & Counselling'],
  examPattern: ['Total Questions: 180 Compulsory MCQs', 'Duration: 3 Hours', 'Marking: +4 Correct, -1 Negative'],
  syllabusHighlights: ['NCERT Class 11 & 12 Physics', 'Chemistry (Organic, Inorganic, Physical)', 'Biology (Botany & Zoology)'],
  documentsRequired: ['10th Marksheet', '12th Marksheet', 'Passport Photo & Signature', 'Aadhaar Card / Valid ID'],
  keyInstructions: ['Verify Aadhaar & photo background guidelines before final submit.'],
  officialUrl: 'https://exams.nta.ac.in/NEET',
  isFeatured: true,
  isPublished: true,
};

const initForm = {
  title: '',
  slug: '',
  conductingBody: '',
  primaryCategory: 'Entrance',
  extraTags: [],
  displayStatus: 'Open',
  description: '',
  notificationNumber: '',
  notificationDate: '',
  applicationStartDate: '',
  lastDate: '',
  feeLastDate: '',
  correctionWindow: '',
  admitCardDate: '',
  examDate: '',
  qualification: '',
  minMarksOrStream: '',
  ageLimit: '',
  ageRelaxation: '',
  fees: '',
  paymentMode: 'UPI, Debit/Credit Card, Net Banking',
  vacancy: '',
  officialUrl: '',
  notificationLink: '',
  syllabusLink: '',
  seoTitle: '',
  metaDescription: '',
  keywords: '',
  ogImage: '',
  canonicalUrl: '',
  robots: 'index, follow',
  isFeatured: false,
  isPublished: false,
};

const createDefaultBuilders = () => ({
  importantDates: [],
  feeBreakdown: [
    { label: 'General / EWS', amount: '' },
    { label: 'OBC', amount: '' },
    { label: 'SC / ST / PwD', amount: '' },
  ],
  selectionProcess: ['Written Exam / CBT', 'Document Verification'],
  examPattern: [''],
  syllabusHighlights: [''],
  documentsRequired: ['10th Marksheet', 'Passport Photo & Signature', 'Aadhaar Card / Valid ID'],
  keyInstructions: ['Read the official notification carefully and preview your form before final submission.'],
});

const sanitizeText = (value, maxLength = 1000) =>
  String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);

const toDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) ? date.toISOString().split('T')[0] : '';
};

function validateHttpsUrl(rawUrl = '', required = false) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return required ? 'Official https:// URL is required.' : '';
  if (/^\s*javascript:/i.test(clean)) return 'javascript: URLs are not allowed.';
  if (/^\s*http:\/\//i.test(clean)) return 'Only https:// URLs are allowed.';
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return 'URL must start with https://';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return 'Enter a valid official domain.';
    return '';
  } catch {
    return 'Malformed URL. Must be a valid https:// link.';
  }
}

const parseCategories = (value) => {
  const list = Array.isArray(value)
    ? value
    : String(value || '')
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);
  const primary =
    list.find((c) => EXAM_CATEGORIES.includes(c)) ||
    (list.some((c) => /entrance|medical|jee|neet/i.test(c))
      ? 'Entrance'
      : list.some((c) => /board/i.test(c))
        ? 'Board'
        : list.some((c) => /univ/i.test(c))
          ? 'University'
          : list.some((c) => /state/i.test(c))
            ? 'State'
            : 'Sarkari');
  const extras = list.filter((c) => EXTRA_WEBSITE_TAGS.includes(c));
  return { primary, extras };
};

const stripJsonFences = (rawText = '') => {
  const trimmed = String(rawText || '').replace(/^\uFEFF/, '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
};

const parseExamJsonText = (rawText) => {
  const clean = stripJsonFences(rawText);
  if (!clean) {
    throw new Error('Paste JSON content first.');
  }
  if (clean.length > MAX_IMPORT_FILE_SIZE) {
    throw new Error('JSON size must be under 300KB.');
  }
  let parsed;
  try {
    parsed = JSON.parse(clean);
  } catch (err) {
    throw new Error(`Invalid JSON format: ${err.message}`);
  }
  if (Array.isArray(parsed)) {
    parsed = parsed[0];
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON must be an exam object { "title": "...", ... }.');
  }
  return parsed;
};

const readJsonFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Select a JSON file.'));
    if (file.size > MAX_IMPORT_FILE_SIZE) return reject(new Error('File size must be under 300KB.'));
    if (!file.name.toLowerCase().endsWith('.json')) return reject(new Error('Only .json files allowed.'));
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(parseExamJsonText(String(reader.result || '{}')));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsText(file);
  });

// Firebase Admin auth helper (static bearer tokens removed)

function autoSEO(form, builders = null) {
  return buildExamAutoSeo(form, builders, SITE_URL);
}

function Field({ label, name, value, onChange, type = 'text', textarea = false, required = false, placeholder = '', highlight = false }) {
  return (
    <div>
      <label className={`mb-1.5 block text-[11px] font-black uppercase tracking-widest ${highlight ? 'text-red-600' : 'text-gray-500'}`}>
        {label}
      </label>
      {textarea ? (
        <textarea
          rows="3"
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-bold outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
        />
      ) : (
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          className={`w-full rounded-xl border px-4 py-2.5 text-sm font-bold outline-none focus:bg-white focus:ring-4 ${
            highlight
              ? 'border-red-200 bg-red-50/40 focus:border-red-500 focus:ring-red-500/10'
              : 'border-gray-200 bg-gray-50 focus:border-emerald-500 focus:ring-emerald-500/10'
          }`}
        />
      )}
    </div>
  );
}

function Card({ title, sub, badge, children }) {
  return (
    <section className="rounded-[1.35rem] border border-gray-200 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base sm:text-lg font-black text-gray-900">{title}</h3>
        {badge && (
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase tracking-wider">
            {badge}
          </span>
        )}
      </div>
      {sub && <p className="mt-1 text-xs font-semibold text-gray-500">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function KeyValBuilder({ rows, onChange, labelKey, valueKey, labelPH, valuePH, addLabel }) {
  const update = (idx, key, val) =>
    onChange(rows.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  const remove = (idx) => onChange(rows.filter((_, i) => i !== idx));
  const add = () => onChange([...rows, { [labelKey]: '', [valueKey]: '' }]);

  return (
    <div className="space-y-2.5">
      {rows.map((row, idx) => (
        <div key={idx} className="grid grid-cols-1 gap-2 rounded-2xl border border-gray-100 bg-gray-50 p-2.5 md:grid-cols-12">
          <input
            value={row[labelKey] || ''}
            onChange={(e) => update(idx, labelKey, e.target.value)}
            placeholder={labelPH}
            className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-bold outline-none md:col-span-5"
          />
          <input
            value={row[valueKey] || ''}
            onChange={(e) => update(idx, valueKey, e.target.value)}
            placeholder={valuePH}
            className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-bold outline-none md:col-span-6"
          />
          <button
            type="button"
            onClick={() => remove(idx)}
            className="rounded-xl border border-red-100 bg-white p-2 text-red-500 flex items-center justify-center md:col-span-1 hover:bg-red-50"
            aria-label="Remove row"
          >
            <X size={15} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-1.5 rounded-xl bg-gray-950 px-4 py-2 text-xs font-black text-white hover:bg-emerald-600 transition"
      >
        <Plus size={14} /> {addLabel}
      </button>
    </div>
  );
}

function ListBuilder({ items, onChange, placeholder, addLabel, numbered = false }) {
  const update = (idx, val) => onChange(items.map((item, i) => (i === idx ? val : item)));
  const remove = (idx) => {
    const next = items.filter((_, i) => i !== idx);
    onChange(next.length ? next : ['']);
  };
  const handlePaste = (idx, e) => {
    const text = e.clipboardData?.getData('text') || '';
    if (text.includes('\n')) {
      e.preventDefault();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.replace(/^[-•*\d.)]+\s*/, '').trim())
        .filter(Boolean);
      if (lines.length > 0) {
        const before = items.slice(0, idx);
        const after = items.slice(idx + 1);
        onChange([...before, ...lines, ...after]);
      }
    }
  };

  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => (
        <div key={idx} className="flex items-center gap-2 rounded-2xl border border-gray-100 bg-gray-50 p-2.5">
          {numbered && (
            <span className="h-7 w-7 rounded-full bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0">
              {idx + 1}
            </span>
          )}
          <input
            value={item}
            onChange={(e) => update(idx, e.target.value)}
            onPaste={(e) => handlePaste(idx, e)}
            placeholder={placeholder}
            className="flex-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => remove(idx)}
            className="rounded-xl border border-red-100 bg-white p-2 text-red-500 hover:bg-red-50 shrink-0"
            aria-label="Remove item"
          >
            <X size={15} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, ''])}
        className="inline-flex items-center gap-1.5 rounded-xl bg-gray-950 px-4 py-2 text-xs font-black text-white hover:bg-emerald-600 transition"
      >
        <Plus size={14} /> {addLabel}
      </button>
    </div>
  );
}

function AdminLoginScreen({ email, setEmail, password, setPassword, loading, error, onSubmit }) {
  return (
    <div className="min-h-screen bg-[#071426] flex items-center justify-center px-4 font-sans">
      <div className="w-full max-w-md rounded-[2rem] bg-white p-7 shadow-2xl border border-white/10">
        <div className="mx-auto mb-5 h-16 w-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
          <LockKeyhole size={34} />
        </div>
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-gray-950">Edufills Exam Admin</h1>
          <p className="mt-2 text-sm font-semibold text-gray-500">
            Sign in with your verified Firebase Admin account to manage exams.
          </p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
            autoComplete="email"
            placeholder="Admin Email (e.g. admin@edufill.com)"
            className="w-full rounded-xl border border-gray-200 px-4 py-3.5 text-sm font-bold outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="Enter admin password"
            className="w-full rounded-xl border border-gray-200 px-4 py-3.5 text-sm font-bold outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            required
          />
          {error && (
            <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600 flex items-start gap-2">
              <ShieldAlert size={16} className="shrink-0 mt-0.5" />
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-black py-3.5 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <LockKeyhole size={18} />}
            {loading ? 'Checking...' : 'Unlock Admin Panel'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AddExamAlert() {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoginLoading, setAdminLoginLoading] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState('');

  const [tab, setTab] = useState('table');
  const [form, setForm] = useState(initForm);
  const [builders, setBuilders] = useState(createDefaultBuilders);
  const [customDocInput, setCustomDocInput] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visibilityFilter, setVisibilityFilter] = useState('All');
  const [inlineBusyId, setInlineBusyId] = useState(null);

  const [editId, setEditId] = useState(null);
  const [editBaseline, setEditBaseline] = useState(null);
  const [sendAutoNotification, setSendAutoNotification] = useState(false);
  const [autoSuggested, setAutoSuggested] = useState(false);
  const [manualNotifChoice, setManualNotifChoice] = useState(null);

  const [importing, setImporting] = useState(false);
  const [autoPublishImport, setAutoPublishImport] = useState(false);
  const [showJsonEditor, setShowJsonEditor] = useState(false);
  const [jsonEditorText, setJsonEditorText] = useState('');

  const jsonPreviewValidation = useMemo(() => {
    const clean = stripJsonFences(jsonEditorText);
    if (!clean) return { state: 'empty', message: 'Paste JSON below or load the sample template.' };
    try {
      const obj = parseExamJsonText(clean);
      const data = obj.form || obj.exam || obj;
      const detectedTitle = sanitizeText(data.title || data.examName || '', 80);
      return {
        state: 'valid',
        message: detectedTitle
          ? `Valid JSON ready • Title: "${detectedTitle}"`
          : 'Valid JSON object ready to fill form fields.',
      };
    } catch (err) {
      return { state: 'error', message: err.message || 'Invalid JSON syntax.' };
    }
  }, [jsonEditorText]);

  useEffect(() => {
    try {
      sessionStorage.removeItem('edufill_exam_admin_token');
    } catch {}
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user || null);
      if (!user) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }
      let ok = false;
      try {
        const email = String(user.email || '').trim().toLowerCase();
        if (email && user.emailVerified && ADMIN_EMAILS.includes(email)) ok = true;
        if (!ok) {
          const res = await user.getIdTokenResult().catch(() => null);
          if (res?.claims?.admin === true || res?.claims?.role === 'admin') ok = true;
        }
      } catch {
        ok = false;
      }
      setIsFirebaseAdmin(ok);
      if (!ok) {
        setAdminLoginError('Signed-in account does not have verified Admin privileges.');
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const hasAuth = Boolean(firebaseUser && isFirebaseAdmin);

  const getAuthConfig = async () => {
    if (auth.currentUser && isFirebaseAdmin) {
      const idToken = await auth.currentUser.getIdToken();
      return { headers: { Authorization: `Bearer ${idToken}` } };
    }
    throw new Error('Admin session expired. Please login again.');
  };

  useEffect(() => {
    if (!form.isPublished) {
      setSendAutoNotification(false);
      setAutoSuggested(false);
      return;
    }
    if (manualNotifChoice !== null) return;

    const wasPublished = Boolean(editId && editBaseline?.isPublished);
    if (!wasPublished) {
      setSendAutoNotification(true);
      setAutoSuggested(false);
      return;
    }

    const majorChanged =
      form.displayStatus !== editBaseline?.displayStatus ||
      form.lastDate !== editBaseline?.lastDate ||
      form.examDate !== editBaseline?.examDate ||
      form.admitCardDate !== editBaseline?.admitCardDate;

    if (majorChanged) {
      setSendAutoNotification(true);
      setAutoSuggested(true);
    } else {
      setSendAutoNotification(false);
      setAutoSuggested(false);
    }
  }, [
    form.isPublished,
    form.displayStatus,
    form.lastDate,
    form.examDate,
    form.admitCardDate,
    editId,
    editBaseline,
    manualNotifChoice,
  ]);

  const officialDomainPreview = useMemo(
    () => extractHttpsHost(form.officialUrl) || 'Auto-extracted from Official Portal URL',
    [form.officialUrl]
  );

  const handleAdminLogout = async () => {
    setAdminPassword('');
    setAdminLoginError('');
    setExams([]);
    cancel();
    setTab('table');
    if (auth.currentUser) await signOut(auth).catch(() => {});
  };

  const fetchExams = async () => {
    if (!hasAuth) return;
    setFetching(true);
    try {
      const config = await getAuthConfig();
      const response = await axios.get(`${API_BASE}/api/exams/admin`, config);
      setExams(response.data?.items || response.data?.exams || response.data?.data || []);
    } catch (error) {
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        setAdminLoginError('Admin privileges required. Please sign in with a verified Admin account.');
        return;
      }
      setMessage({ text: formatApiError(error, 'Unable to fetch exam records.', API_BASE), type: 'error' });
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (hasAuth) fetchExams();
  }, [hasAuth, firebaseUser?.uid]);

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    const email = adminEmail.trim();
    const password = adminPassword;
    if (!email || !password) return setAdminLoginError('Admin email and password are required.');

    setAdminLoginLoading(true);
    setAdminLoginError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setAdminPassword('');
    } catch (error) {
      setAdminLoginError(formatApiError(error, 'Invalid Firebase Admin credentials.', API_BASE));
    } finally {
      setAdminLoginLoading(false);
    }
  };

  const onChange = (event) => {
    const { name, value } = event.target;
    if (name === 'slug') setSlugEditedManually(true);
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'title' && !slugEditedManually) next.slug = slugify(value);
      return next;
    });
  };

  const toggleExtraTag = (tag) =>
    setForm((prev) => ({
      ...prev,
      extraTags: prev.extraTags.includes(tag)
        ? prev.extraTags.filter((t) => t !== tag)
        : [...prev.extraTags, tag],
    }));

  const toggleDocPreset = (docName) =>
    setBuilders((prev) => ({
      ...prev,
      documentsRequired: prev.documentsRequired.includes(docName)
        ? prev.documentsRequired.filter((d) => d !== docName)
        : [...prev.documentsRequired, docName],
    }));

  const addCustomDocument = () => {
    const clean = customDocInput.trim();
    if (!clean) return;
    if (!builders.documentsRequired.includes(clean)) {
      setBuilders((prev) => ({ ...prev, documentsRequired: [...prev.documentsRequired, clean] }));
    }
    setCustomDocInput('');
  };

  const generateSEO = () => setForm((prev) => ({ ...prev, ...autoSEO(prev, builders) }));

  const buildPayloadFromState = (sourceForm, sourceBuilders, publishOverride = null, notifyOverride = null) => {
    const seo = autoSEO(sourceForm, sourceBuilders);
    const effectivePublished =
      typeof publishOverride === 'boolean' ? publishOverride : Boolean(sourceForm.isPublished);
    const wasPublishedBefore = Boolean(editId && editBaseline?.isPublished);
    const effectiveNotify = !effectivePublished
      ? false
      : typeof notifyOverride === 'boolean'
        ? notifyOverride
        : manualNotifChoice !== null
          ? manualNotifChoice
          : !wasPublishedBefore
            ? true
            : sendAutoNotification;

    const feeBreakdown = sourceBuilders.feeBreakdown
      .map((f) => ({ label: sanitizeText(f.label, 120), amount: sanitizeText(f.amount, 120) }))
      .filter((f) => f.label && f.amount);
    const importantDates = sourceBuilders.importantDates
      .map((d) => ({ label: sanitizeText(d.label, 120), date: sanitizeText(d.date, 120) }))
      .filter((d) => d.label && d.date);

    const feesSummary =
      sanitizeText(sourceForm.fees, 400) ||
      feeBreakdown.map((f) => `${f.label}: ${f.amount}`).join(' | ');

    const selectionProcess = sourceBuilders.selectionProcess.map((s) => sanitizeText(s, 400)).filter(Boolean);
    const examPattern = sourceBuilders.examPattern.map((s) => sanitizeText(s, 400)).filter(Boolean);
    const syllabusHighlights = sourceBuilders.syllabusHighlights.map((s) => sanitizeText(s, 400)).filter(Boolean);
    const documentsRequired = sourceBuilders.documentsRequired.map((s) => sanitizeText(s, 200)).filter(Boolean);
    const keyInstructions = sourceBuilders.keyInstructions.map((s) => sanitizeText(s, 400)).filter(Boolean);

    const cleanBody = sanitizeText(sourceForm.conductingBody, 160);
    const cleanUrl = sanitizeText(sourceForm.officialUrl, 1200);
    const cleanDesc = sanitizeText(sourceForm.description, 4000);
    const cleanQual = sanitizeText(sourceForm.qualification, 2000);
    const cleanVacancy = sanitizeText(sourceForm.vacancy, 500);
    const categoryList = [sourceForm.primaryCategory, ...sourceForm.extraTags].filter(Boolean);

    return {
      title: sanitizeText(sourceForm.title, 220),
      slug: slugify(sourceForm.slug || sourceForm.title),
      conductingBody: cleanBody,
      board: cleanBody,
      department: cleanBody,
      category: Array.from(new Set(categoryList)).join(', '),
      displayStatus: sourceForm.displayStatus || 'Open',
      stageStatus: sourceForm.displayStatus || 'Open',
      status: sourceForm.displayStatus === 'Closed' ? 'Expired' : 'Active',
      description: cleanDesc,
      shortDescription: cleanDesc,
      shortInfo: cleanDesc,
      notificationNumber: sanitizeText(sourceForm.notificationNumber, 120),
      notificationDate: sourceForm.notificationDate || '',
      postDate: sourceForm.notificationDate || null,
      applicationStartDate: sourceForm.applicationStartDate || '',
      startDate: sourceForm.applicationStartDate || null,
      lastDate: sourceForm.lastDate || null,
      feeLastDate: sourceForm.feeLastDate || '',
      payFeeLastDate: sourceForm.feeLastDate || null,
      correctionWindow: sanitizeText(sourceForm.correctionWindow, 200),
      admitCardDate: sanitizeText(sourceForm.admitCardDate, 160),
      examDate: sanitizeText(sourceForm.examDate, 160),
      importantDates,
      qualification: cleanQual,
      eligibility: cleanQual,
      minMarksOrStream: sanitizeText(sourceForm.minMarksOrStream, 500),
      ageLimit: sanitizeText(sourceForm.ageLimit, 500),
      ageRelaxation: sanitizeText(sourceForm.ageRelaxation, 1000),
      fees: feesSummary,
      applicationFee: feesSummary,
      feeBreakdown,
      paymentMode: sanitizeText(sourceForm.paymentMode, 500),
      vacancy: cleanVacancy,
      totalVacancies: cleanVacancy,
      seats: cleanVacancy,
      selectionProcess,
      examPattern,
      syllabusHighlights,
      documentsRequired,
      keyInstructions,
      importantInstructions: keyInstructions.join(' | '),
      officialUrl: cleanUrl,
      officialLink: cleanUrl,
      applyOnlineLink: cleanUrl,
      notificationLink: sanitizeText(sourceForm.notificationLink, 1200),
      syllabusLink: sanitizeText(sourceForm.syllabusLink, 1200),
      officialWebsite: extractHttpsHost(cleanUrl) ? `https://${extractHttpsHost(cleanUrl)}` : '',
      officialSourceDomain: extractHttpsHost(cleanUrl),
      seoTitle: sourceForm.seoTitle || seo.seoTitle,
      metaDescription: sourceForm.metaDescription || seo.metaDescription,
      keywords: sourceForm.keywords || seo.keywords,
      ogImage: sanitizeText(sourceForm.ogImage, 1200),
      canonicalUrl: sourceForm.canonicalUrl || seo.canonicalUrl,
      robots: sourceForm.robots === 'noindex, nofollow' ? 'noindex, nofollow' : 'index, follow',
      isFeatured: Boolean(sourceForm.isFeatured),
      isPublished: effectivePublished,
      sendAutoNotification: effectiveNotify,
    };
  };

  const validate = (payload) => {
    if (!hasAuth) return 'Admin session expired. Please login again.';
    if (!payload.title) return 'Exam Title is required.';
    if (!payload.conductingBody) return 'Conducting Body / Board is required.';
    if (!payload.slug) return 'Slug is required.';

    const urlErr = validateHttpsUrl(payload.officialUrl, true);
    if (urlErr) return `Official Portal URL: ${urlErr}`;

    for (const [label, link] of [
      ['Notification PDF Link', payload.notificationLink],
      ['Syllabus Link', payload.syllabusLink],
    ]) {
      const err = validateHttpsUrl(link, false);
      if (err) return `${label}: ${err}`;
    }

    return '';
  };

  const cancel = () => {
    setForm(initForm);
    setBuilders(createDefaultBuilders());
    setCustomDocInput('');
    setEditId(null);
    setEditBaseline(null);
    setSlugEditedManually(false);
    setSendAutoNotification(false);
    setAutoSuggested(false);
    setManualNotifChoice(null);
  };

  const handleSave = async (publishState = null) => {
    const payload = buildPayloadFromState(form, builders, publishState);
    const error = validate(payload);

    if (error) {
      setMessage({ text: error, type: 'error' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setLoading(true);
    try {
      const config = await getAuthConfig();
      const response = editId
        ? await axios.put(`${API_BASE}/api/exams/${editId}`, payload, config)
        : await axios.post(`${API_BASE}/api/exams`, payload, config);

      const notified = Boolean(response?.data?.notificationTriggered || payload.sendAutoNotification);
      setMessage({
        text: !payload.isPublished
          ? 'Exam saved as Draft (notification skipped).'
          : notified
            ? editId
              ? 'Exam updated & automatic notification triggered!'
              : 'Exam published & automatic notification triggered!'
            : editId
              ? 'Exam updated (notification skipped).'
              : 'Exam published (notification skipped).',
        type: 'success',
      });

      cancel();
      await fetchExams();
      setTab('table');
    } catch (err) {
      setMessage({ text: formatApiError(err, 'Save failed.', API_BASE), type: 'error' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  const loadExamIntoForm = (exam, asDuplicate = false, options = {}) => {
    const { fromImport = false, published } = options;
    const { primary, extras } = parseCategories(exam.category);
    const displayStatus = getDisplayStatus(exam);
    const lastDateStr = toDateInput(exam.lastDate || exam.lastDateToApply);
    const rawTitle = exam.title || exam.examName || '';
    const resolvedSlug = asDuplicate
      ? `${slugify(exam.slug || rawTitle)}-copy`
      : exam.slug || slugify(rawTitle);

    const parsedFees =
      Array.isArray(exam.feeBreakdown) && exam.feeBreakdown.length
        ? exam.feeBreakdown.map((f) => ({ label: f.label || '', amount: f.amount || '' }))
        : parseKVField(exam.fees || exam.applicationFee, 'Fee').map((f) => ({
            label: f.label,
            amount: f.value,
          }));

    const parsedSelection = parseListField(exam.selectionProcess);
    const legacyHow = parseListField(exam.howToApply);
    const parsedPattern = parseListField(exam.examPattern);
    const parsedSyllabus = parseListField(exam.syllabusHighlights);
    const parsedDocs = parseListField(exam.documentsRequired);
    const parsedInstructions = parseListField(
      Array.isArray(exam.keyInstructions) && exam.keyInstructions.length
        ? exam.keyInstructions
        : exam.importantInstructions
    );

    const nextBuilders = {
      importantDates: Array.isArray(exam.importantDates)
        ? exam.importantDates.map((d) => ({ label: d.label || '', date: d.date || '' }))
        : [],
      feeBreakdown: parsedFees.length ? parsedFees : createDefaultBuilders().feeBreakdown,
      selectionProcess: parsedSelection.length
        ? parsedSelection
        : legacyHow.length
          ? legacyHow
          : createDefaultBuilders().selectionProcess,
      examPattern: parsedPattern.length ? parsedPattern : [''],
      syllabusHighlights: parsedSyllabus.length ? parsedSyllabus : [''],
      documentsRequired: parsedDocs.length ? parsedDocs : createDefaultBuilders().documentsRequired,
      keyInstructions: parsedInstructions.length ? parsedInstructions : createDefaultBuilders().keyInstructions,
    };

    const nextFormBase = {
      ...initForm,
      title: asDuplicate ? `${rawTitle} (Copy)` : rawTitle,
      slug: resolvedSlug,
      conductingBody: exam.conductingBody || exam.board || exam.department || '',
      primaryCategory: primary,
      extraTags: extras,
      displayStatus,
      description: exam.description || exam.shortDescription || exam.overview || exam.shortInfo || '',
      notificationNumber: exam.notificationNumber || '',
      notificationDate: toDateInput(exam.notificationDate || exam.postDate),
      applicationStartDate: toDateInput(exam.applicationStartDate || exam.startDate),
      lastDate: lastDateStr,
      feeLastDate: toDateInput(exam.feeLastDate || exam.payFeeLastDate),
      correctionWindow: exam.correctionWindow || '',
      admitCardDate: exam.admitCardDate || '',
      examDate: exam.examDate || '',
      qualification: exam.qualification || exam.eligibility || '',
      minMarksOrStream: exam.minMarksOrStream || '',
      ageLimit: exam.ageLimit || '',
      ageRelaxation: exam.ageRelaxation || '',
      fees: exam.fees || exam.applicationFee || '',
      paymentMode: exam.paymentMode || initForm.paymentMode,
      vacancy: exam.vacancy || exam.totalVacancies || exam.seats || '',
      officialUrl: exam.officialUrl || exam.applyOnlineLink || exam.officialLink || exam.officialWebsite || '',
      notificationLink: exam.notificationLink || '',
      syllabusLink: exam.syllabusLink || '',
      seoTitle: exam.seoTitle || '',
      metaDescription: exam.metaDescription || '',
      keywords: exam.keywords || '',
      ogImage: exam.ogImage || '',
      canonicalUrl: asDuplicate ? '' : exam.canonicalUrl || '',
      robots: exam.robots || 'index, follow',
      isFeatured: asDuplicate ? false : Boolean(exam.isFeatured),
      isPublished: fromImport
        ? Boolean(published)
        : asDuplicate
          ? false
          : exam.isPublished !== false,
    };

    const generatedSeo = autoSEO(nextFormBase, nextBuilders);
    const nextForm = fromImport
      ? {
          ...nextFormBase,
          seoTitle: nextFormBase.seoTitle || generatedSeo.seoTitle,
          metaDescription: nextFormBase.metaDescription || generatedSeo.metaDescription,
          keywords: nextFormBase.keywords || generatedSeo.keywords,
          canonicalUrl: nextFormBase.canonicalUrl || generatedSeo.canonicalUrl,
        }
      : nextFormBase;

    setForm(nextForm);
    setBuilders(nextBuilders);

    setSlugEditedManually(!asDuplicate && Boolean(exam.slug));
    setManualNotifChoice(null);
    if (asDuplicate || fromImport) {
      setEditId(null);
      setEditBaseline(null);
      setSendAutoNotification(false);
      if (asDuplicate) {
        setMessage({ text: `Loaded copy of "${exam.title}" as Draft.`, type: 'success' });
      }
    } else {
      setEditId(exam._id || exam.id);
      setEditBaseline({
        isPublished: exam.isPublished !== false,
        displayStatus,
        lastDate: lastDateStr,
        examDate: exam.examDate || '',
        admitCardDate: exam.admitCardDate || '',
      });
      setSendAutoNotification(false);
    }
    setAutoSuggested(false);
    setTab('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyParsedExamJson = (rawObj, sourceLabel = 'JSON') => {
    const data = rawObj?.form || rawObj?.exam || rawObj;
    loadExamIntoForm(data, false, { fromImport: true, published: autoPublishImport });
    setJsonEditorText(JSON.stringify(data, null, 2));
    setMessage({ text: `${sourceLabel} imported cleanly into structured form fields.`, type: 'success' });
  };

  const handleImportJsonFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const raw = await readJsonFile(file);
      applyParsedExamJson(raw, 'JSON file');
    } catch (error) {
      setMessage({ text: error.message || 'Import failed.', type: 'error' });
    } finally {
      setImporting(false);
    }
  };

  const handleApplyPastedJson = () => {
    setImporting(true);
    try {
      const raw = parseExamJsonText(jsonEditorText);
      applyParsedExamJson(raw, 'Pasted JSON');
    } catch (error) {
      setMessage({ text: error.message || 'Invalid JSON.', type: 'error' });
    } finally {
      setImporting(false);
    }
  };

  const handleFormatJsonEditor = () => {
    try {
      const raw = parseExamJsonText(jsonEditorText);
      setJsonEditorText(JSON.stringify(raw, null, 2));
      setMessage({ text: 'JSON formatted cleanly.', type: 'success' });
    } catch (error) {
      setMessage({ text: error.message || 'Cannot format invalid JSON.', type: 'error' });
    }
  };

  const handleLoadTemplateToEditor = () => {
    setJsonEditorText(JSON.stringify(EXAM_IMPORT_TEMPLATE, null, 2));
    setShowJsonEditor(true);
  };

  const handleSyncFormToJsonEditor = () => {
    const snapshot = {
      title: form.title,
      slug: form.slug,
      conductingBody: form.conductingBody,
      category: form.primaryCategory,
      displayStatus: form.displayStatus,
      description: form.description,
      notificationNumber: form.notificationNumber,
      notificationDate: form.notificationDate,
      applicationStartDate: form.applicationStartDate,
      lastDate: form.lastDate,
      feeLastDate: form.feeLastDate,
      correctionWindow: form.correctionWindow,
      admitCardDate: form.admitCardDate,
      examDate: form.examDate,
      importantDates: builders.importantDates.filter((d) => d.label || d.date),
      qualification: form.qualification,
      minMarksOrStream: form.minMarksOrStream,
      ageLimit: form.ageLimit,
      ageRelaxation: form.ageRelaxation,
      feeBreakdown: builders.feeBreakdown.filter((f) => f.label || f.amount),
      paymentMode: form.paymentMode,
      vacancy: form.vacancy,
      selectionProcess: builders.selectionProcess.filter(Boolean),
      examPattern: builders.examPattern.filter(Boolean),
      syllabusHighlights: builders.syllabusHighlights.filter(Boolean),
      documentsRequired: builders.documentsRequired.filter(Boolean),
      keyInstructions: builders.keyInstructions.filter(Boolean),
      officialUrl: form.officialUrl,
      notificationLink: form.notificationLink,
      syllabusLink: form.syllabusLink,
      isFeatured: form.isFeatured,
      isPublished: form.isPublished,
    };
    setJsonEditorText(JSON.stringify(snapshot, null, 2));
    setShowJsonEditor(true);
  };

  const copyImportTemplate = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(EXAM_IMPORT_TEMPLATE, null, 2));
      setMessage({ text: 'Structured Exam JSON template copied!', type: 'success' });
    } catch {
      setMessage({ text: 'Could not copy template.', type: 'error' });
    }
  };

  const handleQuickStatusChange = async (exam, nextStage) => {
    const id = exam._id || exam.id;
    const prevExams = exams;
    setInlineBusyId(id);
    setExams((curr) =>
      curr.map((item) =>
        (item._id || item.id) === id
          ? { ...item, displayStatus: nextStage, stageStatus: nextStage, status: nextStage === 'Closed' ? 'Expired' : 'Active' }
          : item
      )
    );

    try {
      const config = await getAuthConfig();
      const shouldNotify = exam.isPublished !== false && ['Open', 'Admit Card', 'Closing Soon'].includes(nextStage);
      await axios.patch(
        `${API_BASE}/api/exams/${id}/status`,
        {
          displayStatus: nextStage,
          stageStatus: nextStage,
          status: nextStage === 'Closed' ? 'Expired' : 'Active',
          sendAutoNotification: shouldNotify,
        },
        config
      );
      setMessage({
        text: shouldNotify
          ? `Status updated to ${nextStage} & notification triggered.`
          : `Status updated to ${nextStage}.`,
        type: 'success',
      });
      await fetchExams();
    } catch (error) {
      setExams(prevExams);
      setMessage({ text: formatApiError(error, 'Status update failed. Rolled back.', API_BASE), type: 'error' });
    } finally {
      setInlineBusyId(null);
    }
  };

  const del = async (id) => {
    if (!id) return;
    if (!window.confirm('Delete this exam permanently?')) return;
    const prev = exams;
    setExams((curr) => curr.filter((e) => (e._id || e.id) !== id));
    try {
      const config = await getAuthConfig();
      await axios.delete(`${API_BASE}/api/exams/${id}`, config);
      setMessage({ text: 'Exam deleted.', type: 'success' });
    } catch (error) {
      setExams(prev);
      setMessage({ text: formatApiError(error, 'Delete failed.', API_BASE), type: 'error' });
    }
  };

  const filtered = exams.filter((exam) => {
    const bodyText = exam.conductingBody || exam.board || exam.department || '';
    const searchMatch = `${exam.title || ''} ${bodyText} ${exam.category || ''} ${exam.keywords || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());

    const stage = getDisplayStatus(exam);
    const statusMatch = statusFilter === 'All' || stage === statusFilter;

    const primary = getPrimaryCategory(exam.category);
    const catMatch =
      categoryFilter === 'All' ||
      primary === categoryFilter ||
      String(exam.category || '').toLowerCase().includes(categoryFilter.toLowerCase());

    const isPub = exam.isPublished !== false;
    const visMatch =
      visibilityFilter === 'All' ||
      (visibilityFilter === 'Published' && isPub) ||
      (visibilityFilter === 'Draft' && !isPub);

    return searchMatch && statusMatch && catMatch && visMatch;
  });

  const seoAudit = useMemo(
    () => evaluateExamSeoAudit(form, builders, SITE_URL),
    [form, builders]
  );
  const seoScore = seoAudit.score;

  const publishedCount = exams.filter((e) => e.isPublished !== false && e.status !== 'Expired').length;
  const draftCount = exams.filter((e) => e.isPublished === false).length;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#071426] flex items-center justify-center p-4 font-sans">
        <Loader2 className="animate-spin text-emerald-400" size={32} />
      </div>
    );
  }

  if (!hasAuth) {
    return (
      <>
        <Helmet>
          <title>Exam Admin Login | Edufills</title>
          <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
        </Helmet>
        <AdminLoginScreen
          email={adminEmail}
          setEmail={setAdminEmail}
          password={adminPassword}
          setPassword={setAdminPassword}
          loading={adminLoginLoading}
          error={adminLoginError}
          onSubmit={handleAdminLogin}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-6 font-sans sm:px-6 lg:px-8">
      <Helmet>
        <title>Exams Management | Edufills Admin</title>
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
      </Helmet>

      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-emerald-700">
              <Sparkles size={13} /> Edufills Structured Exams • Web &amp; App Sync
            </div>
            <h1 className="text-2xl font-black text-gray-900 md:text-3xl">Exams Management</h1>
            <p className="mt-1 text-sm font-medium text-gray-500">
              Clean structured timelines, category fee breakdowns, eligibility &amp; automatic notifications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border bg-white px-4 py-2.5 shadow-sm">
              <p className="text-[10px] font-bold uppercase text-gray-400">Live</p>
              <p className="text-lg font-black text-emerald-700">{publishedCount}</p>
            </div>
            <div className="rounded-2xl border bg-white px-4 py-2.5 shadow-sm">
              <p className="text-[10px] font-bold uppercase text-gray-400">Drafts</p>
              <p className="text-lg font-black text-amber-600">{draftCount}</p>
            </div>
            <div className="rounded-2xl border bg-white px-4 py-2.5 shadow-sm">
              <p className="text-[10px] font-bold uppercase text-gray-400">Total</p>
              <p className="text-lg font-black text-gray-900">{exams.length}</p>
            </div>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="rounded-2xl border bg-white px-4 py-3 text-xs font-black text-red-600 shadow-sm flex items-center gap-2 hover:bg-red-50"
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        </div>

        {/* Switcher */}
        <div className="flex max-w-md gap-1 rounded-2xl bg-gray-200/60 p-1.5">
          <button
            type="button"
            onClick={() => setTab('table')}
            className={`flex-1 rounded-xl px-5 py-2.5 text-sm font-black transition ${
              tab === 'table' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'
            }`}
          >
            Exams List ({exams.length})
          </button>
          <button
            type="button"
            onClick={() => {
              cancel();
              setTab('form');
            }}
            className={`flex-1 rounded-xl px-5 py-2.5 text-sm font-black transition ${
              tab === 'form' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'
            }`}
          >
            {editId ? 'Editing Exam' : '+ Add New Exam'}
          </button>
        </div>

        {message.text && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${
              message.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{message.text}</span>
            </div>
            <button type="button" onClick={() => setMessage({ text: '', type: '' })} className="opacity-60 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        )}

        {tab === 'form' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSave(null);
            }}
            className="space-y-5"
          >
            {/* Quick JSON Import */}
            <Card title="Quick JSON Import (Optional)" sub="Upload a .json file OR paste & edit raw exam JSON directly to pre-fill all structured sections.">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gray-950 px-4 py-2.5 text-xs font-black text-white hover:bg-gray-800">
                    {importing ? <Loader2 size={15} className="animate-spin" /> : <UploadCloud size={15} />}
                    Import JSON File
                    <input type="file" accept=".json,application/json" onChange={handleImportJsonFile} className="hidden" disabled={importing || loading} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowJsonEditor((v) => !v)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-black transition-colors ${
                      showJsonEditor
                        ? 'border-indigo-300 bg-indigo-600 text-white'
                        : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                    }`}
                  >
                    <FileText size={15} /> {showJsonEditor ? 'Hide JSON Editor' : 'Paste / Edit JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={copyImportTemplate}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-black text-emerald-700 hover:bg-emerald-100"
                  >
                    <Copy size={15} /> Copy JSON Template
                  </button>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-600">
                  <input
                    type="checkbox"
                    checked={autoPublishImport}
                    onChange={(e) => setAutoPublishImport(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  Mark imported exam as Published
                </label>
              </div>

              {showJsonEditor && (
                <div className="mt-4 space-y-3 rounded-2xl border border-indigo-100 bg-slate-50/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-800">
                      Paste or Edit Exam JSON (supports plain JSON or ```json``` blocks)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleLoadTemplateToEditor}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Load Sample Template
                      </button>
                      <button
                        type="button"
                        onClick={handleSyncFormToJsonEditor}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Pull Current Form → JSON
                      </button>
                      <button
                        type="button"
                        onClick={handleFormatJsonEditor}
                        disabled={!jsonEditorText.trim()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Wand2 size={12} /> Format
                      </button>
                      <button
                        type="button"
                        onClick={() => setJsonEditorText('')}
                        disabled={!jsonEditorText}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={12} /> Clear
                      </button>
                    </div>
                  </div>

                  <textarea
                    value={jsonEditorText}
                    onChange={(e) => setJsonEditorText(e.target.value)}
                    rows={12}
                    spellCheck={false}
                    placeholder={'{\n  "title": "NEET UG 2027",\n  "conductingBody": "NTA",\n  "lastDate": "2027-03-07",\n  ...\n}'}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                        jsonPreviewValidation.state === 'valid'
                          ? 'text-emerald-700'
                          : jsonPreviewValidation.state === 'error'
                            ? 'text-red-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {jsonPreviewValidation.state === 'valid' && <CheckCircle2 size={14} />}
                      {jsonPreviewValidation.state === 'error' && <AlertCircle size={14} />}
                      <span>{jsonPreviewValidation.message}</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleApplyPastedJson}
                      disabled={importing || loading || jsonPreviewValidation.state !== 'valid'}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {importing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      Apply JSON to Form
                    </button>
                  </div>
                </div>
              )}
            </Card>

            {/* 1. Overview & Status Card */}
            <Card title="1. Overview & Status" badge="Required" sub="Core identity, category, status, featured flag & crisp student overview.">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-7">
                  <Field label="Exam Title *" name="title" value={form.title} onChange={onChange} required placeholder="e.g., NEET UG 2027 / SSC CGL 2027" />
                </div>
                <div className="md:col-span-5">
                  <Field label="URL Slug (Auto / Editable)" name="slug" value={form.slug} onChange={onChange} required placeholder="neet-ug-2027" />
                </div>

                <div className="md:col-span-4">
                  <Field label="Conducting Body / Board *" name="conductingBody" value={form.conductingBody} onChange={onChange} required placeholder="NTA, CBSE, SSC, UPSC" />
                </div>

                <div className="md:col-span-4">
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">Category *</label>
                  <select
                    name="primaryCategory"
                    value={form.primaryCategory}
                    onChange={onChange}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-bold outline-none focus:bg-white focus:border-emerald-500"
                  >
                    {EXAM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">Display Status *</label>
                  <select
                    name="displayStatus"
                    value={form.displayStatus}
                    onChange={onChange}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-bold outline-none focus:bg-white focus:border-emerald-500"
                  >
                    {DISPLAY_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <Field label="Advt / Notification No." name="notificationNumber" value={form.notificationNumber} onChange={onChange} placeholder="e.g., CEN 01/2027" />
                </div>

                <div className="md:col-span-8">
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">Optional Sub-Tags</label>
                  <div className="flex flex-wrap gap-1.5">
                    {EXTRA_WEBSITE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleExtraTag(tag)}
                        className={`px-3 py-1 rounded-xl border text-[11px] font-black transition ${
                          form.extraTags.includes(tag)
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                            : 'bg-gray-50 border-gray-200 text-gray-500'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-12">
                  <Field
                    label="Overview / Description"
                    name="description"
                    value={form.description}
                    onChange={onChange}
                    textarea
                    placeholder="Crisp overview shown on Exam Detail header..."
                  />
                </div>
              </div>
            </Card>

            {/* 2. Important Dates Section */}
            <Card title="2. Important Dates" sub="Dedicated dates render in a clean vertical timeline. Leave optional dates blank cleanly.">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Notification Date" name="notificationDate" type="date" value={form.notificationDate} onChange={onChange} />
                <Field label="Application Start Date" name="applicationStartDate" type="date" value={form.applicationStartDate} onChange={onChange} />
                <Field label="Last Date to Apply ★" name="lastDate" type="date" value={form.lastDate} onChange={onChange} highlight />
                <Field label="Fee Last Date" name="feeLastDate" type="date" value={form.feeLastDate} onChange={onChange} />
                <Field label="Correction Window" name="correctionWindow" value={form.correctionWindow} onChange={onChange} placeholder="15 Mar – 18 Mar 2027" />
                <Field label="Admit Card Date" name="admitCardDate" value={form.admitCardDate} onChange={onChange} placeholder="25 Apr 2027 / 1 wk before" />
                <div className="sm:col-span-2">
                  <Field label="Exam Date" name="examDate" value={form.examDate} onChange={onChange} placeholder="24 May 2027 or May 2027" />
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-xs font-black text-gray-700 mb-2.5">Custom Important Dates (Optional)</p>
                <KeyValBuilder
                  rows={builders.importantDates}
                  onChange={(next) => setBuilders((prev) => ({ ...prev, importantDates: next }))}
                  labelKey="label"
                  valueKey="date"
                  labelPH="e.g., Answer Key / Result Date"
                  valuePH="e.g., 14 Jun 2027"
                  addLabel="Add Custom Date Row"
                />
              </div>
            </Card>

            {/* 3. Structured Fee Builder */}
            <Card title="3. Structured Application Fee" sub="Builds a clean 2-column Fee Table on Website & Mobile App.">
              <KeyValBuilder
                rows={builders.feeBreakdown}
                onChange={(next) => setBuilders((prev) => ({ ...prev, feeBreakdown: next }))}
                labelKey="label"
                valueKey="amount"
                labelPH="General / EWS"
                valuePH="₹1,000"
                addLabel="Add Category Fee Row"
              />
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Payment Mode" name="paymentMode" value={form.paymentMode} onChange={onChange} placeholder="UPI, Debit/Credit Card, Net Banking" />
                <Field label="Short Fee Summary (Optional Override)" name="fees" value={form.fees} onChange={onChange} placeholder="Auto-generated if left blank (e.g. ₹500 – ₹1,000)" />
              </div>
            </Card>

            {/* 4. Eligibility, Age Limit & Vacancy */}
            <Card title="4. Eligibility, Age Limit & Vacancy" sub="Clean structured inputs — never shows raw unformatted walls of text.">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field label="Qualification / Educational Eligibility" name="qualification" value={form.qualification} onChange={onChange} textarea placeholder="e.g., Bachelor Degree / Class 12th Passed with Physics, Chemistry & Biology" />
                </div>
                <Field label="Minimum Marks / Stream" name="minMarksOrStream" value={form.minMarksOrStream} onChange={onChange} placeholder="e.g., 50% aggregate (40% Reserved)" />
                <Field label="Vacancy / Total Posts" name="vacancy" value={form.vacancy} onChange={onChange} placeholder="e.g., 14,582 Posts or 1,08,000 Seats" />
                <Field label="Age Limit" name="ageLimit" value={form.ageLimit} onChange={onChange} placeholder="e.g., 18 – 27 Years as on 01 Jan 2027" />
                <Field label="Age Relaxation" name="ageRelaxation" value={form.ageRelaxation} onChange={onChange} placeholder="e.g., OBC: +3 Yrs, SC/ST: +5 Yrs" />
              </div>
            </Card>

            {/* 5. Selection Process, Pattern, Syllabus & Documents Builders */}
            <Card title="5. Selection Steps, Exam Pattern, Syllabus & Documents" sub="Tip: You can paste multi-line bullet lists directly into any input box.">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div>
                  <label className="block text-xs font-black text-gray-700 mb-2">Selection Process Steps (Numbered 1, 2, 3)</label>
                  <ListBuilder
                    items={builders.selectionProcess}
                    onChange={(next) => setBuilders((prev) => ({ ...prev, selectionProcess: next }))}
                    placeholder="e.g., Computer Based Test (Tier-1)"
                    addLabel="Add Selection Step"
                    numbered
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-gray-700 mb-2">Exam Pattern Rows</label>
                  <ListBuilder
                    items={builders.examPattern}
                    onChange={(next) => setBuilders((prev) => ({ ...prev, examPattern: next }))}
                    placeholder="e.g., Total Questions: 180 | Duration: 3 Hours | -1 Negative"
                    addLabel="Add Pattern Row"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-gray-700 mb-2">Syllabus Highlights</label>
                  <ListBuilder
                    items={builders.syllabusHighlights}
                    onChange={(next) => setBuilders((prev) => ({ ...prev, syllabusHighlights: next }))}
                    placeholder="e.g., Quantitative Aptitude & Reasoning"
                    addLabel="Add Syllabus Topic"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-gray-700 mb-2">Key Instructions (Warning Callout)</label>
                  <ListBuilder
                    items={builders.keyInstructions}
                    onChange={(next) => setBuilders((prev) => ({ ...prev, keyInstructions: next }))}
                    placeholder="e.g., Photo must have clear white background"
                    addLabel="Add Instruction"
                  />
                </div>
              </div>

              {/* Documents Required Chips */}
              <div className="mt-6 pt-5 border-t border-gray-100">
                <label className="block text-xs font-black text-gray-700 mb-2">Documents Required Checklist</label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {DOCUMENT_PRESETS.map((doc) => {
                    const selected = builders.documentsRequired.includes(doc);
                    return (
                      <button
                        key={doc}
                        type="button"
                        onClick={() => toggleDocPreset(doc)}
                        className={`px-3 py-1.5 rounded-full text-xs font-black border transition ${
                          selected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-300'
                        }`}
                      >
                        {selected ? '✓ ' : '+ '}
                        {doc}
                      </button>
                    );
                  })}
                </div>
                {builders.documentsRequired.filter((d) => !DOCUMENT_PRESETS.includes(d)).length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {builders.documentsRequired
                      .filter((d) => !DOCUMENT_PRESETS.includes(d))
                      .map((doc) => (
                        <span
                          key={doc}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 text-white text-xs font-black"
                        >
                          {doc}
                          <button type="button" onClick={() => toggleDocPreset(doc)}>
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                  </div>
                )}
                <div className="flex gap-2 max-w-md">
                  <input
                    value={customDocInput}
                    onChange={(e) => setCustomDocInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomDocument();
                      }
                    }}
                    placeholder="Add custom required document..."
                    className="flex-1 rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={addCustomDocument}
                    className="px-4 py-2 rounded-xl bg-gray-950 text-white text-xs font-black"
                  >
                    Add
                  </button>
                </div>
              </div>
            </Card>

            {/* 6. Official Portal, Visibility & Auto-Notifications */}
            <Card title="6. Official Portal, Visibility & Notifications" badge="HTTPS Only">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field
                    label="Official Portal URL * (https:// only)"
                    name="officialUrl"
                    value={form.officialUrl}
                    onChange={onChange}
                    required
                    placeholder="https://exams.nta.ac.in/..."
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                      <Globe size={13} /> Domain Preview: <strong>{officialDomainPreview}</strong>
                    </span>
                    <span className="text-gray-500">
                      Only link to official <code>.gov.in</code>, <code>.nic.in</code>, or <code>.ac.in</code> portals.
                    </span>
                  </div>
                </div>
                <Field label="Notification PDF Link (Optional)" name="notificationLink" value={form.notificationLink} onChange={onChange} placeholder="https://..." />
                <Field label="Syllabus PDF Link (Optional)" name="syllabusLink" value={form.syllabusLink} onChange={onChange} placeholder="https://..." />
              </div>

              <div className="mt-5 pt-5 border-t border-gray-100 space-y-4">
                <div className="flex flex-wrap gap-6">
                  <label className="inline-flex items-center gap-2.5 text-sm font-black text-gray-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm((prev) => ({ ...prev, isPublished: checked }));
                        if (checked && !(editId && editBaseline?.isPublished) && manualNotifChoice === null) {
                          setSendAutoNotification(true);
                        }
                      }}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Published (Visible on Website &amp; App)
                  </label>

                  <label className="inline-flex items-center gap-2.5 text-sm font-black text-gray-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) => setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                      className="w-4 h-4 accent-amber-500"
                    />
                    <Star size={15} className="text-amber-500" /> Featured Exam
                  </label>
                </div>

                <AutoNotificationCard
                  checked={sendAutoNotification}
                  isPublished={form.isPublished}
                  autoSuggested={autoSuggested}
                  onChange={(val) => {
                    setManualNotifChoice(val);
                    setSendAutoNotification(val);
                  }}
                  helperText="Notify mobile app users about this exam update (users who saved this exam receive a priority alert)."
                />
              </div>
            </Card>

            {/* SEO Settings */}
            <Card
              title="SEO, AEO & AI Search Discovery Settings"
              badge={`${seoScore}/100 Score`}
              sub={`Passed ${seoAudit.passedCount}/${seoAudit.totalCount} ranking checks • Auto FAQ Schema: ${seoAudit.faqCount} Q&As`}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                <div>
                  <p className="text-xs font-black text-emerald-900">
                    Google Search + AI Answer Engine Optimizer
                  </p>
                  <p className="text-[11px] font-semibold text-emerald-800/80 mt-0.5">
                    Auto-builds title, rich meta description, canonical URL, keywords, and Exam FAQPage schema from your fields.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={generateSEO}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white shadow-sm hover:bg-emerald-700"
                >
                  <Wand2 size={14} /> Auto Generate Best SEO
                </button>
              </div>

              {/* Live Google SERP Preview */}
              <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                  Live Google Search Result Preview
                </p>
                <p className="text-xs font-semibold text-emerald-700 truncate">
                  {form.canonicalUrl || (form.slug ? `${SITE_URL}/exam/${form.slug}` : `${SITE_URL}/exam/your-exam-slug`)}
                </p>
                <p className="text-base sm:text-lg font-bold text-blue-700 leading-snug mt-0.5 line-clamp-1">
                  {form.seoTitle || (form.title ? `${form.title} – Dates, Fee & Eligibility | Edufills` : 'Exam Title – Dates, Fee & Eligibility | Edufills')}
                </p>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                  {form.metaDescription || 'Fill conducting authority, last date, category fees, and eligibility above then click Auto Generate Best SEO to preview a high-CTR description.'}
                </p>
              </div>

              {/* 10-Point SEO & AI Readiness Audit */}
              <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-black text-slate-800 mb-3">
                  10-Point Exam SEO &amp; AI Citation Checklist ({seoAudit.score}/100)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {seoAudit.checks.map((chk) => (
                    <div
                      key={chk.key}
                      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                        chk.ok
                          ? 'border-emerald-200 bg-white text-emerald-900'
                          : 'border-amber-200 bg-amber-50/70 text-amber-900'
                      }`}
                    >
                      {chk.ok ? (
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold leading-snug">{chk.label}</p>
                        {!chk.ok && <p className="text-[11px] font-medium opacity-85 mt-0.5">{chk.tip}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2"><Field label={`SEO Title (${form.seoTitle.length}/65 recommended)`} name="seoTitle" value={form.seoTitle} onChange={onChange} /></div>
                <div className="md:col-span-2"><Field label={`Meta Description (${form.metaDescription.length}/160 recommended)`} name="metaDescription" value={form.metaDescription} onChange={onChange} textarea /></div>
                <div className="md:col-span-2"><Field label="Keywords (comma separated)" name="keywords" value={form.keywords} onChange={onChange} /></div>
                <Field label="Canonical URL" name="canonicalUrl" value={form.canonicalUrl} onChange={onChange} />
                <div>
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">Robots</label>
                  <select name="robots" value={form.robots} onChange={onChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-bold outline-none">
                    <option>index, follow</option>
                    <option>noindex, nofollow</option>
                  </select>
                </div>
              </div>
            </Card>

            {/* Sticky Submit Actions */}
            <div className="sticky bottom-4 z-10 flex flex-wrap justify-end gap-3 rounded-2xl border bg-white/95 p-4 shadow-xl backdrop-blur-xl">
              {editId && (
                <button
                  type="button"
                  onClick={() => {
                    cancel();
                    setTab('table');
                  }}
                  className="rounded-xl bg-gray-100 px-5 py-3 text-xs sm:text-sm font-black text-gray-700"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSave(false)}
                className="rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 px-5 py-3 text-xs sm:text-sm font-black text-amber-800 disabled:opacity-60"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSave(true)}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-7 py-3 text-xs sm:text-sm font-black text-white shadow-md disabled:opacity-60"
              >
                {loading ? <RefreshCcw className="animate-spin" size={16} /> : <Send size={16} />}
                {editId ? 'Save & Publish Changes' : 'Publish Exam'}
              </button>
            </div>
          </form>
        ) : (
          <div className="overflow-hidden rounded-[1.5rem] border border-gray-200 bg-white shadow-sm">
            {/* Search & Filters */}
            <div className="flex flex-col gap-4 border-b bg-gray-50/70 p-4 md:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by Exam Title or Conducting Body (NTA, SSC, CBSE)..."
                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm font-bold text-gray-800 outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="rounded-xl border border-gray-200 bg-white py-2.5 pl-8 pr-6 text-xs font-black text-gray-700 outline-none"
                    >
                      <option value="All">Category: All</option>
                      {EXAM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs font-black text-gray-700 outline-none"
                  >
                    <option value="All">Status: All</option>
                    {DISPLAY_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>

                  <select
                    value={visibilityFilter}
                    onChange={(e) => setVisibilityFilter(e.target.value)}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs font-black text-gray-700 outline-none"
                  >
                    <option value="All">Visibility: All</option>
                    <option value="Published">Published</option>
                    <option value="Draft">Draft</option>
                  </select>

                  <button
                    type="button"
                    onClick={fetchExams}
                    className="rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-black text-gray-700 flex items-center gap-1.5 hover:bg-gray-50"
                  >
                    {fetching ? <Loader2 size={14} className="animate-spin" /> : <RefreshCcw size={14} />} Refresh
                  </button>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              {fetching ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                  <RefreshCcw className="mb-3 animate-spin" size={24} />
                  <p className="text-xs font-black uppercase">Loading Exams...</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="border-b bg-gray-50 text-[11px] font-black uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-3.5">Exam &amp; Body</th>
                      <th className="px-4 py-3.5">Category</th>
                      <th className="px-4 py-3.5">Quick Status</th>
                      <th className="px-4 py-3.5">Last Date</th>
                      <th className="px-4 py-3.5">Fee Range</th>
                      <th className="px-4 py-3.5">Official Domain</th>
                      <th className="px-4 py-3.5">State</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100 text-sm">
                    {filtered.map((exam) => {
                      const id = exam._id || exam.id;
                      const stage = getDisplayStatus(exam);
                      const stageMeta = getStatusBadgeMeta(stage);
                      const primary = getPrimaryCategory(exam.category);
                      const isPub = exam.isPublished !== false;
                      const domainHost =
                        exam.officialSourceDomain ||
                        extractHttpsHost(exam.officialUrl || exam.officialLink || exam.applyOnlineLink || exam.officialWebsite) ||
                        '—';

                      return (
                        <tr key={id} className="hover:bg-gray-50/70">
                          <td className="px-5 py-4 max-w-[270px]">
                            <div className="flex items-center gap-1.5">
                              {exam.isFeatured && <Star size={13} className="text-amber-500 fill-amber-400 shrink-0" />}
                              <p className="font-black text-gray-900 truncate">{exam.title}</p>
                            </div>
                            <p className="text-xs font-semibold text-gray-500 truncate mt-0.5">
                              {exam.conductingBody || exam.board || exam.department}
                            </p>
                          </td>

                          <td className="px-4 py-4">
                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-black">
                              {primary}
                            </span>
                          </td>

                          <td className="px-4 py-4">
                            <select
                              value={stage}
                              disabled={inlineBusyId === id}
                              onChange={(e) => handleQuickStatusChange(exam, e.target.value)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-black outline-none cursor-pointer ${stageMeta.pill}`}
                            >
                              {DISPLAY_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>

                          <td className="px-4 py-4 text-xs font-bold text-gray-700 whitespace-nowrap">
                            {exam.lastDate ? new Date(exam.lastDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'TBA'}
                          </td>

                          <td className="px-4 py-4 text-xs font-bold text-gray-700 whitespace-nowrap">
                            {extractShortFeeRange(exam)}
                          </td>

                          <td className="px-4 py-4 text-xs font-mono text-gray-600 max-w-[160px] truncate">
                            {domainHost}
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-black border ${
                                isPub
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {isPub ? 'Published' : 'Draft'}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => loadExamIntoForm(exam, false)}
                                title="Edit"
                                className="rounded-lg p-2 text-gray-400 hover:bg-blue-50 hover:text-blue-600"
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => loadExamIntoForm(exam, true)}
                                title="Duplicate as Draft"
                                className="rounded-lg p-2 text-gray-400 hover:bg-emerald-50 hover:text-emerald-600"
                              >
                                <Copy size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => del(id)}
                                title="Delete"
                                className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {!filtered.length && (
                      <tr>
                        <td colSpan="8" className="px-6 py-16 text-center text-sm font-bold text-gray-400">
                          No exams found matching your filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
