import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  Bell,
  Send,
  Smartphone,
  Users,
  User,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Volume2,
  X,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../../../firebase';

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000' : '')
).replace(/\/$/, '');

const NOTIFICATION_TYPES = [
  { id: 'exam', label: 'Exam Alert' },
  { id: 'form', label: 'Form Update' },
  { id: 'mock', label: 'Mock Test' },
  { id: 'offer', label: 'Offer / Update' },
  { id: 'general', label: 'General' },
];

const QUICK_ROUTES = [
  { label: 'Notifications Page', value: '/notifications' },
  { label: 'Exams Tab', value: '/(tabs)/exams' },
  { label: 'Mock Tests', value: '/(tabs)/mock' },
  { label: 'College Predictor', value: '/predictor' },
  { label: 'Blogs Tab', value: '/(tabs)/blogs' },
];

const formatDateTime = (ts) => {
  if (!ts) return 'Just now';
  if (typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }
  return 'Recent';
};

export default function NotificationsTab() {
  const [devices, setDevices] = useState([]);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState('exam');
  const [targetMode, setTargetMode] = useState('all'); // 'all' | 'single'
  const [selectedUid, setSelectedUid] = useState('');
  const [actionType, setActionType] = useState('none'); // 'none' | 'screen' | 'url'
  const [actionTarget, setActionTarget] = useState('');

  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  // Live Backend Health State
  const [backendHealth, setBackendHealth] = useState({
    status: 'checking', // 'checking' | 'online' | 'offline'
    firebase: false,
    detail: '',
  });

  const checkBackendHealth = useCallback(async () => {
    if (!API_BASE) {
      setBackendHealth({
        status: 'offline',
        firebase: false,
        detail: 'VITE_API_BASE_URL set nahi hai',
      });
      return;
    }

    setBackendHealth((prev) => ({ ...prev, status: 'checking' }));
    try {
      const res = await axios.get(`${API_BASE}/health`, { timeout: 15000 });
      setBackendHealth({
        status: 'online',
        firebase: Boolean(res.data?.firebase),
        detail: res.data?.firebase
          ? 'Backend + Firebase Admin Ready'
          : 'Backend live hai, par Firebase Admin initialized nahi hai',
      });
    } catch (err) {
      setBackendHealth({
        status: 'offline',
        firebase: false,
        detail:
          err?.code === 'ERR_NETWORK'
            ? `${API_BASE} reachable nahi hai (server band hai ya sw.js block kar raha hai)`
            : err?.message || 'Backend unreachable',
      });
    }
  }, []);

  useEffect(() => {
    checkBackendHealth();
  }, [checkBackendHealth]);

  // 1. Live active devices listener ('push_tokens')
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'push_tokens'),
      (snap) => {
        const activeList = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((item) => item.active !== false && item.token);
        setDevices(activeList);
      },
      (err) => {
        console.error('Failed to load push_tokens:', err);
      }
    );
    return () => unsub();
  }, []);

  // 2. Sent notifications history listener ('notifications')
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'notifications'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const aMs = a.createdAt?.toMillis?.() || 0;
            const bMs = b.createdAt?.toMillis?.() || 0;
            return bMs - aMs;
          });
        setHistory(list);
        setLoadingHistory(false);
      },
      (err) => {
        console.error('Failed to load notifications:', err);
        setLoadingHistory(false);
      }
    );
    return () => unsub();
  }, []);

  const showNotice = (noticeType, text) => {
    setNotice({ type: noticeType, text });
    setTimeout(() => setNotice({ type: '', text: '' }), 9000);
  };

  const handleSend = async (e) => {
    e.preventDefault();

    if (!title.trim() || !body.trim()) {
      showNotice('error', 'Title aur Message dono fill karna zaroori hai.');
      return;
    }

    const finalTargetUid = targetMode === 'all' ? 'all' : selectedUid;
    if (targetMode === 'single' && !finalTargetUid) {
      showNotice('error', 'Single student select karein.');
      return;
    }

    if (actionType !== 'none' && !actionTarget.trim()) {
      showNotice('error', 'Tap action ke liye App Route ya Website URL enter karein.');
      return;
    }

    if (actionType === 'url' && !/^https?:\/\//i.test(actionTarget.trim())) {
      showNotice('error', 'Website URL https:// ya http:// se start hona chahiye.');
      return;
    }

    if (!API_BASE) {
      showNotice('error', 'Website .env me VITE_API_BASE_URL set nahi hai.');
      return;
    }

    setSending(true);
    try {
      // Step A: Firestore me save karein (App ke Bell icon / Notifications page ke liye)
      const docRef = await addDoc(collection(db, 'notifications'), {
        title: title.trim(),
        body: body.trim(),
        type,
        targetUid: finalTargetUid,
        actionType,
        actionTarget: actionType === 'none' ? '' : actionTarget.trim(),
        pushSentCount: 0,
        pushFailedCount: 0,
        totalTargetDevices: 0,
        createdAt: serverTimestamp(),
      });

      // Step B: Backend API se real mobile Push + Default Ring trigger karein
      const idToken = await auth.currentUser?.getIdToken(true);
      if (!idToken) {
        throw new Error('Admin session expired. Dobara login karein.');
      }

      const response = await axios.post(
        `${API_BASE}/api/notifications/send`,
        {
          notificationId: docRef.id,
          title: title.trim(),
          body: body.trim(),
          targetUid: finalTargetUid,
          actionType,
          actionTarget: actionType === 'none' ? '' : actionTarget.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      const {
        sentCount = 0,
        totalDevices = 0,
        expoErrors = [],
        message: serverMsg = '',
      } = response.data || {};

      if (sentCount > 0) {
        showNotice(
          'success',
          `Notification live! ${sentCount}/${totalDevices} mobile devices par default ring ke sath push send ho gaya.`
        );
        setTitle('');
        setBody('');
        setActionType('none');
        setActionTarget('');
      } else {
        const reason =
          expoErrors[0] ||
          serverMsg ||
          `0/${totalDevices} devices par deliver hua. Backend logs ya FCM key check karein.`;
        showNotice('error', `In-app save ho gaya, par phone push reject hua: ${reason}`);
      }
    } catch (error) {
      console.error('Send notification error:', error);
      let errMsg =
        error?.response?.data?.message ||
        error?.message ||
        'Backend push API se connect nahi ho paya.';

      if (error?.code === 'ERR_NETWORK' || !error?.response) {
        errMsg = `Backend (${API_BASE}/api/notifications/send) se connection nahi bana. Check karein backend running hai aur sw.js unregistered hai.`;
      }

      showNotice('error', `In-app notification save ho gayi, par phone push fail hua: ${errMsg}`);
      checkBackendHealth();
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`"${item.title}" ko history aur app se delete karein?`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'notifications', item.id));
      showNotice('success', 'Notification delete ho gayi.');
    } catch (err) {
      console.error('Delete notification failed:', err);
      showNotice('error', 'Notification delete nahi ho payi.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HEADER + STATS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Bell size={28} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black text-gray-900 tracking-tight">
                Push Notification Center
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Volume2 size={12} /> DEFAULT RING
              </span>
            </div>
            <p className="text-sm text-gray-500 font-medium mt-0.5">
              Students ke mobile par direct push alert (default ring ke sath) aur in-app notification ek sath bhejein.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-emerald-50 border border-emerald-100 px-5 py-2.5 rounded-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600">
              Active Devices
            </p>
            <p className="text-xl font-black text-emerald-800">{devices.length}</p>
          </div>
          <div className="bg-slate-50 border border-slate-100 px-5 py-2.5 rounded-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Total Sent
            </p>
            <p className="text-xl font-black text-slate-800">{history.length}</p>
          </div>
        </div>
      </div>

      {/* BACKEND CONNECTION STATUS BAR */}
      <div
        className={`px-5 py-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs font-bold ${
          backendHealth.status === 'online' && backendHealth.firebase
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
            : backendHealth.status === 'checking'
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {backendHealth.status === 'checking' ? (
            <Loader2 size={16} className="animate-spin flex-shrink-0" />
          ) : backendHealth.status === 'online' && backendHealth.firebase ? (
            <Wifi size={16} className="text-emerald-600 flex-shrink-0" />
          ) : (
            <WifiOff size={16} className="text-amber-600 flex-shrink-0" />
          )}
          <div className="truncate">
            <span>Push API: </span>
            <code className="font-mono bg-black/5 px-1.5 py-0.5 rounded">
              {API_BASE || 'Not Configured'}
            </code>
            {backendHealth.detail && (
              <span className="ml-2 font-semibold">— {backendHealth.detail}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={checkBackendHealth}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-black/10 hover:bg-gray-50 text-gray-700 font-black transition-colors"
        >
          <RefreshCw
            size={13}
            className={backendHealth.status === 'checking' ? 'animate-spin' : ''}
          />
          Recheck
        </button>
      </div>

      {/* STATUS NOTICE */}
      {notice.text && (
        <div
          className={`p-4 rounded-2xl border font-bold text-sm flex items-center justify-between shadow-sm ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 size={18} className="flex-shrink-0" />
            ) : (
              <AlertCircle size={18} className="flex-shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice({ type: '', text: '' })}
            className="p-1 hover:bg-black/5 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: COMPOSE FORM */}
        <div className="xl:col-span-5 bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-5">
          {/* LIVE PHONE NOTIFICATION PREVIEW */}
          <div className="rounded-2xl bg-slate-900 p-4 shadow-inner">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <span className="text-[10px] font-black tracking-widest uppercase text-emerald-400 flex items-center gap-1.5">
                <Smartphone size={12} /> Phone Notification Preview
              </span>
              <span className="text-[10px] font-bold text-slate-400">now</span>
            </div>
            <div className="bg-white/95 rounded-2xl p-3.5 shadow-lg flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-black text-xs flex items-center justify-center flex-shrink-0">
                EF
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black text-gray-900 truncate">
                    {title.trim() || 'NEET UG 2026 Form Alert'}
                  </p>
                  <span className="text-[10px] font-semibold text-gray-400">Edufills</span>
                </div>
                <p className="text-xs text-gray-600 font-medium mt-0.5 line-clamp-2">
                  {body.trim() ||
                    'Registration start ho gaya hai. Bina mistake form bharne ke liye abhi slot book karein.'}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSend} className="space-y-4">
            {/* TARGET AUDIENCE */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-2">
                Send To
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetMode('all')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 flex items-center justify-center gap-1.5 transition-all ${
                    targetMode === 'all'
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-gray-50 text-gray-600 border-gray-200'
                  }`}
                >
                  <Users size={14} /> All Students ({devices.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('single')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 flex items-center justify-center gap-1.5 transition-all ${
                    targetMode === 'single'
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-gray-50 text-gray-600 border-gray-200'
                  }`}
                >
                  <User size={14} /> Single Student
                </button>
              </div>
            </div>

            {targetMode === 'single' && (
              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-1.5">
                  Select Registered Device
                </label>
                <select
                  value={selectedUid}
                  onChange={(e) => setSelectedUid(e.target.value)}
                  className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm font-bold text-gray-700 outline-none"
                >
                  <option value="">-- Choose Student --</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.email || d.id} ({d.platform || 'android'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* CATEGORY */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-2">
                Alert Category
              </label>
              <div className="flex flex-wrap gap-1.5">
                {NOTIFICATION_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setType(t.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all ${
                      type === t.id
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* TITLE */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-1.5">
                Notification Title
              </label>
              <input
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. JEE Main 2026 Admit Card Out!"
                required
                className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-bold text-gray-800 outline-none"
              />
            </div>

            {/* BODY */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-1.5">
                Message Body
              </label>
              <textarea
                rows={3}
                maxLength={240}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Short aur clear message likhein..."
                required
                className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 outline-none resize-none"
              />
            </div>

            {/* TAP ACTION */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-2">
                Notification Tap Action
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'none', label: 'Open App' },
                  { id: 'screen', label: 'App Screen' },
                  { id: 'url', label: 'Website URL' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setActionType(opt.id);
                      if (opt.id === 'none') setActionTarget('');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black border-2 transition-all ${
                      actionType === opt.id
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-gray-50 text-gray-600 border-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {actionType === 'screen' && (
              <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_ROUTES.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setActionTarget(r.value)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        actionTarget === r.value
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={actionTarget}
                  onChange={(e) => setActionTarget(e.target.value)}
                  placeholder="/(tabs)/exams"
                  className="w-full bg-white border-2 border-gray-200 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm font-semibold text-gray-700 outline-none"
                />
              </div>
            )}

            {actionType === 'url' && (
              <input
                type="url"
                value={actionTarget}
                onChange={(e) => setActionTarget(e.target.value)}
                placeholder="https://edufills.com/..."
                className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 outline-none"
              />
            )}

            <button
              type="submit"
              disabled={sending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black py-3.5 rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              {sending ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Sending Push...
                </>
              ) : (
                <>
                  <Send size={18} /> Send Push Notification Now
                </>
              )}
            </button>
          </form>
        </div>

        {/* RIGHT: SENT HISTORY */}
        <div className="xl:col-span-7 bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
          <div className="border-b border-gray-100 pb-4 mb-5">
            <h2 className="text-lg font-black text-gray-900">Sent Notifications History</h2>
            <p className="text-xs font-semibold text-gray-400">
              Yahan se delete karne par student ke in-app Notifications page se bhi hat jayega
            </p>
          </div>

          {loadingHistory ? (
            <div className="py-16 flex flex-col items-center justify-center text-gray-400">
              <Loader2 size={30} className="animate-spin text-emerald-500 mb-3" />
              <p className="text-sm font-bold">Loading history...</p>
            </div>
          ) : history.length === 0 ? (
            <div className="py-16 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 px-6">
              <Bell size={40} className="mx-auto text-gray-300 mb-3" />
              <h3 className="text-base font-black text-gray-700">Abhi koi notification nahi bheji gayi</h3>
              <p className="text-sm text-gray-400 mt-1">
                Left form se pehla alert send karein — sabhi connected phones par default ring ke sath jayega.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border border-gray-100 bg-gray-50/60 hover:bg-white hover:border-emerald-200 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-100 text-emerald-700">
                          {item.type || 'general'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-200 text-slate-700">
                          {item.targetUid === 'all' ? 'All Students' : `UID: ${item.targetUid}`}
                        </span>
                        <span className="text-[11px] font-bold text-gray-400">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>

                      <h3 className="font-black text-gray-900 text-sm">{item.title}</h3>
                      <p className="text-xs font-medium text-gray-600 mt-1">{item.body}</p>

                      <div className="flex flex-wrap items-center gap-3 mt-2.5 text-[11px] font-bold text-gray-500">
                        <span
                          className={
                            (item.pushSentCount || 0) > 0
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          Delivered: {item.pushSentCount || 0}
                          {item.totalTargetDevices ? `/${item.totalTargetDevices}` : ''} device(s)
                        </span>
                        {item.actionType !== 'none' && item.actionTarget && (
                          <span className="inline-flex items-center gap-1 text-indigo-600">
                            <ExternalLink size={11} /> {item.actionTarget}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      title="Delete Notification"
                      className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}