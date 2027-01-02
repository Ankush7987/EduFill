import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  getDoc,
  updateDoc,
  doc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { agentDb as db, agentAuth as auth } from '../firebase';
import {
  resolveDocumentAccessUrl,
  uploadPrivateDocument,
} from '../utils/vaultDocuments';
import { signInWithCustomToken, signOut as firebaseSignOut, onAuthStateChanged } from 'firebase/auth';
import {
  UserCircle,
  Lock,
  Loader2,
  LogOut,
  CheckCircle,
  Clock,
  FileText,
  X,
  Check,
  IndianRupee,
  Upload,
  PlusCircle,
  Bell,
  UserCheck,
  Coffee,
  Crop as CropIcon,
  Zap,
  Radio,
  Globe,
  AlertCircle,
  MapPin,
  Users,
  LayoutDashboard,
  Search,
  RotateCw,
  Download,
  Edit,
  Ticket,
  CalendarDays,
  Phone,
  Eye,
  Send,
  Mail,
  ShieldCheck,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import PaymentModal from '../components/admin/PaymentModal';
import WalkInModal from '../components/admin/WalkInModal';
import DocumentUploader from '../components/DocumentUploader';
import ReactCrop, { centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import SEO from '../components/SEO';
import { agentApiFetch as liveApiFetch } from '../services/liveApi';
import { toLiveRequestId } from '../utils/liveRequestUtils';
import AgentShell from '../components/agent/AgentShell';
import AgentOverviewTab from '../components/agent/AgentOverviewTab';
import LiveDeskTab from '../components/agent/LiveDeskTab';
import SlotPoolTab from '../components/agent/SlotPoolTab';
import QueueWorkspaceTab from '../components/agent/QueueWorkspaceTab';
import StudentWorkbenchDrawer from '../components/agent/StudentWorkbenchDrawer';

// ==========================================
// 🔧 CONSTANTS & HELPERS
// ==========================================

const LIVE_OFFER_DURATION_MS = 25000;
const VIRTUAL_QUEUE_COLLECTION = '__backend_live_queue__';

const MASTER_TIME_SLOTS = [
  '08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
  '12:00 PM', '12:30 PM', '01:00 PM', '01:30 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM',
  '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM', '07:00 PM', '07:30 PM',
  '08:00 PM', '08:30 PM', '09:00 PM', '09:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM',
];

const DOCUMENT_ITEMS = [
  { key: 'profilePicUrl', label: '🖼️ Passport Photo' },
  { key: 'signatureUrl', label: '✍️ Signature' },
  { key: 'aadharUrl', label: '🪪 Aadhaar Card' },
  { key: 'tenthUrl', label: '📄 10th Marksheet' },
  { key: 'twelfthUrl', label: '📄 12th Marksheet' },
  { key: 'thumbUrl', label: '👍 Thumb Impression' },
  { key: 'domicileUrl', label: '🏠 Niwash Praman' },
  { key: 'casteUrl', label: '📜 Caste Certificate' },
];

const DOCUMENT_ALIASES = {
  profilePicUrl: ['profilePicUrl', 'profilePic', 'profilePhotoUrl', 'photoUrl', 'photo', 'passportPhoto', 'passportPhotoUrl', 'passportUrl', 'imageUrl'],
  signatureUrl: ['signatureUrl', 'signature', 'signUrl', 'sign', 'studentSignatureUrl'],
  aadharUrl: ['aadharUrl', 'aadhaarUrl', 'aadhar', 'aadhaar', 'aadharCardUrl', 'aadhaarCardUrl'],
  tenthUrl: ['tenthUrl', 'tenth', 'class10Url', 'class10', 'marksheet10Url', 'tenthMarksheetUrl', 'tenMarksheetUrl'],
  twelfthUrl: ['twelfthUrl', 'twelfth', 'class12Url', 'class12', 'marksheet12Url', 'twelfthMarksheetUrl', 'twelveMarksheetUrl'],
  thumbUrl: ['thumbUrl', 'thumb', 'thumbImpressionUrl', 'leftThumbUrl', 'rightThumbUrl'],
  domicileUrl: ['domicileUrl', 'domicile', 'niwasUrl', 'niwashUrl', 'residenceCertificateUrl'],
  casteUrl: ['casteUrl', 'caste', 'casteCertificateUrl', 'categoryCertificateUrl'],
};

const ACTIVE_STATUSES = ['Pending', 'Confirmed', 'Arrived', 'In Progress'];

const normalizeQueueDoc = (colName, docData = {}) => {
  if (colName !== 'Slot_Bookings') return docData;
  return {
    ...docData,
    fullName: docData.fullName || docData.name || 'Student',
    mobile: docData.mobile || docData.phone || 'N/A',
    phone: docData.phone || docData.mobile || '',
    exam: docData.exam || docData.formType || docData.examName || 'Slot Booking',
    slotDate: docData.slotDate || docData.selectedDate || getTodayStr(),
    slotTime: docData.slotTime || docData.selectedSlot || '',
    institute: docData.institute || 'Online',
    userId: docData.userId || docData.uid || null,
  };
};

const isRealFirestoreCollection = (colName) =>
  Boolean(colName) && colName !== VIRTUAL_QUEUE_COLLECTION;

const getExactMillis = (ts, fallback = 0) => {
  if (!ts) return fallback;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts === 'number') return ts;
  if (ts.seconds) return ts.seconds * 1000;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
};

const getSafeTime = (ts) => getExactMillis(ts, Date.now());

const sortStudentsByTime = (items = []) =>
  [...items].sort(
    (a, b) =>
      getSafeTime(b?.timestamp || b?.createdAt || b?.acceptedAt) -
      getSafeTime(a?.timestamp || a?.createdAt || a?.acceptedAt)
  );

// ---------- Date helpers (local timezone, YYYY-MM-DD) ----------
const toLocalDateStr = (dateObj) => {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getTodayStr = () => toLocalDateStr(new Date());

const getYesterdayStr = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateStr(d);
};

const normalizeDateStr = (raw = '') => {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(str);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const parsed = Date.parse(str);
  return Number.isNaN(parsed) ? '' : toLocalDateStr(new Date(parsed));
};

const getStudentDateStr = (student = {}) => {
  const fromSlot = normalizeDateStr(student?.slotDate || student?.selectedDate);
  if (fromSlot) return fromSlot;
  const ms = getExactMillis(student?.timestamp || student?.createdAt || student?.acceptedAt, 0);
  return ms ? toLocalDateStr(new Date(ms)) : getTodayStr();
};

const formatDateLabel = (dateStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || 'Unknown Date';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getDateGroupMeta = (dateStr, todayStr, yesterdayStr) => {
  const formatted = formatDateLabel(dateStr);
  if (dateStr === todayStr) return { badge: 'Today', label: formatted, tone: 'today' };
  if (dateStr === yesterdayStr) return { badge: 'Yesterday', label: formatted, tone: 'yesterday' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short' });
    return {
      badge: dateStr > todayStr ? `Upcoming • ${weekday}` : weekday,
      label: formatted,
      tone: dateStr > todayStr ? 'upcoming' : 'other',
    };
  }
  return { badge: 'Date', label: formatted, tone: 'other' };
};

// Digital token jo student ko form bharte time mila tha
const getStudentToken = (student = {}) =>
  String(student?.tokenNumber || student?.digitalToken || student?.token || '').trim();

// ---------- WhatsApp Token Message Builder (Free Official wa.me) ----------
const buildTokenWhatsAppMessage = (student = {}) => {
  const name = student?.fullName || student?.name || 'Student';
  const token = getStudentToken(student) || 'N/A';
  const exam = student?.exam || 'Form Filling';
  const dateStr = getStudentDateStr(student);
  const dateLabel = dateStr ? formatDateLabel(dateStr) : 'Today';
  const slotTime = student?.slotTime || 'As scheduled';
  const isOnline =
    !student?.institute ||
    String(student.institute).toLowerCase().includes('online');
  const centerLine = isOnline
    ? '\n🌐 *Mode:* Online Assistance'
    : `\n📍 *Center:* ${student.institute}`;

  return (
    `Hello *${name}* 👋\n\n` +
    `Your slot with *Edufills* has been confirmed! ✅\n\n` +
    `🎟️ *Digital Token:* ${token}\n` +
    `📝 *Exam / Form:* ${exam}\n` +
    `📅 *Date:* ${dateLabel}\n` +
    `⏰ *Slot Timing:* ${slotTime}` +
    `${centerLine}\n\n` +
    `📌 *Note:* Please keep all your required documents ready and report 10 minutes before your slot time.\n\n` +
    `Thank you for choosing *Edufills* — Fast, Safe & Error-Free Form Filling! 🚀\n` +
    `🌐 https://edufills.com`
  );
};

// ---------- Document helpers ----------
const normalizePhone = (value = '') => String(value || '').replace(/\D/g, '').slice(-10);
const normalizeEmail = (value = '') => String(value || '').trim().toLowerCase();

const extractDocumentUrl = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object') {
    return String(
      value.url ||
      value.secure_url ||
      value.secureUrl ||
      value.downloadURL ||
      value.downloadUrl ||
      value.fileUrl ||
      value.previewUrl ||
      value.path ||
      ''
    ).trim();
  }
  return '';
};

const normalizeDocuments = (...docMaps) => {
  const normalized = {};

  docMaps.forEach((docMap) => {
    if (!docMap || typeof docMap !== 'object') return;

    Object.entries(docMap).forEach(([key, value]) => {
      const url = extractDocumentUrl(value);
      if (url && !normalized[key]) normalized[key] = url;
    });

    Object.entries(DOCUMENT_ALIASES).forEach(([targetKey, aliases]) => {
      if (normalized[targetKey]) return;
      for (const alias of aliases) {
        const url = extractDocumentUrl(docMap[alias]);
        if (url) {
          normalized[targetKey] = url;
          break;
        }
      }
    });
  });

  return normalized;
};

const hasAnyDocuments = (...docMaps) => Object.values(normalizeDocuments(...docMaps)).some(Boolean);

const normalizeLiveOffer = (offer = {}) => ({
  ...offer,
  id: toLiveRequestId(offer),
  backendRequestId: offer.requestId || offer._id || offer.backendRequestId || null,
  firebaseRequestId: offer.firebaseRequestId || null,
  name: offer.name || offer.fullName || 'Student',
  mobile: offer.mobile || offer.phone || 'N/A',
  exam: offer.exam || 'N/A',
  documents: normalizeDocuments(offer.documents, offer.vaultDocuments),
  vaultDocuments: normalizeDocuments(offer.vaultDocuments, offer.documents),
  offerExpiresAt: offer.expiresAt || offer.offerExpiresAt || null,
});

const buildPhoneCandidates = (...values) => {
  const candidates = new Set();

  values.forEach((value) => {
    if (!value) return;
    const raw = String(value).trim();
    const normalized = normalizePhone(raw);
    if (raw) candidates.add(raw);
    if (normalized) {
      candidates.add(normalized);
      candidates.add(`+91${normalized}`);
      candidates.add(`91${normalized}`);
      candidates.add(Number(normalized));
    }
  });

  return Array.from(candidates).filter(Boolean);
};

const getFirstUserByField = async (field, values) => {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue;
    try {
      const snap = await getDocs(query(collection(db, 'Users'), where(field, '==', value)));
      if (!snap.empty) return snap.docs[0];
    } catch (error) {
      console.warn(`Users lookup failed for ${field}:`, error);
    }
  }
  return null;
};

const vaultDocumentLookupCache = new Map();

const resolveStudentVaultDocuments = async (student) => {
  const existingDocs = normalizeDocuments(student?.documents, student?.vaultDocuments);
  if (hasAnyDocuments(existingDocs)) {
    return {
      ...student,
      documents: existingDocs,
      vaultDocuments: normalizeDocuments(student?.vaultDocuments, existingDocs),
    };
  }

  const cacheKey = [
    student?.collectionName,
    student?.id,
    student?.liveRequestId,
    student?.userId,
    student?.uid,
    student?.studentId,
    normalizePhone(student?.mobile || student?.phone || student?.contactNo || student?.whatsapp || student?.whatsappNumber),
    normalizeEmail(student?.email || student?.userEmail),
  ].filter(Boolean).join('|');

  if (cacheKey && vaultDocumentLookupCache.has(cacheKey)) {
    const cached = vaultDocumentLookupCache.get(cacheKey);
    return {
      ...student,
      ...cached,
      documents: normalizeDocuments(cached?.documents, cached?.vaultDocuments),
      vaultDocuments: normalizeDocuments(cached?.vaultDocuments, cached?.documents),
    };
  }

  // Only inspect explicitly shared booking documents — NEVER pull unshared Vault docs from Users/{uid}
  if (student?.sharedWithAgent === false && !hasAnyDocuments(student?.documents)) {
    return { ...student, documents: {}, vaultDocuments: {} };
  }

  let liveRequestData = {};
  if (student?.liveRequestId) {
    try {
      const liveSnap = await getDoc(doc(db, 'Live_Form_Requests', student.liveRequestId));
      if (liveSnap.exists()) liveRequestData = liveSnap.data() || {};
    } catch (error) {
      console.warn('Live request lookup failed:', error);
    }
  }

  const liveSharedExplicit =
    liveRequestData.sharedWithAgent === true ||
    hasAnyDocuments(liveRequestData.documents);
  const liveDocs = liveSharedExplicit
    ? normalizeDocuments(liveRequestData.documents, liveRequestData.vaultDocuments)
    : {};
  if (hasAnyDocuments(liveDocs)) {
    const enrichedFromLive = {
      ...student,
      userId: student?.userId || liveRequestData.userId || liveRequestData.uid || null,
      userEmail: student?.userEmail || liveRequestData.userEmail || liveRequestData.email || '',
      documents: liveDocs,
      vaultDocuments: liveDocs,
      sharedWithAgent: true,
      vaultUserId: student?.vaultUserId || liveRequestData.userId || liveRequestData.uid || null,
      documentSource: liveRequestData.documentSource || 'student_shared',
    };

    if (isRealFirestoreCollection(student?.collectionName) && student?.id) {
      try {
        await updateDoc(doc(db, student.collectionName, student.id), {
          userId: enrichedFromLive.userId || null,
          userEmail: enrichedFromLive.userEmail || '',
          documents: liveDocs,
          vaultDocuments: liveDocs,
          sharedWithAgent: true,
          vaultUserId: enrichedFromLive.vaultUserId || null,
          documentSource: enrichedFromLive.documentSource,
        });
      } catch (error) {
        console.warn('Queue document live sync failed:', error);
      }
    }

    if (cacheKey) vaultDocumentLookupCache.set(cacheKey, enrichedFromLive);
    return enrichedFromLive;
  }

  return student;
};

