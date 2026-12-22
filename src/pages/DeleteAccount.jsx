import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, AlertTriangle, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import SEO from '../components/SEO';
import { auth } from '../firebase';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';

const API_BASE = getApiBaseUrl();

export default function DeleteAccount() {
  const [authUser, setAuthUser] = useState(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [deletingLoggedIn, setDeletingLoggedIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [ticketResult, setTicketResult] = useState(null);
  const [immediateDone, setImmediateDone] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user || null);
      if (user?.email) {
        setEmail((prev) => prev || user.email);
      }
    });
    return () => unsub();
  }, []);

  const handlePublicRequest = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setTicketResult(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Please enter the valid registered email address of your Edufills account.');
      return;
    }
    if (!confirmed) {
      setErrorMsg('Please confirm that you want to permanently delete your Edufills account and personal data.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/profile/deletion-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          phone: phone.replace(/\D/g, '').slice(-10),
          reason: reason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Unable to submit account deletion request.');
      }
      setTicketResult({
        requestId: json.requestId || 'LOGGED',
        message: json.message,
      });
      setReason('');
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to submit deletion request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleImmediateLoggedInDelete = async () => {
    if (!authUser) return;
    setErrorMsg('');
    if (!confirmed) {
      setErrorMsg('Please tick the confirmation checkbox above before deleting your account.');
      return;
    }
    setDeletingLoggedIn(true);
    try {
      const token = await authUser.getIdToken(true);
      const res = await fetch(`${API_BASE}/api/profile/account`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Could not delete account right now.');
      }
      await signOut(auth).catch(() => {});
      setImmediateDone(true);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Immediate deletion failed. You can submit the request form below or email support@edufills.com.'));
    } finally {
      setDeletingLoggedIn(false);
    }
  };

  return (
    <>
      <SEO
        title="Delete Account & Data | Edufills"
        description="Request permanent deletion of your Edufills mobile app and web account, profile details, Scan Vault documents, and personal data."
        keywords="Edufills delete account, Edufill data deletion, privacy request, DPDP deletion"
        url="/delete-account"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Privacy Policy', url: '/privacy-policy' },
          { name: 'Delete Account', url: '/delete-account' },
        ]}
      />

      <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8 font-sans">
        <div className="max-w-3xl mx-auto mb-6 flex items-center justify-between gap-3">
          <Link
            to="/privacy-policy"
            className="inline-flex items-center gap-2 text-gray-600 hover:text-emerald-600 font-bold transition-colors bg-white px-4 py-2 rounded-xl shadow-sm border border-gray-100 text-sm"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Privacy Policy
          </Link>
          <Link
            to="/"
            className="text-sm font-bold text-gray-500 hover:text-emerald-600"
          >
            Edufills Home
          </Link>
        </div>

        <main className="max-w-3xl mx-auto bg-white rounded-3xl shadow-sm border border-gray-100 p-7 sm:p-10 space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 bg-red-50 text-red-700 text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-full mb-4 border border-red-100">
              <Trash2 size={14} aria-hidden="true" /> Account &amp; Data Deletion
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-900 mb-3">
              Delete Your Edufills Account
            </h1>
            <p className="text-gray-600 text-base leading-relaxed">
              You can permanently delete your Edufills account either directly inside the Edufills Android App
              (<strong className="text-gray-900">Profile → Account → Delete Account &amp; Data</strong>) or by submitting
              your deletion request below without signing in.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3 text-sm text-gray-700">
            <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-600" />
              What happens when you delete your account
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 font-medium">
              <li>
                <strong>Deleted immediately / within 7 working days:</strong> Your Firebase Auth login, user profile
                (name, email, registered mobile number, education details, profile photo), saved exams/results,
                push notification tokens, and personal form-request PII are permanently removed or anonymized.
              </li>
              <li>
                <strong>Local Scan Vault documents:</strong> When deleted from inside the Edufills mobile app, all locally
                scanned PDFs, images, and Vault PIN settings are erased immediately from your device storage.
              </li>
              <li>
                <strong>Legally retained records:</strong> Successful payment transaction IDs and tax invoice records
                may be retained in anonymized form strictly as required under Indian GST/tax &amp; financial regulations.
              </li>
            </ul>
          </div>

          {immediateDone ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 flex items-start gap-3">
              <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-black text-emerald-900 text-lg">Account Permanently Deleted</h3>
                <p className="text-sm font-medium text-emerald-800 mt-1">
                  Your Edufills account, profile, saved items, and registered phone binding have been permanently deleted.
                </p>
              </div>
            </div>
          ) : ticketResult ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 flex items-start gap-3">
              <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-black text-emerald-900 text-lg">Deletion Request Received ({ticketResult.requestId})</h3>
                <p className="text-sm font-medium text-emerald-800 mt-1">{ticketResult.message}</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePublicRequest} className="space-y-5">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
                  Registered Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@gmail.com"
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-4 py-3 text-sm font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
                  Registered 10-Digit Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9876543210"
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-4 py-3 text-sm font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
                  Reason (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional feedback on why you want your account deleted..."
                  className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-4 py-3 text-sm font-medium outline-none resize-none"
                />
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl bg-red-50/60 border border-red-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-red-600"
                />
                <span className="text-xs sm:text-sm font-bold text-gray-800 leading-snug">
                  I understand this action permanently deletes my Edufills account, saved exams, and Scan Vault access, and cannot be undone.
                </span>
              </label>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-bold text-red-700">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting || deletingLoggedIn}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-black shadow-sm disabled:opacity-60"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  {submitting ? 'Submitting Request...' : 'Submit Deletion Request'}
                </button>

                {authUser && (
                  <button
                    type="button"
                    disabled={submitting || deletingLoggedIn}
                    onClick={handleImmediateLoggedInDelete}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-black text-white text-sm font-black shadow-sm disabled:opacity-60"
                  >
                    {deletingLoggedIn ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                    {deletingLoggedIn ? 'Deleting...' : 'Delete Signed-In Account Now'}
                  </button>
                )}
              </div>
            </form>
          )}

          <p className="text-xs text-gray-500 font-semibold border-t border-gray-100 pt-5">
            Privacy Officer Contact:{' '}
            <a href="mailto:support@edufills.com" className="text-emerald-700 font-bold underline">
              support@edufills.com
            </a>{' '}
            • Read our full{' '}
            <Link to="/privacy-policy" className="text-emerald-700 font-bold underline">
              Privacy Policy
            </Link>
            .
          </p>
        </main>
      </div>
    </>
  );
}
