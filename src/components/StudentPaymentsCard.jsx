import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  AlertTriangle,
  RefreshCw,
  Receipt,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  IS_RAZORPAY_TEST_KEY,
  TEST_MODE_PAYMENT_HINT,
  fetchMyPayments,
  formatPaiseToInr,
  startBookingPayment,
} from '../utils/razorpayCheckout';
import PaymentReceiptModal from './PaymentReceiptModal';

const STATUS_STYLE = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  created: 'bg-amber-50 text-amber-700 border-amber-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  refunded: 'bg-purple-50 text-purple-700 border-purple-200',
};

const SOURCE_LABEL = {
  online: 'Online (Razorpay)',
  'counter-cash': 'Counter Cash',
  'counter-upi': 'Counter UPI QR',
};

export default function StudentPaymentsCard({
  user,
  userData,
  refreshTrigger = 0,
  cancelledBookingIds = [],
  onPaymentUpdated,
}) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [payingKey, setPayingKey] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);
  const [receiptPayment, setReceiptPayment] = useState(null);

  const cancelledSet = useMemo(
    () => new Set((Array.isArray(cancelledBookingIds) ? cancelledBookingIds : []).map((id) => String(id || ''))),
    [cancelledBookingIds]
  );

  const loadPayments = useCallback(async () => {
    if (!user?.uid) {
      setPayments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const items = await fetchMyPayments();
      setPayments(items);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load payment history.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments, refreshTrigger]);

  // Remove stale unpaid attempts for bookings that were already cancelled
  const visiblePayments = useMemo(() => {
    return payments.filter((p) => {
      const isFinal = p.status === 'paid' || p.status === 'refunded';
      if (isFinal) return true;
      return !cancelledSet.has(String(p.bookingId || ''));
    });
  }, [payments, cancelledSet]);

  const counts = useMemo(() => {
    let paid = 0;
    let pending = 0;
    let refunded = 0;
    let totalPaidPaise = 0;
    for (const p of visiblePayments) {
      if (p.status === 'paid') {
        paid += 1;
        totalPaidPaise += Number(p.amount || 0);
      } else if (p.status === 'refunded') {
        refunded += 1;
      } else {
        pending += 1;
      }
    }
    return { all: visiblePayments.length, paid, pending, refunded, totalPaidPaise };
  }, [visiblePayments]);

  const filteredPayments = useMemo(() => {
    if (statusFilter === 'paid') return visiblePayments.filter((p) => p.status === 'paid');
    if (statusFilter === 'pending') return visiblePayments.filter((p) => p.status === 'created' || p.status === 'failed');
    if (statusFilter === 'refunded') return visiblePayments.filter((p) => p.status === 'refunded');
    return visiblePayments;
  }, [visiblePayments, statusFilter]);

  const handlePayOrRetry = async ({ bookingId, bookingCollection, serviceType, examId = '', category = 'General', examLabel }) => {
    setPayingKey(bookingId);
    setFeedback(null);
    try {
      const res = await startBookingPayment({
        bookingId,
        bookingCollection,
        serviceType,
        examId,
        category,
        examLabel,
        studentName: userData?.fullName || user?.displayName || '',
        studentEmail: user?.email || '',
        studentPhone: userData?.phone || userData?.mobile || '',
        onSuccess: (payment) => {
          setFeedback({
            type: 'success',
            text: `Payment successful! Receipt ID: ${payment?.paymentId || ''}`,
          });
          setReceiptPayment(payment || null);
          loadPayments();
          onPaymentUpdated?.(payment);
        },
        onFailure: (reason) => {
          setFeedback({ type: 'error', text: reason });
          loadPayments();
        },
        onDismiss: () => {
          setFeedback({
            type: 'info',
            text: 'Payment window closed. You can safely retry anytime.',
          });
        },
      });
      if (res?.status === 'failed') {
        loadPayments();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Payment could not be completed.' });
    } finally {
      setPayingKey('');
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <CreditCard size={20} className="text-emerald-600" />
            My Payments &amp; Receipts
          </h3>
          <p className="text-xs font-semibold text-gray-500 mt-0.5">
            {counts.paid > 0
              ? `${counts.paid} verified payment${counts.paid > 1 ? 's' : ''} (${formatPaiseToInr(counts.totalPaidPaise)} total) — Download official receipts anytime.`
              : 'Track fee status, complete due payments, or print official Edufills receipts.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadPayments}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-black text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 px-3.5 py-2 rounded-xl transition-colors self-start sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {visiblePayments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {[
            { key: 'all', label: `All (${counts.all})` },
            { key: 'paid', label: `Paid (${counts.paid})` },
            ...(counts.pending > 0 ? [{ key: 'pending', label: `Retry / Due (${counts.pending})` }] : []),
            ...(counts.refunded > 0 ? [{ key: 'refunded', label: `Refunded (${counts.refunded})` }] : []),
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors ${
                statusFilter === tab.key
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {IS_RAZORPAY_TEST_KEY && (
        <p className="mb-4 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
          {TEST_MODE_PAYMENT_HINT}
        </p>
      )}

      {errorMsg ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs font-bold text-red-700 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} /> {errorMsg}
          </span>
          <button
            type="button"
            onClick={loadPayments}
            className="bg-white border border-red-200 px-3 py-1.5 rounded-lg text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="py-10 text-center text-xs font-bold text-gray-400">Loading your payments...</div>
      ) : filteredPayments.length === 0 ? (
        <div className="py-10 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
          <Receipt size={28} className="mx-auto text-gray-300 mb-2" />
          <p className="text-sm font-black text-gray-700">
            {visiblePayments.length === 0 ? 'No payments recorded yet' : 'No payments in this filter'}
          </p>
          <p className="text-xs font-semibold text-gray-400 mt-1">
            When you pay for a form request, slot booking, or fee link, your receipt appears here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                <th className="py-3 pr-4">Exam / Service</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Source</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Date</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => {
                const isFinalPaid = p.status === 'paid' || p.status === 'refunded';
                const canRetry = (p.status === 'created' || p.status === 'failed') && p.bookingId;
                return (
                  <tr key={p.paymentId} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-sm text-gray-900">
                        {p.exam || p.serviceType}
                        {p.category ? (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">
                            {p.category}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] font-mono font-semibold text-gray-400">{p.paymentId}</div>
                    </td>
                    <td className="py-3.5 pr-4 font-black text-sm text-gray-900">
                      {formatPaiseToInr(p.amount)}
                      {(p.formFeePaise > 0 || p.fillupChargePaise > 0) && (
                        <div className="text-[10px] text-gray-500 font-bold">
                          Form {formatPaiseToInr(p.formFeePaise)} + Fillup {formatPaiseToInr(p.fillupChargePaise)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-xs font-bold text-gray-600">
                      {SOURCE_LABEL[p.source] || p.source || 'Online'}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-black uppercase ${
                          STATUS_STYLE[p.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                        }`}
                      >
                        {p.status === 'paid' && <CheckCircle2 size={12} />}
                        {p.status === 'paid' ? 'Paid ✓' : p.status}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-xs font-semibold text-gray-500">
                      {p.paidAt || p.createdAt
                        ? new Date(p.paidAt || p.createdAt).toLocaleDateString('en-IN')
                        : 'Recent'}
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                      {canRetry && (
                        <button
                          type="button"
                          disabled={payingKey === p.bookingId}
                          onClick={() =>
                            handlePayOrRetry({
                              bookingId: p.bookingId,
                              bookingCollection: p.bookingCollection,
                              serviceType: p.serviceType || p.exam,
                              examId: p.examId || '',
                              category: p.category || 'General',
                              examLabel: p.exam || p.serviceType || 'Exam Form Fee',
                            })
                          }
                          className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black px-3 py-1.5 rounded-lg"
                        >
                          <RotateCcw size={12} />
                          {payingKey === p.bookingId ? 'Processing...' : 'Pay Now'}
                        </button>
                      )}
                      {isFinalPaid && (
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black px-3 py-1.5 rounded-lg"
                        >
                          <Receipt size={12} />
                          Receipt
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PaymentReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />
    </div>
  );
}
