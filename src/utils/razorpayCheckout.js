import { auth } from '../firebase';
import { formatApiError, getApiBaseUrl } from './apiBase';

export const DEFAULT_FEE_CATEGORIES = ['General', 'OBC', 'EWS', 'SC', 'ST', 'Female / PwD'];

export function isRazorpayTestKey(keyId = import.meta.env.VITE_RAZORPAY_KEY_ID) {
  return String(keyId || '').trim().startsWith('rzp_test_');
}

export const IS_RAZORPAY_TEST_KEY = isRazorpayTestKey();

export const TEST_MODE_PAYMENT_HINT =
  'Test Mode Active: Do not scan QR with a real UPI app. Inside Razorpay, choose Cards, Netbanking → Success, or UPI ID success@razorpay.';

let checkoutScriptPromise = null;

export function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout requires a browser environment.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  if (!checkoutScriptPromise) {
    checkoutScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(true));
        existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay SDK.')));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        checkoutScriptPromise = null;
        reject(new Error('Failed to load Razorpay Checkout. Check your internet connection.'));
      };
      document.body.appendChild(script);
    });
  }
  return checkoutScriptPromise;
}

async function getFreshIdToken() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with a verified email account before paying.');
  }
  return user.getIdToken();
}

function parseExamRupeesToPaise(txt, fallbackPaise = 18000) {
  const m = String(txt || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  return m ? Math.round(Number(m[1]) * 100) : fallbackPaise;
}

export function matchCoreExamKey(item = {}) {
  const idLower = String(item?.examId || '').trim().toLowerCase();
  const slugLower = String(item?.slug || '').trim().toLowerCase();
  const titleLower = String(item?.title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (idLower === 'core:neet' || slugLower === 'neet-ug' || /\bneet\b/.test(titleLower)) {
    return 'neet';
  }
  if (idLower === 'core:jee' || slugLower === 'jee-main' || /\bjee\b/.test(titleLower)) {
    return 'jee';
  }
  if (idLower === 'core:cuet' || slugLower === 'cuet-ug' || /\bcuet\b/.test(titleLower)) {
    return 'cuet';
  }
  if (
    idLower === 'core:govt-college' ||
    slugLower === 'govt-college-admission' ||
    titleLower.includes('govt college') ||
    titleLower.includes('government college')
  ) {
    return 'govt-college';
  }
  return null;
}

function getIstDayKey(date = new Date()) {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(parsed);
    const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${byType.year}-${byType.month}-${byType.day}`;
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

export function isExamClosedOrExpired(item = {}) {
  if (!item) return true;
  if (item.isPublished === false) return true;
  const st = String(item.status || '').trim().toLowerCase();
  const dst = String(item.displayStatus || item.stageStatus || '').trim().toLowerCase();
  if (st === 'expired' || dst === 'closed') return true;
  const rawLast = item.lastDate || item.lastDateToApply;
  if (rawLast) {
    const parsed = new Date(rawLast);
    if (!Number.isNaN(parsed.getTime())) {
      const lastKey = getIstDayKey(parsed);
      const todayKey = getIstDayKey(new Date());
      if (lastKey && todayKey && lastKey < todayKey) return true;
    }
  }
  return false;
}

export function isExamEnabledByControls(item = {}, controls = null) {
  if (isExamClosedOrExpired(item)) return false;
  if (!controls) return true;
  const coreKey = matchCoreExamKey(item);
  if (!coreKey) return true;
  return controls[coreKey] === true;
}

export function filterExamsByControls(exams = [], controls = null) {
  return (Array.isArray(exams) ? exams : []).filter((item) =>
    isExamEnabledByControls(item, controls)
  );
}

export async function fetchPublicExamPricing() {
  const apiBase = getApiBaseUrl();
  try {
    const res = await fetch(`${apiBase}/api/payments/pricing`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && Array.isArray(data.exams)) {
      return {
        categories: Array.isArray(data.categories) && data.categories.length ? data.categories : DEFAULT_FEE_CATEGORIES,
        defaultFillupChargePaise: Number(data.defaultFillupChargePaise ?? 5000),
        liveExamFlags: data.liveExamFlags || null,
        exams: data.exams,
      };
    }
  } catch (_) {}

  // Fallback directly to /api/exams so all live website exams remain searchable & selectable
  const exRes = await fetch(`${apiBase}/api/exams?limit=500`, { cache: 'no-store' });
  const exJson = await exRes.json().catch(() => ({}));
  const rawList = Array.isArray(exJson) ? exJson : exJson?.items || exJson?.exams || exJson?.data || [];
  if (!exRes.ok || !Array.isArray(rawList)) {
    throw new Error('Unable to load live exam fee catalog.');
  }
  const exams = rawList
    .filter((ex) => !isExamClosedOrExpired(ex))
    .map((ex) => {
    const fb = Array.isArray(ex.feeBreakdown) ? ex.feeBreakdown : [];
    const categoryFeesPaise = {};
    for (const cat of DEFAULT_FEE_CATEGORIES) {
      const token = cat.split(/[\s/]+/)[0].toLowerCase();
      const matched = fb.find((r) => String(r?.label || '').toLowerCase().includes(token));
      categoryFeesPaise[cat] = matched
        ? parseExamRupeesToPaise(matched.amount, 18000)
        : parseExamRupeesToPaise(ex.fees || ex.applicationFee, 18000);
    }
    return {
      examId: String(ex._id || ex.id || ''),
      slug: ex.slug || '',
      title: ex.title || ex.examName || 'Untitled Exam',
      conductingBody: ex.conductingBody || ex.board || ex.department || '',
      category: ex.category || 'Exam',
      displayStatus: ex.displayStatus || ex.stageStatus || 'Open',
      lastDate: ex.lastDate || null,
      examDate: ex.examDate || '',
      fillupChargePaise: 5000,
      categoryFeesPaise,
    };
  });
  return {
    categories: DEFAULT_FEE_CATEGORIES,
    defaultFillupChargePaise: 5000,
    exams,
  };
}

export function resolveClientFeeBreakdown(pricingCatalog, { examId = '', examTitle = '', category = 'General' } = {}) {
  const exams = Array.isArray(pricingCatalog?.exams) ? pricingCatalog.exams : [];
  const defaultFillup = Number(pricingCatalog?.defaultFillupChargePaise ?? 5000);
  const cleanCat = category || 'General';
  const cleanTitle = String(examTitle || '').trim().toLowerCase();

  const matched =
    exams.find((e) => examId && String(e.examId) === String(examId)) ||
    exams.find((e) => cleanTitle && String(e.title || '').trim().toLowerCase() === cleanTitle) ||
    exams.find((e) => cleanTitle && String(e.title || '').trim().toLowerCase().includes(cleanTitle));

  if (matched) {
    const fillupChargePaise = Number.isFinite(Number(matched.fillupChargePaise))
      ? Number(matched.fillupChargePaise)
      : defaultFillup;
    const catMap = matched.categoryFeesPaise || {};
    const formFeePaise = Number.isFinite(Number(catMap[cleanCat]))
      ? Number(catMap[cleanCat])
      : Number(catMap.General || 0);
    return {
      examId: matched.examId || examId || '',
      examTitle: matched.title || examTitle,
      category: cleanCat,
      formFeePaise,
      fillupChargePaise,
      totalPaise: Math.max(100, formFeePaise + fillupChargePaise),
    };
  }

  // Fallback mirror of backend defaults
  let fallbackTotal = 23000;
  if (cleanTitle.includes('cuet')) fallbackTotal = 20000;
  else if (
    cleanTitle.includes('college') ||
    cleanTitle.includes('ssc') ||
    cleanTitle.includes('railway') ||
    cleanTitle.includes('board') ||
    cleanTitle.includes('scholarship')
  ) {
    fallbackTotal = 15000;
  }
  const fillupChargePaise = Math.min(defaultFillup, fallbackTotal);
  const formFeePaise = Math.max(0, fallbackTotal - fillupChargePaise);
  return {
    examId: examId || '',
    examTitle: examTitle || 'Exam Form',
    category: cleanCat,
    formFeePaise,
    fillupChargePaise,
    totalPaise: fallbackTotal,
  };
}

export async function fetchMyPayments() {
  const token = await getFreshIdToken();
  const res = await fetch(`${getApiBaseUrl()}/api/payments/my`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || 'Unable to load your payments.');
  }
  return Array.isArray(data?.payments) ? data.payments : [];
}

async function launchRazorpayCheckout({
  orderId,
  keyId,
  amount,
  currency = 'INR',
  description,
  prefill = {},
  verifyUrl,
  requireAuthOnVerify = true,
  onSuccess,
  onFailure,
  onDismiss,
}) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const options = {
      key: keyId,
      order_id: orderId,
      ...(amount ? { amount } : {}),
      currency: currency || 'INR',
      name: 'Edufills',
      description,
      prefill: {
        name: prefill.name || undefined,
        email: prefill.email || undefined,
        contact: prefill.phone ? String(prefill.phone).replace(/\D/g, '').slice(-10) : undefined,
      },
      theme: {
        color: '#059669',
      },
      retry: {
        enabled: true,
        max_count: 3,
      },
      ...(String(keyId).startsWith('rzp_test_')
        ? {
            config: {
              display: {
                blocks: {
                  test_methods: {
                    name: 'Test Payment Methods (Use Card / Netbanking / success@razorpay)',
                    instruments: [
                      { method: 'card' },
                      { method: 'netbanking' },
                      { method: 'upi', flows: ['collect'] },
                    ],
                  },
                },
                sequence: ['block.test_methods'],
                preferences: { show_default_blocks: true },
              },
            },
          }
        : {}),
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            onDismiss?.();
            resolve({ status: 'dismissed', orderId });
          }
        },
      },
      handler: async (response) => {
        try {
          const headers = { 'Content-Type': 'application/json' };
          if (requireAuthOnVerify) {
            headers.Authorization = `Bearer ${await getFreshIdToken()}`;
          } else if (auth.currentUser) {
            const optToken = await auth.currentUser.getIdToken().catch(() => '');
            if (optToken) headers.Authorization = `Bearer ${optToken}`;
          }

          const verifyRes = await fetch(verifyUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });

          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok || !verifyData?.success) {
            throw new Error(verifyData?.message || 'Payment signature verification failed.');
          }

          settled = true;
          onSuccess?.(verifyData.payment);
          resolve({ status: 'paid', payment: verifyData.payment });
        } catch (err) {
          settled = true;
          const msg = formatApiError(err, 'Verification failed. If money was deducted, webhook will auto-update status.');
          onFailure?.(msg);
          reject(new Error(msg));
        }
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      if (!settled) {
        settled = true;
        const reason = resp?.error?.description || resp?.error?.reason || 'Payment failed or cancelled.';
        onFailure?.(reason);
        resolve({ status: 'failed', reason, orderId });
      }
    });

    rzp.open();
  });
}

/**
 * Initiates a Razorpay payment (Live or Test) strictly bound to server-side pricing.
 * Creates order -> opens checkout -> verifies HMAC signature -> returns verified payment.
 */
export async function startBookingPayment({
  bookingId,
  bookingCollection = '',
  serviceType = '',
  examId = '',
  category = 'General',
  examLabel = 'Exam Form Fee',
  studentName = '',
  studentEmail = '',
  studentPhone = '',
  onSuccess,
  onFailure,
  onDismiss,
}) {
  try {
    if (!bookingId) {
      throw new Error('Booking ID is required to start payment.');
    }

    const [token] = await Promise.all([getFreshIdToken(), loadRazorpayCheckoutScript()]);
    const apiBase = getApiBaseUrl();

    const orderRes = await fetch(`${apiBase}/api/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookingId,
        bookingCollection,
        serviceType: serviceType || examLabel,
        examId: examId || '',
        category: category || 'General',
      }),
    });

    const orderData = await orderRes.json().catch(() => ({}));
    const orderId = orderData?.order_id || orderData?.orderId;
    const keyId = orderData?.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!orderRes.ok || !orderId || !keyId) {
      throw new Error(orderData?.message || 'Could not initialize payment order.');
    }

    return await launchRazorpayCheckout({
      orderId,
      keyId,
      amount: orderData?.amount,
      currency: orderData?.currency || 'INR',
      description: `${examLabel} (${orderData?.category || category}) — Form + Fillup Fee`,
      prefill: { name: studentName, email: studentEmail, phone: studentPhone },
      verifyUrl: `${apiBase}/api/payments/verify`,
      requireAuthOnVerify: true,
      onSuccess,
      onFailure,
      onDismiss,
    });
  } catch (err) {
    const msg = formatApiError(err, 'Unable to process payment.');
    onFailure?.(msg);
    throw new Error(msg);
  }
}