// ==========================================
// 🧩 SUB-COMPONENTS
// ==========================================

const AgentLogin = ({
  agentName,
  setAgentName,
  agentEmail,
  setAgentEmail,
  pin,
  setPin,
  otpCode,
  setOtpCode,
  otpChallenge,
  resendCooldown,
  onBackToCredentials,
  onResendOtp,
  handleLogin,
  handleVerifyOtp,
  loggingIn,
  error,
  emailMissingNotice,
}) => (
  <div className="min-h-screen flex items-center justify-center bg-[#07111F] p-4 relative overflow-hidden selection:bg-emerald-500/30">
    <SEO title="Agent Login | Edufills Secure Access" url="/agent" noindex={true} />
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.16),transparent_24%)]"></div>
    <div className="absolute inset-0 opacity-[0.08] bg-[linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] bg-[size:40px_40px]"></div>

    <div className="max-w-md w-full bg-white/8 backdrop-blur-2xl border border-white/10 rounded-[2rem] shadow-2xl overflow-hidden relative z-10 animate-in fade-in zoom-in-95 duration-500">
      <div className="p-8 pb-6 text-center border-b border-white/10 bg-gradient-to-r from-white/5 to-transparent">
        <div className="relative mx-auto mb-5 flex items-center justify-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-xl border border-emerald-100 overflow-hidden">
            <img src="/edufill-brand-logo.svg?v=2" alt="Edufills" className="h-9 w-auto object-contain" />
          </div>
          <div className="text-left">
            <h2 className="text-2xl font-black text-white tracking-tight leading-none">
              Edu<span className="text-emerald-400">Fill</span>
            </h2>
            <p className="text-[11px] text-slate-300 font-bold mt-1 tracking-wide">
              Secure Agent Terminal • 2FA Protected
            </p>
          </div>
        </div>
        <p className="text-gray-300 text-sm mt-2 font-medium">
          {otpChallenge
            ? `Verify the 6-digit OTP sent to ${otpChallenge.maskedEmail}`
            : 'Verify your Name, Official Email, Access PIN & Email OTP to enter.'}
        </p>
      </div>

      {otpChallenge ? (
        <form onSubmit={handleVerifyOtp} className="p-6 sm:p-8 space-y-5">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-3 rounded-xl text-sm font-bold text-center flex items-center justify-center gap-2">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-3.5 text-emerald-200 text-xs font-bold flex items-start gap-2.5">
            <ShieldCheck size={17} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-emerald-300">Email OTP Sent</p>
              <p className="mt-0.5 text-emerald-200/85">
                6-digit verification code aapki registered mail <strong>{otpChallenge.maskedEmail}</strong> par bheja gaya hai (valid for 5 min).
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-300 uppercase tracking-widest mb-1.5 ml-1">
              6-Digit Email OTP
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoFocus
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full bg-black/25 border border-white/15 focus:border-emerald-500 text-white rounded-xl py-3.5 px-4 outline-none font-black text-center tracking-[0.55em] text-xl transition-all placeholder:text-slate-500 placeholder:tracking-normal placeholder:font-bold"
              placeholder="000000"
            />
          </div>

          <button
            disabled={loggingIn || otpCode.length !== 6}
            type="submit"
            className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-black py-4 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95"
          >
            {loggingIn ? <Loader2 size={20} className="animate-spin" /> : 'Verify OTP & Open Terminal'}
          </button>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={onBackToCredentials}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white"
            >
              <ArrowLeft size={14} /> Change Details
            </button>

            <button
              type="button"
              disabled={loggingIn || resendCooldown > 0}
              onClick={onResendOtp}
              className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
            >
              <RefreshCw size={13} />
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleLogin} className="p-6 sm:p-8 space-y-4">
          {emailMissingNotice && (
            <div className="bg-amber-500/15 border border-amber-400/35 text-amber-200 p-3.5 rounded-xl text-xs font-bold flex items-start gap-2.5">
              <AlertCircle size={16} className="text-amber-300 shrink-0 mt-0.5" />
              <span>{emailMissingNotice}</span>
            </div>
          )}

          {error && !emailMissingNotice && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-3 rounded-xl text-sm font-bold text-center flex items-center justify-center gap-2">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-slate-300 uppercase tracking-widest mb-1.5 ml-1">
              Agent ID / Name
            </label>
            <div className="relative">
              <UserCircle className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                required
                autoComplete="username"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                className="w-full bg-black/20 border border-white/10 focus:border-emerald-500 focus:bg-black/35 text-white rounded-xl py-3.5 pl-11 pr-4 outline-none font-bold transition-all placeholder:text-slate-500"
                placeholder="Enter full name"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-300 uppercase tracking-widest mb-1.5 ml-1">
              Registered Email
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="email"
                required
                autoComplete="email"
                value={agentEmail}
                onChange={(e) => setAgentEmail(e.target.value)}
                className="w-full bg-black/20 border border-white/10 focus:border-emerald-500 focus:bg-black/35 text-white rounded-xl py-3.5 pl-11 pr-4 outline-none font-bold transition-all placeholder:text-slate-500"
                placeholder="agent@gmail.com"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-300 uppercase tracking-widest mb-1.5 ml-1">
              Access PIN
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="password"
                required
                maxLength={12}
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full bg-black/20 border border-white/10 focus:border-emerald-500 focus:bg-black/35 text-white rounded-xl py-3.5 pl-11 pr-4 outline-none font-black tracking-[0.5em] text-lg transition-all placeholder:text-slate-500 placeholder:tracking-normal placeholder:font-bold"
                placeholder="••••"
              />
            </div>
          </div>

          <button
            disabled={loggingIn}
            type="submit"
            className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black py-4 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95 mt-4"
          >
            {loggingIn ? <Loader2 size={20} className="animate-spin" /> : 'Send Email OTP & Continue'}
          </button>
        </form>
      )}
    </div>
  </div>
);

