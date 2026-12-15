import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { AlertTriangle, ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { auth, db } from '../firebase';
import ExamResultsTab from '../components/admin/tabs/ExamResultsTab';
import SEO from '../components/SEO';

const ADMIN_EMAILS = ['admin@edufill.com', 'officialankush84ya@gmail.com', 'ankushchaurasiya8@gmail.com'];

export default function ExamResultsAdmin({ mode = 'list' }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [authChecking, setAuthChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setIsAdmin(false);
        setAuthChecking(false);
        return;
      }
      let ok = ADMIN_EMAILS.includes(String(user.email || '').toLowerCase());
      if (!ok) {
        try {
          const snap = await getDoc(doc(db, 'Users', user.uid));
          if (snap.exists() && snap.data()?.role === 'admin') ok = true;
        } catch {
          // ignore
        }
      }
      setIsAdmin(ok);
      setAuthChecking(false);
    });
    return () => unsub();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(err?.message || 'Login failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <Loader2 size={32} className="animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <SEO title="Exam Results Admin | Edufills" url="/admin/results" noindex={true} />
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-[2rem] shadow-2xl w-full max-w-md border border-gray-100 space-y-5">
          <div className="text-center">
            <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ShieldCheck size={32} className="text-emerald-400" />
            </div>
            <h1 className="text-2xl font-black text-gray-900">Edufills Exam Results Admin</h1>
            <p className="text-xs text-gray-500 font-semibold mt-1">Sign in with your Edufills Admin account</p>
          </div>
          <div>
            <label className="block text-xs font-black text-gray-500 mb-1.5 uppercase tracking-widest">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@edufill.com"
              className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-sm font-bold outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-black text-gray-500 mb-1.5 uppercase tracking-widest">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-sm font-bold outline-none"
            />
          </div>
          {error && (
            <div className="bg-red-50 border border-red-200 p-3 rounded-xl flex items-center gap-2 text-red-600 font-bold text-xs">
              <AlertTriangle size={15} /> {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loggingIn}
            className="w-full bg-gray-900 hover:bg-black text-white font-black py-3.5 rounded-xl flex items-center justify-center gap-2"
          >
            {loggingIn ? <Loader2 size={18} className="animate-spin" /> : 'Authenticate'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-10 font-sans">
      <SEO title="Exam Results Management | Edufills Admin" url="/admin/results" noindex={true} />
      <div className="max-w-[1500px] mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-gray-200 text-xs font-black text-gray-700 hover:text-emerald-600 shadow-sm"
          >
            <ArrowLeft size={15} /> Back to Admin Vault
          </Link>
        </div>

        <ExamResultsTab
          initialRouteMode={mode === 'new' ? 'new' : mode === 'edit' ? 'edit' : null}
          initialEditId={id || null}
          onRouteReset={() => {
            if (mode !== 'list') navigate('/admin/results', { replace: true });
          }}
        />
      </div>
    </div>
  );
}
