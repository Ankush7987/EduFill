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
  Timer,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';
import AutoNotificationCard from '../components/admin/AutoNotificationCard';

const API_BASE = getApiBaseUrl();
const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');
const ADMIN_SESSION_KEY = 'edufill_exam_admin_token';
const MAX_IMPORT_FILE_SIZE = 300 * 1024;

const PRIMARY_CATEGORIES = ['Entrance', 'Sarkari', 'Board', 'University', 'State'];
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

const EXAM_STAGE_STATUSES = ['Open', 'Closing Soon', 'Upcoming', 'Admit Card', 'Closed'];

const STAGE_BADGE_MAP = {
  Open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Closing Soon': 'bg-amber-50 text-amber-800 border-amber-200',
  Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
  'Admit Card': 'bg-purple-50 text-purple-700 border-purple-200',
  Closed: 'bg-gray-100 text-gray-600 border-gray-200',
};

const EXAM_IMPORT_TEMPLATE = {
  title: 'UP Cooperative Bank Various Post Recruitment 2026',
  conductingBody: 'UPCISB',
  department: 'UP Cooperative Institution Service Board',
  category: 'Sarkari',
  stageStatus: 'Open',
  shortDescription: 'UP Cooperative Bank has released notification for various posts.',
  notificationNumber: '01/2026',
  notificationDate: '2026-05-18',
  applicationStartDate: '2026-05-20',
  lastDateToApply: '2026-06-20',
  feeLastDate: '2026-06-20',
  correctionWindow: '22 Jun – 24 Jun 2026',
  examDate: 'As per schedule',
  admitCardDate: 'Before exam',
  paymentMode: 'Debit Card / Credit Card / Net Banking / UPI',
  feeRows: [{ label: 'General / OBC / EWS', value: '₹500' }, { label: 'SC / ST / PwD', value: '₹250' }],
  ageRows: [{ label: 'Minimum Age', value: '21 Years' }, { label: 'Maximum Age', value: '40 Years' }],
  vacancyRows: [{ label: 'Total Posts', value: '2085' }],
  qualificationRows: ['Bachelor Degree required.'],
  selectionProcess: 'Written Exam + Document Verification',
  howRows: ['Open the official link and apply.'],
  instructionRows: ['Check details carefully.'],
  officialUrl: 'https://example.gov.in/apply',
  notificationLink: 'https://example.gov.in/notification.pdf',
  syllabusLink: '',
  isPublished: true,
};

const initForm = {
  title: '',
  slug: '',
  conductingBody: '',
  department: '',
  primaryCategory: 'Sarkari',
  extraTags: [],
  stageStatus: 'Open',
  shortDescription: '',
  notificationNumber: '',
  notificationDate: '',
  applicationStartDate: '',
  lastDateToApply: '',
  feeLastDate: '',
  correctionWindow: '',
  admitCardDate: '',
  examDate: '',
  paymentMode: 'Online (Debit Card / Credit Card / Net Banking / UPI)',
  seats: '',
  selectionProcess: '',
  officialUrl: '',
  applyOnlineLink: '',
  notificationLink: '',
  syllabusLink: '',
  officialWebsite: '',
  seoTitle: '',
  metaDescription: '',
  keywords: '',
  ogImage: '',
  canonicalUrl: '',
  robots: 'index, follow',
  isPublished: false,
};

const createDefaultRows = () => ({
  feeRows: [
    { label: 'General / OBC / EWS', value: '' },
    { label: 'SC / ST / PwD', value: '' },
    { label: 'Female', value: '' },
  ],
  ageRows: [
    { label: 'Minimum Age', value: '' },
    { label: 'Maximum Age', value: '' },
    { label: 'Age Relaxation', value: 'As per official government rules' },
  ],
  vacancyRows: [{ label: 'Total Posts / Seats', value: '' }],
  qualificationRows: [''],
  howRows: ['Candidate should read the official notification carefully before applying online.'],
  instructionRows: ['Before final submit, verify every uploaded document and personal detail carefully.'],
});

const slugify = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

const sanitizeText = (value, maxLength = 1000) =>
  String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);

const splitRows = (value) =>
  !value
    ? []
    : String(value)
        .split(/\n|\||;/)
        .map((item) => item.trim())
        .filter(Boolean);

const parseKV = (value, fallback) =>
  splitRows(value).map((row) => {
    const parts = row.split(/:|-/);
    return parts.length > 1
      ? { label: parts.shift().trim() || fallback, value: parts.join('-').trim() || row }
      : { label: fallback, value: row };
  });

const serializeKV = (rows, fallback) =>
  rows
    .map((row) => ({
      label: sanitizeText(row.label, 120),
      value: sanitizeText(row.value, 500),
    }))
    .filter((row) => row.label || row.value)
    .map((row) => `${row.label || fallback}: ${row.value || 'Not specified'}`)
    .join(' | ');

const serializeList = (rows) =>
  rows.map((row) => sanitizeText(row, 700)).filter(Boolean).join(' | ');

const toDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) ? date.toISOString().split('T')[0] : '';
};

