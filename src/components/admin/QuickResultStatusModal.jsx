import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import AutoNotificationCard from './AutoNotificationCard';

const STATUSES = ['Expected', 'Out Now', 'Server Slow', 'Link Updated'];

export default function QuickResultStatusModal({ result, onClose, onSave, saving }) {
  const [status, setStatus] = useState(result?.status || 'Expected');
  const [shortNote, setShortNote] = useState(result?.shortNote || '');
  const [links, setLinks] = useState(result?.officialLinks || []);
  const [sendAutoNotification, setSendAutoNotification] = useState(false);
  const [autoSuggested, setAutoSuggested] = useState(false);
  const [manualChoice, setManualChoice] = useState(null);

  useEffect(() => {
    if (result) {
      setStatus(result.status || 'Expected');
      setShortNote(result.shortNote || '');
      setLinks(
        Array.isArray(result.officialLinks)
          ? result.officialLinks.map((l) => ({ ...l }))
          : []
      );
      setSendAutoNotification(false);
      setAutoSuggested(false);
      setManualChoice(null);
    }
  }, [result]);

  useEffect(() => {
    if (!result) return;
    if (!result.isPublished) {
      setSendAutoNotification(false);
      setAutoSuggested(false);
      return;
    }
    if (manualChoice !== null) return;

    const statusChangedToMajor =
      status !== result.status && ['Out Now', 'Link Updated'].includes(status);
    if (statusChangedToMajor) {
      setSendAutoNotification(true);
      setAutoSuggested(true);
    } else {
      setSendAutoNotification(false);
      setAutoSuggested(false);
    }
  }, [result, status, manualChoice]);

  if (!result) return null;

  const toggleWorking = (idx) => {
    setLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, isWorking: item.isWorking === false } : item))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSave(result._id, {
      status,
      shortNote: shortNote.trim(),
      officialLinks: links,
      sendAutoNotification: Boolean(result.isPublished && sendAutoNotification),
    });
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-200 overflow-hidden"
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="min-w-0 pr-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
              <AlertTriangle size={12} /> Quick Result-Day Update
            </p>
            <h3 className="text-base font-black truncate mt-0.5">{result.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-black text-gray-700 mb-2">Live Status</label>
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                    status === s
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {links.length > 0 && (
            <div>
              <label className="block text-xs font-black text-gray-700 mb-2">
                Official Server Link Health
              </label>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {links.map((link, idx) => (
                  <label
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-gray-900 truncate">{link.label}</p>
                      <p className="text-[11px] font-mono text-gray-500 truncate">{link.url}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                        link.isWorking !== false
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={link.isWorking !== false}
                        onChange={() => toggleWorking(idx)}
                        className="sr-only"
                      />
                      {link.isWorking !== false ? 'Working' : 'Slow / Down'}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-gray-700 mb-1.5">
              Result-Day Short Notice
            </label>
            <textarea
              rows={3}
              value={shortNote}
              onChange={(e) => setShortNote(e.target.value)}
              placeholder="e.g., Official link updated — Server 1 experiencing heavy traffic, use Server 2."
              className="w-full rounded-xl border-2 border-gray-200 focus:border-emerald-500 px-3.5 py-2.5 text-xs font-bold outline-none resize-none"
            />
          </div>

          <AutoNotificationCard
            checked={sendAutoNotification}
            isPublished={Boolean(result.isPublished)}
            autoSuggested={autoSuggested}
            onChange={(val) => {
              setManualChoice(val);
              setSendAutoNotification(val);
            }}
            helperText="Notify mobile app users when this result is Out Now or Link Updated (users who saved this result receive a priority alert)."
          />
        </div>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-black text-gray-700 bg-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            Update Status
          </button>
        </div>
      </form>
    </div>
  );
}
