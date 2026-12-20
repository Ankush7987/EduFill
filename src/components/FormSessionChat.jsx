import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import imageCompression from 'browser-image-compression';
import { auth, db } from '../firebase';
import { getApiBaseUrl } from '../utils/apiBase';

const STAGE_ACTIONS = [
  { key: 'assigned', label: '1. Assigned', note: 'Expert assigned & reviewing docs.' },
  { key: 'filling_details', label: '2. Filling Details', note: 'Personal & academic details being filled.' },
  { key: 'docs_uploading', label: '3. Docs Upload', note: 'Photo, sign & documents uploading.' },
  { key: 'otp_verification', label: '4. OTP / Preview', note: 'Waiting for OTP or final preview check.' },
  { key: 'submitted', label: '5. Submitted', note: 'Application form submitted successfully!' },
];

const STUDENT_QUICK_REPLIES = [
  'OTP bhej diya hai ✓',
  'Details bilkul sahi hain ✓',
  'Please form status update karein',
  'Preview screenshot bhej dijiye',
];

const AGENT_QUICK_PRESETS = [
  'Please Aadhaar / NTA OTP share karein',
  'Form preview screenshot check karke confirm karein',
  'Aapka form fill ho raha hai, 2 min wait karein',
  'Form submit ho gaya hai ✓',
];

const OTP_LABELS = ['NTA / Exam OTP', 'Aadhaar OTP', 'DigiLocker OTP', 'Payment OTP', 'Other Code'];