/**
 * Initiates Razorpay checkout for a shareable Admin Custom Payment Request link (/pay/:requestId).
 */
export async function startCustomRequestPayment({
  requestId,
  title = 'Edufills Payment',
  category = 'General',
  studentName = '',
  studentPhone = '',
  onSuccess,
  onFailure,
  onDismiss,
}) {
  try {
    if (!requestId) throw new Error('Payment request ID is missing.');
    await loadRazorpayCheckoutScript();
    const apiBase = getApiBaseUrl();
    const headers = { 'Content-Type': 'application/json' };
    if (auth.currentUser) {
      const optToken = await auth.currentUser.getIdToken().catch(() => '');
      if (optToken) headers.Authorization = `Bearer ${optToken}`;
    }

    const orderRes = await fetch(`${apiBase}/api/payments/request/${encodeURIComponent(requestId)}/create-order`, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });
    const orderData = await orderRes.json().catch(() => ({}));
    const orderId = orderData?.order_id || orderData?.orderId;
    const keyId = orderData?.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!orderRes.ok || !orderId || !keyId) {
      throw new Error(orderData?.message || 'Could not initialize payment order.');
    }

    return await launchRazorpayCheckout({
      orderId,
      keyId,
      amount: orderData?.amount,
      currency: orderData?.currency || 'INR',
      description: `${title} (${orderData?.category || category})`,
      prefill: { name: studentName, phone: studentPhone },
      verifyUrl: `${apiBase}/api/payments/request/${encodeURIComponent(requestId)}/verify`,
      requireAuthOnVerify: false,
      onSuccess,
      onFailure,
      onDismiss,
    });
  } catch (err) {
    const msg = formatApiError(err, 'Unable to process payment request.');
    onFailure?.(msg);
    throw new Error(msg);
  }
}

export function formatPaiseToInr(paise) {
  const num = Number(paise || 0) / 100;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}
