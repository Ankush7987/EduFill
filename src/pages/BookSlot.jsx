import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  ChevronDown,
  Clock,
  CreditCard,
  FileText,
  Lock,
  Mail,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Zap,
  Star,
  CheckCircle2,
  Loader2,
  CalendarDays,
  HelpCircle,
  MessageSquare,
  X,
  Upload,
  CheckCircle,
  Eye,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import SEO from '../components/SEO';
import LiveExamPicker from '../components/LiveExamPicker';
import FormSessionChat from '../components/FormSessionChat';
import DocumentUploader from '../components/DocumentUploader';
import { resolveDocumentAccessUrl } from '../utils/vaultDocuments';
import PaymentReceiptModal from '../components/PaymentReceiptModal';
import { getApiBaseUrl } from '../utils/apiBase';
import {
  DEFAULT_FEE_CATEGORIES,
  IS_RAZORPAY_TEST_KEY,
  TEST_MODE_PAYMENT_HINT,
  fetchPublicExamPricing,
  filterExamsByControls,
  fetchMyPayments,
  formatPaiseToInr,
  isExamEnabledByControls,
  resolveClientFeeBreakdown,
  startBookingPayment,
} from '../utils/razorpayCheckout';

const EXAM_OPTIONS = [
  'NEET',
  'JEE',
  'CUET',
  'SSC',
  'Railway',
  'MP Board',
  'College Admission',
  'Scholarship Form',
  'Other Form',
];

const TIME_SLOTS = ['10:00 AM', '11:30 AM', '1:00 PM', '3:30 PM', '5:00 PM'];
const ACTIVE_BOOKING_STATUSES = ['Pending', 'Confirmed'];
const SLOT_BOOKINGS_COLLECTION = 'Slot_Bookings';

const initialForm = {
  formType: '',
  examId: '',
  category: 'General',
  fullName: '',
  phone: '',
  email: '',
  selectedDate: '',
  selectedSlot: '',
  message: '',
};

const createBookingId = () => {
  const now = Date.now().toString().slice(-6);
  const random = Math.floor(100 + Math.random() * 900);
  return `EDU-SLOT-${now}${random}`;
};

