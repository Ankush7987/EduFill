import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { doc, updateDoc } from 'firebase/firestore';
import { Check, CheckCircle2, Copy, FileCheck, Loader2, X } from 'lucide-react';
import { auth, db } from '../../firebase';
import { getApiBaseUrl } from '../../utils/apiBase';

const API_BASE = getApiBaseUrl();

const STATUS_OPTIONS = ['Pending', 'Arrived', 'In Progress', 'Assigned', 'Completed', 'Absent', 'Cancelled'];

export default function FormDetailsSyncModal({ booking, onClose }) {
  const [status, setStatus] = useState('Pending');
  const [applicationNumber, setApplicationNumber] = useState('');
  const [officialRemarks, setOfficialRemarks] = useState('');
  const [acknowledgementUrl, setAcknowledgementUrl] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('Pending');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (booking) {
      setStatus(booking.status || 'Pending');
      setApplicationNumber(booking.applicationNumber || '');
      setOfficialRemarks(booking.officialRemarks || '');
      setAcknowledgementUrl(booking.acknowledgementUrl || '');
      setPaymentStatus(booking.paymentStatus || 'Pending');
      setPaymentAmount(booking.paymentAmount ? String(booking.paymentAmount) : '');
      setError('');
      setCopied(false);
    }
  }, [booking]);

  if (!booking) return null;

  const referenceId =
    booking.applicationNumber || booking.tokenNumber || booking.liveRequestId || booking.id;

  const handleCopyRef = () => {
    if (!referenceId) return;
    navigator.clipboard?.writeText(String(referenceId));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanAck = acknowledgementUrl.trim();
    if (cleanAck && !/^https:\/\//i.test(cleanAck)) {
      setError('Acknowledgement / receipt URL must start with https://');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const firestoreUpdates = {
        status,
        applicationNumber: applicationNumber.trim() || null,
        officialRemarks: officialRemarks.trim(),
        acknowledgementUrl: cleanAck,
        paymentStatus,
        ...(paymentAmount.trim() ? { paymentAmount: paymentAmount.trim() } : {}),
      };

      if (booking.collectionName && booking.id) {
        await updateDoc(doc(db, booking.collectionName, booking.id), firestoreUpdates);
      }

      const backendId = booking.liveRequestId || booking.firebaseRequestId;
      if (backendId && auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        const backendStatusMap = {
          Pending: 'Searching',
          Assigned: 'Accepted',
          'In Progress': 'In Progress',
          Completed: 'Completed',
          Cancelled: 'Cancelled',
        };
        await axios
          .patch(
            `${API_BASE}/api/live/admin/request/${encodeURIComponent(backendId)}`,
            {
              ...(backendStatusMap[status] ? { status: backendStatusMap[status] } : {}),
              applicationNumber: applicationNumber.trim() || null,
              officialRemarks: officialRemarks.trim(),
              acknowledgementUrl: cleanAck,
              paymentStatus,
              paymentAmount: paymentAmount.trim(),
            },
            { headers: { Authorization: `Bearer ${token}` } }
          )
          .catch(() => null);
      }

      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to update form details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-200 overflow-hidden"
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileCheck size={20} className="text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-black truncate">{booking.fullName || 'Student Application'}</h3>
              <p className="text-[11px] text-slate-300 font-semibold truncate">{booking.exam || 'Exam Form'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-white/20">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-indigo-50 border border-indigo-200 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Reference / Token ID</p>
              <p className="text-sm font-mono font-black text-indigo-950 truncate">{referenceId}</p>
            </div>
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-black text-indigo-700 hover:bg-indigo-100 shrink-0"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-black text-gray-700 mb-1">Form Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3 py-2.5 text-xs font-bold outline-none bg-white"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1">Application / Ref No.</label>
              <input
                type="text"
                value={applicationNumber}
                onChange={(e) => setApplicationNumber(e.target.value)}
                placeholder="e.g., 260410982311"
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3 py-2.5 text-xs font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3 py-2.5 text-xs font-bold outline-none bg-white"
              >
                <option value="Pending">Pending</option>
                <option value="Paid">Paid</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1">Fee / Amount (₹)</label>
              <input
                type="text"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="e.g., 199"
                className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3 py-2.5 text-xs font-bold outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-gray-700 mb-1">
              Official Remarks (Shown to Student in App)
            </label>
            <textarea
              rows={3}
              value={officialRemarks}
              onChange={(e) => setOfficialRemarks(e.target.value)}
              placeholder="e.g., Form verified and submitted successfully. Download acknowledgement PDF."
              className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3 py-2.5 text-xs font-bold outline-none resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-gray-700 mb-1">
              Acknowledgement / Receipt HTTPS Link (Optional)
            </label>
            <input
              type="url"
              value={acknowledgementUrl}
              onChange={(e) => setAcknowledgementUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3 py-2.5 text-xs font-mono font-bold outline-none"
            />
          </div>

          {error && <p className="text-xs font-bold text-red-600">{error}</p>}
        </div>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-gray-300 bg-white text-xs font-black text-gray-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            Save Updates
          </button>
        </div>
      </form>
    </div>
  );
}
