import React from 'react';
import {
  Zap,
  Radio,
  AlertCircle,
  Loader2,
  Phone,
  CheckCircle,
  X,
  RotateCw,
  FileText,
  MapPin,
} from 'lucide-react';
import { formatCurrency, formatPhoneDisplay } from './agentFormatters';

export default function LiveDeskTab({
  isLiveOnline,
  onToggleLive,
  isAgentBusy,
  liveRequests,
  acceptingId,
  cancelingLiveId,
  onAcceptLiveRequest,
  onSkipLiveRequest,
  onUnlockTerminal,
  canResetBusy,
}) {
  return (
    <div className="space-y-6">
      {/* Header Status Strip */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0 ${
              isLiveOnline
                ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            <Zap size={22} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">Live Form Expert Terminal</h2>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
              {isLiveOnline
                ? 'Connected to Edufills Live Dispatch. Incoming student form offers appear immediately below.'
                : 'Terminal is paused. Toggle Live Online to receive real-time student form requests.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleLive(!isLiveOnline)}
          className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-black transition-all shadow-xs ${
            isLiveOnline
              ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
              : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95'
          }`}
        >
          <Radio size={15} className={isLiveOnline ? 'animate-pulse' : ''} />
          {isLiveOnline ? 'Switch Offline' : 'Go Live Now'}
        </button>
      </div>

      {/* Desk Content */}
      {!isLiveOnline ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <Radio className="mx-auto text-slate-300 mb-3" size={34} />
          <p className="text-base font-black text-slate-800">You are currently offline</p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Click &ldquo;Go Live Now&rdquo; above whenever you are ready to take 1-on-1 live exam form requests.
          </p>
        </div>
      ) : isAgentBusy ? (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-8 text-center space-y-4">
          <AlertCircle className="mx-auto text-amber-600" size={36} />
          <div>
            <p className="font-black text-lg text-slate-900">Active Form in Progress</p>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1 max-w-md mx-auto">
              Complete and submit your assigned student form inside Active Queue to unlock the next live offer.
            </p>
          </div>
          {canResetBusy && (
            <button
              type="button"
              onClick={onUnlockTerminal}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-sm"
            >
              <RotateCw size={14} /> Reset &amp; Unlock Terminal
            </button>
          )}
        </div>
      ) : liveRequests.length === 0 ? (
        <div className="bg-gradient-to-br from-slate-900 to-[#0E2440] text-white rounded-2xl p-12 text-center border border-slate-800 shadow-lg">
          <Loader2 className="animate-spin mx-auto mb-3 text-emerald-400" size={32} />
          <p className="font-black text-lg">Scanning Live Dispatch Network</p>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Listening for matching student requests. Your turn triggers automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {liveRequests.map((req) => {
            const docCount = Object.values(req?.documents || {}).filter(Boolean).length;
            const totalRs = req?.paymentAmount
              ? Number(req.paymentAmount)
              : Math.round(((req?.formFeePaise || 0) + (req?.fillupChargePaise || 0)) / 100);

            return (
              <div
                key={req?.id}
                className="bg-white rounded-2xl border-2 border-indigo-200 shadow-lg p-6 flex flex-col justify-between gap-5 animate-in slide-in-from-bottom-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                        <Zap size={11} /> Live Request Offer
                      </span>
                      <h3 className="text-xl font-black text-slate-900 mt-2">{req?.name || 'Student'}</h3>
                      <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5 mt-1">
                        <Phone size={13} className="text-slate-400" /> {formatPhoneDisplay(req?.mobile)}
                      </p>
                    </div>
                    <span className="text-xs font-black px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200">
                      {req?.category || 'General'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500">Exam</span>
                      <span className="font-black text-slate-900">{req?.exam || 'Exam Form'}</span>
                    </div>
                    {req?.institute && !/^online/i.test(req.institute) && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-500">Institute</span>
                        <span className="font-bold text-indigo-700 inline-flex items-center gap-1">
                          <MapPin size={12} /> {req.institute}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500">Vault Docs Attached</span>
                      <span className="font-bold text-slate-800 inline-flex items-center gap-1">
                        <FileText size={12} className="text-indigo-600" /> {docCount} file(s)
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-200">
                      <span className="font-semibold text-slate-500">Fee Status</span>
                      {String(req?.paymentStatus || '').toLowerCase() === 'paid' ? (
                        <span className="font-black text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle size={13} /> Paid ({formatCurrency(totalRs)})
                        </span>
                      ) : (
                        <span className="font-black text-amber-700">
                          Due ({totalRs > 0 ? formatCurrency(totalRs) : 'To be collected'})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onSkipLiveRequest(req)}
                    disabled={acceptingId === req?.id || cancelingLiveId === req?.id}
                    className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    {cancelingLiveId === req?.id ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
                    {cancelingLiveId === req?.id ? 'Passing...' : 'Pass Next'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAcceptLiveRequest(req)}
                    disabled={acceptingId === req?.id || cancelingLiveId === req?.id}
                    className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 disabled:opacity-60"
                  >
                    {acceptingId === req?.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                    {acceptingId === req?.id ? 'Claiming...' : 'Accept & Open'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
