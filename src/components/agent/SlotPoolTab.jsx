import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  MapPin,
  Phone,
  CheckCircle,
  RotateCw,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { formatCurrency, formatDateLabel, formatPhoneDisplay, getTodayStr } from './agentFormatters';

export default function SlotPoolTab({
  slotRequests,
  loadingSlotRequests,
  acceptingSlotId,
  onRefresh,
  onAcceptSlot,
}) {
  const [filterMode, setFilterMode] = useState('all'); // all | today | institute
  const todayStr = useMemo(() => getTodayStr(), []);

  const filteredSlots = useMemo(() => {
    return slotRequests.filter((s) => {
      if (filterMode === 'today') return (s.selectedDate || s.slotDate) === todayStr;
      if (filterMode === 'institute') return Boolean(s.instituteMatch);
      return true;
    });
  }, [filterMode, slotRequests, todayStr]);

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center">
              <CalendarDays size={18} />
            </span>
            Booked Slot Pool
          </h2>
          <p className="text-xs sm:text-sm font-medium text-slate-500 mt-1">
            Claim any open student booking below to assign it exclusively to your queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All Open (${slotRequests.length})` },
            {
              id: 'today',
              label: `Today (${slotRequests.filter((s) => (s.selectedDate || s.slotDate) === todayStr).length})`,
            },
            ...(slotRequests.some((s) => s.instituteMatch)
              ? [
                  {
                    id: 'institute',
                    label: `Your Institute (${slotRequests.filter((s) => s.instituteMatch).length})`,
                  },
                ]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                filterMode === tab.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loadingSlotRequests}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-100 transition-colors"
          >
            <RotateCw size={13} className={loadingSlotRequests ? 'animate-spin' : ''} /> Sync
          </button>
        </div>
      </div>

      {/* Slot Cards */}
      {loadingSlotRequests && slotRequests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400 font-semibold text-sm flex flex-col items-center gap-2">
          <Loader2 className="animate-spin text-blue-600" size={26} />
          Syncing open student slot bookings...
        </div>
      ) : filteredSlots.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <CalendarDays className="mx-auto text-slate-300 mb-3" size={32} />
          <p className="text-base font-black text-slate-800">No open slot bookings in this view</p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            New scheduled bookings from students appear here automatically every few seconds.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSlots.map((slot) => {
            const isPaid = String(slot.paymentStatus || '').toLowerCase() === 'paid';
            const feeAmount = Number(slot.paymentAmount || 0);
            const hasInstitute = slot.institute && !/^online/i.test(slot.institute);

            return (
              <div
                key={slot.id}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-blue-300 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 text-base truncate">{slot.fullName}</p>
                      <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mt-1">
                        <Phone size={12} className="text-slate-400" /> {formatPhoneDisplay(slot.mobile || slot.phone)}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-700 shrink-0">
                      {slot.category || 'General'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-2">
                    <p className="font-black text-sm text-slate-900 truncate" title={slot.exam}>
                      {slot.exam}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                        <CalendarDays size={12} className="text-blue-600" />{' '}
                        {formatDateLabel(slot.selectedDate || slot.slotDate)}
                      </span>
                      <span className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                        <Clock size={12} className="text-indigo-600" /> {slot.selectedSlot || slot.slotTime}
                      </span>
                    </div>
                    {hasInstitute && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg">
                        <MapPin size={12} />
                        <span>{slot.institute}</span>
                        {slot.instituteMatch && (
                          <span className="inline-flex items-center gap-0.5 bg-indigo-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                            <Sparkles size={9} /> Match
                          </span>
                        )}
                      </div>
                    )}
                    {slot.message ? (
                      <p className="text-[11px] text-slate-500 italic line-clamp-2">&ldquo;{slot.message}&rdquo;</p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div
                    className={`rounded-xl px-3 py-2 flex items-center justify-between text-xs border ${
                      isPaid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <span className="font-bold flex items-center gap-1.5">
                      {isPaid ? <CheckCircle size={13} /> : <Clock size={13} />}
                      {isPaid ? 'Fee Paid' : 'Fee Pending'}
                    </span>
                    <span className="font-black">{feeAmount > 0 ? formatCurrency(feeAmount) : 'Due'}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAcceptSlot(slot)}
                    disabled={acceptingSlotId === slot.id}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95"
                  >
                    {acceptingSlotId === slot.id ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <CheckCircle size={15} />
                    )}
                    {acceptingSlotId === slot.id ? 'Assigning...' : 'Accept & Claim Slot'}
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
