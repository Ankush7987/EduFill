import React from 'react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import { formatPaiseToInr } from '../utils/razorpayCheckout';

const SOURCE_LABEL = {
  online: 'Online (Razorpay)',
  'counter-cash': 'Counter Cash',
  'counter-upi': 'Counter UPI QR',
};

export default function PaymentReceiptModal({ payment, onClose }) {
  if (!payment) return null;

  const formFeePaise = Number(payment.formFeePaise || 0);
  const fillupChargePaise = Number(payment.fillupChargePaise || 0);
  const hasSplit = formFeePaise > 0 || fillupChargePaise > 0;
  const totalPaise = Number(payment.amount || formFeePaise + fillupChargePaise || 0);

  return (
    <div className="fixed inset-0 z-[120] bg-gray-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h4 className="text-lg font-black text-gray-900">Edufills Payment Receipt</h4>
              <p className="text-xs font-bold text-emerald-700">Verified Official Transaction</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-gray-500 font-semibold">Receipt ID</span>
            <span className="font-mono text-xs font-black text-gray-900 text-right">{payment.paymentId}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-gray-500 font-semibold">Booking / Ref ID</span>
            <span className="font-mono text-xs font-bold text-gray-800 text-right">{payment.bookingId}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-gray-500 font-semibold">Exam / Service</span>
            <span className="font-bold text-gray-900 text-right">{payment.exam || payment.serviceType}</span>
          </div>
          {payment.category && (
            <div className="flex justify-between gap-3">
              <span className="text-gray-500 font-semibold">Category</span>
              <span className="font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md text-xs">
                {payment.category}
              </span>
            </div>
          )}

          {hasSplit && (
            <div className="my-3 rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-slate-600">Exam Form Fee ({payment.category || 'General'})</span>
                <span className="font-black text-slate-900">{formatPaiseToInr(formFeePaise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-600">Edufills Fillup Charge</span>
                <span className="font-black text-slate-900">{formatPaiseToInr(fillupChargePaise)}</span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between text-sm">
                <span className="font-black text-slate-900">Total Paid</span>
                <span className="font-black text-emerald-700">{formatPaiseToInr(totalPaise)}</span>
              </div>
            </div>
          )}

          {!hasSplit && (
            <div className="flex justify-between gap-3">
              <span className="text-gray-500 font-semibold">Amount Paid</span>
              <span className="font-black text-emerald-700 text-base">{formatPaiseToInr(totalPaise)}</span>
            </div>
          )}

          <div className="flex justify-between gap-3">
            <span className="text-gray-500 font-semibold">Status</span>
            <span className="font-black uppercase text-emerald-700">{payment.status || 'PAID'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-gray-500 font-semibold">Payment Mode</span>
            <span className="font-bold text-gray-800">{SOURCE_LABEL[payment.source] || payment.source || 'Online'}</span>
          </div>
          {payment.razorpayPaymentId && (
            <div className="flex justify-between gap-3">
              <span className="text-gray-500 font-semibold">Gateway Ref</span>
              <span className="font-mono text-xs font-bold text-gray-700 text-right">{payment.razorpayPaymentId}</span>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <span className="text-gray-500 font-semibold">Date &amp; Time</span>
            <span className="font-semibold text-gray-700 text-right">
              {payment.paidAt || payment.createdAt
                ? new Date(payment.paidAt || payment.createdAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })
                : 'Just now'}
            </span>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
          >
            <Printer size={14} /> Print Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs py-3 rounded-xl"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