function formatMsgTime(iso) {
  const ms = Date.parse(iso || '');
  if (Number.isNaN(ms)) return '';
  return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export default function FormSessionChat({
  bookingId,
  bookingCollection = 'LiveRequest',
  firestoreDocId = '',
  role = 'student', // 'student' | 'agent'
  counterpartName = '',
}) {
  const apiBase = useMemo(() => getApiBaseUrl(), []);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [textInput, setTextInput] = useState('');

  // OTP modal state
  const [otpOpen, setOtpOpen] = useState(false);
  const [otpLabel, setOtpLabel] = useState(OTP_LABELS[0]);
  const [otpValue, setOtpValue] = useState('');
  const [showOtpInput, setShowOtpInput] = useState(true);
  const [copiedId, setCopiedId] = useState('');

  // Progress editor for agent
  const [customNote, setCustomNote] = useState('');
  const [zoomImg, setZoomImg] = useState('');
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const fileInputRef = useRef(null);
  const listEndRef = useRef(null);

  const getToken = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Please sign in first.');
    return auth.currentUser.getIdToken();
  }, []);

  const fetchSession = useCallback(async () => {
    if (!bookingId || !auth.currentUser) return;
    try {
      const token = await getToken();
      const qs = bookingCollection ? `?collection=${encodeURIComponent(bookingCollection)}` : '';
      const res = await fetch(
        `${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}${qs}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Cache-Control': 'no-store',
          },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && data.session) {
        setSession(data.session);
        setErrorMsg('');
      } else if (!session && data?.message) {
        setErrorMsg(data.message);
      }
    } catch {
      // Quiet transient poll retry
    } finally {
      setLoading(false);
    }
  }, [apiBase, bookingId, bookingCollection, getToken]);

  useEffect(() => {
    if (!bookingId) return undefined;
    setLoading(true);
    fetchSession();

    const poll = setInterval(fetchSession, 3000);
    const fsCol = bookingCollection === 'Slot_Bookings' ? 'Slot_Bookings' : 'Live_Form_Requests';
    const fsId = firestoreDocId || bookingId;
    const unsub = fsId
      ? onSnapshot(
          doc(db, fsCol, fsId),
          () => {
            fetchSession();
          },
          () => {}
        )
      : () => {};

    return () => {
      clearInterval(poll);
      unsub();
    };
  }, [bookingId, bookingCollection, firestoreDocId, fetchSession]);

  useEffect(() => {
    const t = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const scrollToBottom = () => {
    setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const handleSendText = async (override) => {
    const clean = String(override ?? textInput).trim();
    if (!clean || sending) return;
    setSending(true);
    setErrorMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: 'text',
          text: clean,
          bookingCollection,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.message || 'Failed to send message.');
      setSession(data.session);
      if (!override) setTextInput('');
      scrollToBottom();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otpValue.trim();
    if (cleanOtp.length < 3 || sending) {
      setErrorMsg('Please enter a valid OTP code.');
      return;
    }
    setSending(true);
    setErrorMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: 'otp',
          otpValue: cleanOtp,
          otpLabel,
          bookingCollection,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.message || 'Failed to send OTP.');
      setSession(data.session);
      setOtpValue('');
      setOtpOpen(false);
      scrollToBottom();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not send OTP.');
    } finally {
      setSending(false);
    }
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || sending) return;

    setSending(true);
    setErrorMsg('');
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.45,
        maxWidthOrHeight: 1100,
        useWebWorker: true,
        fileType: 'image/jpeg',
      });

      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(compressed);
      });

      const token = await getToken();
      const res = await fetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: 'image',
          imageDataUrl: dataUrl,
          imageCaption: role === 'agent' ? 'Preview / Update Screenshot' : 'Screenshot shared',
          bookingCollection,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.message || 'Failed to send screenshot.');
      setSession(data.session);
      scrollToBottom();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to upload screenshot.');
    } finally {
      setSending(false);
    }
  };

  const handleUpdateStage = async (stageKey, defaultNote) => {
    if (sending || role !== 'agent') return;
    setSending(true);
    setErrorMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          stage: stageKey,
          note: customNote.trim() || defaultNote,
          bookingCollection,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.message || 'Failed to update progress.');
      setSession(data.session);
      setCustomNote('');
      scrollToBottom();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not update stage.');
    } finally {
      setSending(false);
    }
  };

  const handleBurnOtp = async (msgId) => {
    try {
      const token = await getToken();
      const res = await fetch(
        `${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/otp/${encodeURIComponent(msgId)}/consume`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ bookingCollection }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) setSession(data.session);
    } catch {}
  };

  const handleCopyOtp = (msgId, val) => {
    if (!val || !navigator?.clipboard) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(''), 1800);
    }).catch(() => {});
  };

  const stages = session?.stages || STAGE_ACTIONS.map((s, idx) => ({
    key: s.key,
    step: idx + 1,
    title: s.label.replace(/^\d+\.\s*/, ''),
    completed: idx === 0,
    current: idx === 0,
  }));

  const messages = session?.messages || [];
  const quickReplies = role === 'agent' ? AGENT_QUICK_PRESETS : STUDENT_QUICK_REPLIES;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden text-left">
      {/* Live Form Progress Header */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-white border-b border-emerald-100">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
            <h4 className="font-black text-sm sm:text-base text-slate-900">
              Live Form Progress &amp; Encrypted Chat
            </h4>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
            <Lock size={10} /> AES-256 OTP Safe
          </span>
        </div>

        {/* 5-Stage Progress Bar */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mb-3">
          {stages.map((st) => (
            <div key={st.key} className="flex flex-col items-center text-center gap-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  st.current
                    ? 'bg-emerald-600 text-white ring-4 ring-emerald-200'
                    : st.completed
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 text-slate-500'
                }`}
              >
                {st.completed && !st.current ? <Check size={13} /> : st.step}
              </div>
              <span
                className={`text-[10px] font-bold leading-tight ${
                  st.current ? 'text-emerald-800 font-black' : st.completed ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                {st.title}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-white/90 border border-emerald-200/80 rounded-xl px-3 py-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <p className="text-xs font-bold text-slate-700">
            {session?.progressNote ||
              (counterpartName
                ? `${counterpartName} is handling your live session.`
                : 'Live session connected.')}
          </p>
        </div>

        {/* Expert 1-Click Stage Controls */}
        {role === 'agent' && (
          <div className="mt-3 pt-3 border-t border-emerald-200/60 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Update Student Progress Stage:
              </span>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Optional custom status note..."
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-1 bg-white w-full sm:w-56 outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STAGE_ACTIONS.map((sa) => (
                <button
                  key={sa.key}
                  type="button"
                  disabled={sending}
                  onClick={() => handleUpdateStage(sa.key, sa.note)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors ${
                    session?.progressStage === sa.key
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                  }`}
                >
                  {sa.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Messages Feed */}
      <div className="h-64 sm:h-72 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-slate-50/70">
        {loading && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400 gap-2">
            <MessageSquare size={16} className="animate-pulse" /> Loading secure chat...
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.senderRole === 'system' || msg.kind === 'stage') {
              return (
                <div
                  key={msg.msgId}
                  className="mx-auto max-w-[92%] bg-sky-50 border border-sky-200 text-sky-900 rounded-xl px-3 py-1.5 text-[11px] font-bold text-center"
                >
                  {msg.text}
                </div>
              );
            }

            const isMine =
              role === 'agent'
                ? msg.senderRole === 'agent' || msg.senderRole === 'admin'
                : msg.senderRole === 'student';

            if (msg.kind === 'otp') {
              const expMs = msg.otpExpiresAt ? Date.parse(msg.otpExpiresAt) : 0;
              const remSec = expMs ? Math.max(0, Math.ceil(expMs / 1000 - nowSec)) : 0;
              const active = msg.otpStatus === 'active' && remSec > 0 && Boolean(msg.otpValue);

              return (
                <div
                  key={msg.msgId}
                  className={`max-w-[85%] rounded-2xl p-3 border shadow-xs ${
                    isMine ? 'ml-auto' : 'mr-auto'
                  } bg-amber-50 border-amber-300`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-900">
                      <KeyRound size={13} /> {msg.otpLabel || 'Verification OTP'}
                    </span>
                    <span className="text-[10px] font-black bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full">
                      {active
                        ? `${Math.floor(remSec / 60)}:${String(remSec % 60).padStart(2, '0')}`
                        : msg.otpStatus === 'used'
                          ? 'Used'
                          : 'Expired'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 my-1">
                    <span className="font-mono text-xl font-black tracking-[0.25em] text-amber-950">
                      {active ? msg.otpValue : '••••••'}
                    </span>
                    {active && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyOtp(msg.msgId, msg.otpValue)}
                          className="inline-flex items-center gap-1 text-[10px] font-black bg-white border border-amber-300 text-amber-900 px-2 py-1 rounded-lg hover:bg-amber-100"
                        >
                          <Copy size={11} /> {copiedId === msg.msgId ? 'Copied!' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBurnOtp(msg.msgId)}
                          className="inline-flex items-center gap-1 text-[10px] font-black bg-rose-600 text-white px-2 py-1 rounded-lg hover:bg-rose-700"
                          title="Destroy OTP immediately"
                        >
                          <Trash2 size={11} /> Burn
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-[10px] font-semibold text-amber-800">
                    {msg.senderName} • {formatMsgTime(msg.createdAt)}
                  </p>
                </div>
              );
            }

            if (msg.kind === 'image' && msg.imageDataUrl) {
              return (
                <div
                  key={msg.msgId}
                  className={`max-w-[78%] rounded-2xl p-2.5 shadow-xs ${
                    isMine
                      ? 'ml-auto bg-emerald-600 text-white rounded-br-sm'
                      : 'mr-auto bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                  }`}
                >
                  <p className={`text-[10px] font-extrabold mb-1 ${isMine ? 'text-emerald-100' : 'text-slate-400'}`}>
                    {msg.senderName}
                  </p>
                  <button
                    type="button"
                    onClick={() => setZoomImg(msg.imageDataUrl)}
                    className="relative group block rounded-xl overflow-hidden"
                  >
                    <img
                      src={msg.imageDataUrl}
                      alt={msg.imageCaption || 'Screenshot'}
                      className="max-h-48 w-auto rounded-xl object-cover"
                    />
                    <span className="absolute bottom-1.5 right-1.5 bg-slate-900/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <ZoomIn size={11} /> Zoom
                    </span>
                  </button>
                  {msg.imageCaption && (
                    <p className="text-xs font-bold mt-1.5">{msg.imageCaption}</p>
                  )}
                  <p className={`text-[10px] mt-1 text-right ${isMine ? 'text-emerald-100' : 'text-slate-400'}`}>
                    {formatMsgTime(msg.createdAt)}
                  </p>
                </div>
              );
            }

            return (
              <div
                key={msg.msgId}
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                  isMine
                    ? 'ml-auto bg-emerald-600 text-white rounded-br-sm'
                    : 'mr-auto bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                }`}
              >
                <p className={`text-[10px] font-extrabold mb-0.5 ${isMine ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {msg.senderName}
                </p>
                <p className="text-xs sm:text-sm font-medium whitespace-pre-wrap break-words">
                  {msg.text}
                </p>
                <p className={`text-[10px] mt-1 text-right ${isMine ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {formatMsgTime(msg.createdAt)}
                </p>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Quick Actions Bar */}
      <div className="px-3 py-2 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto">
        {role === 'student' && (
          <button
            type="button"
            onClick={() => setOtpOpen(true)}
            className="shrink-0 inline-flex items-center gap-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-black px-2.5 py-1.5 rounded-full"
          >
            <KeyRound size={12} /> Share OTP
          </button>
        )}

        <button
          type="button"
          disabled={sending}
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-black px-2.5 py-1.5 rounded-full"
        >
          <ImageIcon size={12} /> Screenshot
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleImageFileChange}
        />

        {quickReplies.map((qr) => (
          <button
            key={qr}
            type="button"
            disabled={sending}
            onClick={() => handleSendText(qr)}
            className="shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold px-2.5 py-1.5 rounded-full"
          >
            {qr}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendText();
        }}
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder={
            role === 'agent'
              ? 'Ask student for OTP, preview confirmation, or update...'
              : 'Send message, detail, or update to your expert...'
          }
          maxLength={1000}
          className="flex-1 bg-slate-50 border border-slate-200 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm outline-none"
        />
        <button
          type="submit"
          disabled={!textInput.trim() || sending}
          className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-xs"
        >
          <Send size={15} /> Send
        </button>
      </form>

      {/* Secure OTP Modal */}
      {otpOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <form
            onSubmit={handleSendOtp}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock size={18} className="text-emerald-600" />
                <h3 className="font-black text-lg text-slate-900">Share Encrypted OTP</h3>
              </div>
              <button
                type="button"
                onClick={() => setOtpOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-600 font-medium">
              Your OTP is encrypted with AES-256-GCM, visible only to your assigned Edufills expert, and expires automatically in 5 minutes.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {OTP_LABELS.map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setOtpLabel(lbl)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    otpLabel === lbl
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center border-2 border-emerald-500 rounded-xl px-3 bg-slate-50">
              <input
                type={showOtpInput ? 'text' : 'password'}
                value={otpValue}
                onChange={(e) => setOtpValue(e.target.value)}
                placeholder="Enter OTP / code"
                maxLength={24}
                autoFocus
                className="flex-1 py-2.5 bg-transparent font-mono text-lg font-black tracking-[0.2em] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowOtpInput((p) => !p)}
                className="p-1.5 text-slate-500"
              >
                {showOtpInput ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm disabled:opacity-60"
            >
              {sending ? 'Encrypting & Sending...' : 'Send OTP Securely'}
            </button>
          </form>
        </div>
      )}

      {/* Zoom Image Lightbox */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/90"
          onClick={() => setZoomImg('')}
        >
          <button
            type="button"
            onClick={() => setZoomImg('')}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X size={22} />
          </button>
          <img
            src={zoomImg}
            alt="Screenshot Zoom"
            className="max-h-[85vh] max-w-full rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