// -------------------------------------------------------------
// 🚀 MAIN AGENT PANEL CONTROLLER
// -------------------------------------------------------------
export default function AgentPanel() {
  const todayStr = getTodayStr();
  const yesterdayStr = getYesterdayStr();

  const [isInitializing, setIsInitializing] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [pin, setPin] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpChallenge, setOtpChallenge] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [emailMissingNotice, setEmailMissingNotice] = useState('');
  const [error, setError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);
  const [agentData, setAgentData] = useState(null);

  const [assignedStudents, setAssignedStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search + Date-wise + Status filters (lifted so AgentStats stays synced)
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // all | today | yesterday | custom
  const [customDate, setCustomDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | pending | completed
  const [activeTab, setActiveTab] = useState('overview');
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const [isLiveOnline, setIsLiveOnline] = useState(false);
  const [liveRequests, setLiveRequests] = useState([]);
  const [slotRequests, setSlotRequests] = useState([]);
  const [loadingSlotRequests, setLoadingSlotRequests] = useState(false);
  const [acceptingSlotId, setAcceptingSlotId] = useState(null);
  const [acceptingId, setAcceptingId] = useState(null);
  const [cancelingLiveId, setCancelingLiveId] = useState(null);
  const autoSkipInProgressRef = useRef(null);
  const isAgentBusyRef = useRef(false);
  const queueSnapshotVersionRef = useRef(0);
  const liveOfferIdsRef = useRef('');
  const loginInFlightRef = useRef(false);
  const [pendingQueueTick, setPendingQueueTick] = useState(0);

  const completedOverridesRef = useRef(new Map());
  const pendingAcceptedStudentsRef = useRef(new Map());

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('edufill_completed_form_overrides') || '[]');
      const cleanEntries = (Array.isArray(saved) ? saved : []).filter(([key, value]) => {
        if (!key || String(key).startsWith('mobile:')) return false;
        if (!value || value.status !== 'Completed') return false;
        return true;
      });
      completedOverridesRef.current = new Map(cleanEntries);
      localStorage.setItem('edufill_completed_form_overrides', JSON.stringify(cleanEntries.slice(-300)));
    } catch (_) {
      completedOverridesRef.current = new Map();
    }
  }, []);

  // ---------- Override / identity helpers ----------
  const getStudentOverrideKeys = (student = {}) => {
    const keys = [];
    const { collectionName, id, liveRequestId, backendRequestId, firebaseRequestId } = student || {};
    if (collectionName && id) keys.push(`${collectionName}:${id}`);
    if (liveRequestId) keys.push(`live:${liveRequestId}`);
    if (backendRequestId) keys.push(`backend:${backendRequestId}`);
    if (firebaseRequestId) keys.push(`firebase:${firebaseRequestId}`);
    return [...new Set(keys.filter(Boolean))];
  };

  const persistOverrides = (limit) => {
    try {
      localStorage.setItem(
        'edufill_completed_form_overrides',
        JSON.stringify(Array.from(completedOverridesRef.current.entries()).slice(-limit))
      );
    } catch (_) {}
  };

  const saveCompletedOverride = (student = {}, updates = {}) => {
    const finalUpdates = {
      status: 'Completed',
      completed: true,
      isCompleted: true,
      completedAt: updates.completedAt || new Date().toISOString(),
      applicationNumber: updates.applicationNumber || student?.applicationNumber || 'N/A',
      completedBy: updates.completedBy || agentData?.name || student?.assignedTo || null,
    };

    getStudentOverrideKeys(student).forEach((key) => {
      completedOverridesRef.current.set(key, finalUpdates);
    });

    persistOverrides(500);
    return finalUpdates;
  };

  const clearCompletedOverride = (student = {}) => {
    getStudentOverrideKeys(student).forEach((key) => {
      completedOverridesRef.current.delete(key);
    });
    persistOverrides(300);
  };

  const applyCompletedOverride = (student = {}) => {
    const rawStatus = String(student?.status || '').toLowerCase();
    const isActiveStudent =
      rawStatus === 'pending' ||
      rawStatus === 'accepted' ||
      rawStatus === 'arrived' ||
      rawStatus === 'in progress' ||
      rawStatus === 'in_progress';

    if (isActiveStudent && student?.completed !== true && student?.isCompleted !== true) {
      return student;
    }

    for (const key of getStudentOverrideKeys(student)) {
      const override = completedOverridesRef.current.get(key);
      if (override) return { ...student, ...override };
    }
    return student;
  };

  const getQueueIdentityKeys = (student = {}) => {
    const keys = [];
    if (student?.collectionName && student?.id) keys.push(`${student.collectionName}:${student.id}`);
    if (student?.backendRequestId) keys.push(`backend:${student.backendRequestId}`);
    if (student?.liveRequestId) keys.push(`live:${student.liveRequestId}`);
    if (student?.firebaseRequestId) keys.push(`firebase:${student.firebaseRequestId}`);
    return [...new Set(keys.filter(Boolean))];
  };

  const sameQueueStudent = (a = {}, b = {}) => {
    const aKeys = new Set(getQueueIdentityKeys(a));
    return getQueueIdentityKeys(b).some((key) => aKeys.has(key));
  };

  const persistPendingAccepted = () => {
    try {
      const all = JSON.parse(localStorage.getItem('edufill_pending_accepted_students') || '{}');
      const agentKey = agentData?.id || agentData?.name || 'default';
      all[agentKey] = Array.from(pendingAcceptedStudentsRef.current.entries()).slice(-50);
      localStorage.setItem('edufill_pending_accepted_students', JSON.stringify(all));
    } catch (_) {}
  };

  const storePendingAcceptedStudent = (student = {}) => {
    const key =
      student?.backendRequestId ||
      student?.liveRequestId ||
      student?.firebaseRequestId ||
      `${student?.collectionName || 'local'}:${student?.id || Date.now()}`;

    const activeStudent = {
      ...student,
      id: student?.id || key,
      collectionName: student?.collectionName || VIRTUAL_QUEUE_COLLECTION,
      status: student?.status === 'Completed' ? 'Completed' : student?.status || 'Pending',
      assignedTo: student?.assignedTo || agentData?.name || '',
      _localAccepted: true,
      _savedAt: Date.now(),
    };

    if (activeStudent.status !== 'Completed') {
      clearCompletedOverride(activeStudent);
      activeStudent.completed = false;
      activeStudent.isCompleted = false;
      activeStudent.completedAt = null;
    }

    const safeStudent =
      activeStudent.status === 'Completed' ? applyCompletedOverride(activeStudent) : activeStudent;

    pendingAcceptedStudentsRef.current.set(String(key), safeStudent);
    persistPendingAccepted();

    setLoading(false);
    setPendingQueueTick((tick) => tick + 1);
    return safeStudent;
  };

  const mergePendingAcceptedStudents = (list = []) => {
    const base = (list || []).map(applyCompletedOverride);
    const pending = Array.from(pendingAcceptedStudentsRef.current.values()).map(applyCompletedOverride);

    const merged = [...base];
    pending.forEach((pendingStudent) => {
      if (!merged.some((item) => sameQueueStudent(item, pendingStudent))) {
        merged.push(pendingStudent);
      }
    });

    return sortStudentsByTime(merged);
  };

  const normalizeBackendQueueStudent = (request = {}) => {
    const backendRequestId = toLiveRequestId(request);
    const firebaseRequestId = request.firebaseRequestId || null;
    const docs = normalizeDocuments(request.documents, request.vaultDocuments);
    const isDone = String(request.status || '').toLowerCase() === 'completed';
    const ts = request.acceptedAt || request.createdAt || new Date().toISOString();
    const derivedDate = normalizeDateStr(request.slotDate) || toLocalDateStr(getExactMillis(ts, Date.now())) || todayStr;

    return applyCompletedOverride({
      id: backendRequestId || firebaseRequestId || `backend_${Date.now()}`,
      collectionName: VIRTUAL_QUEUE_COLLECTION,
      fullName: request.name || request.fullName || 'Student',
      mobile: request.mobile || request.phone || 'N/A',
      exam: request.exam || 'N/A',
      institute: 'Online Student (Website)',
      category: request.category || 'General',
      tokenNumber:
        request.tokenNumber ||
        request.digitalToken ||
        `WEB-${String(backendRequestId || Date.now()).slice(-6).toUpperCase()}`,
      status: isDone ? 'Completed' : 'Pending',
      completed: isDone,
      isCompleted: isDone,
      paymentStatus: request.paymentStatus || 'Due',
      paymentAmount: request.paymentAmount || '',
      formFeePaise: Number(request.formFeePaise || 0),
      fillupChargePaise: Number(request.fillupChargePaise || 0),
      paymentId: request.paymentId || '',
      tokenWhatsappSent: Boolean(request.tokenWhatsappSent),
      tokenWhatsappSentAt: request.tokenWhatsappSentAt || null,
      assignedTo: request.acceptedAgentName || request.agentName || agentData?.name || '',
      slotDate: derivedDate,
      slotTime: request.slotTime || 'Live',
      liveRequestId: backendRequestId || firebaseRequestId,
      backendRequestId,
      firebaseRequestId,
      userId: request.firebaseUserId || request.userId || request.vaultUserId || null,
      userEmail: request.userEmail || request.email || '',
      documents: docs,
      vaultDocuments: docs,
      vaultUserId: request.firebaseUserId || request.userId || request.vaultUserId || null,
      documentSource: hasAnyDocuments(docs) ? 'vault' : null,
      timestamp: ts,
      _backendQueueOnly: true,
    });
  };

  const normalizeFirestoreLiveRequestStudent = (id, data = {}) => {
    const docs = normalizeDocuments(data.documents, data.vaultDocuments);
    const isDone = String(data.status || '').toLowerCase() === 'completed';
    const ts = data.acceptedAt || data.timestamp || data.createdAt || new Date().toISOString();
    const derivedDate = normalizeDateStr(data.slotDate) || toLocalDateStr(getExactMillis(ts, Date.now())) || todayStr;

    return applyCompletedOverride({
      id: id || data.backendRequestId || data.liveRequestId || `live_${Date.now()}`,
      collectionName: VIRTUAL_QUEUE_COLLECTION,
      fullName: data.name || data.fullName || 'Student',
      mobile: data.mobile || data.phone || data.userPhone || 'N/A',
      exam: data.exam || 'N/A',
      institute: 'Online Student (Website)',
      category: data.category || 'General',
      tokenNumber:
        data.tokenNumber ||
        data.digitalToken ||
        `WEB-${String(id || data.backendRequestId || Date.now()).slice(-6).toUpperCase()}`,
      status: isDone ? 'Completed' : 'Pending',
      completed: isDone,
      isCompleted: isDone,
      paymentStatus: data.paymentStatus || 'Due',
      paymentAmount: data.paymentAmount || '',
      formFeePaise: Number(data.formFeePaise || 0),
      fillupChargePaise: Number(data.fillupChargePaise || 0),
      paymentId: data.paymentId || '',
      tokenWhatsappSent: Boolean(data.tokenWhatsappSent),
      tokenWhatsappSentAt: data.tokenWhatsappSentAt || null,
      assignedTo: data.agentName || data.assignedTo || agentData?.name || '',
      slotDate: derivedDate,
      slotTime: data.slotTime || 'Live',
      liveRequestId: data.backendRequestId || data.liveRequestId || id,
      backendRequestId: data.backendRequestId || data.liveRequestId || null,
      firebaseRequestId: data.firebaseRequestId || id || null,
      userId: data.userId || data.firebaseUserId || data.vaultUserId || null,
      userEmail: data.userEmail || data.email || '',
      documents: docs,
      vaultDocuments: docs,
      vaultUserId: data.vaultUserId || data.userId || null,
      documentSource: hasAnyDocuments(docs) ? 'vault' : null,
      timestamp: ts,
      _rescuedFromLiveRequest: true,
    });
  };

  // Restore locally saved accepted students after login
  useEffect(() => {
    if (!isAuthenticated || !agentData?.id) return;

    try {
      const all = JSON.parse(localStorage.getItem('edufill_pending_accepted_students') || '{}');
      const saved = all[agentData.id] || all[agentData.name] || [];
      if (Array.isArray(saved) && saved.length) {
        const cleaned = saved.map(([key, student]) => {
          const isCompleted = String(student?.status || '').toLowerCase() === 'completed';
          return [
            key,
            isCompleted
              ? student
              : { ...student, status: 'Pending', completed: false, isCompleted: false, completedAt: null },
          ];
        });

        pendingAcceptedStudentsRef.current = new Map(cleaned);
        setAssignedStudents((prev) => mergePendingAcceptedStudents(prev));
        setLoading(false);
        setPendingQueueTick((tick) => tick + 1);
      }
    } catch (_) {}
  }, [isAuthenticated, agentData?.id, agentData?.name]);

  const isOnlineAgent =
    agentData?.institute?.toLowerCase()?.includes('online') ||
    agentData?.agentType === 'online' ||
    agentData?.isOnlineAgent === true ||
    false;

  const visibleAssignedStudents = useMemo(
    () => mergePendingAcceptedStudents(assignedStudents),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assignedStudents, pendingQueueTick]
  );

  // Date counts for quick filter chips
  const dateCounts = useMemo(() => {
    let today = 0;
    let yesterday = 0;
    visibleAssignedStudents.forEach((s) => {
      const d = getStudentDateStr(s);
      if (d === todayStr) today += 1;
      else if (d === yesterdayStr) yesterday += 1;
    });
    return { all: visibleAssignedStudents.length, today, yesterday };
  }, [visibleAssignedStudents, todayStr, yesterdayStr]);

  // Step 1: Date-filtered list (drives AgentStats too)
  const dateFilteredStudents = useMemo(() => {
    if (dateFilter === 'all') return visibleAssignedStudents;
    return visibleAssignedStudents.filter((s) => {
      const d = getStudentDateStr(s);
      if (dateFilter === 'today') return d === todayStr;
      if (dateFilter === 'yesterday') return d === yesterdayStr;
      if (dateFilter === 'custom' && customDate) return d === customDate;
      return true;
    });
  }, [visibleAssignedStudents, dateFilter, customDate, todayStr, yesterdayStr]);

  // Step 2: Search + Status filter
  const filteredStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const termDigits = term.replace(/\D/g, '');

    return dateFilteredStudents.filter((s) => {
      if (statusFilter === 'pending' && !ACTIVE_STATUSES.includes(s?.status)) return false;
      if (statusFilter === 'completed' && s?.status !== 'Completed') return false;

      if (!term) return true;

      const textHaystack = [
        s?.fullName,
        s?.exam,
        s?.category,
        s?.status,
        s?.applicationNumber,
        s?.institute,
        getStudentToken(s),
      ].map((v) => String(v || '').toLowerCase());

      if (textHaystack.some((v) => v.includes(term))) return true;

      if (termDigits.length >= 3) {
        const mobileDigits = String(s?.mobile || '').replace(/\D/g, '');
        if (mobileDigits.includes(termDigits)) return true;
      }

      return false;
    });
  }, [dateFilteredStudents, searchTerm, statusFilter]);

  // Step 3: Group date-wise -> Today, then Yesterday, then date-wise (newest first)
  const groupedStudents = useMemo(() => {
    const groups = new Map();
    filteredStudents.forEach((student) => {
      const key = getStudentDateStr(student);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(student);
    });

    const getDateRank = (d) => {
      if (d === todayStr) return 0;
      if (d === yesterdayStr) return 1;
      return 2;
    };

    return Array.from(groups.entries()).sort(([aKey], [bKey]) => {
      const rankDiff = getDateRank(aKey) - getDateRank(bKey);
      if (rankDiff !== 0) return rankDiff;
      return bKey.localeCompare(aKey);
    });
  }, [filteredStudents, todayStr, yesterdayStr]);

  const statsScopeLabel =
    dateFilter === 'today'
      ? 'Today'
      : dateFilter === 'yesterday'
        ? 'Yesterday'
        : dateFilter === 'custom' && customDate
          ? formatDateLabel(customDate)
          : 'All Dates';

  const isAgentBusy =
    Boolean(agentData?.busy || agentData?.isBusy) ||
    (isOnlineAgent
      ? visibleAssignedStudents.some((s) => s?.liveRequestId && ACTIVE_STATUSES.includes(s?.status))
      : visibleAssignedStudents.some((s) => ACTIVE_STATUSES.includes(s?.status)));

  // ---------- Modal / form state ----------
  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Keep open workbench student synced in real time (after selectedStudent state is initialized)
  useEffect(() => {
    if (!workbenchOpen || !selectedStudent) return;
    const latest = visibleAssignedStudents.find((item) => sameQueueStudent(item, selectedStudent));
    if (!latest) return;
    const nextDocs = normalizeDocuments(latest.documents, latest.vaultDocuments);
    const prevDocs = normalizeDocuments(selectedStudent.documents, selectedStudent.vaultDocuments);
    if (
      JSON.stringify(nextDocs) !== JSON.stringify(prevDocs) ||
      latest.paymentStatus !== selectedStudent.paymentStatus ||
      latest.status !== selectedStudent.status ||
      latest.applicationNumber !== selectedStudent.applicationNumber
    ) {
      setSelectedStudent((prev) => (prev ? { ...prev, ...latest, documents: nextDocs, vaultDocuments: nextDocs } : prev));
    }
  }, [visibleAssignedStudents, workbenchOpen, selectedStudent]);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentData, setPaymentData] = useState({ id: '', colName: '', amount: '', method: 'Online' });
  const [savingPayment, setSavingPayment] = useState(false);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState(null);

  const [replaceCropModalOpen, setReplaceCropModalOpen] = useState(false);
  const [replaceImgSrc, setReplaceImgSrc] = useState('');
  const [replaceDocKey, setReplaceDocKey] = useState('');
  const [replaceRawFile, setReplaceRawFile] = useState(null);
  const [replaceCrop, setReplaceCrop] = useState();
  const [replaceCompletedCrop, setReplaceCompletedCrop] = useState(null);
  const [replacingDoc, setReplacingDoc] = useState(null);
  const replaceImgRef = useRef(null);

  const emptyWalkInForm = {
    exam: '',
    institute: '',
    fullName: '',
    mobile: '',
    batchName: '',
    category: '',
    slotDate: todayStr,
    slotTime: '',
  };
  const [walkInForm, setWalkInForm] = useState(emptyWalkInForm);
  const [savingWalkIn, setSavingWalkIn] = useState(false);
  const [approvedInstitutes, setApprovedInstitutes] = useState([]);
  const [bookingSettings, setBookingSettings] = useState({
    startTime: '10:00 AM',
    endTime: '06:00 PM',
    holidays: [],
  });
  const [bookedSlotsInfo, setBookedSlotsInfo] = useState({});
  const [instituteCapacity, setInstituteCapacity] = useState(0);

  useEffect(() => {
    isAgentBusyRef.current = Boolean(isAgentBusy);
  }, [isAgentBusy]);

  const setLiveRequestsIfChanged = (nextOffers = []) => {
    const nextList = (nextOffers || []).filter(Boolean).slice(0, 1);
    const nextKey = nextList
      .map((item) => `${item?.id || ''}:${item?.offerExpiresAt || item?.expiresAt || ''}`)
      .join('|');
    if (liveOfferIdsRef.current === nextKey) return;
    liveOfferIdsRef.current = nextKey;
    setLiveRequests(nextList);
  };

  // ---------- Session restore (isolated Agent Firebase Auth + server-verified /api/live/agent/me) ----------
  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    const verifyAndSyncAgent = async (fbUser) => {
      if (!active || loginInFlightRef.current) return;

      if (!fbUser) {
        localStorage.removeItem('edufill_agent_session');
        setAgentData(null);
        setIsAuthenticated(false);
        setIsLiveOnline(false);
        setIsInitializing(false);
        return;
      }

      try {
        const tokenRes = await fbUser.getIdTokenResult();
        const hasStaffAccess = Boolean(
          tokenRes?.claims?.agent ||
          tokenRes?.claims?.staff ||
          tokenRes?.claims?.admin ||
          ['agent', 'staff', 'admin'].includes(String(tokenRes?.claims?.role || '').toLowerCase())
        );
        const isMfaVerified = tokenRes?.claims?.mfaVerified === true;

        if (!hasStaffAccess || !isMfaVerified) {
          await firebaseSignOut(auth).catch(() => {});
          localStorage.removeItem('edufill_agent_session');
          if (active) {
            setAgentData(null);
            setIsAuthenticated(false);
            setIsLiveOnline(false);
            if (hasStaffAccess && !isMfaVerified) {
              setError('Security check: Please verify your login with Registered Email & Email OTP.');
            }
          }
          return;
        }

        const storedAgentId = localStorage.getItem('edufill_agent_session') || '';
        const claimEmpId = String(tokenRes?.claims?.employeeId || storedAgentId || '').trim();

        try {
          const meData = await liveApiFetch('/api/live/agent/me', { timeoutMs: 12000 });
          if (active && meData?.agent?.id) {
            setAgentData(meData.agent);
            setIsAuthenticated(true);
            setIsLiveOnline(
              meData.agent?.isLiveOnline === true ||
              meData.agent?.liveStatus === 'online' ||
              meData.agent?.onlineStatus === 'live'
            );
            localStorage.setItem('edufill_agent_session', meData.agent.id);
            setError('');
            return;
          }
        } catch (apiErr) {
          if (apiErr?.status === 401 || apiErr?.status === 403) {
            await firebaseSignOut(auth).catch(() => {});
            localStorage.removeItem('edufill_agent_session');
            if (active) {
              setAgentData(null);
              setIsAuthenticated(false);
              setIsLiveOnline(false);
              if (apiErr?.status === 403 && apiErr?.message) {
                setError(apiErr.message);
              }
            }
            return;
          }
          // Transient timeout / backend cold-start: verify directly via isolated agentDb (enforces Firestore isStaff())
          if (claimEmpId) {
            const docSnap = await getDoc(doc(db, 'Employees', claimEmpId)).catch(() => null);
            if (docSnap?.exists()) {
              const emp = docSnap.data() || {};
              if (emp.active === false || !String(emp.email || '').trim()) {
                await firebaseSignOut(auth).catch(() => {});
                localStorage.removeItem('edufill_agent_session');
                if (active) {
                  setAgentData(null);
                  setIsAuthenticated(false);
                  setIsLiveOnline(false);
                  setError(
                    emp.active === false
                      ? 'This agent account has been deactivated.'
                      : 'Aapka email Admin Panel me add nahi hai. Pehle Admin Panel -> Team & Agents me email add karwayein.'
                  );
                }
                return;
              }
              if (active) {
                const { pin: _p, pinHash: _ph, ...safeEmp } = emp;
                setAgentData({ id: docSnap.id, employeeId: docSnap.id, ...safeEmp });
                setIsAuthenticated(true);
                setIsLiveOnline(
                  emp?.isLiveOnline === true || emp?.liveStatus === 'online' || emp?.onlineStatus === 'live'
                );
                localStorage.setItem('edufill_agent_session', docSnap.id);
              }
              return;
            }
          }
        }
      } catch (err) {
        console.error('Agent session restore error:', err);
      } finally {
        if (active) setIsInitializing(false);
      }
    };

    (async () => {
      try {
        if (typeof auth.authStateReady === 'function') {
          await auth.authStateReady();
        }
      } catch (_) {}
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, verifyAndSyncAgent);
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // ---------- Firestore queue listeners ----------
  useEffect(() => {
    if (!isAuthenticated || !agentData?.name) return undefined;

    const collectionsToFetch = ['Ribosome_Students', 'Unacademy_Students', 'Other_Students', 'Slot_Bookings'];
    const unsubBookings = [];

    collectionsToFetch.forEach((colName) => {
      const q = query(collection(db, colName), where('assignedTo', '==', agentData.name));
      const unsub = onSnapshot(q, async (snapshot) => {
        const docs = [];
        snapshot.forEach((docSnap) =>
          docs.push(normalizeQueueDoc(colName, { id: docSnap.id, collectionName: colName, ...docSnap.data() }))
        );
        const snapshotVersion = Date.now() + Math.random();
        queueSnapshotVersionRef.current = snapshotVersion;

        setAssignedStudents((prev) => {
          const previousById = new Map(prev.filter((p) => p.collectionName === colName).map((p) => [p.id, p]));
          const preparedDocs = docs.map((student) => {
            const previous = previousById.get(student.id);
            const mergedDocs = normalizeDocuments(
              student.documents,
              student.vaultDocuments,
              previous?.documents,
              previous?.vaultDocuments
            );
            return applyCompletedOverride({
              ...previous,
              ...student,
              tokenWhatsappSent: Boolean(student.tokenWhatsappSent || previous?.tokenWhatsappSent),
              documents: mergedDocs,
              vaultDocuments: normalizeDocuments(student.vaultDocuments, previous?.vaultDocuments, mergedDocs),
              vaultUserId: student.vaultUserId || previous?.vaultUserId || null,
              documentSource: student.documentSource || previous?.documentSource || null,
            });
          });
          const others = prev.filter((p) => p.collectionName !== colName);
          return mergePendingAcceptedStudents([...others, ...preparedDocs]);
        });
        setLoading(false);

        Promise.all(
          docs.map(async (student) => {
            try {
              return await resolveStudentVaultDocuments(student);
            } catch (vaultError) {
              console.warn('Vault document lookup failed:', vaultError);
              return student;
            }
          })
        ).then((enrichedDocs) => {
          if (queueSnapshotVersionRef.current !== snapshotVersion) return;
          setAssignedStudents((prev) => {
            const others = prev.filter((p) => p.collectionName !== colName);
            const previousById = new Map(prev.filter((p) => p.collectionName === colName).map((p) => [p.id, p]));
            const mergedDocs = enrichedDocs.map((student) =>
              applyCompletedOverride({
                ...(previousById.get(student.id) || {}),
                ...student,
                tokenWhatsappSent: Boolean(
                  student.tokenWhatsappSent || previousById.get(student.id)?.tokenWhatsappSent
                ),
                documents: normalizeDocuments(
                  student.documents,
                  student.vaultDocuments,
                  previousById.get(student.id)?.documents,
                  previousById.get(student.id)?.vaultDocuments
                ),
                vaultDocuments: normalizeDocuments(
                  student.vaultDocuments,
                  student.documents,
                  previousById.get(student.id)?.vaultDocuments
                ),
              })
            );
            return mergePendingAcceptedStudents([...others, ...mergedDocs]);
          });
        });
      });
      unsubBookings.push(unsub);
    });

    const qCamps = query(collection(db, 'Camp_Requests'), where('status', '==', 'Completed'));
    const unsubCamps = onSnapshot(qCamps, (snapshot) => {
      const instList = [];
      snapshot.forEach((d) => {
        if (d.data()?.instituteName) instList.push(d.data().instituteName);
      });
      setApprovedInstitutes(
        [...new Set(instList)].filter((name) => name !== 'Ribosome Institute' && name !== 'Unacademy')
      );
    });

    const unsubBooking = onSnapshot(doc(db, 'PlatformSettings', 'bookingControls'), (docSnap) => {
      if (docSnap.exists()) setBookingSettings(docSnap.data() || {});
    });

    return () => {
      unsubBookings.forEach((unsub) => unsub());
      unsubCamps();
      unsubBooking();
    };
  }, [isAuthenticated, agentData?.id, agentData?.name]);

  // ---------- Rescue assigned student when agent is locked as busy ----------
  useEffect(() => {
    if (!isAuthenticated || !agentData?.id) return undefined;

    const busyLocked = Boolean(
      agentData?.busy ||
      agentData?.isBusy ||
      agentData?.currentLiveRequestId ||
      agentData?.currentStudentId
    );
    if (!busyLocked) return undefined;

    let cancelled = false;
    const QUEUE_COLLECTIONS = ['Other_Students', 'Ribosome_Students', 'Unacademy_Students', 'Slot_Bookings'];

    const addRescuedStudent = (student) => {
      if (cancelled || !student) return false;

      const normalized = storePendingAcceptedStudent({
        ...student,
        status: student.status === 'Completed' ? 'Completed' : 'Pending',
        assignedTo: student.assignedTo || agentData?.name || '',
      });

      isAgentBusyRef.current = true;
      liveOfferIdsRef.current = '';
      setLiveRequests([]);
      setLoading(false);

      setAssignedStudents((prev) => {
        const withoutSame = prev.filter((item) => !sameQueueStudent(item, normalized));
        return mergePendingAcceptedStudents([normalized, ...withoutSame]);
      });

      return true;
    };

    const fetchQueueDocById = async (studentId) => {
      if (!studentId) return false;
      for (const col of QUEUE_COLLECTIONS) {
        try {
          const snap = await getDoc(doc(db, col, studentId));
          if (snap.exists()) {
            return addRescuedStudent({ id: snap.id, collectionName: col, ...snap.data() });
          }
        } catch (_) {}
      }
      return false;
    };

    const fetchQueueDocByField = async (field, value) => {
      if (!value) return false;
      for (const col of QUEUE_COLLECTIONS) {
        try {
          const snap = await getDocs(query(collection(db, col), where(field, '==', value)));
          for (const docSnap of snap.docs) {
            const data = docSnap.data() || {};
            const sameAgent =
              !data.assignedTo ||
              !agentData?.name ||
              String(data.assignedTo).trim().toLowerCase() === String(agentData.name).trim().toLowerCase();

            if (sameAgent && data.status !== 'Completed' && data.status !== 'Cancelled' && data.status !== 'Absent') {
              return addRescuedStudent({ id: docSnap.id, collectionName: col, ...data });
            }
          }
        } catch (_) {}
      }
      return false;
    };

    const fetchLiveRequestById = async (requestId) => {
      if (!requestId) return false;
      try {
        const snap = await getDoc(doc(db, 'Live_Form_Requests', requestId));
        if (snap.exists()) {
          const data = snap.data() || {};
          if (data.status !== 'Completed' && data.status !== 'Cancelled') {
            return addRescuedStudent(normalizeFirestoreLiveRequestStudent(snap.id, data));
          }
        }
      } catch (_) {}
      return false;
    };

    const fetchLiveRequestByAgent = async () => {
      const checks = [];
      if (agentData?.id) checks.push(['agentId', agentData.id]);
      if (agentData?.name) checks.push(['agentName', agentData.name]);

      for (const [field, value] of checks) {
        try {
          const snap = await getDocs(query(collection(db, 'Live_Form_Requests'), where(field, '==', value)));
          for (const docSnap of snap.docs) {
            const data = docSnap.data() || {};
            const status = String(data.status || '').toLowerCase();
            if (
              (status === 'accepted' || status === 'in_progress' || status === 'in progress') &&
              data.completed !== true &&
              data.isCompleted !== true &&
              !data.completedAt
            ) {
              return addRescuedStudent(normalizeFirestoreLiveRequestStudent(docSnap.id, data));
            }
          }
        } catch (_) {}
      }
      return false;
    };

    const fetchBackendCurrentQueue = async () => {
      try {
        const data = await liveApiFetch(`/api/live/agent/${agentData.id}/queue`, { timeoutMs: 8000 });
        const queue = (data.queue || []).map(normalizeBackendQueueStudent).filter((student) => student?.id);
        if (queue.length) {
          queue.forEach(addRescuedStudent);
          return true;
        }
      } catch (_) {}

      try {
        const data = await liveApiFetch('/api/live/admin/requests', { timeoutMs: 8000 });
        const requestId = String(agentData?.currentLiveRequestId || '');
        const matched = (data.requests || []).find((req) => {
          const reqId = String(req._id || req.requestId || req.id || '');
          const firebaseId = String(req.firebaseRequestId || '');
          const acceptedAgentId = String(req.acceptedAgentEmployeeId || req.acceptedAgentId || req.agentId || '');
          const acceptedAgentName = String(req.acceptedAgentName || req.agentName || '').trim().toLowerCase();

          return (
            (requestId && (reqId === requestId || firebaseId === requestId)) ||
            acceptedAgentId === String(agentData.id) ||
            acceptedAgentName === String(agentData.name || '').trim().toLowerCase()
          );
        });

        if (matched && matched.status !== 'Completed' && matched.status !== 'Cancelled') {
          return addRescuedStudent(normalizeBackendQueueStudent(matched));
        }
      } catch (_) {}

      return false;
    };

    const rescueAssignedStudent = async () => {
      const currentStudentId = agentData?.currentStudentId;
      const currentRequestId = agentData?.currentLiveRequestId;

      if (await fetchQueueDocById(currentStudentId)) return;
      if (await fetchQueueDocByField('backendRequestId', currentRequestId)) return;
      if (await fetchQueueDocByField('liveRequestId', currentRequestId)) return;
      if (await fetchQueueDocByField('firebaseRequestId', currentRequestId)) return;
      if (await fetchLiveRequestById(currentRequestId)) return;
      if (await fetchBackendCurrentQueue()) return;
      if (await fetchLiveRequestByAgent()) return;

      addRescuedStudent({
        id: currentStudentId || currentRequestId || `busy_${agentData.id}`,
        collectionName: VIRTUAL_QUEUE_COLLECTION,
        fullName: 'Assigned Student',
        mobile: 'N/A',
        exam: 'Live Form',
        institute: 'Online Student (Website)',
        category: 'General',
        tokenNumber: 'LIVE',
        status: 'Pending',
        paymentStatus: 'Due',
        assignedTo: agentData?.name || '',
        slotDate: todayStr,
        slotTime: 'Live',
        liveRequestId: currentRequestId || currentStudentId || `busy_${agentData.id}`,
        backendRequestId: currentRequestId || null,
        firebaseRequestId: null,
        documents: {},
        vaultDocuments: {},
        timestamp: new Date().toISOString(),
        _lastResortBusyCard: true,
      });
    };

    rescueAssignedStudent();
    const interval = window.setInterval(rescueAssignedStudent, 3500);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    isAuthenticated,
    agentData?.id,
    agentData?.name,
    agentData?.busy,
    agentData?.isBusy,
    agentData?.currentLiveRequestId,
    agentData?.currentStudentId,
  ]);

  // ---------- Live agent sync & polling (REST only, no Socket.IO) ----------
  useEffect(() => {
    if (!isOnlineAgent || !isLiveOnline || !agentData?.id) {
      liveOfferIdsRef.current = '';
      setLiveRequests([]);
      return undefined;
    }

    let mounted = true;

    const pollOffers = async () => {
      try {
        const data = await liveApiFetch(`/api/live/agent/${agentData.id}/offers`, { timeoutMs: 8000 });
        const offers = (data.offers || []).map(normalizeLiveOffer).filter((offer) => offer.id);
        if (mounted && !isAgentBusyRef.current) setLiveRequestsIfChanged(offers);
      } catch {}
    };

    const syncAndPollAgent = async () => {
      try {
        const syncRes = await liveApiFetch('/api/live/agent/sync', {
          method: 'POST',
          body: JSON.stringify({
            employeeId: agentData.id,
            name: agentData.name,
            institute: agentData.institute || 'Online',
            phone: agentData.phone || agentData.mobile || '',
            email: agentData.email || '',
            skills: Array.isArray(agentData.skills) && agentData.skills.length ? agentData.skills : ['ALL'],
            agentType: 'online',
            isOnlineAgent: true,
          }),
        });

        if (mounted && syncRes?.agent && syncRes.agent.isBusy === false) {
          isAgentBusyRef.current = false;
          setAgentData((prev) =>
            prev && (prev.busy || prev.isBusy || prev.currentLiveRequestId || prev.currentStudentId)
              ? { ...prev, busy: false, isBusy: false, currentLiveRequestId: null, currentStudentId: null }
              : prev
          );
          if (agentData?.busy || agentData?.isBusy || agentData?.currentLiveRequestId) {
            updateDoc(doc(db, 'Employees', agentData.id), {
              busy: false,
              isBusy: false,
              currentLiveRequestId: null,
              currentStudentId: null,
            }).catch(() => {});
          }
        }

        await liveApiFetch(`/api/live/agent/${agentData.id}/heartbeat`, { method: 'POST' });
        await pollOffers();
      } catch (err) {
        console.error('Live agent sync/listen failed:', err);
      }
    };

    const syncBackendQueue = async () => {
      try {
        const data = await liveApiFetch(`/api/live/agent/${agentData.id}/queue`, { timeoutMs: 8000 });
        const backendQueue = (data.queue || [])
          .map(normalizeBackendQueueStudent)
          .filter((student) => student?.id);

        if (!backendQueue.length) {
          // Backend reports ZERO active live requests for this agent: release stale virtual/pending flags
          let changedPending = false;
          for (const [k, item] of pendingAcceptedStudentsRef.current.entries()) {
            if (item?.liveRequestId && item?.status !== 'Completed') {
              pendingAcceptedStudentsRef.current.delete(k);
              changedPending = true;
            }
          }
          if (changedPending) persistPendingAccepted();
          if (mounted) {
            setAssignedStudents((prev) =>
              prev.map((item) =>
                item?.collectionName === VIRTUAL_QUEUE_COLLECTION && item?.status !== 'Completed'
                  ? applyCompletedOverride({ ...item, status: 'Completed', completed: true, isCompleted: true })
                  : item
              )
            );
          }
          return;
        }
        backendQueue.forEach(storePendingAcceptedStudent);

        if (mounted) {
          setAssignedStudents((prev) => {
            const merged = [...prev];
            backendQueue.forEach((student) => {
              if (!merged.some((item) => sameQueueStudent(item, student))) {
                merged.push(student);
              }
            });
            return mergePendingAcceptedStudents(merged);
          });
        }
      } catch (err) {
        console.warn('Backend queue sync skipped:', err);
      }
    };

    syncAndPollAgent();
    syncBackendQueue();

    const heartbeat = window.setInterval(() => {
      liveApiFetch(`/api/live/agent/${agentData.id}/heartbeat`, { method: 'POST' }).catch(() => {});
    }, 15000);

    const offerPoller = window.setInterval(pollOffers, 2000);
    const backendQueuePoller = window.setInterval(syncBackendQueue, 4000);

    return () => {
      mounted = false;
      window.clearInterval(heartbeat);
      window.clearInterval(offerPoller);
      window.clearInterval(backendQueuePoller);
    };
  }, [isOnlineAgent, isLiveOnline, agentData?.id]);

  // ---------- Open Slot Booking Requests poller (all active agents) ----------
  const fetchAvailableSlots = async (silent = true) => {
    if (!isAuthenticated || !agentData?.id) return;
    if (!silent) setLoadingSlotRequests(true);
    try {
      const data = await liveApiFetch(`/api/live/agent/${agentData.id}/slots/available`, {
        timeoutMs: 8000,
      });
      setSlotRequests(Array.isArray(data?.bookings) ? data.bookings : []);
    } catch (err) {
      console.warn('Available slots fetch skipped:', err);
    } finally {
      if (!silent) setLoadingSlotRequests(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !agentData?.id) {
      setSlotRequests([]);
      return undefined;
    }

    let mounted = true;

    const ensureSyncedAndFetchSlots = async () => {
      try {
        await liveApiFetch('/api/live/agent/sync', {
          method: 'POST',
          body: JSON.stringify({
            employeeId: agentData.id,
            name: agentData.name,
            institute: agentData.institute || 'Online',
            phone: agentData.phone || agentData.mobile || '',
            email: agentData.email || '',
            skills: Array.isArray(agentData.skills) && agentData.skills.length ? agentData.skills : ['ALL'],
            agentType: isOnlineAgent ? 'online' : 'camp',
            isOnlineAgent,
          }),
        });
      } catch {}
      if (mounted) {
        await fetchAvailableSlots(false);
      }
    };

    ensureSyncedAndFetchSlots();
    const slotPoller = window.setInterval(() => {
      if (mounted) fetchAvailableSlots(true);
    }, 5000);

    return () => {
      mounted = false;
      window.clearInterval(slotPoller);
    };
  }, [isAuthenticated, agentData?.id, isOnlineAgent]);

  // ---------- Walk-in capacity / booked slots ----------
  useEffect(() => {
    if (!walkInForm.institute) return undefined;
    const colName =
      walkInForm.institute === 'Ribosome Institute'
        ? 'Ribosome_Students'
        : walkInForm.institute === 'Unacademy'
          ? 'Unacademy_Students'
          : 'Other_Students';

    const checkCapacity = async () => {
      const qAgents = query(
        collection(db, 'Employees'),
        where('institute', '==', walkInForm.institute),
        where('active', '==', true)
      );
      const agentSnap = await getDocs(qAgents);
      let activeAgents = 0;
      agentSnap.forEach((docSnap) => {
        const data = docSnap.data() || {};
        const isOnLeave = data.leaves?.includes(todayStr);
        if (data.onBreak !== true && !isOnLeave) activeAgents++;
      });
      setInstituteCapacity(activeAgents);
    };
    checkCapacity();

    const qBookings = query(collection(db, colName), where('slotDate', '==', todayStr));
    const unsub = onSnapshot(qBookings, (snapshot) => {
      const slotCounts = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() || {};
        if (data.status === 'Pending' || data.status === 'In Progress' || data.status === 'Assigned') {
          slotCounts[data.slotTime] = (slotCounts[data.slotTime] || 0) + 1;
        }
      });
      setBookedSlotsInfo(slotCounts);
    });

    return () => unsub();
  }, [walkInForm.institute, todayStr]);

  // ---------- Auth (2FA: Name + Email + PIN -> Email OTP -> Isolated Agent Firebase Custom Token) ----------
  const completeAgentSignIn = async (data) => {
    if (!data?.customToken || !data?.agent?.id) {
      throw new Error('Invalid agent login response.');
    }

    await signInWithCustomToken(auth, data.customToken);
    await auth.currentUser?.getIdToken(true);

    setAgentData(data.agent);
    setIsAuthenticated(true);
    setIsLiveOnline(
      data.agent?.isLiveOnline === true ||
      data.agent?.liveStatus === 'online' ||
      data.agent?.onlineStatus === 'live'
    );
    setOtpChallenge(null);
    setOtpCode('');
    setPin('');
    setEmailMissingNotice('');
    localStorage.setItem('edufill_agent_session', data.agent.id);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    loginInFlightRef.current = true;
    setLoggingIn(true);
    setError('');
    setEmailMissingNotice('');
    try {
      const data = await liveApiFetch('/api/live/agent/login', {
        method: 'POST',
        authRequired: false,
        timeoutMs: 45000,
        body: JSON.stringify({
          name: agentName.trim(),
          email: agentEmail.trim().toLowerCase(),
          pin: pin.trim(),
        }),
      });

      if (data?.otpRequired && data?.challengeId) {
        setOtpChallenge({
          challengeId: data.challengeId,
          maskedEmail: data.maskedEmail || agentEmail.trim(),
        });
        setOtpCode('');
        setResendCooldown(Number(data.resendCooldownSeconds || 30));
        return;
      }

      await completeAgentSignIn(data);
    } catch (err) {
      if (err?.data?.code === 'AGENT_EMAIL_REQUIRED' || err?.code === 'AGENT_EMAIL_REQUIRED') {
        setEmailMissingNotice(
          err?.message ||
            'Aapka email Admin Panel me add nahi hai. Pehle Admin Panel -> Team & Agents me jakar apna email add karwayein.'
        );
      } else {
        setError(err?.message || 'Invalid Agent credentials.');
      }
    } finally {
      loginInFlightRef.current = false;
      setLoggingIn(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpChallenge?.challengeId) return;
    loginInFlightRef.current = true;
    setLoggingIn(true);
    setError('');
    try {
      const data = await liveApiFetch('/api/live/agent/verify-otp', {
        method: 'POST',
        authRequired: false,
        timeoutMs: 30000,
        body: JSON.stringify({
          challengeId: otpChallenge.challengeId,
          otp: otpCode.trim(),
        }),
      });
      await completeAgentSignIn(data);
    } catch (err) {
      setError(err?.message || 'Invalid or expired OTP.');
    } finally {
      loginInFlightRef.current = false;
      setLoggingIn(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge?.challengeId || resendCooldown > 0 || loggingIn) return;
    setLoggingIn(true);
    setError('');
    try {
      const data = await liveApiFetch('/api/live/agent/resend-otp', {
        method: 'POST',
        authRequired: false,
        timeoutMs: 45000,
        body: JSON.stringify({ challengeId: otpChallenge.challengeId }),
      });
      setResendCooldown(Number(data?.resendCooldownSeconds || 30));
      setOtpCode('');
    } catch (err) {
      setError(err?.message || 'Could not resend OTP right now.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLiveStatusChange = async (nextStatus) => {
    const nextLiveStatus = Boolean(nextStatus);
    setIsLiveOnline(nextLiveStatus);
    if (!agentData?.id) return;

    const updates = {
      isLiveOnline: nextLiveStatus,
      liveStatus: nextLiveStatus ? 'online' : 'offline',
      onlineStatus: nextLiveStatus ? 'live' : 'offline',
      lastSeenAt: serverTimestamp(),
      liveUpdatedAt: serverTimestamp(),
    };

    try {
      await liveApiFetch('/api/live/agent/sync', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: agentData.id,
          name: agentData.name,
          institute: agentData.institute || 'Online',
          phone: agentData.phone || agentData.mobile || '',
          email: agentData.email || '',
          skills: Array.isArray(agentData.skills) && agentData.skills.length ? agentData.skills : ['ALL'],
          agentType: 'online',
          isOnlineAgent: true,
        }),
      });

      await liveApiFetch(`/api/live/agent/${agentData.id}/live`, {
        method: 'PATCH',
        body: JSON.stringify({ isLiveOnline: nextLiveStatus }),
      });

      await updateDoc(doc(db, 'Employees', agentData.id), updates).catch(() => {});
      setAgentData((prev) =>
        prev
          ? {
              ...prev,
              ...updates,
              lastSeenAt: new Date().toISOString(),
              liveUpdatedAt: new Date().toISOString(),
            }
          : prev
      );

      if (nextLiveStatus) {
        try {
          const offerData = await liveApiFetch(`/api/live/agent/${agentData.id}/offers`);
          const offers = (offerData.offers || []).map(normalizeLiveOffer).filter((offer) => offer.id);
          setLiveRequests(offers.slice(0, 1));
        } catch (_) {}
      } else {
        setLiveRequests([]);
      }
    } catch (err) {
      console.error('Live status update failed:', err);
      setIsLiveOnline(!nextLiveStatus);
      alert(err.message || 'Live status update failed. Please try again.');
    }
  };

  const handleLogout = async () => {
    if (agentData?.id) {
      liveApiFetch(`/api/live/agent/${agentData.id}/live`, {
        method: 'PATCH',
        body: JSON.stringify({ isLiveOnline: false }),
      }).catch(console.error);

      updateDoc(doc(db, 'Employees', agentData.id), {
        isLiveOnline: false,
        liveStatus: 'offline',
        onlineStatus: 'offline',
        busy: false,
        isBusy: false,
        currentLiveRequestId: null,
        currentStudentId: null,
        lastSeenAt: serverTimestamp(),
      }).catch(console.error);
    }
    await firebaseSignOut(auth).catch(() => {});
    setIsAuthenticated(false);
    setAgentData(null);
    setIsLiveOnline(false);
    localStorage.removeItem('edufill_agent_session');
  };

  const toggleBreakStatus = async () => {
    if (!agentData?.id) return;
    const nextBreakStatus = !agentData.onBreak;

    try {
      await updateDoc(doc(db, 'Employees', agentData.id), {
        onBreak: nextBreakStatus,
        breakUpdatedAt: serverTimestamp(),
      });
      setAgentData((prev) => (prev ? { ...prev, onBreak: nextBreakStatus } : prev));
    } catch (err) {
      console.error('Break status update failed:', err);
      alert('Failed to update break status. Please try again.');
    }
  };

  // ---------- Local state helpers ----------
  const upsertAssignedStudent = (student) => {
    if (!student?.id && !student?.backendRequestId && !student?.liveRequestId) return;
    const safeStudent = storePendingAcceptedStudent(student);
    setAssignedStudents((prev) => {
      const withoutSame = prev.filter((item) => !sameQueueStudent(item, safeStudent));
      return mergePendingAcceptedStudents([safeStudent, ...withoutSame]);
    });
    setLoading(false);
  };

  const updateStudentInLocalState = (id, colName, updates = {}) => {
    if (!id || !colName) return;

    setAssignedStudents((prev) => {
      const next = prev.map((item) => {
        if (item.id === id && item.collectionName === colName) {
          const updated = applyCompletedOverride({ ...item, ...updates });
          storePendingAcceptedStudent(updated);
          return updated;
        }
        return applyCompletedOverride(item);
      });
      return mergePendingAcceptedStudents(next);
    });

    setSelectedStudent((prev) =>
      prev?.id === id && prev?.collectionName === colName
        ? applyCompletedOverride({ ...prev, ...updates })
        : prev
    );
  };

  const removeLiveRequestLocally = (requestIdToRemove) => {
    if (!requestIdToRemove) return;
    setLiveRequests((prev) => prev.filter((item) => item?.id !== requestIdToRemove));
  };

  // ---------- WhatsApp Token & Reminder Handlers ----------
  const sendTokenOnWhatsApp = async (student) => {
    const cleanMobile = normalizePhone(student?.mobile);
    if (cleanMobile.length !== 10) {
      alert('Valid 10-digit mobile number nahi mila.');
      return;
    }

    const message = buildTokenWhatsAppMessage(student);
    const waUrl = `https://wa.me/91${cleanMobile}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    const updates = {
      tokenWhatsappSent: true,
      tokenWhatsappSentAt: new Date().toISOString(),
    };
    updateStudentInLocalState(student?.id, student?.collectionName, updates);

    if (isRealFirestoreCollection(student?.collectionName) && student?.id) {
      try {
        await updateDoc(doc(db, student.collectionName, student.id), {
          tokenWhatsappSent: true,
          tokenWhatsappSentAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Could not save tokenWhatsappSent flag:', err);
      }
    }
  };

  const sendReminder = (mobile, name, reportingTime) => {
    const cleanMobile = normalizePhone(mobile);
    if (cleanMobile.length !== 10) {
      alert('Valid 10-digit mobile number nahi mila.');
      return;
    }
    const text = `Hello *${name || 'Student'}* 👋\n\nReminder from *Edufills*: Your form-filling slot is coming up soon. Please reach by *${reportingTime || 'your slot time'}* with all required documents. Reply YES if coming.`;
    window.open(
      `https://wa.me/91${cleanMobile}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  // ---------- Walk-in ----------
  const handleWalkInChange = (e) => {
    if (e.target.name === 'slotDate' && bookingSettings?.holidays?.includes(e.target.value)) {
      alert('Center is closed today (Holiday).');
      setWalkInForm({ ...walkInForm, slotDate: '' });
      return;
    }
    setWalkInForm({ ...walkInForm, [e.target.name]: e.target.value });
  };

  const submitWalkIn = async (e) => {
    e.preventDefault();
    setSavingWalkIn(true);
    try {
      if (instituteCapacity === 0) {
        alert('No agents available. Cannot add walk-in.');
        setSavingWalkIn(false);
        return;
      }
      const col =
        walkInForm.institute === 'Ribosome Institute'
          ? 'Ribosome_Students'
          : walkInForm.institute === 'Unacademy'
            ? 'Unacademy_Students'
            : 'Other_Students';
      const walkInPayload = {
        ...walkInForm,
        tokenNumber: 'EDU-' + Math.floor(100000 + Math.random() * 900000),
        status: 'Arrived',
        paymentStatus: 'Due',
        tokenWhatsappSent: false,
        assignedTo: agentData.name,
        timestamp: serverTimestamp(),
      };
      const newDocRef = await addDoc(collection(db, col), walkInPayload);
      const createdWalkInStudent = {
        ...walkInPayload,
        id: newDocRef.id,
        collectionName: col,
        timestamp: new Date().toISOString(),
      };
      upsertAssignedStudent(createdWalkInStudent);
      await updateDoc(doc(db, 'Employees', agentData.id), {
        assignedCount: (agentData.assignedCount || 0) + 1,
      });

      const savedFullName = walkInForm.fullName;
      const savedCategory = walkInForm.category;
      setIsWalkInModalOpen(false);
      setWalkInForm(emptyWalkInForm);

      if (window.confirm(`Walk-in added! Token: ${createdWalkInStudent.tokenNumber}\n\nSend Digital Token & Slot Timing to student on WhatsApp now?`)) {
        sendTokenOnWhatsApp(createdWalkInStudent);
      }

      if (window.confirm('Do you want to upload their documents now?')) {
        setUploadTarget({
          id: newDocRef.id,
          collectionName: col,
          fullName: savedFullName,
          category: savedCategory,
        });
        setTimeout(() => setIsUploadModalOpen(true), 300);
      }
    } catch (_) {
      alert('Failed to add Walk-in.');
    } finally {
      setSavingWalkIn(false);
    }
  };

  // ---------- Slot Booking atomic accept ----------
  const handleAcceptSlotBooking = async (slot) => {
    if (!slot?.id || !agentData?.id || acceptingSlotId) return;
    setAcceptingSlotId(slot.id);
    try {
      const data = await liveApiFetch(
        `/api/live/agent/${agentData.id}/slots/${slot.id}/accept`,
        { method: 'POST' }
      );
      const acceptedDoc = normalizeQueueDoc('Slot_Bookings', {
        ...slot,
        ...(data?.booking || {}),
        id: slot.id,
        collectionName: 'Slot_Bookings',
        assignedTo: agentData.name,
        status: data?.booking?.status || 'Confirmed',
      });
      setSlotRequests((prev) => prev.filter((item) => item.id !== slot.id));
      upsertAssignedStudent(acceptedDoc);
      setSelectedStudent(acceptedDoc);
      setWorkbenchOpen(true);
      setActiveTab('active');
      setActionNotice(`Slot Accepted: ${acceptedDoc.fullName} (${acceptedDoc.tokenNumber || slot.bookingId})`);
      setTimeout(() => setActionNotice(''), 4000);

      if (
        acceptedDoc.mobile &&
        acceptedDoc.mobile !== 'N/A' &&
        window.confirm(
          `Slot Accepted! Token: ${acceptedDoc.tokenNumber || slot.bookingId}\n\nSend Digital Token & Slot Timing to student on WhatsApp now?`
        )
      ) {
        sendTokenOnWhatsApp(acceptedDoc);
      }
    } catch (err) {
      alert(err?.message || 'Could not accept this slot booking. It may have been claimed by another expert.');
      fetchAvailableSlots(true);
    } finally {
      setAcceptingSlotId(null);
    }
  };

  // ---------- Live request skip / accept ----------
  const handleCancelLiveRequest = async (request, options = {}) => {
    if (!request?.id || !agentData?.id) return;
    const { auto = false } = options;

    if (!auto) {
      const confirmed = window.confirm(
        `Skip ${request?.exam || 'this form'} request from ${request?.name || 'this student'}? It will be offered to the next available agent.`
      );
      if (!confirmed) return;
    }

    if (autoSkipInProgressRef.current === request.id) return;
    autoSkipInProgressRef.current = request.id;
    setCancelingLiveId(request.id);
    liveOfferIdsRef.current = '';
    removeLiveRequestLocally(request.id);

    try {
      await liveApiFetch(
        `/api/live/agent/${agentData.id}/request/${request.backendRequestId || request.id}/skip`,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: auto ? 'auto_timeout_10_seconds' : 'manual_skip_before_accept',
          }),
        }
      );
    } catch (err) {
      console.error(err);
      if (!auto) {
        setLiveRequests((prev) => (prev.some((item) => item?.id === request.id) ? prev : [request, ...prev]));
        alert(err.message || 'Request skip failed. Please try again.');
      }
    } finally {
      setCancelingLiveId(null);
      if (autoSkipInProgressRef.current === request.id) autoSkipInProgressRef.current = null;
    }
  };

  const handleAcceptLiveRequest = async (request) => {
    if (!request?.id || !agentData?.id) return;
    setAcceptingId(request.id);

    const studentToken =
      getStudentToken(request) ||
      'LIVE-' + String(request.backendRequestId || request.id).slice(-6).toUpperCase();

    const provisionalStudent = storePendingAcceptedStudent({
      id: request.backendRequestId || request.id,
      collectionName: VIRTUAL_QUEUE_COLLECTION,
      fullName: request.name || 'Student',
      mobile: request.mobile || 'N/A',
      exam: request.exam || 'N/A',
      institute: 'Online Student (Website)',
      category: request.category || 'General',
      tokenNumber: studentToken,
      status: 'Pending',
      paymentStatus: request.paymentStatus || 'Due',
      paymentAmount: request.paymentAmount || '',
      formFeePaise: Number(request.formFeePaise || 0),
      fillupChargePaise: Number(request.fillupChargePaise || 0),
      paymentId: request.paymentId || '',
      tokenWhatsappSent: false,
      assignedTo: agentData.name,
      slotDate: todayStr,
      slotTime: 'Live',
      liveRequestId: request.backendRequestId || request.id,
      backendRequestId: request.backendRequestId || request.id,
      firebaseRequestId: request.firebaseRequestId || null,
      userId: request.userId || null,
      userEmail: request.userEmail || '',
      documents: normalizeDocuments(request.documents, request.vaultDocuments),
      vaultDocuments: normalizeDocuments(request.vaultDocuments, request.documents),
      timestamp: new Date().toISOString(),
    });

    clearCompletedOverride(provisionalStudent);
    setAssignedStudents((prev) => {
      const withoutSame = prev.filter((item) => !sameQueueStudent(item, provisionalStudent));
      return mergePendingAcceptedStudents([
        { ...provisionalStudent, status: 'Pending', completed: false, isCompleted: false, completedAt: null },
        ...withoutSame,
      ]);
    });
    setLoading(false);

    try {
      const data = await liveApiFetch(
        `/api/live/agent/${agentData.id}/request/${request.backendRequestId || request.id}/accept`,
        { method: 'POST' }
      );

      const liveData = data.request || request;
      const backendRequestId = toLiveRequestId(liveData) || request.backendRequestId || request.id;
      const firebaseRequestId = liveData.firebaseRequestId || request.firebaseRequestId || null;
      const requestDocuments = normalizeDocuments(
        request.documents,
        request.vaultDocuments,
        liveData.documents,
        liveData.vaultDocuments
      );

      const finalToken =
        getStudentToken(liveData) || studentToken || 'WEB-' + Math.floor(100000 + Math.random() * 900000);

      const queuePayload = {
        fullName: liveData.name || request.name || 'Student',
        mobile: liveData.mobile || request.mobile || 'N/A',
        exam: liveData.exam || request.exam || 'N/A',
        institute: 'Online Student (Website)',
        category: 'General',
        tokenNumber: finalToken,
        status: 'Pending',
        paymentStatus: 'Due',
        tokenWhatsappSent: false,
        assignedTo: agentData.name,
        slotDate: todayStr,
        slotTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        liveRequestId: backendRequestId,
        backendRequestId,
        firebaseRequestId,
        userId: liveData.firebaseUserId || liveData.userId || request.userId || null,
        userEmail: liveData.userEmail || request.userEmail || '',
        documents: requestDocuments,
        vaultDocuments: requestDocuments,
        vaultUserId: liveData.firebaseUserId || liveData.userId || request.userId || null,
        documentSource: hasAnyDocuments(requestDocuments) ? 'vault' : null,
        timestamp: serverTimestamp(),
      };

      let targetDocId = liveData.otherStudentDocId || null;
      if (targetDocId) {
        await updateDoc(doc(db, 'Other_Students', targetDocId), queuePayload).catch(() => {});
      } else {
        const newDocRef = await addDoc(collection(db, 'Other_Students'), queuePayload);
        targetDocId = newDocRef.id;
      }

      const acceptedLocalStudent = {
        ...queuePayload,
        id: targetDocId,
        collectionName: 'Other_Students',
        timestamp: new Date().toISOString(),
      };
      upsertAssignedStudent(acceptedLocalStudent);
      setSelectedStudent(acceptedLocalStudent);
      setWorkbenchOpen(true);
      setActiveTab('active');
      isAgentBusyRef.current = true;
      liveOfferIdsRef.current = '';
      removeLiveRequestLocally(request.id);

      await updateDoc(doc(db, 'Employees', agentData.id), {
        busy: true,
        isBusy: true,
        currentLiveRequestId: backendRequestId,
        currentStudentId: targetDocId,
        lastAcceptedAt: serverTimestamp(),
      }).catch(() => {});

      setAgentData((prev) =>
        prev
          ? {
              ...prev,
              busy: true,
              isBusy: true,
              currentLiveRequestId: backendRequestId,
              currentStudentId: targetDocId,
            }
          : prev
      );

      if (window.confirm(`Request Accepted! Token: ${finalToken}\n\nSend Digital Token & Slot Timing to student on WhatsApp now?`)) {
        sendTokenOnWhatsApp(acceptedLocalStudent);
      }
    } catch (err) {
      console.error(err);
      alert(err.message || 'Error accepting request.');
    } finally {
      setAcceptingId(null);
    }
  };

  // Offer stays cleanly on Agent screen without countdown pressure until accepted/skipped or 2-min busy timeout.

  // ---------- Document replace (crop + upload) ----------
  const handleReplaceFileChange = (e, docKey) => {
    const file = e.target.files[0];
    if (!file) return;

    setReplaceRawFile(file);
    setReplaceDocKey(docKey);
    setReplaceCompletedCrop(null);
    setReplaceCrop(undefined);

    if (!file.type.startsWith('image/')) {
      processAndUploadReplace(file, docKey);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      setReplaceImgSrc(reader.result);
      setReplaceCropModalOpen(true);
    });
    reader.readAsDataURL(file);
  };

  const onReplaceImageLoad = (e) => {
    const { width, height } = e.currentTarget;
    if (!width || !height) return;
    const aspect =
      replaceDocKey === 'profilePicUrl' ? 413 / 446 : replaceDocKey === 'signatureUrl' ? 3 / 1 : undefined;
    const nextCrop = aspect
      ? centerCrop(makeAspectCrop({ unit: '%', width: 90 }, aspect, width, height), width, height)
      : { unit: '%', width: 90, height: 90, x: 5, y: 5 };
    setReplaceCrop(nextCrop);
    setReplaceCompletedCrop(nextCrop);
  };

  const handleReplaceRotate = () => {
    if (!replaceImgSrc) return;
    const image = new Image();
    image.src = replaceImgSrc;
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.height;
      canvas.height = image.width;
      const ctx = canvas.getContext('2d');
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((90 * Math.PI) / 180);
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      setReplaceImgSrc(canvas.toDataURL('image/jpeg', 1.0));
      setReplaceCrop(undefined);
      setReplaceCompletedCrop(null);
    };
  };

  const getReplaceProcessedFile = async () => {
    if (!replaceRawFile || !replaceRawFile.type.startsWith('image/')) return replaceRawFile;
    if (!replaceCompletedCrop || !replaceImgRef.current) return replaceRawFile;

    const image = replaceImgRef.current;
    const cropData = replaceCompletedCrop;
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    const cropX = cropData.unit === '%' ? (cropData.x / 100) * image.width : cropData.x;
    const cropY = cropData.unit === '%' ? (cropData.y / 100) * image.height : cropData.y;
    const cropW = cropData.unit === '%' ? (cropData.width / 100) * image.width : cropData.width;
    const cropH = cropData.unit === '%' ? (cropData.height / 100) * image.height : cropData.height;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, cropW * scaleX);
    canvas.height = Math.max(1, cropH * scaleY);
    const ctx = canvas.getContext('2d');

    ctx.drawImage(
      image,
      cropX * scaleX,
      cropY * scaleY,
      cropW * scaleX,
      cropH * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );

    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) =>
          resolve(new File([blob], `replace_${replaceRawFile.name || 'document.jpg'}`, { type: 'image/jpeg' })),
        'image/jpeg',
        0.95
      );
    });
  };

  const handleReplaceCropSave = async () => {
    const processedFile = await getReplaceProcessedFile();
    setReplaceCropModalOpen(false);
    processAndUploadReplace(processedFile, replaceDocKey);
  };

  const processAndUploadReplace = async (fileBlob, docKey) => {
    if (!selectedStudent || !selectedStudent.collectionName || !selectedStudent.id) {
      return alert('Student record not found.');
    }

    setReplacingDoc(docKey);
    try {
      const targetBookingId = String(
        selectedStudent.liveRequestId || selectedStudent.backendRequestId || selectedStudent.bookingId || selectedStudent.id || ''
      );
      const targetCollection =
        selectedStudent.liveRequestId || selectedStudent.backendRequestId
          ? 'LiveRequest'
          : selectedStudent.collectionName || 'Slot_Bookings';

      const uploadData = await uploadPrivateDocument({
        file: fileBlob,
        docKey,
        bookingId: targetBookingId,
        bookingCollection: targetCollection,
        authInstance: auth,
      });
      const newFileUrl = uploadData.ref;

      const updatedDocsMap = normalizeDocuments(selectedStudent?.documents, selectedStudent?.vaultDocuments, {
        [docKey]: newFileUrl,
      });

      if (isRealFirestoreCollection(selectedStudent.collectionName)) {
        await updateDoc(doc(db, selectedStudent.collectionName, selectedStudent.id), {
          documents: updatedDocsMap,
          vaultDocuments: updatedDocsMap,
          documentSource: selectedStudent?.documentSource || 'agent',
          vaultUserId: selectedStudent?.vaultUserId || null,
        });
      }

      if (selectedStudent?.vaultUserId) {
        await updateDoc(doc(db, 'Users', selectedStudent.vaultUserId), {
          documents: updatedDocsMap,
          vaultDocuments: updatedDocsMap,
        });
      }

      const updatedStudent = {
        ...selectedStudent,
        documents: updatedDocsMap,
        vaultDocuments: updatedDocsMap,
      };
      setSelectedStudent(updatedStudent);
      setAssignedStudents((prev) =>
        prev.map((item) =>
          item.id === selectedStudent.id && item.collectionName === selectedStudent.collectionName
            ? updatedStudent
            : item
        )
      );
      alert('Document Replaced Successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to replace document');
    } finally {
      setReplacingDoc(null);
      setReplaceRawFile(null);
      setReplaceImgSrc('');
      setReplaceDocKey('');
    }
  };

  // ---------- Payment ----------
  const openPaymentModal = (student) => {
    setPaymentData({
      id: student.id,
      colName: student.collectionName,
      amount: student.paymentAmount || '',
      method: student.paymentMethod || 'Online',
    });
    setIsPaymentModalOpen(true);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    setSavingPayment(true);
    const updates = {
      paymentStatus: 'Paid',
      paymentAmount: paymentData.amount,
      paymentMethod: paymentData.method,
    };
    updateStudentInLocalState(paymentData.id, paymentData.colName, updates);
    setIsPaymentModalOpen(false);
    try {
      if (isRealFirestoreCollection(paymentData.colName) && paymentData.id) {
        await updateDoc(doc(db, paymentData.colName, paymentData.id), updates);
      }
    } catch (err) {
      console.error(err);
      alert('Payment update failed. Please try again.');
    } finally {
      setSavingPayment(false);
    }
  };

  // ---------- Student status ----------
  const markAsArrived = async (id, col) => {
    updateStudentInLocalState(id, col, { status: 'Arrived' });
    try {
      if (isRealFirestoreCollection(col) && id) {
        await updateDoc(doc(db, col, id), { status: 'Arrived' });
      }
    } catch (err) {
      console.error(err);
      alert('Failed to mark arrived.');
    }
  };

  const markAsAbsent = async (id, col) => {
    if (window.confirm('Marking Absent will reopen this time slot for others. Continue?')) {
      updateStudentInLocalState(id, col, { status: 'Absent' });
      try {
        if (isRealFirestoreCollection(col) && id) {
          await updateDoc(doc(db, col, id), { status: 'Absent' });
        }
        await updateDoc(doc(db, 'Employees', agentData.id), {
          assignedCount: Math.max(0, (agentData.assignedCount || 1) - 1),
        });
      } catch (err) {
        console.error(err);
        alert('Failed to mark absent.');
      }
    }
  };

  // Application Number mandatory before completing
  const markAsCompleted = async (student) => {
    const appNumber = window.prompt('Enter Generated Application Number to Mark Done:');
    if (appNumber === null) return;

    if (appNumber.trim() === '') {
      alert('❌ Application Number is mandatory to mark the form as completed.');
      return;
    }

    const applicationNumber = appNumber.trim();
    const completedBy = agentData?.name || student?.assignedTo || null;

    const completePayload = {
      status: 'Completed',
      applicationNumber,
      completedAt: serverTimestamp(),
      completedBy,
      completed: true,
      isCompleted: true,
    };

    const localUpdates = {
      status: 'Completed',
      applicationNumber,
      completedAt: new Date().toISOString(),
      completedBy,
      completed: true,
      isCompleted: true,
    };

    saveCompletedOverride(student, localUpdates);
    updateStudentInLocalState(student?.id, student?.collectionName, localUpdates);

    const liveRequestIdForBackend =
      student?.backendRequestId || student?.liveRequestId || student?.firebaseRequestId || null;
    const firebaseRequestIdForFirestore = student?.firebaseRequestId || student?.liveRequestId || null;

    const tryUpdateDocSafe = async (collectionName, id, data, label = 'doc') => {
      if (!isRealFirestoreCollection(collectionName) || !id) return false;
      try {
        await updateDoc(doc(db, collectionName, id), data);
        console.info(`✅ ${label} completed:`, collectionName, id);
        return true;
      } catch (err) {
        console.warn(`⚠️ ${label} update skipped:`, collectionName, id, err);
        return false;
      }
    };

    const updateMatchingDocsSafe = async (collectionName, field, value, data, label = 'matching docs') => {
      if (!collectionName || !field || value === undefined || value === null || value === '') return 0;

      try {
        const snap = await getDocs(query(collection(db, collectionName), where(field, '==', value)));
        let count = 0;

        for (const docSnap of snap.docs) {
          const row = docSnap.data() || {};
          const sameAgent =
            !agentData?.name ||
            !row.assignedTo ||
            String(row.assignedTo).trim().toLowerCase() === String(agentData.name).trim().toLowerCase();

          const sameStudent =
            !student?.mobile ||
            !row.mobile ||
            normalizePhone(row.mobile) === normalizePhone(student.mobile);

          if (sameAgent || sameStudent || field.includes('RequestId')) {
            await updateDoc(doc(db, collectionName, docSnap.id), data);
            count += 1;
          }
        }

        if (count) console.info(`✅ ${label} completed:`, collectionName, field, value, count);
        return count;
      } catch (err) {
        console.warn(`⚠️ ${label} lookup skipped:`, collectionName, field, value, err);
        return 0;
      }
    };

    const unlockAgentLocally = () => {
      isAgentBusyRef.current = false;
      setAgentData((prev) =>
        prev
          ? { ...prev, busy: false, isBusy: false, currentLiveRequestId: null, currentStudentId: null }
          : prev
      );
    };

    // Instant UI update & terminal unlock so the agent never waits for multi-collection DB syncs
    unlockAgentLocally();
    setActionNotice(`Marked Done (App No: ${applicationNumber}) — Agent unlocked!`);
    setTimeout(() => setActionNotice((prev) => (prev.includes(applicationNumber) ? '' : prev)), 4500);

    try {
      // 1. Primary fast atomic completion on backend (marks Completed + frees agent + routes next waiting student)
      let backendCompleted = false;
      if (liveRequestIdForBackend && agentData?.id) {
        try {
          await liveApiFetch(`/api/live/agent/${agentData.id}/request/${liveRequestIdForBackend}/complete`, {
            method: 'POST',
            body: JSON.stringify({
              applicationNumber,
              legacySafe: true,
              forceComplete: true,
              queueStudentId: student?.id || null,
              collectionName: student?.collectionName || null,
              firebaseRequestId: firebaseRequestIdForFirestore || null,
            }),
          });
          backendCompleted = true;
        } catch (backendError) {
          console.warn('⚠️ Backend complete fallback triggered:', backendError);
        }
      }

      // 2. Always unlock Firestore Employees & sync queue docs concurrently in background
      const bgTasks = [];
      if (agentData?.id) {
        bgTasks.push(
          updateDoc(doc(db, 'Employees', agentData.id), {
            busy: false,
            isBusy: false,
            currentLiveRequestId: null,
            currentStudentId: null,
            lastCompletedAt: serverTimestamp(),
          }).catch(() => {})
        );
      }
      if (isRealFirestoreCollection(student?.collectionName) && student?.id) {
        bgTasks.push(tryUpdateDocSafe(student.collectionName, student.id, completePayload, 'visible queue record'));
      }
      if (firebaseRequestIdForFirestore) {
        bgTasks.push(
          tryUpdateDocSafe('Live_Form_Requests', firebaseRequestIdForFirestore, completePayload, 'legacy Live_Form_Requests')
        );
      }
      if (!backendCompleted && agentData?.id) {
        bgTasks.push(
          liveApiFetch(`/api/live/agent/${agentData.id}/unblock`, {
            method: 'POST',
            body: JSON.stringify({
              requestId: liveRequestIdForBackend,
              firebaseRequestId: firebaseRequestIdForFirestore,
              applicationNumber,
              keepOnline: isLiveOnline,
            }),
          }).catch(() => {})
        );
      }

      if (student?.collectionName !== VIRTUAL_QUEUE_COLLECTION && liveRequestIdForBackend) {
        for (const col of ['Other_Students', 'Slot_Bookings']) {
          bgTasks.push(
            updateMatchingDocsSafe(col, 'liveRequestId', liveRequestIdForBackend, completePayload, 'liveRequestId queue')
          );
        }
      }

      if (bgTasks.length > 0) {
        Promise.allSettled(bgTasks).catch(() => {});
      }

      saveCompletedOverride(student, localUpdates);
      updateStudentInLocalState(student?.id, student?.collectionName, localUpdates);
    } catch (err) {
      console.error('Emergency Mark Done fallback used:', err);
      saveCompletedOverride(student, localUpdates);
      updateStudentInLocalState(student?.id, student?.collectionName, localUpdates);
    }
  };

  const editApplicationNumber = async (student) => {
    const currentAppNum =
      student?.applicationNumber && student.applicationNumber !== 'N/A' ? student.applicationNumber : '';
    const newAppNum = window.prompt('Edit Application Number:', currentAppNum);

    if (newAppNum === null || newAppNum.trim() === '' || newAppNum.trim() === currentAppNum) return;

    const applicationNumber = newAppNum.trim();
    const localUpdates = { applicationNumber };

    saveCompletedOverride(student, localUpdates);
    updateStudentInLocalState(student?.id, student?.collectionName, localUpdates);

    try {
      if (isRealFirestoreCollection(student?.collectionName) && student?.id) {
        await updateDoc(doc(db, student.collectionName, student.id), { applicationNumber });
      }
      const firebaseRequestIdForFirestore = student?.firebaseRequestId || student?.liveRequestId || null;
      if (firebaseRequestIdForFirestore) {
        await updateDoc(doc(db, 'Live_Form_Requests', firebaseRequestIdForFirestore), {
          applicationNumber,
        }).catch(() => {});
      }
      alert('Application Number updated successfully.');
    } catch (err) {
      console.error('Failed to edit app number:', err);
      alert('Failed to update application number in database.');
    }
  };

  const handleDownloadDoc = async (url, docLabel, studentName, docKey = '') => {
    try {
      const targetBookingId = String(
        selectedStudent?.liveRequestId || selectedStudent?.backendRequestId || selectedStudent?.bookingId || selectedStudent?.id || ''
      );
      const targetCollection =
        selectedStudent?.liveRequestId || selectedStudent?.backendRequestId
          ? 'LiveRequest'
          : selectedStudent?.collectionName || 'Slot_Bookings';
      const resolvedUrl = await resolveDocumentAccessUrl({
        docKey,
        rawValue: url,
        bookingId: targetBookingId,
        bookingCollection: targetCollection,
        download: true,
        authInstance: auth,
      });
      const response = await fetch(resolvedUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;

      const cleanLabel = docLabel.replace(/[^\w\s]/gi, '').trim().replace(/\s+/g, '_');
      const cleanName = (studentName || 'Student').replace(/[^\w\s]/gi, '').trim().replace(/\s+/g, '_');

      let ext = resolvedUrl.split('.').pop().split(/#|\?/)[0];
      if (!['jpg', 'jpeg', 'png', 'pdf'].includes(ext.toLowerCase())) {
        ext = blob.type.includes('pdf') ? 'pdf' : 'jpg';
      }

      link.download = `${cleanName}_${cleanLabel}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Download failed, opening in new tab instead', err);
      if (/^https?:\/\//i.test(String(url || ''))) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        alert(err?.message || 'Unable to download document right now.');
      }
    }
  };

  const availableSlots = useMemo(() => {
    const startIdx = MASTER_TIME_SLOTS.indexOf(bookingSettings?.startTime);
    const endIdx = MASTER_TIME_SLOTS.indexOf(bookingSettings?.endTime);
    const sIdx = startIdx !== -1 ? startIdx : 0;
    const eIdx = endIdx !== -1 ? endIdx : MASTER_TIME_SLOTS.length - 1;
    const nowDate = new Date();

    return MASTER_TIME_SLOTS.slice(sIdx, eIdx + 1).filter((slotTimeStr) => {
      const [time, modifier] = slotTimeStr.split(' ');
      let [hours, minutes] = time.split(':').map(Number);
      if (hours === 12) hours = 0;
      if (modifier === 'PM') hours += 12;
      const slotDate = new Date();
      slotDate.setHours(hours, minutes, 0, 0);
      return nowDate <= slotDate;
    });
  }, [bookingSettings?.startTime, bookingSettings?.endTime]);

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1121]">
        <Loader2 className="animate-spin text-emerald-500 w-12 h-12" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AgentLogin
        agentName={agentName}
        setAgentName={setAgentName}
        agentEmail={agentEmail}
        setAgentEmail={setAgentEmail}
        pin={pin}
        setPin={setPin}
        otpCode={otpCode}
        setOtpCode={setOtpCode}
        otpChallenge={otpChallenge}
        resendCooldown={resendCooldown}
        onBackToCredentials={() => {
          setOtpChallenge(null);
          setOtpCode('');
          setError('');
        }}
        onResendOtp={handleResendOtp}
        handleLogin={handleLogin}
        handleVerifyOtp={handleVerifyOtp}
        loggingIn={loggingIn}
        error={error}
        emailMissingNotice={emailMissingNotice}
      />
    );
  }

  const openStudentWorkbench = (student) => {
    if (!student) return;
    setSelectedStudent({
      ...student,
      documents: normalizeDocuments(student?.documents, student?.vaultDocuments),
    });
    setWorkbenchOpen(true);
  };

  const handleUnlockTerminal = async () => {
    isAgentBusyRef.current = false;
    setAgentData((prev) =>
      prev ? { ...prev, busy: false, isBusy: false, currentLiveRequestId: null, currentStudentId: null } : prev
    );
    if (agentData?.id) {
      await Promise.allSettled([
        updateDoc(doc(db, 'Employees', agentData.id), {
          busy: false,
          isBusy: false,
          currentLiveRequestId: null,
          currentStudentId: null,
        }),
        liveApiFetch(`/api/live/agent/${agentData.id}/unblock`, {
          method: 'POST',
          body: JSON.stringify({ keepOnline: true }),
        }),
      ]);
    }
    setActionNotice('Terminal unlocked & synced for live requests!');
    setTimeout(() => setActionNotice(''), 3500);
  };

  const activeQueueCount = visibleAssignedStudents.filter((s) => ACTIVE_STATUSES.includes(s?.status)).length;
  const completedCount = visibleAssignedStudents.filter((s) => s?.status === 'Completed').length;

  return (
    <>
      <SEO title="Agent Terminal | Edufills" url="/agent" noindex={true} />

      {/* --- MODALS & DRAWERS --- */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        paymentData={paymentData}
        setPaymentData={setPaymentData}
        submitPayment={submitPayment}
        savingPayment={savingPayment}
      />
      <WalkInModal
        isOpen={isWalkInModalOpen}
        onClose={() => setIsWalkInModalOpen(false)}
        walkInForm={walkInForm}
        handleWalkInChange={handleWalkInChange}
        submitWalkIn={submitWalkIn}
        savingWalkIn={savingWalkIn}
        approvedInstitutes={approvedInstitutes}
        availableSlots={availableSlots}
        bookedSlotsInfo={bookedSlotsInfo}
        instituteCapacity={instituteCapacity}
        isHolidayToday={bookingSettings?.holidays?.includes(todayStr)}
        todayStr={todayStr}
      />

      {isUploadModalOpen && uploadTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 w-full max-w-2xl relative shadow-2xl animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-100">
              <h3 className="font-black text-xl text-gray-900">Upload Candidate Documents</h3>
              <button
                onClick={() => setIsUploadModalOpen(false)}
                className="bg-gray-100 p-2 rounded-full hover:bg-gray-200 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <DocumentUploader
              dbClient={db}
              studentId={uploadTarget?.id}
              collectionName={uploadTarget?.collectionName}
              studentName={uploadTarget?.fullName}
              category={uploadTarget?.category}
              onComplete={() => {
                setActionNotice('Documents uploaded cleanly to candidate profile.');
                setTimeout(() => setActionNotice(''), 3500);
                setIsUploadModalOpen(false);
                setUploadTarget(null);
              }}
            />
          </div>
        </div>
      )}

      {replaceCropModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md">
          <div className="bg-white rounded-[2rem] w-full max-w-2xl flex flex-col overflow-hidden max-h-[90vh] shadow-2xl animate-in zoom-in-95">
            <div className="p-5 border-b border-gray-100 flex justify-between bg-white items-center">
              <h3 className="font-black text-lg flex items-center gap-2 text-gray-900">
                <CropIcon size={20} className="text-indigo-600" /> Precision Document Crop
              </h3>
              <button
                onClick={() => setReplaceCropModalOpen(false)}
                className="bg-gray-100 p-2 rounded-full hover:bg-gray-200"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-gray-50/50 p-4 flex justify-center items-center">
              <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-200">
                <ReactCrop
                  crop={replaceCrop}
                  onChange={(_, c) => setReplaceCrop(c)}
                  onComplete={(c) => setReplaceCompletedCrop(c)}
                >
                  <img
                    ref={replaceImgRef}
                    src={replaceImgSrc}
                    onLoad={onReplaceImageLoad}
                    alt="Crop"
                    style={{ maxHeight: '60vh' }}
                    className="rounded-lg"
                  />
                </ReactCrop>
              </div>
            </div>
            <div className="p-5 bg-white border-t border-gray-100 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => setReplaceCropModalOpen(false)}
                className="flex-1 bg-gray-100 text-gray-700 font-bold py-3.5 rounded-xl hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReplaceRotate}
                className="flex-1 bg-white border border-gray-200 text-gray-700 font-bold py-3.5 rounded-xl hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
              >
                <RotateCw size={18} /> Rotate
              </button>
              <button
                onClick={handleReplaceCropSave}
                disabled={!!replacingDoc}
                className="flex-[2] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-black py-3.5 rounded-xl shadow-lg transition-transform active:scale-95 flex justify-center items-center gap-2"
              >
                {replacingDoc ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />} Process &amp; Replace
              </button>
            </div>
          </div>
        </div>
      )}

      {workbenchOpen && selectedStudent && (
        <StudentWorkbenchDrawer
          student={selectedStudent}
          agentName={agentData?.name || ''}
          isOnlineAgent={isOnlineAgent}
          normalizeDocuments={normalizeDocuments}
          extractDocumentUrl={extractDocumentUrl}
          replacingDoc={replacingDoc}
          onClose={() => setWorkbenchOpen(false)}
          onOpenPaymentModal={openPaymentModal}
          onSendWhatsappToken={sendTokenOnWhatsApp}
          onSendReminder={sendReminder}
          onDownloadDoc={handleDownloadDoc}
          onReplaceFileChange={handleReplaceFileChange}
          onOpenUploadModal={(st) => {
            setUploadTarget(st);
            setIsUploadModalOpen(true);
          }}
          onEditAppNumber={editApplicationNumber}
          onMarkArrived={markAsArrived}
          onMarkAbsent={markAsAbsent}
          onMarkDone={markAsCompleted}
        />
      )}

      {/* --- 2027 COMMAND WORKSPACE SHELL --- */}
      <AgentShell
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        agentData={agentData}
        isOnlineAgent={isOnlineAgent}
        isLiveOnline={isLiveOnline}
        onToggleLive={handleLiveStatusChange}
        onToggleBreak={toggleBreakStatus}
        onOpenWalkIn={() => setIsWalkInModalOpen(true)}
        onLogout={handleLogout}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        badges={{
          liveOffers: liveRequests?.length || 0,
          openSlots: slotRequests?.length || 0,
          activeQueue: activeQueueCount,
          completed: completedCount,
        }}
        actionNotice={actionNotice}
        clearNotice={() => setActionNotice('')}
      >
        {activeTab === 'overview' && (
          <AgentOverviewTab
            assignedStudents={visibleAssignedStudents}
            liveRequests={liveRequests}
            slotRequests={slotRequests}
            isOnlineAgent={isOnlineAgent}
            isLiveOnline={isLiveOnline}
            setActiveTab={setActiveTab}
            onOpenStudent={openStudentWorkbench}
            onAcceptLiveRequest={handleAcceptLiveRequest}
            acceptingId={acceptingId}
          />
        )}

        {activeTab === 'live' && isOnlineAgent && (
          <LiveDeskTab
            isLiveOnline={isLiveOnline}
            onToggleLive={handleLiveStatusChange}
            isAgentBusy={isAgentBusy}
            liveRequests={liveRequests}
            acceptingId={acceptingId}
            cancelingLiveId={cancelingLiveId}
            onAcceptLiveRequest={handleAcceptLiveRequest}
            onSkipLiveRequest={handleCancelLiveRequest}
            onUnlockTerminal={handleUnlockTerminal}
            canResetBusy={!visibleAssignedStudents.some((s) => s?.liveRequestId && ACTIVE_STATUSES.includes(s?.status))}
          />
        )}

        {activeTab === 'slots' && (
          <SlotPoolTab
            slotRequests={slotRequests}
            loadingSlotRequests={loadingSlotRequests}
            acceptingSlotId={acceptingSlotId}
            onRefresh={() => fetchAvailableSlots(false)}
            onAcceptSlot={handleAcceptSlotBooking}
          />
        )}

        {(activeTab === 'active' || activeTab === 'history') && (
          <QueueWorkspaceTab
            mode={activeTab}
            loading={loading && visibleAssignedStudents.length === 0}
            students={visibleAssignedStudents}
            dateFilter={dateFilter}
            setDateFilter={setDateFilter}
            customDate={customDate}
            setCustomDate={setCustomDate}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            todayStr={todayStr}
            yesterdayStr={yesterdayStr}
            hasAnyDocuments={hasAnyDocuments}
            onOpenWorkbench={openStudentWorkbench}
            onOpenPaymentModal={openPaymentModal}
            onSendWhatsappToken={sendTokenOnWhatsApp}
            onMarkDone={markAsCompleted}
            onUploadDocs={(st) => {
              setUploadTarget(st);
              setIsUploadModalOpen(true);
            }}
          />
        )}
      </AgentShell>
    </>
  );
}