const parseCategories = (value) => {
  const list = Array.isArray(value)
    ? value
    : String(value || '')
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);
  const primary =
    list.find((c) => PRIMARY_CATEGORIES.includes(c)) ||
    (list.some((c) => /entrance/i.test(c))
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

function extractHttpsHost(rawUrl = '') {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return '';
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

const normalizeJsonArray = (value, fallback = []) => {
  if (Array.isArray(value)) {
    const rows = value.map((item) => sanitizeText(item, 700)).filter(Boolean);
    return rows.length ? rows : fallback;
  }
  if (typeof value === 'string') {
    const rows = value
      .split(/\n|\||;/)
      .map((item) => sanitizeText(item, 700))
      .filter(Boolean);
    return rows.length ? rows : fallback;
  }
  return fallback;
};

const normalizeJsonKVRows = (value, fallbackRows = [{ label: '', value: '' }]) => {
  if (Array.isArray(value)) {
    const rows = value
      .map((item) => ({
        label: sanitizeText(item?.label, 120),
        value: sanitizeText(item?.value, 500),
      }))
      .filter((item) => item.label || item.value);
    return rows.length ? rows : fallbackRows;
  }
  if (typeof value === 'string') {
    const rows = parseKV(value, 'Info');
    return rows.length ? rows : fallbackRows;
  }
  return fallbackRows;
};

const readJsonFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Select JSON file.'));
    if (file.size > MAX_IMPORT_FILE_SIZE) return reject(new Error('File size under 300KB.'));
    if (!file.name.toLowerCase().endsWith('.json')) return reject(new Error('Only .json file.'));
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(JSON.parse(String(reader.result || '{}')));
      } catch {
        reject(new Error('Invalid JSON format.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsText(file);
  });

function getSavedAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}
function saveAdminToken(token) {
  try {
    sessionStorage.setItem(ADMIN_SESSION_KEY, token);
  } catch {}
}
function clearAdminToken() {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {}
}
function getErrorMessage(error, fallback = 'Something went wrong.') {
  return formatApiError(error, fallback, API_BASE);
}
function isAuthError(error) {
  return error?.response?.status === 401 || error?.response?.status === 403;
}

function autoSEO(form, rows) {
  const title = sanitizeText(form.title, 180);
  const total =
    form.seats || rows.vacancyRows.find((row) => /total|seat|post/i.test(row.label))?.value || '';
  const last = form.lastDateToApply ? new Date(form.lastDateToApply).toLocaleDateString('en-GB') : '';
  const slug = slugify(form.slug || title);

  return {
    seoTitle: (title ? `${title}${total ? ` (${total})` : ''} | Edufills` : '').slice(0, 70),
    metaDescription: (title
      ? `${title} details: check dates, fee, age limit, eligibility & apply online${last ? ` before ${last}` : ''}.`
      : ''
    ).slice(0, 160),
    keywords: [
      title,
      form.conductingBody && `${form.conductingBody} recruitment`,
      `${title} apply online`,
      `${title} eligibility`,
      'Edufills',
    ]
      .filter(Boolean)
      .join(', '),
    slug,
    canonicalUrl: slug ? `${SITE_URL}/exam/${slug}` : '',
  };
}

function computeDisplayStage(exam = {}) {
  if (exam.stageStatus && EXAM_STAGE_STATUSES.includes(exam.stageStatus)) return exam.stageStatus;
  if (exam.displayStatus && EXAM_STAGE_STATUSES.includes(exam.displayStatus)) return exam.displayStatus;
  if (exam.status === 'Expired') return 'Closed';
  if (exam.lastDate) {
    const expiry = new Date(exam.lastDate);
    expiry.setHours(23, 59, 59, 999);
    const diffDays = Math.ceil((expiry.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return exam.admitCardDate ? 'Admit Card' : 'Closed';
    if (diffDays <= 5) return 'Closing Soon';
  }
  return 'Open';
}

const getExpiryTimer = (lastDate, status) => {
  const isExpired = status === 'Expired' || (lastDate && new Date(lastDate).setHours(23, 59, 59, 999) < Date.now());
  if (!lastDate || !isExpired) return null;
  const expiry = new Date(lastDate);
  expiry.setHours(23, 59, 59, 999);
  const deleteDate = new Date(expiry.getTime() + 3 * 24 * 60 * 60 * 1000);
  const diff = deleteDate - Date.now();
  if (diff <= 0) return 'READY_TO_DELETE';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  return `${days}d ${hours}h left`;
};

const normalizeImportedExam = (rawData = {}) => {
  const data = rawData.form || rawData.exam || rawData;
  const importedRows = rawData.rows || data.rows || {};
  const defaultRows = createDefaultRows();
  const { primary, extras } = parseCategories(data.category);

  const nextForm = {
    ...initForm,
    title: sanitizeText(data.title, 180),
    slug: slugify(data.slug || data.title),
    conductingBody: sanitizeText(data.conductingBody || data.board || data.department, 140),
    department: sanitizeText(data.department || data.conductingBody || data.board, 140),
    primaryCategory: primary,
    extraTags: extras,
    stageStatus: EXAM_STAGE_STATUSES.includes(data.stageStatus)
      ? data.stageStatus
      : data.status === 'Expired'
        ? 'Closed'
        : 'Open',
    shortDescription: sanitizeText(data.shortDescription || data.overview || data.shortInfo, 2000),
    notificationNumber: sanitizeText(data.notificationNumber, 120),
    notificationDate: toDate(data.notificationDate || data.postDate),
    applicationStartDate: toDate(data.applicationStartDate || data.startDate),
    lastDateToApply: toDate(data.lastDateToApply || data.lastDate),
    feeLastDate: toDate(data.feeLastDate || data.payFeeLastDate),
    correctionWindow: sanitizeText(data.correctionWindow, 200),
    examDate: sanitizeText(data.examDate, 160),
    admitCardDate: sanitizeText(data.admitCardDate, 160),
    paymentMode: sanitizeText(data.paymentMode, 500) || initForm.paymentMode,
    seats: sanitizeText(data.seats, 200),
    selectionProcess: sanitizeText(data.selectionProcess || data.examPattern, 4000),
    officialUrl: sanitizeText(
      data.officialUrl || data.applyOnlineLink || data.officialLink || data.officialWebsite,
      1200
    ),
    applyOnlineLink: sanitizeText(data.applyOnlineLink, 1200),
    notificationLink: sanitizeText(data.notificationLink, 1200),
    syllabusLink: sanitizeText(data.syllabusLink, 1200),
    officialWebsite: sanitizeText(data.officialWebsite, 1200),
    seoTitle: sanitizeText(data.seoTitle, 70),
    metaDescription: sanitizeText(data.metaDescription, 160),
    keywords: sanitizeText(data.keywords, 800),
    ogImage: sanitizeText(data.ogImage, 1200),
    canonicalUrl: sanitizeText(data.canonicalUrl, 1200),
    robots: data.robots === 'noindex, nofollow' ? 'noindex, nofollow' : 'index, follow',
    isPublished: data.isPublished === undefined ? false : Boolean(data.isPublished),
  };

  const nextRows = {
    feeRows: normalizeJsonKVRows(data.feeRows || importedRows.feeRows || data.applicationFee, defaultRows.feeRows),
    ageRows: normalizeJsonKVRows(data.ageRows || importedRows.ageRows || data.ageLimit, defaultRows.ageRows),
    vacancyRows: normalizeJsonKVRows(data.vacancyRows || importedRows.vacancyRows || data.totalVacancies, defaultRows.vacancyRows),
    qualificationRows: normalizeJsonArray(
      data.qualificationRows || importedRows.qualificationRows || data.eligibility || data.qualification,
      defaultRows.qualificationRows
    ),
    howRows: normalizeJsonArray(data.howRows || importedRows.howRows || data.howToApply, defaultRows.howRows),
    instructionRows: normalizeJsonArray(
      data.instructionRows || importedRows.instructionRows || data.importantInstructions,
      defaultRows.instructionRows
    ),
  };

  const seo = autoSEO(nextForm, nextRows);
  nextForm.seoTitle = nextForm.seoTitle || seo.seoTitle;
  nextForm.metaDescription = nextForm.metaDescription || seo.metaDescription;
  nextForm.keywords = nextForm.keywords || seo.keywords;
  nextForm.slug = nextForm.slug || seo.slug;
  nextForm.canonicalUrl = nextForm.canonicalUrl || seo.canonicalUrl;
  return { nextForm, nextRows };
};

// Reusable UI Controls
function Field({ label, name, value, onChange, type = 'text', textarea = false, required = false, placeholder = '', highlight = false }) {
  return (
    <div>
      <label className={`mb-1.5 block text-[11px] font-black uppercase tracking-widest ${highlight ? 'text-red-600' : 'text-gray-500'}`}>
        {label}
      </label>
      {textarea ? (
        <textarea
          rows="4"
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-bold outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
        />
      ) : (
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          className={`w-full rounded-xl border px-4 py-3 text-sm font-bold outline-none focus:bg-white focus:ring-4 ${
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

function KVRows({ rows, setRows, type, addText, labelPH, valuePH }) {
  const update = (index, key, value) =>
    setRows((prev) => ({
      ...prev,
      [type]: prev[type].map((row, rIdx) => (rIdx === index ? { ...row, [key]: value } : row)),
    }));
  const remove = (index) =>
    setRows((prev) => {
      const next = prev[type].filter((_, rIdx) => rIdx !== index);
      return { ...prev, [type]: next.length ? next : [{ label: '', value: '' }] };
    });

  return (
    <>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={`${type}-${index}`} className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3 md:grid-cols-12">
            <input
              value={row.label}
              onChange={(e) => update(index, 'label', e.target.value)}
              placeholder={labelPH}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold outline-none md:col-span-5"
            />
            <input
              value={row.value}
              onChange={(e) => update(index, 'value', e.target.value)}
              placeholder={valuePH}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold outline-none md:col-span-6"
            />
            <button
              type="button"
              onClick={() => remove(index)}
              className="rounded-xl border border-red-100 bg-white p-2 text-red-500 flex items-center justify-center md:col-span-1"
              aria-label="Remove row"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setRows((prev) => ({ ...prev, [type]: [...prev[type], { label: '', value: '' }] }))}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gray-950 px-4 py-2 text-xs font-black text-white"
      >
        <Plus size={14} />
        {addText}
      </button>
    </>
  );
}

function ListRows({ rows, setRows, type, addText, placeholder }) {
  const update = (index, value) =>
    setRows((prev) => ({
      ...prev,
      [type]: prev[type].map((row, rIdx) => (rIdx === index ? value : row)),
    }));
  const remove = (index) =>
    setRows((prev) => {
      const next = prev[type].filter((_, rIdx) => rIdx !== index);
      return { ...prev, [type]: next.length ? next : [''] };
    });

  return (
    <>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={`${type}-${index}`} className="grid grid-cols-12 gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3">
            <span className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-xs font-black sm:flex">
              {index + 1}
            </span>
            <input
              value={row}
              onChange={(e) => update(index, e.target.value)}
              placeholder={placeholder}
              className="col-span-10 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold outline-none sm:col-span-10"
            />
            <button
              type="button"
              onClick={() => remove(index)}
              className="col-span-2 rounded-xl border border-red-100 bg-white p-2 text-red-500 flex items-center justify-center sm:col-span-1"
              aria-label="Remove item"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setRows((prev) => ({ ...prev, [type]: [...prev[type], ''] }))}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gray-950 px-4 py-2 text-xs font-black text-white"
      >
        <Plus size={14} />
        {addText}
      </button>
    </>
  );
}

function AdminLoginScreen({ password, setPassword, loading, error, onSubmit }) {
  return (
    <div className="min-h-screen bg-[#071426] flex items-center justify-center px-4 font-sans">
      <div className="w-full max-w-md rounded-[2rem] bg-white p-7 shadow-2xl border border-white/10">
        <div className="mx-auto mb-5 h-16 w-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
          <LockKeyhole size={34} />
        </div>
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-gray-950">Edufills Exam Admin</h1>
          <p className="mt-2 text-sm font-semibold text-gray-500">
            Enter your Exam Admin Token / Password (or sign in via /admin first).
          </p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-black uppercase tracking-widest text-gray-500">
              Admin Token / Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              placeholder="Enter admin password"
              className="w-full rounded-xl border border-gray-200 px-4 py-3.5 text-sm font-bold outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </div>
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
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Checking...
              </>
            ) : (
              <>
                <LockKeyhole size={18} /> Unlock Admin Panel
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AddExamAlert() {
  const [adminToken, setAdminToken] = useState(getSavedAdminToken);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoginLoading, setAdminLoginLoading] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState('');

  const [tab, setTab] = useState('table');
  const [form, setForm] = useState(initForm);
  const [rows, setRows] = useState(createDefaultRows);
  const [slugEditedManually, setSlugEditedManually] = useState(false);

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visibilityFilter, setVisibilityFilter] = useState('All');
  const [inlineBusyId, setInlineBusyId] = useState(null);

  // Edit & Auto-Notification State
  const [editId, setEditId] = useState(null);
  const [editBaseline, setEditBaseline] = useState(null);
  const [sendAutoNotification, setSendAutoNotification] = useState(false);
  const [autoSuggested, setAutoSuggested] = useState(false);
  const [manualNotifChoice, setManualNotifChoice] = useState(null);

  const [importing, setImporting] = useState(false);
  const [autoPublishImport, setAutoPublishImport] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user || null);
    });
    return () => unsub();
  }, []);

  const hasAuth = Boolean(adminToken || firebaseUser);

  const getAuthConfig = async () => {
    if (adminToken) {
      return { headers: { Authorization: `Bearer ${adminToken}` } };
    }
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      return { headers: { Authorization: `Bearer ${idToken}` } };
    }
    throw new Error('Admin session expired. Please login again.');
  };

  // Smart Auto-Notification defaults & auto-suggestion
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
      form.stageStatus !== editBaseline?.stageStatus ||
      form.lastDateToApply !== editBaseline?.lastDateToApply ||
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
    form.stageStatus,
    form.lastDateToApply,
    form.examDate,
    form.admitCardDate,
    editId,
    editBaseline,
    manualNotifChoice,
  ]);

  const officialDomainPreview = useMemo(() => {
    const url = form.officialUrl || form.officialWebsite || form.applyOnlineLink || form.notificationLink;
    return extractHttpsHost(url) || 'Auto-extracted from Official URL';
  }, [form.officialUrl, form.officialWebsite, form.applyOnlineLink, form.notificationLink]);

  const handleAdminLogout = async () => {
    clearAdminToken();
    setAdminToken('');
    setAdminPassword('');
    setAdminLoginError('');
    setExams([]);
    setForm(initForm);
    setRows(createDefaultRows());
    setEditId(null);
    setEditBaseline(null);
    setTab('table');
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
  };

  const fetchExams = async () => {
    if (!hasAuth) return;
    setFetching(true);
    try {
      const config = await getAuthConfig();
      const response = await axios.get(`${API_BASE}/api/exams/admin`, config);
      setExams(Array.isArray(response.data) ? response.data : response.data?.exams || response.data?.data || []);
    } catch (error) {
      if (isAuthError(error)) {
        clearAdminToken();
        setAdminToken('');
        setAdminLoginError('Invalid or expired admin session. Please sign in again.');
        return;
      }
      setMessage({ text: getErrorMessage(error, 'Unable to fetch exam records.'), type: 'error' });
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (hasAuth) {
      fetchExams();
    }
  }, [adminToken, firebaseUser?.uid]);

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    const token = adminPassword.trim();
    if (!token) return setAdminLoginError('Please enter admin password.');

    setAdminLoginLoading(true);
    setAdminLoginError('');

    try {
      const response = await axios.get(`${API_BASE}/api/exams/admin`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const examData = Array.isArray(response.data) ? response.data : response.data?.exams || response.data?.data || [];
      saveAdminToken(token);
      setAdminToken(token);
      setAdminPassword('');
      setExams(examData);
    } catch (error) {
      clearAdminToken();
      setAdminToken('');
      if (isAuthError(error)) {
        setAdminLoginError('Wrong admin password.');
      } else {
        setAdminLoginError(getErrorMessage(error, 'Admin login failed. Backend check karein.'));
      }
    } finally {
      setAdminLoginLoading(false);
    }
  };

  const onChange = (event) => {
    const { name, value } = event.target;
    if (name === 'slug') {
      setSlugEditedManually(true);
    }
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'title' && !slugEditedManually) {
        next.slug = slugify(value);
      }
      if (name === 'conductingBody') {
        next.department = value;
      }
      return next;
    });
  };

  const toggleExtraTag = (tag) => {
    setForm((prev) => {
      const exists = prev.extraTags.includes(tag);
      return {
        ...prev,
        extraTags: exists ? prev.extraTags.filter((t) => t !== tag) : [...prev.extraTags, tag],
      };
    });
  };

  const generateSEO = () => setForm((prev) => ({ ...prev, ...autoSEO(prev, rows) }));

  const buildPayloadFromState = (sourceForm, sourceRows, publishOverride = null, notifyOverride = null) => {
    const seo = autoSEO(sourceForm, sourceRows);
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

    const categoryList = [sourceForm.primaryCategory, ...sourceForm.extraTags].filter(Boolean);
    const cleanBody = sanitizeText(sourceForm.conductingBody || sourceForm.department, 160);
    const cleanOfficial = sanitizeText(sourceForm.officialUrl, 1200);
    const cleanSummary = sanitizeText(sourceForm.shortDescription, 2000);

    return {
      title: sanitizeText(sourceForm.title, 180),
      slug: slugify(sourceForm.slug || sourceForm.title),
      conductingBody: cleanBody,
      board: cleanBody,
      department: cleanBody,
      category: Array.from(new Set(categoryList)).join(', '),
      stageStatus: sourceForm.stageStatus || 'Open',
      status: sourceForm.stageStatus === 'Closed' ? 'Expired' : 'Active',
      shortInfo: cleanSummary,
      shortDescription: cleanSummary,
      overview: cleanSummary,
      notificationNumber: sanitizeText(sourceForm.notificationNumber, 120),
      postDate: sourceForm.notificationDate || null,
      notificationDate: sourceForm.notificationDate || null,
      startDate: sourceForm.applicationStartDate || null,
      applicationStartDate: sourceForm.applicationStartDate || null,
      lastDate: sourceForm.lastDateToApply || null,
      lastDateToApply: sourceForm.lastDateToApply || null,
      payFeeLastDate: sourceForm.feeLastDate || null,
      feeLastDate: sourceForm.feeLastDate || null,
      correctionWindow: sanitizeText(sourceForm.correctionWindow, 200),
      admitCardDate: sanitizeText(sourceForm.admitCardDate, 160),
      examDate: sanitizeText(sourceForm.examDate, 160),
      applicationFee: serializeKV(sourceRows.feeRows, 'Fee'),
      paymentMode: sanitizeText(sourceForm.paymentMode, 500),
      ageLimit: serializeKV(sourceRows.ageRows, 'Age'),
      totalVacancies: serializeKV(sourceRows.vacancyRows, 'Vacancy') || sanitizeText(sourceForm.seats, 240),
      seats: sanitizeText(sourceForm.seats, 240),
      qualification: serializeList(sourceRows.qualificationRows),
      eligibility: serializeList(sourceRows.qualificationRows),
      selectionProcess: sanitizeText(sourceForm.selectionProcess, 4000),
      examPattern: sanitizeText(sourceForm.selectionProcess, 4000),
      howToApply: serializeList(sourceRows.howRows),
      importantInstructions: serializeList(sourceRows.instructionRows),
      officialLink: cleanOfficial,
      officialUrl: cleanOfficial,
      applyOnlineLink: sanitizeText(sourceForm.applyOnlineLink, 1200) || cleanOfficial,
      notificationLink: sanitizeText(sourceForm.notificationLink, 1200),
      syllabusLink: sanitizeText(sourceForm.syllabusLink, 1200),
      officialWebsite: sanitizeText(sourceForm.officialWebsite, 1200) || (extractHttpsHost(cleanOfficial) ? `https://${extractHttpsHost(cleanOfficial)}` : ''),
      officialSourceDomain: extractHttpsHost(cleanOfficial),
      seoTitle: sourceForm.seoTitle || seo.seoTitle,
      metaDescription: sourceForm.metaDescription || seo.metaDescription,
      keywords: sourceForm.keywords || seo.keywords,
      ogImage: sanitizeText(sourceForm.ogImage, 1200),
      canonicalUrl: sourceForm.canonicalUrl || seo.canonicalUrl,
      robots: sourceForm.robots === 'noindex, nofollow' ? 'noindex, nofollow' : 'index, follow',
      isPublished: effectivePublished,
      sendAutoNotification: effectiveNotify,
    };
  };

  const validate = (currentPayload) => {
    if (!hasAuth) return 'Admin session expired. Please login again.';
    if (!currentPayload.title) return 'Exam title is required.';
    if (!currentPayload.conductingBody) return 'Conducting Body / Board is required.';
    if (!currentPayload.slug) return 'Slug is required.';
    if (!currentPayload.shortDescription) return 'Overview / short description is required.';

    const urlErr = validateHttpsUrl(currentPayload.officialUrl, true);
    if (urlErr) return `Official Portal URL: ${urlErr}`;

    for (const [label, link] of [
      ['Apply Online Link', currentPayload.applyOnlineLink],
      ['Notification PDF Link', currentPayload.notificationLink],
      ['Syllabus Link', currentPayload.syllabusLink],
      ['Official Website', currentPayload.officialWebsite],
    ]) {
      const err = validateHttpsUrl(link, false);
      if (err) return `${label}: ${err}`;
    }

    return '';
  };

  const cancel = () => {
    setForm(initForm);
    setRows(createDefaultRows());
    setEditId(null);
    setEditBaseline(null);
    setSlugEditedManually(false);
    setSendAutoNotification(false);
    setAutoSuggested(false);
    setManualNotifChoice(null);
  };

  const handleSave = async (publishState = null) => {
    const currentPayload = buildPayloadFromState(form, rows, publishState);
    const error = validate(currentPayload);

    if (error) {
      setMessage({ text: error, type: 'error' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setLoading(true);
    try {
      const config = await getAuthConfig();
      let response;
      if (editId) {
        response = await axios.put(`${API_BASE}/api/exams/${editId}`, currentPayload, config);
      } else {
        response = await axios.post(`${API_BASE}/api/exams`, currentPayload, config);
      }

      const notified = Boolean(response?.data?.notificationTriggered || currentPayload.sendAutoNotification);
      setMessage({
        text: !currentPayload.isPublished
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
    } catch (errorObject) {
      if (isAuthError(errorObject)) {
        clearAdminToken();
        setAdminToken('');
        setAdminLoginError('Admin session expired. Please sign in again.');
        return;
      }
      setMessage({ text: getErrorMessage(errorObject, 'Save failed.'), type: 'error' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  const publishImportedExam = async (sourceForm, sourceRows) => {
    const currentPayload = buildPayloadFromState(sourceForm, sourceRows, true, true);
    const error = validate(currentPayload);
    if (error) return setMessage({ text: error, type: 'error' });
    setLoading(true);
    try {
      const config = await getAuthConfig();
      await axios.post(`${API_BASE}/api/exams`, currentPayload, config);
      setMessage({ text: 'Imported exam published & automatic notification triggered!', type: 'success' });
      cancel();
      await fetchExams();
      setTab('table');
    } catch (errorObject) {
      setMessage({ text: getErrorMessage(errorObject, 'Import publish failed.'), type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleImportJsonFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setMessage({ text: '', type: '' });
    try {
      const rawJson = await readJsonFile(file);
      const { nextForm, nextRows } = normalizeImportedExam(rawJson);
      setForm(nextForm);
      setRows(nextRows);
      setEditId(null);
      setEditBaseline(null);
      setManualNotifChoice(null);
      setTab('form');
      if (autoPublishImport) {
        await publishImportedExam(nextForm, nextRows);
      } else {
        setMessage({ text: 'JSON imported successfully. Review sections and save or publish.', type: 'success' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setMessage({ text: error.message || 'Import failed.', type: 'error' });
    } finally {
      setImporting(false);
    }
  };

  const copyImportTemplate = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(EXAM_IMPORT_TEMPLATE, null, 2));
      setMessage({ text: 'JSON template copied to clipboard.', type: 'success' });
    } catch {
      setMessage({ text: 'Could not copy template. Browser clipboard permission blocked.', type: 'error' });
    }
  };

  const loadExamIntoForm = (exam, asDuplicate = false) => {
    const { primary, extras } = parseCategories(exam.category);
    const stageStatus = computeDisplayStage(exam);
    const lastDateStr = toDate(exam.lastDate || exam.lastDateToApply);
    const isPub = asDuplicate ? false : exam.isPublished !== false;

    const loadedForm = {
      ...initForm,
      title: asDuplicate ? `${exam.title} (Copy)` : exam.title || '',
      slug: asDuplicate ? `${slugify(exam.slug || exam.title)}-copy` : exam.slug || '',
      conductingBody: exam.conductingBody || exam.board || exam.department || '',
      department: exam.department || exam.conductingBody || '',
      primaryCategory: primary,
      extraTags: extras,
      stageStatus,
      shortDescription: exam.shortDescription || exam.overview || exam.shortInfo || '',
      notificationNumber: exam.notificationNumber || '',
      notificationDate: toDate(exam.postDate || exam.notificationDate),
      applicationStartDate: toDate(exam.startDate || exam.applicationStartDate),
      lastDateToApply: lastDateStr,
      feeLastDate: toDate(exam.payFeeLastDate || exam.feeLastDate),
      correctionWindow: exam.correctionWindow || '',
      admitCardDate: exam.admitCardDate || '',
      examDate: exam.examDate || '',
      paymentMode: exam.paymentMode || initForm.paymentMode,
      seats: exam.seats || '',
      selectionProcess: exam.selectionProcess || exam.examPattern || '',
      officialUrl: exam.officialLink || exam.officialUrl || exam.applyOnlineLink || exam.officialWebsite || '',
      applyOnlineLink: exam.applyOnlineLink || '',
      notificationLink: exam.notificationLink || '',
      syllabusLink: exam.syllabusLink || '',
      officialWebsite: exam.officialWebsite || '',
      seoTitle: exam.seoTitle || '',
      metaDescription: exam.metaDescription || '',
      keywords: exam.keywords || '',
      ogImage: exam.ogImage || '',
      canonicalUrl: asDuplicate ? '' : exam.canonicalUrl || '',
      robots: exam.robots || 'index, follow',
      isPublished: isPub,
    };

    setForm(loadedForm);
    setRows({
      feeRows: parseKV(exam.applicationFee, 'Fee').length ? parseKV(exam.applicationFee, 'Fee') : createDefaultRows().feeRows,
      ageRows: parseKV(exam.ageLimit, 'Age').length ? parseKV(exam.ageLimit, 'Age') : createDefaultRows().ageRows,
      vacancyRows: parseKV(exam.totalVacancies, 'Vacancy').length ? parseKV(exam.totalVacancies, 'Vacancy') : createDefaultRows().vacancyRows,
      qualificationRows: splitRows(exam.qualification || exam.eligibility).length
        ? splitRows(exam.qualification || exam.eligibility)
        : [''],
      howRows: splitRows(exam.howToApply).length ? splitRows(exam.howToApply) : createDefaultRows().howRows,
      instructionRows: splitRows(exam.importantInstructions).length
        ? splitRows(exam.importantInstructions)
        : createDefaultRows().instructionRows,
    });

    setSlugEditedManually(!asDuplicate && Boolean(exam.slug));
    setManualNotifChoice(null);
    if (asDuplicate) {
      setEditId(null);
      setEditBaseline(null);
      setSendAutoNotification(false);
      setMessage({ text: `Loaded copy of "${exam.title}" as Draft.`, type: 'success' });
    } else {
      setEditId(exam._id || exam.id);
      setEditBaseline({
        isPublished: exam.isPublished !== false,
        stageStatus,
        lastDateToApply: lastDateStr,
        examDate: exam.examDate || '',
        admitCardDate: exam.admitCardDate || '',
      });
      setSendAutoNotification(false);
    }
    setAutoSuggested(false);
    setTab('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickStageChange = async (exam, nextStage) => {
    const id = exam._id || exam.id;
    const prevExams = exams;
    setInlineBusyId(id);
    setExams((curr) =>
      curr.map((item) =>
        (item._id || item.id) === id
          ? { ...item, stageStatus: nextStage, status: nextStage === 'Closed' ? 'Expired' : 'Active' }
          : item
      )
    );

    try {
      const config = await getAuthConfig();
      const shouldNotify = exam.isPublished !== false && ['Open', 'Admit Card', 'Closing Soon'].includes(nextStage);
      await axios.patch(
        `${API_BASE}/api/exams/${id}/status`,
        {
          stageStatus: nextStage,
          status: nextStage === 'Closed' ? 'Expired' : 'Active',
          sendAutoNotification: shouldNotify,
        },
        config
      );
      setMessage({
        text: shouldNotify
          ? `Status changed to ${nextStage} & notification triggered.`
          : `Status changed to ${nextStage}.`,
        type: 'success',
      });
      await fetchExams();
    } catch (error) {
      setExams(prevExams);
      setMessage({ text: getErrorMessage(error, 'Status update failed. Rolled back.'), type: 'error' });
    } finally {
      setInlineBusyId(null);
    }
  };

  const del = async (id) => {
    if (!id) return;
    if (!window.confirm('Delete this exam alert permanently?')) return;
    const previous = exams;
    setExams((current) => current.filter((item) => item._id !== id && item.id !== id));
    try {
      const config = await getAuthConfig();
      await axios.delete(`${API_BASE}/api/exams/${id}`, config);
      setMessage({ text: 'Exam deleted.', type: 'success' });
    } catch (error) {
      setExams(previous);
      setMessage({ text: getErrorMessage(error, 'Delete failed.'), type: 'error' });
    }
  };

  const filtered = exams.filter((exam) => {
    const bodyText = exam.conductingBody || exam.board || exam.department || '';
    const searchMatch = `${exam.title || ''} ${bodyText} ${exam.category || ''} ${exam.keywords || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());

    const stage = computeDisplayStage(exam);
    const statusMatch = statusFilter === 'All' || stage === statusFilter;

    const { primary } = parseCategories(exam.category);
    const catMatch =
      categoryFilter === 'All' ||
      primary === categoryFilter ||
      String(exam.category || '').toLowerCase().includes(categoryFilter.toLowerCase());

    const isPub = exam.isPublished !== false;
    const visMatch =
      visibilityFilter === 'All' ||
      (visibilityFilter === 'Published' && isPub) ||
      (visibilityFilter === 'Draft' && !isPub);

    const timerStatus = getExpiryTimer(exam.lastDate, exam.status);
    if (timerStatus === 'READY_TO_DELETE') return false;

    return searchMatch && statusMatch && catMatch && visMatch;
  });

  const seoScore = useMemo(
    () =>
      (form.seoTitle ? 25 : 0) +
      (form.metaDescription ? 25 : 0) +
      (form.keywords ? 20 : 0) +
      (form.slug ? 15 : 0) +
      (form.canonicalUrl ? 15 : 0),
    [form]
  );

  const publishedCount = exams.filter((e) => e.isPublished !== false && e.status !== 'Expired').length;
  const draftCount = exams.filter((e) => e.isPublished === false).length;

  if (!hasAuth) {
    return (
      <>
        <Helmet>
          <title>Exam Admin Login | Edufills</title>
          <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
        </Helmet>
        <AdminLoginScreen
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
        {/* Top Bar */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-emerald-700">
              <Sparkles size={13} /> Edufills Admin • Website &amp; App Sync
            </div>
            <h1 className="text-2xl font-black text-gray-900 md:text-3xl">Exams Management</h1>
            <p className="mt-1 text-sm font-medium text-gray-500">
              Structured exam details, official portal verification &amp; automatic EdTech notifications.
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

        {/* Mode Switcher */}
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
            {/* Fast JSON Import */}
            <Card title="Quick JSON Import (Optional)" sub="Upload AI-generated exam JSON to pre-fill all sections cleanly.">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 lg:col-span-2">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-white p-3 text-emerald-600">
                      <Wand2 size={20} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-emerald-900">Fast Exam Import</h4>
                      <p className="mt-1 text-xs font-semibold text-emerald-700">
                        Upload structured JSON to auto-fill overview, dates, fees, eligibility, vacancies, and links.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gray-950 px-5 py-2.5 text-xs font-black text-white">
                      {importing ? <Loader2 size={15} className="animate-spin" /> : <UploadCloud size={15} />}
                      Upload JSON
                      <input type="file" accept=".json,application/json" onChange={handleImportJsonFile} className="hidden" disabled={importing || loading} />
                    </label>
                    <button
                      type="button"
                      onClick={copyImportTemplate}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-black text-emerald-700"
                    >
                      <Copy size={15} /> Copy JSON Template
                    </button>
                  </div>
                </div>
                <div className="rounded-2xl border border-gray-200 bg-white p-4">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={autoPublishImport}
                      onChange={(e) => setAutoPublishImport(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded accent-emerald-600"
                    />
                    <span>
                      <span className="block text-sm font-black text-gray-900">Auto-Publish on Upload</span>
                      <span className="mt-1 block text-xs font-semibold text-gray-500">
                        Keep OFF to review &amp; edit before publishing.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            </Card>

            {/* 1. Basic Overview */}
            <Card title="1. Basic Overview" badge="Required" sub="Core exam identity synced to website cards & mobile Exam Detail screen.">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-7">
                  <Field
                    label="Exam Title *"
                    name="title"
                    value={form.title}
                    onChange={onChange}
                    required
                    placeholder="e.g., NEET UG 2027 / SSC CGL 2027"
                  />
                </div>
                <div className="md:col-span-5">
                  <Field
                    label="Slug (Editable URL)"
                    name="slug"
                    value={form.slug}
                    onChange={onChange}
                    required
                    placeholder="neet-ug-2027"
                  />
                </div>

                <div className="md:col-span-4">
                  <Field
                    label="Conducting Body / Board *"
                    name="conductingBody"
                    value={form.conductingBody}
                    onChange={onChange}
                    required
                    placeholder="e.g., NTA, SSC, UPSC, CBSE, MPESB, IBPS"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">
                    Category *
                  </label>
                  <select
                    name="primaryCategory"
                    value={form.primaryCategory}
                    onChange={onChange}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-bold outline-none focus:bg-white focus:border-emerald-500"
                  >
                    {PRIMARY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">
                    Exam Status *
                  </label>
                  <select
                    name="stageStatus"
                    value={form.stageStatus}
                    onChange={onChange}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-bold outline-none focus:bg-white focus:border-emerald-500"
                  >
                    {EXAM_STAGE_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <Field
                    label="Notification / Advt No."
                    name="notificationNumber"
                    value={form.notificationNumber}
                    onChange={onChange}
                    placeholder="e.g., CEN 01/2027"
                  />
                </div>

                <div className="md:col-span-8">
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">
                    Website Filter Tags (Optional)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EXTRA_WEBSITE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleExtraTag(tag)}
                        className={`px-3 py-1.5 rounded-xl border text-[11px] font-black transition ${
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
                    label="Overview / Short Description *"
                    name="shortDescription"
                    value={form.shortDescription}
                    onChange={onChange}
                    textarea
                    required
                    placeholder="Concise summary of the exam, conducting authority, key highlights..."
                  />
                </div>
              </div>
            </Card>

            {/* 2. Important Dates */}
            <Card title="2. Important Dates" sub="Optional dates can be left blank cleanly (never sends invalid date values).">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Notification Date" name="notificationDate" type="date" value={form.notificationDate} onChange={onChange} />
                <Field label="Application Start Date" name="applicationStartDate" type="date" value={form.applicationStartDate} onChange={onChange} />
                <Field label="Last Date to Apply ★" name="lastDateToApply" type="date" value={form.lastDateToApply} onChange={onChange} highlight />
                <Field label="Fee Payment Last Date" name="feeLastDate" type="date" value={form.feeLastDate} onChange={onChange} />
                <Field label="Correction Window" name="correctionWindow" value={form.correctionWindow} onChange={onChange} placeholder="e.g., 15 Mar – 18 Mar 2027" />
                <Field label="Admit Card Date" name="admitCardDate" value={form.admitCardDate} onChange={onChange} placeholder="e.g., 10 May 2027 / 1 week prior" />
                <div className="sm:col-span-2">
                  <Field label="Exam Date" name="examDate" value={form.examDate} onChange={onChange} placeholder="e.g., 24 May 2027 or May 2027" />
                </div>
              </div>
            </Card>

            {/* 3. Eligibility & Age Limit */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card title="3A. Eligibility & Qualification" sub="Educational qualification, minimum percentage, stream rules.">
                <ListRows
                  rows={rows.qualificationRows}
                  setRows={setRows}
                  type="qualificationRows"
                  addText="Add Eligibility Criteria"
                  placeholder="e.g., Class 12th passed with Physics, Chemistry & Biology (min 50%)"
                />
              </Card>

              <Card title="3B. Age Limit & Relaxation" sub="Minimum age, maximum age & category relaxation rules.">
                <KVRows
                  rows={rows.ageRows}
                  setRows={setRows}
                  type="ageRows"
                  addText="Add Age Rule"
                  labelPH="Minimum Age / OBC Relaxation"
                  valuePH="17 Years / +3 Years"
                />
              </Card>
            </div>

            {/* 4. Application Fee */}
            <Card title="4. Application Fee Breakdown" sub="Category-wise fee (General / OBC / EWS, SC / ST / PwD, Female) and payment modes.">
              <KVRows
                rows={rows.feeRows}
                setRows={setRows}
                type="feeRows"
                addText="Add Fee Category"
                labelPH="General / OBC / EWS"
                valuePH="₹1,000"
              />
              <div className="mt-4">
                <Field
                  label="Payment Modes"
                  name="paymentMode"
                  value={form.paymentMode}
                  onChange={onChange}
                  placeholder="Online: Debit Card / Credit Card / Net Banking / UPI"
                />
              </div>
            </Card>

            {/* 5. Vacancies & Selection Process */}
            <Card title="5. Vacancies, Selection Process & Instructions">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-500">
                    Total Vacancies / Seats Summary (Optional)
                  </label>
                  <div className="mb-3">
                    <Field label="Quick Total Seats" name="seats" value={form.seats} onChange={onChange} placeholder="e.g., 14,582 Posts or 1,08,000 MBBS Seats" />
                  </div>
                  <KVRows
                    rows={rows.vacancyRows}
                    setRows={setRows}
                    type="vacancyRows"
                    addText="Add Post / Seat Row"
                    labelPH="Post / Course Name"
                    valuePH="Seats / Count"
                  />
                </div>

                <div>
                  <Field
                    label="Selection Process / Exam Pattern & Syllabus Highlights"
                    name="selectionProcess"
                    value={form.selectionProcess}
                    onChange={onChange}
                    textarea
                    placeholder="Stage 1: CBT Tier-1 (100 Qs, -0.25 negative marking)&#10;Stage 2: Tier-2 Mains&#10;Stage 3: Document Verification"
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2 border-t border-gray-100 pt-5">
                <div>
                  <p className="mb-2 text-xs font-black uppercase tracking-wider text-gray-600">How to Apply Steps</p>
                  <ListRows rows={rows.howRows} setRows={setRows} type="howRows" addText="Add Apply Step" placeholder="Visit official portal and register..." />
                </div>
                <div>
                  <p className="mb-2 text-xs font-black uppercase tracking-wider text-gray-600">Key Instructions</p>
                  <ListRows rows={rows.instructionRows} setRows={setRows} type="instructionRows" addText="Add Instruction" placeholder="Keep scanned photo and signature ready..." />
                </div>
              </div>
            </Card>

            {/* 6. Official Portal & Visibility + Send Auto-Notification */}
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
                      Use official portals only (e.g., <code>.gov.in</code>, <code>.nic.in</code>, <code>.ac.in</code>).
                    </span>
                  </div>
                </div>

                <Field label="Apply Online Link (Optional)" name="applyOnlineLink" value={form.applyOnlineLink} onChange={onChange} placeholder="https://..." />
                <Field label="Notification PDF Link (Optional)" name="notificationLink" value={form.notificationLink} onChange={onChange} placeholder="https://..." />
                <Field label="Syllabus PDF Link (Optional)" name="syllabusLink" value={form.syllabusLink} onChange={onChange} placeholder="https://..." />
                <Field label="Official Root Website (Optional)" name="officialWebsite" value={form.officialWebsite} onChange={onChange} placeholder="https://..." />
              </div>

              <div className="mt-5 pt-5 border-t border-gray-100 space-y-4">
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
                  Published (Live on Website &amp; Mobile App)
                </label>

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
            <Card title="SEO Settings (Website Search Discovery)" sub={`Current SEO Score: ${seoScore}/100`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                <p className="text-xs font-bold text-emerald-800">Auto-fills SEO title, description &amp; keywords from your exam details.</p>
                <button type="button" onClick={generateSEO} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white">
                  Auto Generate SEO
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2"><Field label={`SEO Title (${form.seoTitle.length}/70)`} name="seoTitle" value={form.seoTitle} onChange={onChange} /></div>
                <div className="md:col-span-2"><Field label={`Meta Description (${form.metaDescription.length}/160)`} name="metaDescription" value={form.metaDescription} onChange={onChange} textarea /></div>
                <div className="md:col-span-2"><Field label="Keywords" name="keywords" value={form.keywords} onChange={onChange} /></div>
                <Field label="Canonical URL" name="canonicalUrl" value={form.canonicalUrl} onChange={onChange} />
                <div>
                  <label className="mb-1.5 block text-[11px] font-black uppercase tracking-widest text-gray-500">Robots</label>
                  <select name="robots" value={form.robots} onChange={onChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-bold outline-none">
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
                      {PRIMARY_CATEGORIES.map((c) => (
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
                    {EXAM_STAGE_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>

                  <select
                    value={visibilityFilter}
                    onChange={(e) => setVisibilityFilter(e.target.value)}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs font-black text-gray-700 outline-none"
                  >
                    <option value="All">State: All</option>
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
                      <th className="px-4 py-3.5">Exam Date</th>
                      <th className="px-4 py-3.5">Official Domain</th>
                      <th className="px-4 py-3.5">Visibility</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100 text-sm">
                    {filtered.map((exam) => {
                      const id = exam._id || exam.id;
                      const stage = computeDisplayStage(exam);
                      const { primary } = parseCategories(exam.category);
                      const isPub = exam.isPublished !== false;
                      const domainHost =
                        exam.officialSourceDomain ||
                        extractHttpsHost(exam.officialUrl || exam.officialLink || exam.applyOnlineLink || exam.officialWebsite) ||
                        '—';
                      const timerText = getExpiryTimer(exam.lastDate, exam.status);

                      return (
                        <tr key={id} className="hover:bg-gray-50/70">
                          <td className="px-5 py-4 max-w-[280px]">
                            <p className="font-black text-gray-900 truncate">{exam.title}</p>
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
                              onChange={(e) => handleQuickStageChange(exam, e.target.value)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-black outline-none cursor-pointer ${
                                STAGE_BADGE_MAP[stage] || STAGE_BADGE_MAP.Open
                              }`}
                            >
                              {EXAM_STAGE_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                            {stage === 'Closed' && timerText && timerText !== 'READY_TO_DELETE' && (
                              <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-black text-red-600 border border-red-100">
                                <Timer size={10} /> {timerText}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-4 text-xs font-bold text-gray-700 whitespace-nowrap">
                            {exam.lastDate ? new Date(exam.lastDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'TBA'}
                          </td>

                          <td className="px-4 py-4 text-xs font-semibold text-gray-600 whitespace-nowrap">
                            {exam.examDate || 'TBA'}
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
                          No exam alerts found matching your filters.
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
