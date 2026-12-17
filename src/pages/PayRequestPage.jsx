import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import SEO from '../components/SEO';
import Header from '../components/home/Header';
import Footer from '../components/Footer';
import PaymentReceiptModal from '../components/PaymentReceiptModal';
import { formatApiError, getApiBaseUrl } from '../utils/apiBase';
import {
  IS_RAZORPAY_TEST_KEY,
  TEST_MODE_PAYMENT_HINT,
  formatPaiseToInr,
  startCustomRequestPayment,
} from '../utils/razorpayCheckout';

const API_BASE = getApiBaseUrl();

export default function PayRequestPage() {
  const { requestId } = useParams();
  const [reqData, setReqData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState('');
  const [receiptPayment, setReceiptPayment] = useState(null);

  const loadRequest = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/payments/request/${encodeURIComponent(requestId)}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success || !json?.request) {
        throw new Error(json?.message || 'Payment request link not found or expired.');
      }
      setReqData(json.request);
      if (json.request.payment) {
        setReceiptPayment(json.request.payment);
      }
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Unable to load payment request.'));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const handlePayNow = async () => {
    if (!reqData) return;
    setPaying(true);
    setPayErr('');
    try {
      await startCustomRequestPayment({
        requestId: reqData.requestId,
        title: reqData.title,
        category: reqData.category,
        studentName: reqData.maskedStudentName || '',
        onSuccess: (payment) => {
          setReceiptPayment(payment);
          setReqData((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'paid',
                  payment,
                }
              : prev
          );
        },
        onFailure: (reason) => setPayErr(reason),
      });
    } catch (err) {
      setPayErr(formatApiError(err, 'Payment failed.'));
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <SEO
        title={reqData ? `Pay ${formatPaiseToInr(reqData.amountPaise)} | ${reqData.title} | Edufills` : 'Payment Request | Edufills'}
        description="Verified Edufills exam form fee and fillup payment link."
        url={`/pay/${requestId || ''}`}
        noindex={true}
      />

      <Header />

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8 sm:py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-black text-gray-600 hover:text-emerald-700 mb-5"
        >
          <ArrowLeft size={14} /> Back to Edufills
        </Link>

        {loading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center shadow-sm">
            <Loader2 size={28} className="animate-spin text-emerald-600 mx-auto mb-3" />
            <p className="text-sm font-bold text-gray-600">Loading payment request...</p>
          </div>
        ) : errorMsg || !reqData ? (
          <div className="bg-white rounded-3xl border border-red-200 p-8 text-center space-y-4 shadow-sm">
            <AlertCircle size={36} className="text-red-500 mx-auto" />
            <h1 className="text-xl font-black text-gray-900">Payment Link Unavailable</h1>
            <p className="text-xs font-semibold text-gray-500">{errorMsg}</p>
            <button
              type="button"
              onClick={loadRequest}
              className="bg-gray-900 text-white text-xs font-black px-5 py-2.5 rounded-xl"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-[2rem] border border-gray-200 shadow-xl overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white">
              <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-widest text-emerald-100">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck size={15} /> Official Edufills Pay Link
                </span>
                <span className="font-mono bg-white/15 px-2.5 py-0.5 rounded-full">{reqData.requestId}</span>
              </div>
              <h1 className="text-2xl font-black mt-2">{reqData.title}</h1>
              {reqData.maskedStudentName && (
                <p className="text-xs font-bold text-emerald-100 mt-1">Student: {reqData.maskedStudentName}</p>
              )}
            </div>

            <div className="p-6 space-y-5">
              <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between font-black uppercase tracking-wider text-emerald-800 text-[10px]">
                  <span>Fee Summary</span>
                  <span className="bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                    {reqData.category || 'General'}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-gray-700">
                  <span>Exam Form Fee ({reqData.category || 'General'})</span>
                  <span className="font-black text-gray-900">{formatPaiseToInr(reqData.formFeePaise)}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-700">
                  <span>Edufills Fillup Charge</span>
                  <span className="font-black text-gray-900">{formatPaiseToInr(reqData.fillupChargePaise)}</span>
                </div>
                <div className="border-t border-emerald-200 pt-2 flex justify-between text-base font-black text-gray-950">
                  <span>Total Payable</span>
                  <span className="text-emerald-700">{formatPaiseToInr(reqData.amountPaise)}</span>
                </div>
              </div>

              {reqData.note && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs font-semibold text-slate-700">
                  <strong className="text-slate-900">Admin Note:</strong> {reqData.note}
                </div>
              )}

              {reqData.status === 'paid' ? (
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-4 flex items-center gap-2.5 text-sm font-black">
                    <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                    Payment Confirmed &amp; Verified ✓
                  </div>
                  {reqData.payment && (
                    <button
                      type="button"
                      onClick={() => setReceiptPayment(reqData.payment)}
                      className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg"
                    >
                      <Receipt size={17} /> View / Print Official Receipt
                    </button>
                  )}
                </div>
              ) : reqData.status === 'cancelled' ? (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-4 text-xs font-black text-center">
                  This payment request has been cancelled by Admin.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={paying}
                    onClick={handlePayNow}
                    className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-emerald-600/20"
                  >
                    <CreditCard size={19} />
                    {paying ? 'Opening Razorpay Checkout...' : `Pay ${formatPaiseToInr(reqData.amountPaise)} Now`}
                  </button>
                  {IS_RAZORPAY_TEST_KEY && (
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                      {TEST_MODE_PAYMENT_HINT}
                    </p>
                  )}
                  {payErr && <p className="text-xs font-bold text-red-600 text-center">{payErr}</p>}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <PaymentReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />
      <Footer />
    </div>
  );
}