const todayISO = () => {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDate = (dateString) => {
  if (!dateString) return '';

  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const normalizePhone = (value) => String(value || '').replace(/\D/g, '').slice(0, 10);
const normalizeEmail = (value) => String(value || '').trim().toLowerCase().slice(0, 120);
const normalizeText = (value, maxLength = 300) => String(value || '').slice(0, maxLength);

const cleanSlotAssignee = (val) => {
  const s = String(val || '').trim();
  return s.toLowerCase() === 'unassigned' ? '' : s;
};

const hasSlotExpertAssigned = (slot = {}) => {
  const statusLow = String(slot.status || '').trim().toLowerCase();
  return Boolean(
    cleanSlotAssignee(slot.assignedTo) ||
      cleanSlotAssignee(slot.assignedAgentName) ||
      cleanSlotAssignee(slot.acceptedAgentName) ||
      String(slot.assignedAgentId || slot.acceptedAgentId || '').trim() ||
      ['accepted', 'confirmed', 'in progress', 'in_progress', 'arrived', 'completed', 'filled'].includes(statusLow)
  );
};

const isActiveBookingStatus = (status) => {
  return ACTIVE_BOOKING_STATUSES.includes(String(status || '').trim());
};

export default function BookSlot() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeChatSlot, setActiveChatSlot] = useState(null);
  const preselectedExam = searchParams.get('exam') || '';
  const preselectedExamId = searchParams.get('examId') || '';
  const preselectedCategory = searchParams.get('category') || 'General';

  const [authUser, setAuthUser] = useState(null);
  const [form, setForm] = useState(() => ({
    ...initialForm,
    formType: preselectedExam,
    examId: preselectedExamId,
    category: preselectedCategory,
  }));
  const [loading, setLoading] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [errors, setErrors] = useState({});
  const [successData, setSuccessData] = useState(null);
  const [payBusy, setPayBusy] = useState(false);
  const [payErr, setPayErr] = useState('');
  const [mySlots, setMySlots] = useState([]);
  const [loadingMySlots, setLoadingMySlots] = useState(false);
  const [slotPayingId, setSlotPayingId] = useState('');
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [vaultDocuments, setVaultDocuments] = useState({});
  const [draftSharedDocs, setDraftSharedDocs] = useState({});
  const [draftDocsShared, setDraftDocsShared] = useState(false);
  const [docModalTarget, setDocModalTarget] = useState(null); // { mode: 'draft' } | { mode: 'slot', slot }
  const [saveToVaultOpt, setSaveToVaultOpt] = useState(true);
  const [showSlotUploader, setShowSlotUploader] = useState(false);
  const [sharingSlotDocs, setSharingSlotDocs] = useState(false);
  const [slotDocNotice, setSlotDocNotice] = useState('');
  const [pricingCatalog, setPricingCatalog] = useState({
    categories: DEFAULT_FEE_CATEGORIES,
    defaultFillupChargePaise: 5000,
    exams: [],
  });

  const loadMySlots = async (fbUser = auth.currentUser) => {
    if (!fbUser) {
      setMySlots([]);
      return;
    }
    setLoadingMySlots(true);
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch(`${getApiBaseUrl()}/api/live/slots/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && Array.isArray(json.bookings)) {
        setMySlots(json.bookings);
      }
    } catch (_) {
    } finally {
      setLoadingMySlots(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setAuthUser(fbUser || null);
      if (fbUser?.uid) {
        loadMySlots(fbUser);
        try {
          const snap = await getDoc(doc(db, 'Users', fbUser.uid));
          if (snap.exists()) {
            const u = snap.data() || {};
            setVaultDocuments(u.documents && typeof u.documents === 'object' ? u.documents : {});
            setForm((prev) => ({
              ...prev,
              fullName: prev.fullName || u.fullName || fbUser.displayName || '',
              phone: prev.phone || normalizePhone(u.phone || ''),
              email: prev.email || u.email || fbUser.email || '',
            }));
          }
        } catch (_) {}
      } else {
        setMySlots([]);
        setVaultDocuments({});
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authUser?.uid) return undefined;
    const qSlots = query(collection(db, SLOT_BOOKINGS_COLLECTION), where('userId', '==', authUser.uid));
    const unsubSlots = onSnapshot(
      qSlots,
      (snap) => {
        const liveMap = new Map();
        snap.docs.forEach((d) => {
          liveMap.set(d.id, { docId: d.id, ...d.data() });
        });
        setMySlots((prev) => {
          if (liveMap.size === 0) return prev;
          const prevIds = new Set(prev.map((s) => String(s.docId || s.bookingId)));
          const merged = prev.map((s) => {
            const live = liveMap.get(String(s.docId || s.bookingId));
            if (!live) return s;
            return {
              ...s,
              status: live.status || s.status,
              assignedTo: cleanSlotAssignee(live.assignedTo || live.assignedAgentName || live.acceptedAgentName) || s.assignedTo || '',
              assignedAgentName: cleanSlotAssignee(live.assignedAgentName || live.assignedTo) || s.assignedAgentName || '',
              assignedAgentId: String(live.assignedAgentId || live.acceptedAgentId || s.assignedAgentId || '').trim(),
              tokenNumber: live.tokenNumber || s.tokenNumber || '',
              paymentStatus: live.paymentStatus || s.paymentStatus || 'Pending',
              paymentId: live.paymentId || s.paymentId || '',
              documents: live.documents || live.vaultDocuments || s.documents || {},
            };
          });
          // Add any newly detected docs not yet in prev
          for (const [id, live] of liveMap.entries()) {
            if (!prevIds.has(id) && (!live.bookingId || !prevIds.has(String(live.bookingId)))) {
              merged.unshift({
                docId: id,
                bookingId: live.bookingId || id,
                bookingCollection: SLOT_BOOKINGS_COLLECTION,
                serviceType: 'slot',
                examName: live.formType || live.exam || 'Slot Booking',
                examId: live.examId || '',
                category: live.category || 'General',
                institute: live.institute || '',
                tokenNumber: live.tokenNumber || '',
                assignedTo: cleanSlotAssignee(live.assignedTo || live.assignedAgentName || live.acceptedAgentName),
                assignedAgentName: cleanSlotAssignee(live.assignedAgentName || live.assignedTo),
                assignedAgentId: String(live.assignedAgentId || live.acceptedAgentId || '').trim(),
                fullName: live.fullName || '',
                phone: live.phone || '',
                email: live.email || '',
                selectedDate: live.selectedDate || live.slotDate || '',
                selectedSlot: live.selectedSlot || live.slotTime || '',
                status: live.status || 'Pending',
                paymentStatus: live.paymentStatus || 'Pending',
                paymentAmount: live.paymentAmount || '',
                paymentId: live.paymentId || '',
                formFeePaise: Number(live.formFeePaise || 0),
                fillupChargePaise: Number(live.fillupChargePaise || 0),
                documents: live.documents || live.vaultDocuments || {},
                createdAt: live.createdAt?.toDate?.()?.toISOString?.() || live.createdAt || null,
              });
            }
          }
          return merged;
        });

        setSuccessData((prev) => {
          if (!prev) return prev;
          const live =
            liveMap.get(String(prev.docId || '')) ||
            Array.from(liveMap.values()).find((x) => x.bookingId && x.bookingId === prev.bookingId);
          if (!live) return prev;
          return {
            ...prev,
            status: live.status || prev.status,
            assignedTo: cleanSlotAssignee(live.assignedTo || live.assignedAgentName || live.acceptedAgentName) || prev.assignedTo || '',
            assignedAgentName: cleanSlotAssignee(live.assignedAgentName || live.assignedTo) || prev.assignedAgentName || '',
            assignedAgentId: String(live.assignedAgentId || live.acceptedAgentId || prev.assignedAgentId || '').trim(),
            tokenNumber: live.tokenNumber || prev.tokenNumber || '',
            paymentStatus: live.paymentStatus || prev.paymentStatus || 'Pending',
            paymentId: live.paymentId || prev.paymentId || '',
          };
        });
      },
      () => {}
    );

    const pollTimer = setInterval(() => {
      loadMySlots(authUser);
    }, 10000);

    return () => {
      unsubSlots();
      clearInterval(pollTimer);
    };
  }, [authUser]);

  const [pricingCatalogLoaded, setPricingCatalogLoaded] = useState(false);
  const [examControls, setExamControls] = useState(null);

  useEffect(() => {
    const loadCatalog = () => {
      fetchPublicExamPricing()
        .then((catalog) => {
          setPricingCatalog(catalog);
          setPricingCatalogLoaded(true);
          if (catalog.liveExamFlags) {
            setExamControls((prev) => prev || catalog.liveExamFlags);
          }
          if (preselectedExam || preselectedExamId) {
            const matched =
              catalog.exams.find((e) => preselectedExamId && String(e.examId) === String(preselectedExamId)) ||
              catalog.exams.find(
                (e) => preselectedExam && e.title.toLowerCase() === preselectedExam.toLowerCase()
              );
            if (matched) {
              setForm((prev) => ({ ...prev, formType: matched.title, examId: matched.examId }));
            }
          }
        })
        .catch(() => {});
    };

    loadCatalog();
    const unsubControls = onSnapshot(
      doc(db, 'PlatformSettings', 'examControls'),
      (snap) => {
        const nextControls = snap.exists() ? snap.data() : null;
        setExamControls(nextControls);
        loadCatalog();
      },
      () => {}
    );
    return () => unsubControls();
  }, [preselectedExam, preselectedExamId]);

  useEffect(() => {
    if (!examControls) return;
    if (
      form.formType &&
      !isExamEnabledByControls({ examId: form.examId, title: form.formType }, examControls)
    ) {
      setForm((prev) => ({ ...prev, formType: '', examId: '' }));
    }
  }, [examControls, form.formType, form.examId]);

  const examOptions = useMemo(() => {
    const rawList = pricingCatalogLoaded
      ? pricingCatalog.exams || []
      : EXAM_OPTIONS.map((label) => ({ examId: '', title: label }));

    return filterExamsByControls(rawList, examControls).map((e) => ({
      examId: e.examId || '',
      title: e.title,
      conductingBody: e.conductingBody || '',
      category: e.category || '',
      displayStatus: e.displayStatus || '',
      fillupChargePaise: e.fillupChargePaise,
      categoryFeesPaise: e.categoryFeesPaise,
    }));
  }, [pricingCatalogLoaded, pricingCatalog.exams, examControls]);

  const feeBreakdown = useMemo(
    () =>
      resolveClientFeeBreakdown(pricingCatalog, {
        examId: form.examId,
        examTitle: form.formType,
        category: form.category,
      }),
    [pricingCatalog, form.examId, form.formType, form.category]
  );

  const minDate = useMemo(() => todayISO(), []);

  const availableSlots = useMemo(() => {
    return TIME_SLOTS.map((slot) => ({
      label: slot,
      booked: bookedSlots.includes(slot),
    }));
  }, [bookedSlots]);

  useEffect(() => {
    const fetchBookedSlots = async () => {
      if (!form.selectedDate) {
        setBookedSlots([]);
        return;
      }

      setLoadingSlots(true);

      try {
        const res = await fetch(
          `${getApiBaseUrl()}/api/live/slots/availability?date=${encodeURIComponent(form.selectedDate)}`
        );
        const data = await res.json().catch(() => ({}));
        const slots = Array.isArray(data?.bookedSlots) ? data.bookedSlots : [];
        setBookedSlots(slots);

        if (slots.includes(form.selectedSlot)) {
          setForm((prev) => ({ ...prev, selectedSlot: '' }));
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.warn('Error loading booked slots:', error);
        }
        setBookedSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchBookedSlots();
  }, [form.selectedDate, form.selectedSlot]);

  const updateField = (field, value) => {
    let nextValue = value;

    if (field === 'phone') nextValue = normalizePhone(value);
    if (field === 'email') nextValue = normalizeEmail(value);
    if (field === 'fullName') nextValue = normalizeText(value, 90);
    if (field === 'message') nextValue = normalizeText(value, 500);

    setForm((prev) => ({ ...prev, [field]: nextValue }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!form.formType) nextErrors.formType = 'Please select form type.';

    if (!form.fullName.trim()) {
      nextErrors.fullName = 'Full name is required.';
    } else if (form.fullName.trim().length < 3) {
      nextErrors.fullName = 'Enter valid full name.';
    }

    if (!form.phone.trim()) {
      nextErrors.phone = 'Contact number is required.';
    } else if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      nextErrors.phone = 'Enter valid 10-digit Indian mobile number.';
    }

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      nextErrors.email = 'Enter valid email address.';
    }

    if (!form.selectedDate) {
      nextErrors.selectedDate = 'Please select date.';
    } else if (form.selectedDate < minDate) {
      nextErrors.selectedDate = 'Please select today or a future date.';
    }

    if (!form.selectedSlot) {
      nextErrors.selectedSlot = 'Please select available time slot.';
    } else if (bookedSlots.includes(form.selectedSlot)) {
      nextErrors.selectedSlot = 'This slot is already booked. Please select another slot.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;
    if (!auth.currentUser) {
      alert('Please sign in first to book your slot and complete payment.');
      navigate('/vault');
      return;
    }
    if (!validateForm()) return;

    setLoading(true);
    setPayErr('');

    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`${getApiBaseUrl()}/api/live/slots/book`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          formType: form.formType,
          examId: form.examId || feeBreakdown.examId || '',
          category: form.category || 'General',
          fullName: form.fullName.trim(),
          phone: normalizePhone(form.phone),
          email: normalizeEmail(form.email) || null,
          selectedDate: form.selectedDate,
          selectedSlot: form.selectedSlot,
          message: form.message.trim() || null,
          shareWithAgent: Boolean(draftDocsShared && Object.keys(draftSharedDocs).length > 0),
          documents: draftDocsShared ? draftSharedDocs : {},
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setErrors((prev) => ({
          ...prev,
          selectedSlot: data?.message || 'This slot has just been booked. Please select another slot.',
        }));
        setBookedSlots((prev) => Array.from(new Set([...prev, form.selectedSlot])));
        return;
      }
      if (!res.ok || !data?.booking) {
        throw new Error(data?.message || 'Unable to book slot right now.');
      }

      const b = data.booking;
      const finalData = {
        docId: b.docId,
        bookingId: b.bookingId,
        formType: b.formType,
        examId: b.examId || '',
        category: b.category || form.category || 'General',
        fullName: b.fullName,
        phone: b.phone,
        email: b.email,
        selectedDate: b.selectedDate,
        selectedSlot: b.selectedSlot,
        status: b.status || 'Pending',
        paymentStatus: b.paymentStatus || 'Pending',
        formFeePaise: Number(b.formFeePaise ?? feeBreakdown.formFeePaise),
        fillupChargePaise: Number(b.fillupChargePaise ?? feeBreakdown.fillupChargePaise),
        amountPaise: Number(b.amountPaise ?? feeBreakdown.totalPaise),
        displayDate: formatDate(b.selectedDate),
      };

      try {
        localStorage.setItem('edufill_last_slot_booking', JSON.stringify(finalData));
      } catch (storageError) {
        if (import.meta.env.DEV) console.warn('Could not save booking locally:', storageError);
      }

      setSuccessData(finalData);
      setBookedSlots([]);
      setErrors({});
      loadMySlots(auth.currentUser);
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('Slot booking error:', error);
      }
      alert(error?.message || 'Something went wrong while booking your slot. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePayForSlot = async () => {
    if (!successData?.docId && !successData?.bookingId) return;
    setPayBusy(true);
    setPayErr('');
    try {
      await startBookingPayment({
        bookingId: successData.docId || successData.bookingId,
        bookingCollection: 'Slot_Bookings',
        serviceType: successData.formType || 'Slot Booking',
        examId: successData.examId || '',
        category: successData.category || 'General',
        examLabel: `${successData.formType} Slot Booking`,
        studentName: successData.fullName || '',
        studentEmail: successData.email || authUser?.email || '',
        studentPhone: successData.phone || '',
        onSuccess: (payment) => {
          setSuccessData((prev) =>
            prev ? { ...prev, paymentStatus: 'Paid', paymentId: payment?.paymentId || '' } : prev
          );
          setReceiptPayment(payment);
          loadMySlots(auth.currentUser);
        },
        onFailure: (reason) => setPayErr(reason),
      });
    } catch (err) {
      setPayErr(err?.message || 'Payment could not be completed.');
    } finally {
      setPayBusy(false);
    }
  };

  const showBookingStatus = (booking) => {
    const dt = booking.displayDate || formatDate(booking.selectedDate);
    alert(
      `Booking ID: ${booking.bookingId}\nForm: ${booking.examName || booking.formType || 'N/A'} (${booking.category || 'General'})\nDate: ${dt}\nTime: ${booking.selectedSlot || 'N/A'}\nStatus: ${booking.status || 'Pending'}\nPayment: ${booking.paymentStatus || 'Pending'}${booking.paymentAmount ? ` (₹${booking.paymentAmount})` : ''}`
    );
  };

  const handleTrackBooking = async () => {
    if (tracking) return;
    if (mySlots.length > 0) {
      const el = document.getElementById('my-booked-slots-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    const bookingId = window.prompt('Enter your Booking ID to track your slot:');
    const cleanBookingId = String(bookingId || '').trim();
    if (!cleanBookingId) return;

    if (!auth.currentUser) {
      alert('Please sign in first to securely view your booking status.');
      navigate('/vault');
      return;
    }

    setTracking(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`${getApiBaseUrl()}/api/live/slots/track/${encodeURIComponent(cleanBookingId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.booking) {
        alert(data?.message || 'Booking not found. Please check your Booking ID.');
        return;
      }
      showBookingStatus({
        ...data.booking,
        displayDate: formatDate(data.booking.selectedDate),
      });
    } catch (error) {
      alert('Could not track booking right now. Please try again later.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 selection:bg-emerald-200">
      <SEO
        title="Book Your Slot | Online & Camp Form Filling Support | Edufills"
        description="Book an Edufills expert time slot for NEET, JEE, CUET & college admission form filling, photo/signature formatting, and document verification without waiting in queues."
        keywords="Edufills slot booking, Edufill slot booking, exam form filling slot, NEET form help, JEE form help, CUET form booking, admission form support"
        url="/book-slot"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Book Your Slot', url: '/book-slot' },
        ]}
        schema={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: 'Edufills Expert Form Filling Slot Booking',
          serviceType: 'Exam & Admission Form Filling Support',
          areaServed: 'India',
          provider: { '@type': 'Organization', name: 'Edufills', url: 'https://edufills.com' },
        }}
      />

      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-slate-200 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-4 flex items-center justify-between gap-4">
          <button type="button" onClick={() => navigate('/')} className="flex items-center gap-3 text-left">
            <img src="/edufill-brand-logo.svg?v=2" alt="Edufills" className="h-10 w-auto object-contain" />
            <div className="hidden sm:block">
              <span className="block text-2xl font-black tracking-tight leading-none">
                Edu<span className="text-emerald-600">Fill</span>
              </span>
              <p className="text-[11px] text-slate-500 font-bold mt-1">Fill Today, Achieve Tomorrow</p>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-black text-slate-700">
            <button type="button" onClick={() => navigate('/')} className="hover:text-emerald-600">Home</button>
            <button type="button" onClick={() => navigate('/#services')} className="hover:text-emerald-600 flex items-center gap-1">Services <ChevronDown size={14} /></button>
            <button type="button" onClick={() => navigate('/#how-it-works')} className="hover:text-emerald-600">How It Works</button>
            <button type="button" onClick={() => navigate('/#why-edufill')} className="hover:text-emerald-600">Why Edufills</button>
            <button type="button" onClick={() => navigate('/#faq')} className="hover:text-emerald-600">FAQ</button>
            <a href="https://wa.me/919752519051" target="_blank" rel="noreferrer" className="hover:text-emerald-600">Contact</a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTrackBooking}
              disabled={tracking}
              className="hidden sm:flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-70 font-black text-sm text-slate-700 shadow-sm"
            >
              {tracking ? <Loader2 size={17} className="animate-spin" /> : <CalendarDays size={17} />}
              Track Booking
            </button>
            <button
              type="button"
              onClick={() => navigate('/vault')}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg shadow-emerald-600/20"
            >
              <User size={17} />
              Login / Sign up
            </button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-teal-50 border-b border-emerald-100/60">
        <div className="absolute left-0 top-12 w-56 h-56 bg-emerald-300/20 rounded-full blur-3xl" />
        <div className="absolute right-0 top-0 w-[500px] h-[300px] bg-teal-200/30 rounded-bl-[160px] blur-2xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_2px_2px,rgba(16,185,129,0.16)_1px,transparent_0)] [background-size:26px_26px] opacity-40" />

        <div className="relative max-w-[1400px] mx-auto px-4 md:px-8 pt-7 sm:pt-10 md:pt-14 pb-10 sm:pb-14">
          <div className="grid lg:grid-cols-[1fr_380px] gap-6 sm:gap-8 items-center">
            <div className="max-w-3xl">
              <div className="flex items-center gap-3 mb-3 sm:mb-5">
                <div className="w-1.5 sm:w-2 h-12 sm:h-16 bg-emerald-600 rounded-full" />
                <div>
                  <p className="text-[11px] sm:text-xs font-black uppercase tracking-[0.22em] text-emerald-700 mb-1 sm:mb-2">Edufills Slot Booking</p>
                  <h1 className="text-3xl sm:text-4xl md:text-6xl font-black tracking-tight text-slate-950">
                    Book Your <span className="text-emerald-700">Slot</span>
                  </h1>
                </div>
              </div>
              <p className="text-sm sm:text-base md:text-lg text-slate-600 font-semibold leading-relaxed max-w-2xl">
                Fill your details and choose an available time slot for expert form-filling support.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white/90 px-4 py-2 text-xs sm:text-sm font-black text-emerald-800 shadow-sm">
                Transparent Fee: &#8377;50 Service Fee + Official Exam Fee
              </div>
            </div>

            <div className="hidden lg:block relative h-52">
              <div className="absolute right-4 top-0 w-64 h-44 rounded-[2rem] bg-white/70 border border-white shadow-xl rotate-3" />
              <div className="absolute right-12 top-8 w-52 h-36 bg-white rounded-3xl border border-emerald-100 shadow-2xl p-5 -rotate-2">
                <div className="grid grid-cols-7 gap-2 mb-4">
                  {Array.from({ length: 28 }).map((_, index) => (
                    <div key={index} className={`h-3 rounded-full ${index === 17 ? 'bg-emerald-500' : 'bg-slate-100'}`} />
                  ))}
                </div>
                <div className="flex items-center gap-2 text-emerald-700 font-black text-sm">
                  <CheckCircle2 size={18} /> Slot Confirmed
                </div>
              </div>
              <div className="absolute right-0 bottom-0 w-24 h-24 rounded-full bg-emerald-100 flex items-center justify-center shadow-lg">
                <CalendarCheck size={42} className="text-emerald-700" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-[1400px] mx-auto px-3 sm:px-4 md:px-8 -mt-6 sm:-mt-8 pb-20 sm:pb-14 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-6">
          <form onSubmit={handleSubmit} className="bg-white rounded-[1.5rem] sm:rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/70 p-4 sm:p-6 md:p-8" noValidate>
            <div className="flex items-start gap-4 mb-8">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CalendarCheck size={28} />
              </div>
              <div>
                <h3 className="text-2xl font-black text-slate-950">Slot Booking Form</h3>
                <p className="text-sm text-slate-500 font-semibold mt-1">All fields marked <span className="text-red-500">*</span> are required</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<FileText size={22} />} number="1" label="Exam Form &amp; Category Fees" required />
                <LiveExamPicker
                  examOptions={examOptions}
                  selectedExamTitle={form.formType}
                  selectedExamId={form.examId}
                  onSelectExam={({ title, examId }) => {
                    setForm((prev) => ({
                      ...prev,
                      formType: title,
                      examId: examId || '',
                    }));
                    setErrors((prev) => ({ ...prev, formType: '' }));
                  }}
                  categories={pricingCatalog.categories}
                  selectedCategory={form.category}
                  onSelectCategory={(cat) => updateField('category', cat)}
                  feeBreakdown={form.formType ? feeBreakdown : null}
                  errorText={errors.formType}
                />
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<User size={22} />} number="2" label="Full Name (as per 10th marksheet)" required />
                <div>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    placeholder="Enter your full name"
                    className={`InputStyle ${errors.fullName ? 'border-red-300' : 'border-slate-200'}`}
                  />
                  <ErrorText text={errors.fullName} />
                </div>
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<Phone size={22} />} number="3" label="Contact Number" required />
                <div>
                  <div className={`flex rounded-xl border-2 bg-white overflow-hidden focus-within:border-emerald-500 transition-all ${errors.phone ? 'border-red-300' : 'border-slate-200'}`}>
                    <div className="px-4 py-3.5 bg-slate-50 border-r border-slate-200 font-black text-slate-700 flex items-center gap-1">
                      +91 <ChevronDown size={14} />
                    </div>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength="10"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="Enter your 10-digit mobile number"
                      className="w-full px-4 py-3.5 outline-none font-bold text-slate-800"
                    />
                  </div>
                  <ErrorText text={errors.phone} />
                </div>
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<Mail size={22} />} number="4" label="Email Address (Optional)" />
                <div>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="Enter your email address"
                    className={`InputStyle ${errors.email ? 'border-red-300' : 'border-slate-200'}`}
                  />
                  <ErrorText text={errors.email} />
                </div>
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<CalendarDays size={22} />} number="5" label="Select Date" required />
                <div>
                  <input
                    type="date"
                    min={minDate}
                    value={form.selectedDate}
                    onChange={(e) => updateField('selectedDate', e.target.value)}
                    className={`InputStyle ${errors.selectedDate ? 'border-red-300' : 'border-slate-200'}`}
                  />
                  <ErrorText text={errors.selectedDate} />
                </div>
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<Clock size={22} />} number="6" label="Available Time Slots" required />
                <div>
                  {!form.selectedDate ? (
                    <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-500">
                      Please select date first to view available slots.
                    </div>
                  ) : loadingSlots ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center gap-2 text-sm font-bold text-slate-500">
                      <Loader2 size={18} className="animate-spin text-emerald-600" /> Loading available slots...
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot.label}
                          type="button"
                          disabled={slot.booked}
                          onClick={() => updateField('selectedSlot', slot.label)}
                          className={`px-5 py-3 rounded-xl border-2 font-black text-sm transition-all ${
                            slot.booked
                              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through'
                              : form.selectedSlot === slot.label
                                ? 'bg-emerald-700 border-emerald-700 text-white shadow-lg shadow-emerald-600/20'
                                : 'bg-white border-emerald-600 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <ErrorText text={errors.selectedSlot} />
                </div>
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<MessageIcon />} number="7" label="Any Note (Optional)" />
                <textarea
                  value={form.message}
                  onChange={(e) => updateField('message', e.target.value)}
                  placeholder="Example: I need help with NEET form photo/signature requirements."
                  rows="3"
                  maxLength="500"
                  className="w-full bg-white border-2 border-slate-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 rounded-xl px-4 py-3.5 outline-none font-bold text-slate-800 transition-all resize-none"
                />
              </div>

              <div className="grid md:grid-cols-[300px_1fr] gap-3 md:gap-6 items-start">
                <FormLabel icon={<FileText size={22} />} number="8" label="Share Documents (Optional)" />
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-slate-900">
                      {draftDocsShared && Object.keys(draftSharedDocs).length > 0
                        ? `${Object.keys(draftSharedDocs).length} document(s) ready to share ✓`
                        : Object.keys(vaultDocuments).length > 0
                          ? 'Saved Vault documents available (Private until shared)'
                          : 'Upload documents for your slot expert'}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      Aapke Vault docs tabhi agent ko dikhenge jab aap Share karenge.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!auth.currentUser) {
                        alert('Please sign in first to upload or share documents.');
                        navigate('/vault');
                        return;
                      }
                      setSlotDocNotice('');
                      setShowSlotUploader(Object.keys(vaultDocuments).length === 0);
                      setSaveToVaultOpt(Object.keys(vaultDocuments).length === 0);
                      setDocModalTarget({ mode: 'draft' });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shrink-0 shadow-xs"
                  >
                    <Upload size={14} />
                    {draftDocsShared
                      ? 'Update Shared Docs'
                      : Object.keys(vaultDocuments).length > 0
                        ? 'Share from Vault / Upload'
                        : 'Upload & Share Docs'}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-8 bg-gradient-to-r from-emerald-700 to-emerald-600 hover:from-emerald-800 hover:to-emerald-700 text-white font-black py-4 rounded-xl shadow-xl shadow-emerald-600/20 transition-transform active:scale-[0.99] flex items-center justify-center gap-3 text-lg disabled:opacity-70"
            >
              {loading ? <Loader2 size={22} className="animate-spin" /> : <CalendarCheck size={24} />}
              {loading ? 'Booking Slot...' : 'Book Now'}
            </button>

            <p className="mt-5 text-center text-xs md:text-sm font-bold text-slate-500 flex items-center justify-center gap-2">
              <Lock size={15} /> Your information is secure and will never be shared.
            </p>
          </form>

          <aside className="space-y-5">
            <div className="bg-white/95 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/70 p-6 md:p-8">
              <div className="flex items-center gap-4 pb-5 border-b border-slate-200 mb-6">
                <div className="w-14 h-14 rounded-full bg-emerald-700 text-white flex items-center justify-center shadow-lg shadow-emerald-700/20">
                  <ShieldCheck size={28} />
                </div>
                <h3 className="text-xl font-black text-slate-950">Why Book with Edufills?</h3>
              </div>

              <div className="space-y-6">
                <BenefitItem
                  icon={<Users size={24} />}
                  title="Expert Guidance"
                  desc="Get help from experienced form-filling experts who ensure accuracy."
                />
                <BenefitItem
                  icon={<Zap size={24} />}
                  title="Quick Slot Confirmation"
                  desc="Instant request confirmation so you can plan your time better."
                />
                <BenefitItem
                  icon={<Lock size={24} />}
                  title="Secure & Confidential"
                  desc="Your personal information is handled carefully and kept confidential."
                />
                <BenefitItem
                  icon={<FileText size={24} />}
                  title="Hassle-free Form Filling"
                  desc="We make the process simple, smooth and completely stress-free."
                />
              </div>
            </div>

            <div className="bg-white rounded-[1.5rem] border border-slate-200 shadow-lg p-5">
              <h4 className="text-center text-sm font-black text-slate-800 mb-4">Trusted by Thousands of Students</h4>
              <div className="grid grid-cols-3 divide-x divide-slate-200 text-center">
                <StatItem icon={<Users size={20} />} value="50K+" label="Students Helped" />
                <StatItem icon={<ShieldCheck size={20} />} value="98%" label="Satisfaction Rate" />
                <StatItem icon={<Star size={20} />} value="4.8/5" label="Average Rating" />
              </div>
            </div>

            <div className="rounded-[1.5rem] bg-slate-900 text-white p-5 shadow-xl">
              <div className="flex items-start gap-3">
                <HelpCircle size={24} className="text-emerald-400 shrink-0 mt-1" />
                <div>
                  <h4 className="font-black text-lg">Need urgent help?</h4>
                  <p className="text-sm text-slate-300 font-semibold mt-1 leading-relaxed">Contact Edufills support for exam form filling, documents, photo/signature resize and slot support.</p>
                  <a href="https://wa.me/919752519051" target="_blank" rel="noreferrer" className="inline-flex mt-4 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl font-black text-sm">WhatsApp Support</a>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Logged-in Student's Booked Slots History */}
        {authUser && (
          <section
            id="my-booked-slots-section"
            className="mt-8 bg-white rounded-[2rem] border border-slate-200 shadow-lg p-5 sm:p-7 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-black text-slate-950">My Booked Slots &amp; History ({mySlots.length})</h2>
                <p className="text-xs font-semibold text-slate-500">
                  Track your scheduled slots, fee breakdown, live status, and download payment receipts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/vault')}
                className="text-xs font-black text-emerald-700 hover:underline self-start sm:self-auto"
              >
                All Form History in Vault →
              </button>
            </div>

            {loadingMySlots ? (
              <p className="text-xs font-bold text-slate-400 py-4">Loading your booked slots...</p>
            ) : mySlots.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 py-3">
                No slots booked yet from this account.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mySlots.map((slot) => {
                  const isPaid = String(slot.paymentStatus || '').toLowerCase() === 'paid';
                  const hasAssignedExpert = hasSlotExpertAssigned(slot);
                  const slotSharedCount = Object.values(slot.documents || {}).filter(Boolean).length;
                  const totalPaise =
                    Number(slot.formFeePaise || 0) + Number(slot.fillupChargePaise || 0) ||
                    Number(slot.paymentAmount || 0) * 100;

                  return (
                    <div
                      key={slot.docId || slot.bookingId}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-black text-slate-500">{slot.bookingId}</span>
                          <h3 className="font-black text-sm text-slate-900">
                            {slot.examName}
                            <span className="ml-1.5 text-[10px] font-black px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                              {slot.category || 'General'}
                            </span>
                          </h3>
                        </div>
                        <span
                          className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-lg border ${
                            slot.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : slot.status === 'Cancelled'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {slot.status || 'Pending'}
                        </span>
                      </div>

                      <div className="text-xs font-bold text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>📅 {formatDate(slot.selectedDate)}</span>
                        <span>⏰ {slot.selectedSlot}</span>
                        {totalPaise > 0 && <span>💰 {formatPaiseToInr(totalPaise)}</span>}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span
                          className={`text-[11px] font-black ${
                            isPaid ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isPaid
                            ? 'Payment Verified ✓'
                            : hasAssignedExpert
                              ? `Expert: ${slot.assignedTo || 'Assigned'} • Pay Ready`
                              : 'Waiting for Expert Assignment'}
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSlotDocNotice('');
                              setShowSlotUploader(Object.keys(vaultDocuments).length === 0);
                              setSaveToVaultOpt(Object.keys(vaultDocuments).length === 0);
                              setDocModalTarget({ mode: 'slot', slot });
                            }}
                            className={`inline-flex items-center gap-1 border font-black text-xs px-3 py-1.5 rounded-xl ${
                              slotSharedCount > 0
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
                            }`}
                          >
                            <Upload size={13} />
                            {slotSharedCount > 0 ? `Docs (${slotSharedCount}) ✓` : 'Share Docs'}
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveChatSlot(slot)}
                            className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-black text-xs px-3 py-1.5 rounded-xl"
                          >
                            <MessageSquare size={13} /> Live Chat
                          </button>

                          {isPaid ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const list = await fetchMyPayments().catch(() => []);
                                const found = list.find(
                                  (p) =>
                                    String(p.bookingId) === String(slot.docId) ||
                                    String(p.bookingId) === String(slot.bookingId)
                                );
                                if (found) setReceiptPayment(found);
                                else alert('Receipt recorded in Vault Payments.');
                              }}
                              className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-black text-xs px-3 py-1.5 rounded-xl"
                            >
                              <Receipt size={13} /> Receipt
                            </button>
                          ) : hasAssignedExpert ? (
                            <button
                              type="button"
                              disabled={slotPayingId === (slot.docId || slot.bookingId)}
                              onClick={async () => {
                                const key = slot.docId || slot.bookingId;
                                setSlotPayingId(key);
                                try {
                                  await startBookingPayment({
                                    bookingId: slot.docId || slot.bookingId,
                                    bookingCollection: 'Slot_Bookings',
                                    serviceType: slot.examName || 'Slot Booking',
                                    examId: slot.examId || '',
                                    category: slot.category || 'General',
                                    examLabel: `${slot.examName} Slot Booking`,
                                    studentName: slot.fullName || authUser?.displayName || '',
                                    studentEmail: slot.email || authUser?.email || '',
                                    studentPhone: slot.phone || '',
                                    onSuccess: (payment) => {
                                      setReceiptPayment(payment);
                                      loadMySlots(authUser);
                                    },
                                  });
                                } catch (err) {
                                  alert(err?.message || 'Payment failed.');
                                } finally {
                                  setSlotPayingId('');
                                }
                              }}
                              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-3 py-1.5 rounded-xl disabled:opacity-60"
                            >
                              <CreditCard size={13} /> {slotPayingId === (slot.docId || slot.bookingId) ? 'Opening...' : 'Pay Now'}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 font-black text-[11px] px-2.5 py-1.5 rounded-xl">
                              <Lock size={11} /> Pay After Assigned
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <div className="mt-8 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
          <ShieldCheck size={20} className="text-emerald-600" /> Edufills is committed to transparency, accuracy & student success.
        </div>
      </main>

      {successData && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] max-w-md w-full p-7 shadow-2xl text-center animate-in zoom-in-95">
            <div className="w-20 h-20 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-5 border border-emerald-100">
              <CheckCircle2 size={44} />
            </div>
            <h3 className="text-2xl font-black text-slate-950 mb-2">Slot Request Submitted!</h3>
            <p className="text-sm font-semibold text-slate-500 leading-relaxed mb-6">
              Your booking request has been received. Edufills team will confirm your slot soon.
            </p>

            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 text-left space-y-2.5 mb-5">
              <InfoRow label="Booking ID" value={successData.bookingId} />
              <InfoRow label="Form" value={successData.formType} />
              <InfoRow label="Category" value={successData.category || 'General'} />
              <InfoRow label="Date" value={successData.displayDate} />
              <InfoRow label="Time" value={successData.selectedSlot} />
              <div className="border-t border-slate-200 pt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-slate-600">
                  <span>Exam Form Fee ({successData.category || 'General'})</span>
                  <span className="font-black text-slate-900">{formatPaiseToInr(successData.formFeePaise)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-600">
                  <span>Edufills Fillup Charge</span>
                  <span className="font-black text-slate-900">{formatPaiseToInr(successData.fillupChargePaise)}</span>
                </div>
                <div className="flex justify-between font-black text-sm text-slate-950">
                  <span>Total Payable</span>
                  <span className="text-emerald-700">{formatPaiseToInr(successData.amountPaise)}</span>
                </div>
              </div>
              <InfoRow label="Payment Status" value={successData.paymentStatus || 'Pending'} />
            </div>

            {successData.paymentStatus === 'Paid' ? (
              <div className="mb-4 space-y-2">
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-xs font-black">
                  Payment Verified &amp; Confirmed ✓
                </div>
                {receiptPayment && (
                  <button
                    type="button"
                    onClick={() => setReceiptPayment(receiptPayment)}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2"
                  >
                    <Receipt size={16} /> View / Print Official Receipt
                  </button>
                )}
              </div>
            ) : (
              <div className="mb-4 space-y-2.5">
                {hasSlotExpertAssigned(successData) ? (
                  <>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-left flex items-start gap-2.5">
                      <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-black text-emerald-900">
                          Expert Assigned{cleanSlotAssignee(successData.assignedTo) ? `: ${cleanSlotAssignee(successData.assignedTo)}` : ''} • Payment Unlocked
                        </p>
                        <p className="text-[11px] font-semibold text-emerald-800 mt-0.5">
                          Aapka expert assign ho chuka hai. Ab aap fee payment complete kar sakte hain.
                        </p>
                      </div>
                    </div>
                    {payErr ? (
                      <p className="text-xs font-bold text-red-600 text-center">{payErr}</p>
                    ) : null}
                    <button
                      type="button"
                      disabled={payBusy}
                      onClick={handlePayForSlot}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm"
                    >
                      <CreditCard size={16} />
                      {payBusy ? 'Opening Razorpay...' : `Pay Now (${formatPaiseToInr(successData.amountPaise || feeBreakdown.totalPaise)})`}
                    </button>
                  </>
                ) : (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-left flex items-start gap-2.5">
                    <Lock size={15} className="text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black text-amber-900">Payment Unlocks After Expert Assignment</p>
                      <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                        Jaise hi aapke slot par expert assign hoga, &ldquo;Pay Now&rdquo; button yahin aur niche Booked Slots me open ho jayega.
                      </p>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const bookedSlotRef = {
                      docId: successData.docId,
                      bookingId: successData.bookingId,
                      examName: successData.formType,
                      category: successData.category,
                      fullName: successData.fullName,
                    };
                    setSuccessData(null);
                    setSlotDocNotice('');
                    setShowSlotUploader(Object.keys(vaultDocuments).length === 0);
                    setSaveToVaultOpt(Object.keys(vaultDocuments).length === 0);
                    setDocModalTarget({ mode: 'slot', slot: bookedSlotRef });
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <Upload size={16} /> Share / Upload Documents for Expert
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSuccessData(null)}
                className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSuccessData(null);
                  navigate('/vault');
                }}
                className="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black"
              >
                My History
              </button>
            </div>
          </div>
        </div>
      )}

      <PaymentReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />

      {activeChatSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div>
                <h3 className="font-black text-base text-slate-900">
                  {activeChatSlot.examName || 'Booked Slot'} — Live Progress &amp; Chat
                </h3>
                <p className="text-xs font-bold text-slate-500">
                  Token: {activeChatSlot.tokenNumber || activeChatSlot.bookingId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveChatSlot(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>
            <FormSessionChat
              bookingId={String(activeChatSlot.docId || activeChatSlot.bookingId)}
              bookingCollection="Slot_Bookings"
              firestoreDocId={String(activeChatSlot.docId || activeChatSlot.bookingId)}
              role="student"
              counterpartName={activeChatSlot.assignedTo || 'Assigned Expert'}
              senderName={activeChatSlot.fullName || authUser?.displayName || 'Student'}
            />
          </div>
        </div>
      )}

      {docModalTarget && authUser && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-t-[2rem] sm:rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-950">
                  Share &amp; Upload Documents
                </h3>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  {docModalTarget.mode === 'slot'
                    ? `Slot: ${docModalTarget.slot?.examName || 'Booked Slot'} (${docModalTarget.slot?.bookingId || ''})`
                    : 'Share saved Vault docs or upload fresh documents for your expert.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDocModalTarget(null)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {slotDocNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <CheckCircle size={15} /> {slotDocNotice}
              </div>
            )}

            {Object.values(vaultDocuments || {}).filter(Boolean).length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                      <Lock size={15} className="text-emerald-700" /> Saved in Your Vault
                    </h4>
                    <p className="text-[11px] font-semibold text-slate-600">
                      Vault documents private rehte hain jab tak aap &ldquo;Share with Expert&rdquo; click na karein.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSlotUploader((p) => !p)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 text-xs font-black"
                  >
                    {showSlotUploader ? 'Hide Upload' : 'Upload New Docs'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(vaultDocuments)
                    .filter(([k, v]) => !k.endsWith('Meta') && typeof v === 'string' && v.startsWith('https://'))
                    .map(([k, url]) => (
                      <div key={k} className="bg-white rounded-xl border border-emerald-100 p-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 truncate">{k.replace(/Url$/i, '')}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const signed = await resolveDocumentAccessUrl({ docKey: k, rawValue: url, authInstance: auth });
                              window.open(signed, '_blank', 'noopener,noreferrer');
                            } catch (err) {
                              alert(err?.message || 'Unable to open document right now.');
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg"
                        >
                          <Eye size={12} /> View
                        </button>
                      </div>
                    ))}
                </div>

                <button
                  type="button"
                  disabled={sharingSlotDocs}
                  onClick={async () => {
                    setSharingSlotDocs(true);
                    setSlotDocNotice('');
                    try {
                      if (docModalTarget.mode === 'slot') {
                        const targetId = docModalTarget.slot?.docId || docModalTarget.slot?.bookingId;
                        const token = await authUser.getIdToken();
                        const res = await fetch(
                          `${getApiBaseUrl()}/api/live/student/bookings/${encodeURIComponent(targetId)}/share-documents`,
                          {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({
                              bookingCollection: 'Slot_Bookings',
                              documents: vaultDocuments,
                              saveToVault: false,
                            }),
                          }
                        );
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok || !json?.success) throw new Error(json?.message || 'Failed to share documents.');
                        await loadMySlots(authUser);
                        setSlotDocNotice('Vault documents shared with your assigned Expert & Admin ✓');
                      } else {
                        setDraftSharedDocs(vaultDocuments);
                        setDraftDocsShared(true);
                        setSlotDocNotice('Vault documents selected and ready to share on booking ✓');
                      }
                    } catch (err) {
                      alert(err?.message || 'Could not share Vault documents.');
                    } finally {
                      setSharingSlotDocs(false);
                    }
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  {sharingSlotDocs ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                  {sharingSlotDocs ? 'Sharing...' : 'Share Vault Docs with Expert'}
                </button>
              </div>
            )}

            {showSlotUploader && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <label className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50 border border-indigo-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToVaultOpt}
                    onChange={(e) => setSaveToVaultOpt(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-emerald-600 rounded"
                  />
                  <div>
                    <p className="text-xs font-black text-indigo-950">Save document to Vault</p>
                    <p className="text-[11px] font-semibold text-indigo-700">
                      Tick karne par ye documents aapke Vault me bhi save honge future forms ke liye.
                    </p>
                  </div>
                </label>

                <DocumentUploader
                  saveToTarget={false}
                  studentId={authUser.uid}
                  collectionName="Users"
                  studentName={form.fullName || docModalTarget.slot?.fullName || authUser.displayName || 'Student'}
                  category={form.category || docModalTarget.slot?.category || 'General'}
                  existingDocuments={vaultDocuments}
                  onUploadComplete={async (uploadedMap) => {
                    if (docModalTarget.mode === 'slot') {
                      const targetId = docModalTarget.slot?.docId || docModalTarget.slot?.bookingId;
                      const token = await authUser.getIdToken();
                      const res = await fetch(
                        `${getApiBaseUrl()}/api/live/student/bookings/${encodeURIComponent(targetId)}/share-documents`,
                        {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({
                            bookingCollection: 'Slot_Bookings',
                            documents: uploadedMap,
                            saveToVault: saveToVaultOpt,
                          }),
                        }
                      );
                      const json = await res.json().catch(() => ({}));
                      if (!res.ok || !json?.success) throw new Error(json?.message || 'Share failed.');
                      await loadMySlots(authUser);
                    } else {
                      setDraftSharedDocs((prev) => ({ ...prev, ...uploadedMap }));
                      setDraftDocsShared(true);
                      if (saveToVaultOpt) {
                        await updateDoc(doc(db, 'Users', authUser.uid), {
                          documents: { ...vaultDocuments, ...uploadedMap },
                        }).catch(() => {});
                      }
                    }

                    if (saveToVaultOpt) {
                      const snap = await getDoc(doc(db, 'Users', authUser.uid)).catch(() => null);
                      if (snap?.exists()) setVaultDocuments(snap.data()?.documents || {});
                    }
                    setSlotDocNotice(
                      saveToVaultOpt
                        ? 'Documents shared & saved in Vault ✓'
                        : 'Documents shared for this slot ✓'
                    );
                    setShowSlotUploader(false);
                  }}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setDocModalTarget(null)}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-sm"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <style>{`
        .InputStyle {
          width: 100%;
          background: #ffffff;
          border-width: 2px;
          border-radius: 0.75rem;
          padding: 0.875rem 1rem;
          outline: none;
          font-weight: 700;
          color: #1e293b;
          transition: all 0.2s ease;
        }
        .InputStyle:focus {
          border-color: #10b981;
          box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.10);
        }
      `}</style>
    </div>
  );
}

function FormLabel({ icon, number, label, required }) {
  return (
    <label className="flex items-center gap-3 text-slate-900 font-black text-sm md:text-base pt-1 md:pt-3">
      <span className="text-emerald-700 shrink-0">{icon}</span>
      <span>
        {number}. {label} {required && <span className="text-red-500">*</span>}
      </span>
    </label>
  );
}

function ErrorText({ text }) {
  if (!text) return null;
  return <p className="mt-2 text-xs font-black text-red-500">{text}</p>;
}

function BenefitItem({ icon, title, desc }) {
  return (
    <div className="flex items-start gap-4">
      <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
        {icon}
      </div>
      <div>
        <h4 className="font-black text-slate-900 mb-1">{title}</h4>
        <p className="text-sm font-semibold text-slate-500 leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

function StatItem({ icon, value, label }) {
  return (
    <div className="px-2">
      <div className="text-emerald-700 flex justify-center mb-2">{icon}</div>
      <div className="text-emerald-700 font-black text-lg">{value}</div>
      <div className="text-[11px] font-bold text-slate-500 mt-1">{label}</div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="font-black text-slate-500">{label}</span>
      <span className="font-black text-slate-900 text-right">{value}</span>
    </div>
  );
}

function MessageIcon() {
  return <Sparkles size={22} />;
}
