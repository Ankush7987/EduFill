import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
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
import { auth, db, agentAuth, agentDb } from '../firebase';
import { getApiBaseUrl } from '../utils/apiBase';

const STAGE_ACTIONS = [
  { key: 'assigned', step: 1, label: '1. Assigned', note: 'Expert assigned & reviewing docs.' },
  { key: 'filling_details', step: 2, label: '2. Filling Details', note: 'Personal & academic details being filled.' },
  { key: 'docs_uploading', step: 3, label: '3. Docs Upload', note: 'Photo, sign & documents uploading.' },
  { key: 'otp_verification', step: 4, label: '4. OTP / Preview', note: 'Waiting for OTP or final preview check.' },
  { key: 'submitted', step: 5, label: '5. Submitted', note: 'Application form submitted successfully!' },
];

const STAGE_STEP_MAP = Object.fromEntries(STAGE_ACTIONS.map((s) => [s.key, s.step]));

const STUDENT_QUICK_REPLIES = [
  'OTP bhej diya hai ✓',
  'Details bilkul sahi hain ✓',
  'Please form status update karein',
  'Preview screenshot bhej dijiye',
];

const AGENT_QUICK_PRESETS = [
  'Please Aadhaar / NTA OTP share karein',
  'Preview screenshot check karke confirm karein',
  'Form fill ho raha hai, 2 min wait karein',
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
  senderName = '',
  fullHeight = false,
}) {
  const apiBase = useMemo(() => getApiBaseUrl(), []);
  const activeAuth = useMemo(() => (role === 'agent' ? agentAuth : auth), [role]);
  const activeDb = useMemo(() => (role === 'agent' ? agentDb : db), [role]);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [textInput, setTextInput] = useState('');
  const [streamConnected, setStreamConnected] = useState(false);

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
  const prevMsgCountRef = useRef(0);

  const getToken = useCallback(
    async (forceRefresh = false) => {
      if (typeof activeAuth?.authStateReady === 'function') {
        await activeAuth.authStateReady();
      }
      if (!activeAuth?.currentUser) {
        throw new Error('Authentication session not active. Please sign in.');
      }
      return activeAuth.currentUser.getIdToken(forceRefresh);
    },
    [activeAuth]
  );

  const authorizedFetch = useCallback(
    async (url, init = {}) => {
      let token = await getToken(false);
      let res = await fetch(url, {
        ...init,
        headers: {
          ...(init.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401 && activeAuth?.currentUser) {
        token = await getToken(true);
        res = await fetch(url, {
          ...init,
          headers: {
            ...(init.headers || {}),
            Authorization: `Bearer ${token}`,
          },
        });
      }
      return res;
    },
    [activeAuth, getToken]
  );

  const fetchSession = useCallback(async () => {
    if (!bookingId) return;
    try {
      const params = new URLSearchParams();
      if (bookingCollection) params.set('collection', bookingCollection);
      params.set('as', role);
      params.set('_t', String(Date.now()));
      const res = await authorizedFetch(
        `${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}?${params.toString()}`,
        {
          cache: 'no-store',
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && data.session) {
        setSession(data.session);
        setErrorMsg('');
      } else if (data?.message) {
        setErrorMsg((prev) => prev || data.message);
      }
    } catch {
      // Quiet transient poll retry
    } finally {
      setLoading(false);
    }
  }, [apiBase, bookingId, bookingCollection, role, authorizedFetch]);

  useEffect(() => {
    if (!bookingId) return undefined;
    let cancelled = false;
    let sseController = null;
    let reconnectTimer = null;

    setLoading(true);
    setStreamConnected(false);
    fetchSession();

    const startStream = async () => {
      if (cancelled) return;
      try {
        if (typeof activeAuth?.authStateReady === 'function') {
          await activeAuth.authStateReady();
        }
        if (cancelled || !activeAuth?.currentUser) return;

        sseController = new AbortController();
        const params = new URLSearchParams();
        if (bookingCollection) params.set('collection', bookingCollection);
        params.set('as', role);

        const token = await activeAuth.currentUser.getIdToken(false);
        const res = await fetch(
          `${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/stream?${params.toString()}`,
          {
            method: 'GET',
            cache: 'no-store',
            signal: sseController.signal,
            headers: {
              Accept: 'text/event-stream',
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (res.status === 401 && activeAuth?.currentUser && !cancelled) {
          const freshToken = await activeAuth.currentUser.getIdToken(true);
          if (freshToken && !cancelled) {
            reconnectTimer = window.setTimeout(startStream, 800);
            return;
          }
        }

        if (!res.ok || !res.body) {
          throw new Error(`Stream unavailable (${res.status})`);
        }

        if (!cancelled) setStreamConnected(true);

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() || '';

          for (const rawBlock of events) {
            const lines = rawBlock.split(/\r?\n/);
            let eventName = 'message';
            const dataLines = [];
            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (eventName === 'session' && dataLines.length > 0) {
              try {
                const nextSession = JSON.parse(dataLines.join('\n'));
                if (!cancelled && nextSession?.bookingId) {
                  setSession(nextSession);
                  setErrorMsg('');
                  setLoading(false);
                }
              } catch {
                // Ignore malformed partial frame
              }
            }
          }
        }

        if (!cancelled) {
          setStreamConnected(false);
          reconnectTimer = window.setTimeout(startStream, 1200);
        }
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return;
        setStreamConnected(false);
        reconnectTimer = window.setTimeout(startStream, 2500);
      }
    };

    startStream();

    const FIRESTORE_COLS = new Set([
      'Slot_Bookings',
      'Live_Form_Requests',
      'Other_Students',
      'Ribosome_Students',
      'Unacademy_Students',
      'Applications',
    ]);
    const fsCol = FIRESTORE_COLS.has(bookingCollection)
      ? bookingCollection
      : 'Live_Form_Requests';
    const fsId = firestoreDocId || bookingId;
    const unsub = fsId && activeDb
      ? onSnapshot(
          doc(activeDb, fsCol, fsId),
          () => {
            fetchSession();
          },
          () => {}
        )
      : () => {};

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchSession();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      setStreamConnected(false);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      sseController?.abort();
      unsub();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [apiBase, bookingId, bookingCollection, firestoreDocId, role, activeAuth, activeDb, fetchSession]);

  // Adaptive polling: fast 1.5s sync when SSE isn't connected, calm 8s backup when SSE is active
  useEffect(() => {
    if (!bookingId) return undefined;
    const intervalMs = streamConnected ? 8000 : 1500;
    const poll = setInterval(fetchSession, intervalMs);
    return () => clearInterval(poll);
  }, [bookingId, streamConnected, fetchSession]);

  // Auto-scroll smoothly whenever a new incoming or outgoing message arrives
  useEffect(() => {
    const count = Array.isArray(session?.messages) ? session.messages.length : 0;
    if (count > prevMsgCountRef.current) {
      setTimeout(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    }
    prevMsgCountRef.current = count;
  }, [session?.messages]);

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
      const res = await authorizedFetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'text',
          text: clean,
          bookingCollection,
          viewAs: role,
          senderName: senderName || undefined,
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
      const res = await authorizedFetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'otp',
          otpValue: cleanOtp,
          otpLabel,
          bookingCollection,
          viewAs: role,
          senderName: senderName || undefined,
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

      const res = await authorizedFetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'image',
          imageDataUrl: dataUrl,
          imageCaption: role === 'agent' ? 'Preview / Update Screenshot' : 'Screenshot shared',
          bookingCollection,
          viewAs: role,
          senderName: senderName || undefined,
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
      const res = await authorizedFetch(`${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stage: stageKey,
          note: customNote.trim() || defaultNote,
          bookingCollection,
          viewAs: 'agent',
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
      const res = await authorizedFetch(
        `${apiBase}/api/form-chat/${encodeURIComponent(bookingId)}/otp/${encodeURIComponent(msgId)}/consume`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ bookingCollection, viewAs: role }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) setSession(data.session);
    } catch {}
  };

  const handleCopyOtp = (msgId, val) => {
    if (!val || !navigator?.clipboard) return;
    navigator.clipboard
      .writeText(val)
      .then(() => {
        setCopiedId(msgId);
        setTimeout(() => setCopiedId(''), 1800);
      })
      .catch(() => {});
  };

  const currentStep =
    STAGE_STEP_MAP[session?.progressStage] || Number(session?.progressStep || 1);

  const stages =
    session?.stages ||
    STAGE_ACTIONS.map((s, idx) => ({
      key: s.key,
      step: idx + 1,
      title: s.label.replace(/^\d+\.\s*/, ''),
      completed: idx === 0,
      current: idx === 0,
    }));

  const messages = session?.messages || [];
  const quickReplies = role === 'agent' ? AGENT_QUICK_PRESETS : STUDENT_QUICK_REPLIES;
  const partnerLabel =
    role === 'agent'
      ? session?.studentName || counterpartName || 'Student'
      : session?.agentName || counterpartName || 'Edufills Expert';

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden text-left flex flex-col ${
        fullHeight ? 'h-full' : ''
      }`}
    >
      {/* Clean Header + 5-Stage Progress Strip */}
      <div className="p-4 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white shrink-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} className="text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="font-black text-sm text-white truncate">{partnerLabel}</h4>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                  <span
                    className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                      streamConnected ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {streamConnected ? 'Real-Time' : 'Live'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {session?.progressNote || 'Real-time form progress & secure chat'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 px-2.5 py-1 rounded-full shrink-0">
            <Lock size={10} /> AES-256
          </span>
        </div>

        {/* Sleek Forward-Only Progress Bar */}
        <div className="grid grid-cols-5 gap-1.5">
          {stages.map((st) => {
            const isLockedPast = st.step < currentStep;
            const isDisabled = role !== 'agent' || sending || isLockedPast;
            return (
              <button
                key={st.key}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  if (role === 'agent' && st.step >= currentStep) {
                    const found = STAGE_ACTIONS.find((a) => a.key === st.key);
                    handleUpdateStage(st.key, found?.note || st.title);
                  }
                }}
                title={
                  role !== 'agent'
                    ? st.title
                    : isLockedPast
                      ? `${st.title} completed (cannot go back)`
                      : `Advance to ${st.title}`
                }
                className={`group flex flex-col items-center text-center gap-1 rounded-xl p-1.5 transition-all ${
                  role === 'agent' && !isLockedPast
                    ? 'hover:bg-white/10 cursor-pointer'
                    : 'cursor-default'
                } ${st.current ? 'bg-white/15 ring-1 ring-emerald-400/60' : ''} ${
                  role === 'agent' && isLockedPast ? 'opacity-85' : ''
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black transition-all ${
                    st.current
                      ? 'bg-emerald-400 text-slate-950 shadow-sm'
                      : st.completed
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/15 text-slate-300'
                  }`}
                >
                  {st.completed && !st.current ? <Check size={12} /> : st.step}
                </div>
                <span
                  className={`text-[10px] font-bold leading-tight ${
                    st.current ? 'text-emerald-200' : st.completed ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  {st.title.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        {role === 'agent' && (
          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Optional note before clicking a stage pill above..."
              className="flex-1 text-[11px] bg-white/10 border border-white/15 text-white placeholder-slate-400 rounded-lg px-2.5 py-1.5 outline-none focus:border-emerald-400"
            />
          </div>
        )}
      </div>

      {/* WhatsApp-Style Messages Feed (Left = Receiver, Right = Sender) */}
      <div
        className={`${
          fullHeight ? 'flex-1 min-h-[260px]' : 'h-72 sm:h-80'
        } overflow-y-auto p-3.5 sm:p-4 space-y-2.5 bg-[#EFEAE2]`}
      >
        {loading && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-bold text-slate-500 gap-2">
            <MessageSquare size={16} className="animate-pulse" /> Loading secure chat...
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.senderRole === 'system' || msg.kind === 'stage') {
              return (
                <div key={msg.msgId} className="flex justify-center my-1">
                  <div className="max-w-[90%] bg-white/90 border border-slate-200/80 text-slate-700 rounded-xl px-3 py-1.5 text-[11px] font-bold text-center shadow-xs">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const isSenderAgent = msg.senderRole === 'agent' || msg.senderRole === 'admin';
            const isMine = role === 'agent' ? isSenderAgent : msg.senderRole === 'student';
            const senderDisplayName =
              msg.senderRole === 'student'
                ? msg.senderName || session?.studentName || 'Student'
                : msg.senderName || session?.agentName || 'Edufills Expert';

            if (msg.kind === 'otp') {
              const expMs = msg.otpExpiresAt ? Date.parse(msg.otpExpiresAt) : 0;
              const remSec = expMs ? Math.max(0, Math.ceil(expMs / 1000 - nowSec)) : 0;
              const active = msg.otpStatus === 'active' && remSec > 0 && Boolean(msg.otpValue);

              return (
                <div
                  key={msg.msgId}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div className="max-w-[85%] min-w-[230px] rounded-2xl p-3 border border-amber-300 bg-amber-50 shadow-sm">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-900">
                        <KeyRound size={12} /> {msg.otpLabel || 'Verification OTP'}
                      </span>
                      <span className="text-[10px] font-black bg-amber-200/90 text-amber-950 px-2 py-0.5 rounded-full">
                        {active
                          ? `${Math.floor(remSec / 60)}:${String(remSec % 60).padStart(2, '0')}`
                          : msg.otpStatus === 'used'
                            ? 'Used'
                            : 'Expired'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 my-1.5">
                      <span className="font-mono text-xl font-black tracking-[0.22em] text-amber-950">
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

                    <p className="text-[10px] font-bold text-amber-800 flex items-center justify-between gap-2">
                      <span>{isMine ? `You (${senderDisplayName})` : senderDisplayName}</span>
                      <span>{formatMsgTime(msg.createdAt)}</span>
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.kind === 'image' && msg.imageDataUrl) {
              return (
                <div
                  key={msg.msgId}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl p-2 shadow-sm ${
                      isMine
                        ? 'bg-[#D9FDD3] text-slate-900 rounded-tr-xs border border-emerald-200'
                        : 'bg-white text-slate-900 rounded-tl-xs border border-slate-200'
                    }`}
                  >
                    <p
                      className={`text-[10px] font-black px-1 mb-1 ${
                        isMine ? 'text-emerald-800' : 'text-indigo-700'
                      }`}
                    >
                      {isMine ? `You (${senderDisplayName})` : senderDisplayName}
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
                      <p className="text-xs font-semibold px-1 mt-1.5">{msg.imageCaption}</p>
                    )}
                    <p className="text-[10px] px-1 mt-1 text-right text-slate-500 flex items-center justify-end gap-1">
                      <span>{formatMsgTime(msg.createdAt)}</span>
                      {isMine && <CheckCheck size={12} className="text-sky-600" />}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.msgId}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] min-w-[120px] rounded-2xl px-3.5 py-2 shadow-sm ${
                    isMine
                      ? 'bg-[#D9FDD3] text-slate-900 rounded-tr-xs border border-emerald-200'
                      : 'bg-white text-slate-900 rounded-tl-xs border border-slate-200'
                  }`}
                >
                  <p
                    className={`text-[10px] font-black mb-0.5 ${
                      isMine ? 'text-emerald-800' : 'text-indigo-700'
                    }`}
                  >
                    {isMine ? `You (${senderDisplayName})` : senderDisplayName}
                  </p>
                  <p className="text-xs sm:text-[13.5px] font-medium whitespace-pre-wrap break-words leading-relaxed">
                    {msg.text}
                  </p>
                  <p className="text-[10px] mt-1 text-right text-slate-500 flex items-center justify-end gap-1">
                    <span>{formatMsgTime(msg.createdAt)}</span>
                    {isMine && <CheckCheck size={12} className="text-sky-600" />}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs font-bold text-rose-700 shrink-0">
          {errorMsg}
        </div>
      )}

      {/* Quick Actions Bar */}
      <div className="px-3 py-2 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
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
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder={
            role === 'agent'
              ? 'Ask student for OTP, preview check, or send update...'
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
