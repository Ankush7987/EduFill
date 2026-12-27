import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  getDoc,
  serverTimestamp,
  query,
  where,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { auth, db } from '../firebase';
import { resolveDocumentAccessUrl } from '../utils/vaultDocuments';
import { validateRealEmailLocal, verifyRealEmailBeforeSignup } from '../utils/emailValidation';
import {
  normalizeIndianMobileInput,
  validateIndianMobileLocal,
  verifyAvailablePhoneBeforeSignup,
  claimPhoneForCurrentUser,
} from '../utils/phoneValidation';
import {
  Loader2,
  CheckCircle,
  Search,
  XCircle,
  Zap,
  ShieldCheck,
  Clock,
  ArrowLeft,
  LogOut,
  LogIn,
  History,
  Upload,
  X,
  FileText,
  UserRound,
  Phone,
  GraduationCap,
  Lock,
  Check,
  ArrowRight,
  BadgeCheck,
  Headphones,
  CloudUpload,
  Sparkles,
  Eye,
  EyeOff,
  Home,
  Mail,
  Smartphone,
  CreditCard,
  Receipt,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import SEO from '../components/SEO';
import DocumentUploader from '../components/DocumentUploader';
import PaymentReceiptModal from '../components/PaymentReceiptModal';
import LiveExamPicker from '../components/LiveExamPicker';
import FormSessionChat from '../components/FormSessionChat';
import {
  DEFAULT_FEE_CATEGORIES,
  IS_RAZORPAY_TEST_KEY,
  TEST_MODE_PAYMENT_HINT,
  fetchMyPayments,
  fetchPublicExamPricing,
  filterExamsByControls,
  formatPaiseToInr,
  isExamEnabledByControls,
  resolveClientFeeBreakdown,
  startBookingPayment,
} from '../utils/razorpayCheckout';
import { liveApiFetch } from '../services/liveApi';
import {
  toBackendRequestId,
  getBackendStatus,
  isSearchingStatus,
  isAcceptedStatus,
  isCompletedStatus,
  toPastFormDate,
} from '../utils/liveRequestUtils';

const FALLBACK_SERVICES = [
  { examId: '', title: 'NEET UG' },
  { examId: '', title: 'JEE Main' },
  { examId: '', title: 'CUET UG' },
  { examId: '', title: 'College Form' },
];

const TRUST_POINTS = [
  {
    icon: <Clock size={22} />,
    title: 'Zero Wait Time',
    desc: 'Available expert se quick connection.',
  },
  {
    icon: <ShieldCheck size={22} />,
    title: 'Privacy First',
    desc: 'Vault docs aur clear receipt.',
  },
  {
    icon: <FileText size={22} />,
    title: 'Form Tracking',
    desc: 'Past forms aur status ek jagah.',
  },
];

const DOCUMENT_ITEMS = [
  { key: 'profilePicUrl', label: 'Passport Photo', icon: '🖼️' },
  { key: 'signatureUrl', label: 'Signature', icon: '✍️' },
  { key: 'aadhaarUrl', label: 'Aadhaar Card', icon: '🪪' },
  { key: 'tenthUrl', label: '10th Marksheet', icon: '📄' },
  { key: 'twelfthUrl', label: '12th Marksheet', icon: '📄' },
  { key: 'domicileUrl', label: 'Domicile / Niwas', icon: '🏠' },
  { key: 'casteUrl', label: 'Caste Certificate', icon: '📜' },
  { key: 'thumbUrl', label: 'Thumb Impression', icon: '👍' },
  { key: 'otherUrl', label: 'Other Document', icon: '📎' },
];

const normalizeDocuments = (docs = {}) => {
  if (!docs || typeof docs !== 'object') return {};

  const normalized = { ...docs };

  // Support common alternate keys so old uploads also show correctly.
  const aliases = {
    photoUrl: 'profilePicUrl',
    passportPhotoUrl: 'profilePicUrl',
    profilePhotoUrl: 'profilePicUrl',
    signUrl: 'signatureUrl',
    signature: 'signatureUrl',
    aadhaar: 'aadhaarUrl',
    aadharUrl: 'aadhaarUrl',
    class10Url: 'tenthUrl',
    tenthMarksheetUrl: 'tenthUrl',
    class12Url: 'twelfthUrl',
    twelfthMarksheetUrl: 'twelfthUrl',
    domicile: 'domicileUrl',
    niwasUrl: 'domicileUrl',
    caste: 'casteUrl',
    thumb: 'thumbUrl',
  };

  Object.entries(aliases).forEach(([oldKey, newKey]) => {
    if (!normalized[newKey] && normalized[oldKey]) normalized[newKey] = normalized[oldKey];
  });

  return normalized;
};

const getUploadedDocuments = (docs = {}) => {
  const normalized = normalizeDocuments(docs);
  return DOCUMENT_ITEMS
    .map((item) => ({ ...item, url: normalized[item.key] }))
    .filter((item) => Boolean(item.url));
};

const getStatusText = (data) =>
  String(
    data?.status ||
      data?.formStatus ||
      data?.applicationStatus ||
      data?.currentStatus ||
      ''
  )
    .trim()
    .toLowerCase();

const isCompletedLikeStatus = (data) => {
  const status = getStatusText(data);
  return (
    status === 'completed' ||
    status === 'success' ||
    status === 'done' ||
    status === 'form completed' ||
    status.includes('complete') ||
    status.includes('success') ||
    data?.completed === true ||
    data?.isCompleted === true ||
    Boolean(data?.completedAt)
  );
};

const isEmailPasswordUnverified = (currentUser) =>
  Boolean(
    currentUser &&
      currentUser.emailVerified === false &&
      currentUser.providerData?.some((provider) => provider.providerId === 'password')
  );

export default function LiveConnect() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedExam = searchParams.get('exam') || '';
  const preselectedExamId = searchParams.get('examId') || '';
  const preselectedCategory = searchParams.get('category') || 'General';
  const googleProvider = new GoogleAuthProvider();

  // ==========================================
  // 🔐 AUTH & PROFILE STATES
  // ==========================================
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isProfileComplete, setIsProfileComplete] = useState(true);
  const [userData, setUserData] = useState({});
  const [currentScreen, setCurrentScreen] = useState('login');

  const [loginEmail, setLoginEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetCooldown, setResetCooldown] = useState(0);
  const authFlowRef = useRef('idle');

  useEffect(() => {
    if (resetCooldown <= 0) return undefined;
    const timer = setInterval(() => setResetCooldown((prev) => Math.max(prev - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [resetCooldown]);

  // ==========================================
  // 🚀 LIVE CONNECT & MODAL STATES
  // ==========================================
  const [form, setForm] = useState({
    name: '',
    exam: preselectedExam || '',
    examId: preselectedExamId || '',
    category: preselectedCategory || 'General',
    mobile: '',
  });
  const [step, setStep] = useState('form'); // 'form', 'searching', 'matched', 'busy_timeout', 'success'
  const [requestId, setRequestId] = useState(null);
  const [activeRequest, setActiveRequest] = useState(null);
  const [agentDetails, setAgentDetails] = useState(null);
  const [pastForms, setPastForms] = useState([]);
  const [pricingCatalog, setPricingCatalog] = useState({
    categories: DEFAULT_FEE_CATEGORIES,
    defaultFillupChargePaise: 5000,
    exams: [],
  });
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
  const [pastSlots, setPastSlots] = useState([]);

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
              setForm((prev) => ({ ...prev, exam: matched.title, examId: matched.examId }));
            }
          } else if (catalog.exams.length > 0 && !preselectedExam) {
            setForm((prev) => {
              const exists = catalog.exams.some((e) => e.title.toLowerCase() === String(prev.exam || '').toLowerCase());
              if (exists) return prev;
              return { ...prev, exam: catalog.exams[0].title, examId: catalog.exams[0].examId };
            });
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

  const examOptionsList = useMemo(() => {
    const rawList = pricingCatalogLoaded ? pricingCatalog.exams || [] : FALLBACK_SERVICES;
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

  useEffect(() => {
    if (!examControls) return;
    if (form.exam && !isExamEnabledByControls({ examId: form.examId, title: form.exam }, examControls)) {
      const nextFirst = examOptionsList[0];
      setForm((prev) => ({
        ...prev,
        exam: nextFirst ? nextFirst.title : '',
        examId: nextFirst ? nextFirst.examId : '',
      }));
    }
  }, [examControls, form.exam, form.examId, examOptionsList]);

  const feeBreakdown = useMemo(
    () =>
      resolveClientFeeBreakdown(pricingCatalog, {
        examId: form.examId,
        examTitle: form.exam,
        category: form.category,
      }),
    [pricingCatalog, form.examId, form.exam, form.category]
  );

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [vaultDocuments, setVaultDocuments] = useState({});
  const [sharedDocsMap, setSharedDocsMap] = useState({});
  const [docsSharedWithAgent, setDocsSharedWithAgent] = useState(false);

  const reqIdRef = useRef(null);
  const stepRef = useRef('form');
  const submittingRequestRef = useRef(false);
  const justSubmittedAtRef = useRef(0);

  useEffect(() => {
    reqIdRef.current = requestId;
  }, [requestId]);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  // ==========================================
  // 🧠 1. CORE AUTHENTICATION EFFECT
  // ==========================================
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        await currentUser.reload().catch(() => {});

        if (isEmailPasswordUnverified(currentUser)) {
          setVerificationEmail(currentUser.email || '');
          if (authFlowRef.current === 'signup' || authFlowRef.current === 'login') {
            setUser(null);
            setAuthChecking(false);
            return;
          }
          await signOut(auth).catch(() => {});
          setUser(null);
          setUserData({});
          setVaultDocuments({});
          setCurrentScreen('verify_email');
          setAuthChecking(false);
          return;
        }

        const userDocRef = doc(db, 'Users', currentUser.uid);
        let userDocSnap = await getDoc(userDocRef).catch(() => null);
        if (!userDocSnap?.exists()) {
          const lowerSnap = await getDoc(doc(db, 'users', currentUser.uid)).catch(() => null);
          if (lowerSnap?.exists()) {
            userDocSnap = lowerSnap;
          }
        }

        if (!userDocSnap?.exists()) {
          setIsProfileComplete(false);
          setFullName(currentUser.displayName || '');
          setEmail(currentUser.email || '');
          setCurrentScreen('complete_profile');
        } else {
          await currentUser.getIdToken(true).catch(() => {});
          setIsProfileComplete(true);
          const data = userDocSnap.data() || {};
          const docs = normalizeDocuments(data.documents || {});
          setUserData({ ...data, documents: docs });
          setVaultDocuments(docs);
          setForm((prev) => ({
            ...prev,
            name: data.fullName || currentUser.displayName || '',
            mobile: data.phone || '',
          }));
        }
      } else {
        setUserData({});
        setVaultDocuments({});
      }
      setUser(currentUser);
      setAuthChecking(false);
    });

    return unsubscribe;
  }, []);

  // Keep vault documents live so Upload modal can show already uploaded docs
  // immediately after upload/replace without page refresh.
  useEffect(() => {
    if (!user?.uid || !isProfileComplete) return undefined;

    const userDocRef = doc(db, 'Users', user.uid);
    const unsub = onSnapshot(userDocRef, (docSnap) => {
      if (!docSnap.exists()) return;

      const data = docSnap.data() || {};
      const docs = normalizeDocuments(data.documents || {});

      setUserData((prev) => ({ ...prev, ...data, documents: docs }));
      setVaultDocuments(docs);
    });

    return () => unsub();
  }, [user?.uid, isProfileComplete]);

  // ==========================================
  // 🧠 2. LIVE CONNECT DATA EFFECT (BACKEND + SOCKET)
  // ==========================================
  const applyBackendRequestState = (request, { keepSuccess = true } = {}) => {
    setActiveRequest(request || null);
    if (!request) {
      if (keepSuccess && stepRef.current === 'success') {
        setStep('success');
      } else {
        setRequestId(null);
        reqIdRef.current = null;
        setAgentDetails(null);
        setStep('form');
      }
      return;
    }

    const id = toBackendRequestId(request);
    const status = getBackendStatus(request);

    if (id) {
      setRequestId(id);
      reqIdRef.current = id;
    }

    setForm((prev) => ({
      ...prev,
      name: request.name || prev.name || userData.fullName || '',
      exam: request.exam || prev.exam || 'NEET UG',
      examId: request.examId || prev.examId || '',
      category: request.category || prev.category || 'General',
      mobile: request.mobile || prev.mobile || userData.phone || '',
    }));

    if (status === 'BusyTimeout' || status === 'busytimeout') {
      setAgentDetails(null);
      setStep('busy_timeout');
      return;
    }

    if (isCompletedStatus(status) || isCompletedLikeStatus(request)) {
      setStep('success');
      setAgentDetails(null);
      return;
    }

    if (isAcceptedStatus(status)) {
      setAgentDetails({
        name: request.acceptedAgentName || request.agentName || request.offerAgentName || 'Edufills Expert',
        phone: request.agentPhone || '',
      });
      setStep('matched');
      return;
    }

    if (isSearchingStatus(status)) {
      setAgentDetails(null);
      setStep('searching');
      return;
    }

    if (status === 'Cancelled' || status === 'CANCELLED' || status === 'Failed' || status === 'FAILED') {
      setRequestId(null);
      reqIdRef.current = null;
      setAgentDetails(null);
      setStep('form');
    }
  };

  const loadBackendRequests = async ({ silent = false } = {}) => {
    if (!user || !isProfileComplete || isEmailPasswordUnverified(user)) return;
    if (submittingRequestRef.current) return;

    try {
      const [data, slotsData] = await Promise.all([
        liveApiFetch('/api/live/student/requests'),
        liveApiFetch('/api/live/slots/my').catch(() => ({ bookings: [] })),
      ]);
      if (submittingRequestRef.current) return;

      const requests = Array.isArray(data?.requests) ? data.requests : [];
      const slotsList = Array.isArray(slotsData?.bookings) ? slotsData.bookings : [];
      setPastSlots(slotsList);

      const historyData = requests.filter((request) => {
        const status = getBackendStatus(request);
        return (
          isCompletedStatus(status) ||
          ['Cancelled', 'CANCELLED', 'Failed', 'FAILED', 'BusyTimeout'].includes(status)
        );
      });

      setPastForms(historyData.sort((a, b) => {
        const aDate = toPastFormDate(a.completedAt || a.updatedAt || a.createdAt || a.timestamp);
        const bDate = toPastFormDate(b.completedAt || b.updatedAt || b.createdAt || b.timestamp);
        return (bDate?.getTime?.() || 0) - (aDate?.getTime?.() || 0);
      }));

      const currentById = reqIdRef.current
        ? requests.find((r) => toBackendRequestId(r) === String(reqIdRef.current))
        : null;

      const active =
        requests.find((request) => {
          const status = getBackendStatus(request);
          return isSearchingStatus(status) || isAcceptedStatus(status);
        }) ||
        (currentById &&
        (isCompletedStatus(getBackendStatus(currentById)) ||
          isCompletedLikeStatus(currentById) ||
          getBackendStatus(currentById) === 'BusyTimeout' ||
          getBackendStatus(currentById) === 'Cancelled')
          ? currentById
          : null);

      if (!active && stepRef.current === 'searching' && Date.now() - justSubmittedAtRef.current < 6000) {
        return;
      }

      applyBackendRequestState(active, { keepSuccess: true });
    } catch (error) {
      if (!silent) console.error('Unable to load live requests:', error);
    }
  };

  useEffect(() => {
    if (!user || !isProfileComplete || isEmailPasswordUnverified(user)) return undefined;

    loadBackendRequests({ silent: true });

    const intervalMs = step === 'searching' || step === 'matched' ? 1500 : 12000;
    const poller = window.setInterval(() => loadBackendRequests({ silent: true }), intervalMs);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadBackendRequests({ silent: true });
      }
    };
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(poller);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user?.uid, isProfileComplete, step]);

  // Rare case recovery:
  // Sometimes the agent/admin completes the student record in Other_Students,
  // but Live_Form_Requests remains stuck on Accepted due to network/socket delay.
  // This listener safely syncs that completed state back to the live request
  // and releases the student from the expert screen.
  useEffect(() => {
    if (!user || !isProfileComplete || !requestId || /^[0-9a-fA-F]{24}$/.test(String(requestId))) return undefined;

    const q = query(collection(db, 'Other_Students'), where('liveRequestId', '==', requestId));

    const unsub = onSnapshot(q, async (snap) => {
      let completedStudent = null;

      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (isCompletedLikeStatus(data)) {
          completedStudent = { id: docSnap.id, ...data };
        }
      });

      if (!completedStudent) return;

      setStep('success');

      try {
        await updateDoc(doc(db, 'Live_Form_Requests', requestId), {
          status: 'Completed',
          completedAt: completedStudent.completedAt || serverTimestamp(),
          applicationNumber: completedStudent.applicationNumber || 'N/A',
          completedBy: completedStudent.assignedTo || completedStudent.agentName || null,
        });
      } catch (error) {
        console.error('Live request completion sync failed:', error);
      }
    });

    return () => unsub();
  }, [user, isProfileComplete, requestId]);

  // ==========================================
  // 📝 3. AUTH HANDLERS
  // ==========================================
  const handleGoogleAuth = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      alert(`Google Sign-In Failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginEmail || !password) return alert('Enter Email and Password!');
    const normalizedEmail = loginEmail.trim().toLowerCase();
    const emailCheck = validateRealEmailLocal(normalizedEmail);
    if (!emailCheck.valid) return alert(emailCheck.message);

    setLoading(true);
    authFlowRef.current = 'login';
    try {
      const userCred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      await userCred.user.reload();

      if (isEmailPasswordUnverified(userCred.user)) {
        await sendEmailVerification(userCred.user, {
          url: `${window.location.origin}/live-connect`,
          handleCodeInApp: false,
        }).catch(() => {});
        await signOut(auth);
        setUser(null);
        setVerificationEmail(normalizedEmail);
        setCurrentScreen('verify_email');
        alert('Please verify your email first. Verification link has been sent to your inbox/spam.');
      }
    } catch (error) {
      alert('Login Error: Invalid credentials.');
    } finally {
      authFlowRef.current = 'idle';
      setLoading(false);
    }
  };

  const handleEmailSignup = async (e) => {
    e.preventDefault();
    const phoneCheck = validateIndianMobileLocal(phone);
    if (!fullName || !email || !phone || !qualification || !password) return alert('Fill all fields!');
    if (!phoneCheck.valid) return alert(phoneCheck.message);

    setLoading(true);
    authFlowRef.current = 'signup';
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const emailCheck = await verifyRealEmailBeforeSignup(normalizedEmail);
      if (!emailCheck.valid) {
        alert(emailCheck.message);
        return;
      }

      const phoneAvail = await verifyAvailablePhoneBeforeSignup(phoneCheck.normalizedPhone);
      if (!phoneAvail.valid) {
        alert(phoneAvail.message);
        return;
      }

      const userCred = await createUserWithEmailAndPassword(auth, emailCheck.normalizedEmail, password);
      const claim = await claimPhoneForCurrentUser(phoneAvail.normalizedPhone, userCred.user);
      if (!claim.valid) {
        await userCred.user.delete().catch(() => {});
        alert(claim.message);
        return;
      }

      await updateProfile(userCred.user, { displayName: fullName });
      await setDoc(doc(db, 'Users', userCred.user.uid), {
        uid: userCred.user.uid,
        fullName,
        email: normalizedEmail,
        phone: claim.normalizedPhone,
        qualification,
        signupMethod: 'email',
        role: 'student',
        documents: {},
        emailVerified: false,
        createdAt: serverTimestamp(),
      });
      await sendEmailVerification(userCred.user, {
        url: `${window.location.origin}/live-connect`,
        handleCodeInApp: false,
      });
      await signOut(auth);
      setUser(null);
      setVerificationEmail(normalizedEmail);
      setIsProfileComplete(true);
      setCurrentScreen('verify_email');
      alert('Account created! Please verify your email link before logging in.');
    } catch (error) {
      alert(error.message.replace('Firebase: ', ''));
    } finally {
      authFlowRef.current = 'idle';
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    const targetEmail = (resetEmail || loginEmail).trim().toLowerCase();
    if (!targetEmail) return alert('Please enter your email address.');
    if (resetCooldown > 0) return;

    setLoading(true);
    setResetMessage('');
    try {
      auth.languageCode = 'en';
      await sendPasswordResetEmail(auth, targetEmail, {
        url: `${window.location.origin}/live-connect`,
        handleCodeInApp: false,
      });
      setResetCooldown(45);
      setResetMessage(`If an account exists for ${targetEmail}, a password reset link has been sent. Please check Inbox & Spam.`);
    } catch (error) {
      if (error?.code === 'auth/user-not-found') {
        setResetCooldown(45);
        setResetMessage(`If an account exists for ${targetEmail}, a password reset link has been sent. Please check Inbox & Spam.`);
      } else {
        alert(error?.message?.replace('Firebase: ', '') || 'Could not send reset email.');
      }
    } finally {
      setLoading(false);
    }
  };

  const submitGoogleExtraDetails = async (e) => {
    e.preventDefault();
    const phoneCheck = validateIndianMobileLocal(phone);
    if (!phone || !qualification) return alert('Please fill all details!');
    if (!phoneCheck.valid) return alert(phoneCheck.message);
    if (!auth.currentUser) return alert('Session expired. Please login again.');

    setLoading(true);
    try {
      const claim = await claimPhoneForCurrentUser(phoneCheck.normalizedPhone, auth.currentUser);
      if (!claim.valid) {
        alert(claim.message);
        return;
      }

      const newProfile = {
        uid: auth.currentUser.uid,
        fullName: auth.currentUser.displayName || fullName || 'Student',
        email: auth.currentUser.email || '',
        phone: claim.normalizedPhone,
        qualification,
        signupMethod: 'google',
        role: 'student',
        documents: {},
        isProfileComplete: true,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'Users', auth.currentUser.uid), newProfile, { merge: true });
      setUserData(newProfile);
      setIsProfileComplete(true);
      setForm((prev) => ({ ...prev, name: newProfile.fullName, mobile: claim.normalizedPhone }));
      setCurrentScreen('login');
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const checkEmailVerified = async () => {
    if (!auth.currentUser) {
      if (verificationEmail) setLoginEmail(verificationEmail);
      setCurrentScreen('login');
      alert('Email verify karne ke baad apna Email & Password daal kar Login karein.');
      return;
    }

    setLoading(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        await auth.currentUser.getIdToken(true).catch(() => {});
        setUser(auth.currentUser);
      } else {
        alert('Not verified yet. Check your inbox or spam folder.');
      }
    } catch (error) {
      alert('Unable to check verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentScreen('login');
  };

  // ==========================================
  // ⚡ 4. LIVE CONNECT HANDLERS
  // ==========================================
  const handleRequest = async (e) => {
    e.preventDefault();

    if (!form.name || !form.mobile || !form.exam) {
      alert('Please fill all details.');
      return;
    }

    if (form.mobile.length !== 10) {
      alert('Please enter valid 10-digit WhatsApp number.');
      return;
    }

    if (!user || isEmailPasswordUnverified(user)) {
      alert('Please verify your email before using Live Expert.');
      return;
    }

    submittingRequestRef.current = true;
    justSubmittedAtRef.current = Date.now();
    setStep('searching');

    try {
      const hasExplicitShare = Boolean(docsSharedWithAgent && Object.keys(sharedDocsMap || {}).length > 0);
      const data = await liveApiFetch('/api/live/student/request', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          mobile: form.mobile,
          exam: form.exam,
          examId: form.examId || feeBreakdown.examId || '',
          category: form.category || 'General',
          userId: user.uid,
          userEmail: user.email,
          userPhone: userData.phone || form.mobile,
          shareWithAgent: hasExplicitShare,
          documents: hasExplicitShare ? sharedDocsMap : {},
          vaultDocuments: hasExplicitShare ? sharedDocsMap : {},
        }),
      });

      const request = data.request || {};
      const id = toBackendRequestId(request);
      if (id) {
        setRequestId(id);
        reqIdRef.current = id;
      }

      applyBackendRequestState(request, { keepSuccess: false });
    } catch (error) {
      console.error(error);
      setStep('form');
      alert(error.message || 'Network error! Please try again.');
    } finally {
      submittingRequestRef.current = false;
      loadBackendRequests({ silent: true });
    }
  };

  const cancelRequest = async () => {
    if (!requestId) return;

    try {
      await liveApiFetch(`/api/live/student/request/${requestId}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ userId: user.uid, userEmail: user.email }),
      });
      setRequestId(null);
      reqIdRef.current = null;
      setAgentDetails(null);
      setStep('form');
      await loadBackendRequests({ silent: true });
    } catch (error) {
      console.error(error);
      alert(error.message || 'Unable to cancel request.');
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-600 w-12 h-12" />
      </div>
    );
  }

  const studentFirstName =
    userData.fullName?.split(' ')[0] ||
    user?.displayName?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'Student';

  const canAccessLiveConnect = Boolean(user && isProfileComplete && !isEmailPasswordUnverified(user));

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col font-sans relative overflow-x-clip selection:bg-emerald-200/70 pb-12 lg:pb-0">
      <SEO
        title="Live Form Expert | Privacy-First Online Form Filling | Edufills"
        description="Connect instantly with Edufills verified live form experts for NEET, JEE, CUET & college admission form filling with private in-app chat, AES-256-GCM OTP protection, and document support."
        keywords="live form expert, online form filling expert, NEET form filling help, JEE form expert, privacy-first form filling, Edufills, Edufill"
        url="/live-connect"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Live Form Expert', url: '/live-connect' },
        ]}
        schema={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: 'Edufills Live Form Expert',
          serviceType: 'Privacy-First Live Online Form Filling Assistance',
          areaServed: 'India',
          provider: { '@type': 'Organization', name: 'Edufills', url: 'https://edufills.com' },
        }}
      />

      {/* Upload Modal */}
      {isUploadModalOpen && user && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-t-[2rem] sm:rounded-[1.75rem] p-4 sm:p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto relative shadow-2xl animate-in zoom-in-95 border border-white">
            <button
              onClick={() => setIsUploadModalOpen(false)}
              className="absolute top-4 right-4 bg-gray-100 hover:bg-gray-200 p-2 rounded-full text-gray-600 transition-colors"
              aria-label="Close upload modal"
            >
              <X size={20} />
            </button>

            <div className="mb-4 border-b border-gray-100 pb-4 pr-10">
              <h3 className="text-xl font-black text-gray-900">Share &amp; Upload Documents</h3>
              <p className="text-sm text-gray-500 font-medium">
                Share saved Vault docs with one click, or upload new documents (Vault documents stay private until you click Share).
              </p>
            </div>

            <VaultDocumentUploadPanel
              user={user}
              form={form}
              userData={userData}
              requestId={requestId}
              activeRequest={activeRequest}
              vaultDocuments={vaultDocuments}
              setVaultDocuments={setVaultDocuments}
              setUserData={setUserData}
              sharedDocsMap={sharedDocsMap}
              setSharedDocsMap={setSharedDocsMap}
              docsSharedWithAgent={docsSharedWithAgent}
              setDocsSharedWithAgent={setDocsSharedWithAgent}
              onRefreshRequests={() => loadBackendRequests({ silent: true })}
              onClose={() => setIsUploadModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-gray-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3.5 flex justify-between items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src="/edufill-brand-logo.svg?v=2"
              alt="Edufills Logo"
              className="h-8 sm:h-9 w-auto object-contain group-hover:scale-105 transition-transform"
            />
            <span className="text-lg sm:text-2xl font-black tracking-tight text-gray-900">
              Edu<span className="text-emerald-600">Fill</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {canAccessLiveConnect ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/vault')}
                  className="hidden sm:flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 hover:bg-emerald-100"
                >
                  <UserRound size={16} />
                  Hi, {studentFirstName}
                </button>
                <button
                  onClick={handleLogout}
                  className="text-gray-500 hover:text-red-500 flex items-center gap-1.5 text-xs sm:text-sm font-bold transition-colors"
                >
                  <LogOut size={16} /> Logout
                </button>
              </>
            ) : (
              <button
                onClick={() => navigate(-1)}
                className="text-gray-500 hover:text-emerald-600 flex items-center gap-2 text-sm font-bold transition-colors"
              >
                <ArrowLeft size={16} /> Back
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Background Shapes */}
      <div className="pointer-events-none hidden sm:block absolute -top-40 -left-20 h-96 w-96 rounded-full bg-emerald-100 blur-3xl" />
      <div className="pointer-events-none hidden sm:block absolute top-20 right-0 h-80 w-80 rounded-full bg-blue-100/80 blur-3xl" />
      <div className="pointer-events-none hidden sm:block absolute bottom-0 left-1/2 h-96 w-96 rounded-full bg-cyan-100/60 blur-3xl" />

      <main className="relative z-10 flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-[1fr_480px] gap-4 sm:gap-8 lg:gap-12 items-start lg:items-center">
        {/* Left Side */}
        <section className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-xs font-black uppercase tracking-widest text-emerald-700 shadow-sm mb-3 sm:mb-5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Privacy-first live form service
          </div>

          <h1 className="text-[1.85rem] min-[380px]:text-[2.2rem] sm:text-5xl lg:text-[4.25rem] font-black text-gray-950 leading-[1.06] tracking-tight mb-3 sm:mb-5">
            Hire an Edufills <br />
            <span className="text-emerald-600">Live Expert</span> for your form.
          </h1>

          <p className="text-xs min-[380px]:text-sm sm:text-lg text-gray-600 font-semibold leading-relaxed max-w-2xl mx-auto lg:mx-0 mb-4 sm:mb-7">
            Expert aapka form aapke Document Vault ke saath bina line me lage error-free fill karega.
            Live status aur confirmation aapko yahin aur Vault me milenge. <span className="inline-block font-black text-emerald-700">(&#8377;50 Service Fee + Official Exam Fee)</span>
          </p>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-3xl mx-auto lg:mx-0 mb-2 sm:mb-7">
            {TRUST_POINTS.map((item) => (
              <div key={item.title} className="rounded-xl sm:rounded-2xl border border-gray-100 bg-white p-2.5 sm:p-4 shadow-sm text-center sm:text-left">
                <div className="mb-1.5 sm:mb-3 mx-auto sm:mx-0 flex h-8 w-8 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600">
                  {item.icon}
                </div>
                <h3 className="text-[11px] sm:text-sm font-black text-gray-950 leading-tight">{item.title}</h3>
                <p className="hidden sm:block mt-1 text-xs font-semibold leading-relaxed text-gray-500">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="hidden sm:block rounded-[1.25rem] sm:rounded-[1.5rem] border border-emerald-100 bg-white/80 p-3 sm:p-5 shadow-sm max-w-2xl mx-auto lg:mx-0">
            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2 sm:gap-3 text-left">
              <MiniInfo icon={<Lock size={17} />} title="No Number Sharing" text="Private communication" />
              <MiniInfo icon={<CloudUpload size={17} />} title="Vault Upload" text="Docs reuse anytime" />
              <MiniInfo icon={<Headphones size={17} />} title="Expert Support" text="Live assistance" />
            </div>
          </div>
        </section>

        {/* Right Side Card */}
        <section className="w-full">
          {!canAccessLiveConnect ? (
            <AuthCard
              user={user}
              currentScreen={currentScreen}
              setCurrentScreen={setCurrentScreen}
              loading={loading}
              handleGoogleAuth={handleGoogleAuth}
              handleLogin={handleLogin}
              handleEmailSignup={handleEmailSignup}
              submitGoogleExtraDetails={submitGoogleExtraDetails}
              checkEmailVerified={checkEmailVerified}
              handleLogout={handleLogout}
              loginEmail={loginEmail}
              setLoginEmail={setLoginEmail}
              password={password}
              setPassword={setPassword}
              fullName={fullName}
              setFullName={setFullName}
              email={email}
              setEmail={setEmail}
              phone={phone}
              setPhone={setPhone}
              qualification={qualification}
              setQualification={setQualification}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              verificationEmail={verificationEmail}
              resetEmail={resetEmail}
              setResetEmail={setResetEmail}
              resetMessage={resetMessage}
              setResetMessage={setResetMessage}
              resetCooldown={resetCooldown}
              handlePasswordReset={handlePasswordReset}
            />
          ) : (
            <div className="bg-white rounded-[1.5rem] sm:rounded-[2rem] shadow-xl sm:shadow-2xl border border-gray-100 overflow-hidden relative">
              <div className="bg-gradient-to-br from-white to-emerald-50/40 p-4 sm:p-6 md:p-7 min-h-[auto] sm:min-h-[420px]">
                {step === 'form' && (
                  <RequestForm
                    form={form}
                    setForm={setForm}
                    examOptions={examOptionsList}
                    categories={pricingCatalog.categories}
                    feeBreakdown={feeBreakdown}
                    handleRequest={handleRequest}
                    setIsUploadModalOpen={setIsUploadModalOpen}
                    pastForms={pastForms}
                    pastSlots={pastSlots}
                    onSelectHistoryItem={setSelectedHistoryItem}
                    navigate={navigate}
                    vaultDocuments={vaultDocuments}
                    sharedDocsCount={
                      getUploadedDocuments(
                        docsSharedWithAgent
                          ? sharedDocsMap
                          : activeRequest?.sharedWithAgent
                            ? activeRequest?.documents
                            : {}
                      ).length
                    }
                    hasVaultDocs={getUploadedDocuments(vaultDocuments).length > 0}
                  />
                )}

                {step === 'searching' && (
                  <SearchingState
                    cancelRequest={cancelRequest}
                    requestId={requestId}
                    activeRequest={activeRequest}
                    form={form}
                    feeBreakdown={feeBreakdown}
                    setIsUploadModalOpen={setIsUploadModalOpen}
                    sharedDocsCount={getUploadedDocuments(activeRequest?.documents || (docsSharedWithAgent ? sharedDocsMap : {})).length}
                  />
                )}

                {step === 'busy_timeout' && (
                  <BusyTimeoutState
                    form={form}
                    onBookSlot={() =>
                      navigate(
                        `/book-slot?exam=${encodeURIComponent(form.exam || '')}&examId=${encodeURIComponent(
                          form.examId || ''
                        )}&category=${encodeURIComponent(form.category || 'General')}`
                      )
                    }
                    onRetry={() => {
                      setRequestId(null);
                      reqIdRef.current = null;
                      setActiveRequest(null);
                      setStep('form');
                    }}
                  />
                )}

                {step === 'matched' && agentDetails && (
                  <MatchedState
                    agentDetails={agentDetails}
                    setIsUploadModalOpen={setIsUploadModalOpen}
                    navigate={navigate}
                    requestId={requestId}
                    activeRequest={activeRequest}
                    feeBreakdown={feeBreakdown}
                    user={user}
                    form={form}
                    vaultDocuments={vaultDocuments}
                    sharedDocsCount={
                      getUploadedDocuments(
                        activeRequest?.sharedWithAgent
                          ? activeRequest?.documents
                          : docsSharedWithAgent
                            ? sharedDocsMap
                            : {}
                      ).length
                    }
                    onPaymentSuccess={(payment) => {
                      setReceiptPayment(payment);
                      loadBackendRequests({ silent: true });
                    }}
                    onOpenReceipt={async () => {
                      const list = await fetchMyPayments().catch(() => []);
                      const match = list.find((p) => String(p.bookingId) === String(requestId) && p.status === 'paid');
                      if (match) setReceiptPayment(match);
                    }}
                  />
                )}

                {step === 'success' && (
                  <SuccessState
                    setStep={setStep}
                    setRequestId={(val) => {
                      reqIdRef.current = val || null;
                      setRequestId(val);
                    }}
                    setActiveRequest={setActiveRequest}
                    navigate={navigate}
                    requestId={requestId}
                    activeRequest={activeRequest}
                    feeBreakdown={feeBreakdown}
                    user={user}
                    form={form}
                    onPaymentSuccess={(payment) => {
                      setReceiptPayment(payment);
                      loadBackendRequests({ silent: true });
                    }}
                    onOpenReceipt={async () => {
                      const list = await fetchMyPayments().catch(() => []);
                      const match = list.find((p) => String(p.bookingId) === String(requestId) && p.status === 'paid');
                      if (match) setReceiptPayment(match);
                    }}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Mobile quick bar */}
      {canAccessLiveConnect && (
        <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/95 backdrop-blur-xl border-t border-gray-100 px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-8px_25px_rgba(15,23,42,0.08)]">
          <div className="grid grid-cols-2 gap-2 max-w-md mx-auto">
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100 py-2 flex flex-col items-center justify-center gap-1 text-[10px] font-black"
            >
              <Upload size={17} />
              {(docsSharedWithAgent || activeRequest?.sharedWithAgent) ? 'Docs Shared ✓' : 'Share Docs'}
            </button>
            <button
              onClick={() => navigate('/vault')}
              className="rounded-2xl bg-gray-50 text-gray-700 border border-gray-100 py-2 flex flex-col items-center justify-center gap-1 text-[10px] font-black"
            >
              <FileText size={17} />
              My Vault
            </button>
          </div>
        </div>
      )}
      <PaymentReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />

      {selectedHistoryItem && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedHistoryItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  {selectedHistoryItem.bookingId ? 'Slot Booking Details' : 'Live Form Request Details'}
                </p>
                <h3 className="text-lg font-black text-gray-900 mt-0.5">
                  {selectedHistoryItem.examName || selectedHistoryItem.exam}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between font-bold text-gray-600">
                <span>Reference / ID</span>
                <span className="font-mono text-gray-900">
                  {selectedHistoryItem.bookingId || selectedHistoryItem._id || selectedHistoryItem.id}
                </span>
              </div>
              <div className="flex justify-between font-bold text-gray-600">
                <span>Category</span>
                <span className="font-black text-gray-900">{selectedHistoryItem.category || 'General'}</span>
              </div>
              <div className="flex justify-between font-bold text-gray-600">
                <span>Status</span>
                <span className="font-black text-emerald-700">{selectedHistoryItem.status || 'Pending'}</span>
              </div>
              {selectedHistoryItem.selectedDate && (
                <div className="flex justify-between font-bold text-gray-600">
                  <span>Slot Date &amp; Time</span>
                  <span className="font-black text-gray-900">
                    {selectedHistoryItem.selectedDate} • {selectedHistoryItem.selectedSlot}
                  </span>
                </div>
              )}
              {selectedHistoryItem.applicationNumber && (
                <div className="flex justify-between font-bold text-gray-600">
                  <span>Application No.</span>
                  <span className="font-mono font-black text-gray-900">{selectedHistoryItem.applicationNumber}</span>
                </div>
              )}
              {(selectedHistoryItem.completedByAgentName || selectedHistoryItem.acceptedAgentName) && (
                <div className="flex justify-between font-bold text-gray-600">
                  <span>Expert</span>
                  <span className="font-black text-gray-900">
                    {selectedHistoryItem.completedByAgentName || selectedHistoryItem.acceptedAgentName}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-bold text-gray-600">
                <span>Payment</span>
                <span className="font-black text-gray-900">
                  {selectedHistoryItem.paymentStatus || 'Pending'}
                  {selectedHistoryItem.paymentAmount ? ` (₹${selectedHistoryItem.paymentAmount})` : ''}
                </span>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedHistoryItem(null);
                  navigate('/vault');
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 rounded-xl"
              >
                Open Full History &amp; Receipt in Vault
              </button>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                className="px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs py-3 rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function VaultDocumentUploadPanel({
  user,
  form,
  userData,
  requestId,
  activeRequest,
  vaultDocuments,
  setVaultDocuments,
  setUserData,
  sharedDocsMap,
  setSharedDocsMap,
  docsSharedWithAgent,
  setDocsSharedWithAgent,
  onRefreshRequests,
  onClose,
}) {
  const uploadedVaultDocs = getUploadedDocuments(vaultDocuments);
  const currentSharedDocs = getUploadedDocuments(
    activeRequest?.sharedWithAgent
      ? activeRequest?.documents || {}
      : docsSharedWithAgent
        ? sharedDocsMap || {}
        : {}
  );
  const [showUploader, setShowUploader] = useState(uploadedVaultDocs.length === 0);
  const [saveToVault, setSaveToVault] = useState(uploadedVaultDocs.length === 0);
  const [sharingVault, setSharingVault] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');

  useEffect(() => {
    if (uploadedVaultDocs.length === 0) setShowUploader(true);
  }, [uploadedVaultDocs.length]);

  const refreshVaultDocuments = async () => {
    if (!user?.uid) return;
    try {
      const snap = await getDoc(doc(db, 'Users', user.uid));
      if (!snap.exists()) return;
      const data = snap.data() || {};
      const docs = normalizeDocuments(data.documents || {});
      setVaultDocuments(docs);
      setUserData((prev) => ({ ...prev, ...data, documents: docs }));
    } catch (error) {
      console.error('Unable to refresh vault documents:', error);
    }
  };

  const shareDocsToActiveOrPending = async (docsToShare, { alsoSaveToVault = false } = {}) => {
    const normalized = normalizeDocuments(docsToShare);
    if (Object.keys(normalized).length === 0) return;

    if (requestId) {
      await liveApiFetch(`/api/live/student/bookings/${encodeURIComponent(requestId)}/share-documents`, {
        method: 'POST',
        body: JSON.stringify({
          bookingCollection: 'LiveRequest',
          documents: normalized,
          saveToVault: Boolean(alsoSaveToVault),
        }),
      });
      await onRefreshRequests?.();
    } else if (alsoSaveToVault && user?.uid) {
      await updateDoc(doc(db, 'Users', user.uid), {
        documents: normalizeDocuments({ ...(vaultDocuments || {}), ...normalized }),
      }).catch(() => {});
      await refreshVaultDocuments();
    }

    setSharedDocsMap(normalized);
    setDocsSharedWithAgent(true);
    setShareFeedback(
      alsoSaveToVault
        ? 'Documents shared with Expert and saved in your Vault ✓'
        : 'Documents shared securely with your Expert ✓'
    );
  };

  const handleShareVaultWithAgent = async () => {
    if (sharingVault || uploadedVaultDocs.length === 0) return;
    setSharingVault(true);
    setShareFeedback('');
    try {
      await shareDocsToActiveOrPending(vaultDocuments, { alsoSaveToVault: false });
    } catch (err) {
      alert(err?.message || 'Unable to share Vault documents right now.');
    } finally {
      setSharingVault(false);
    }
  };

  return (
    <div className="space-y-5">
      {currentSharedDocs.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-xs font-black text-emerald-800">
          <CheckCircle size={16} className="shrink-0 text-emerald-600" />
          <span>
            {currentSharedDocs.length} document(s) currently shared with your assigned Expert &amp; Admin.
          </span>
        </div>
      )}

      {shareFeedback && (
        <div className="rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2.5 text-xs font-bold text-teal-800">
          {shareFeedback}
        </div>
      )}

      {uploadedVaultDocs.length > 0 && (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h4 className="text-base font-black text-gray-900 flex items-center gap-2">
                <Lock size={17} className="text-emerald-600" /> Saved in Your Vault ({uploadedVaultDocs.length})
              </h4>
              <p className="text-xs font-bold text-gray-500 mt-0.5">
                Aapke Vault docs private rehte hain jab tak aap &ldquo;Share Vault Docs&rdquo; click na karein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUploader((prev) => !prev)}
              className="bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 px-4 py-2 rounded-xl text-xs font-black shadow-sm shrink-0"
            >
              {showUploader ? 'Hide Upload Form' : 'Upload New / Replace'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {uploadedVaultDocs.map((item) => (
              <div key={item.key} className="bg-white border border-emerald-100 rounded-2xl p-3 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-lg shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-gray-900 truncate">{item.label}</p>
                    <p className="text-[10px] font-bold text-emerald-600 mt-0.5">Saved in Vault ✓</p>
                    <div className="flex gap-2 mt-3">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const signed = await resolveDocumentAccessUrl({ docKey: item.key, rawValue: item.url, authInstance: auth });
                            window.open(signed, '_blank', 'noopener,noreferrer');
                          } catch (err) {
                            alert(err?.message || 'Unable to open document right now.');
                          }
                        }}
                        className="flex-1 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 px-3 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1"
                      >
                        <Eye size={14} /> View
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={sharingVault}
            onClick={handleShareVaultWithAgent}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black py-3.5 rounded-2xl shadow-md flex items-center justify-center gap-2 text-sm"
          >
            {sharingVault ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle size={17} />}
            {sharingVault
              ? 'Sharing with Expert...'
              : currentSharedDocs.length > 0
                ? 'Re-Share Vault Docs with Expert'
                : 'Share Vault Docs with Expert'}
          </button>
        </div>
      )}

      {showUploader && (
        <div className="rounded-2xl border border-gray-200 bg-white p-3 sm:p-4 space-y-4">
          <label className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 cursor-pointer">
            <input
              type="checkbox"
              checked={saveToVault}
              onChange={(e) => setSaveToVault(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-emerald-600 rounded"
            />
            <div className="text-left">
              <p className="text-xs font-black text-indigo-950">Save documents to my Vault</p>
              <p className="text-[11px] font-semibold text-indigo-700">
                Tick karne par ye documents aapke Edufills Vault me bhi save ho jayenge taaki future forms me 1-click me share kar sakein.
              </p>
            </div>
          </label>

          <DocumentUploader
            saveToTarget={false}
            studentId={user.uid}
            collectionName="Users"
            studentName={form.name || userData.fullName}
            category={form.category || 'Online Student'}
            existingDocuments={vaultDocuments}
            onUploadComplete={async (uploadedMap) => {
              await shareDocsToActiveOrPending(uploadedMap, { alsoSaveToVault: saveToVault });
              if (saveToVault) {
                await refreshVaultDocuments();
              }
              setShowUploader(false);
            }}
          />
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-3.5 rounded-2xl shadow-sm"
      >
        Done
      </button>
    </div>
  );
}

function AuthCard({
  user,
  currentScreen,
  setCurrentScreen,
  loading,
  handleGoogleAuth,
  handleLogin,
  handleEmailSignup,
  submitGoogleExtraDetails,
  checkEmailVerified,
  handleLogout,
  loginEmail,
  setLoginEmail,
  password,
  setPassword,
  fullName,
  setFullName,
  email,
  setEmail,
  phone,
  setPhone,
  qualification,
  setQualification,
  showPassword,
  setShowPassword,
  verificationEmail,
  resetEmail,
  setResetEmail,
  resetMessage,
  setResetMessage,
  resetCooldown,
  handlePasswordReset,
}) {
  return (
    <div className="bg-white rounded-[1.5rem] sm:rounded-[2rem] shadow-xl sm:shadow-2xl border border-gray-100 p-4 sm:p-7 animate-in fade-in zoom-in-95">
      {(isEmailPasswordUnverified(user) || currentScreen === 'verify_email') ? (
        <div className="text-center py-6">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Mail size={32} />
          </div>
          <h3 className="text-2xl font-black text-gray-900 mb-2">Verify your Email</h3>
          <p className="text-sm text-gray-500 font-medium mb-3">
            Please check your inbox/spam and click the verification link before signing in.
          </p>
          {verificationEmail && (
            <p className="text-xs font-black text-emerald-600 mb-6 break-all">{verificationEmail}</p>
          )}
          <button
            onClick={() => {
              if (user) {
                checkEmailVerified();
              } else {
                setCurrentScreen('login');
              }
            }}
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-xl shadow-lg mb-3"
          >
            {loading ? 'Checking...' : user ? 'Refresh Status' : 'I Verified — Login Now'}
          </button>
          <button
            onClick={() => {
              if (user) {
                handleLogout();
              } else {
                setCurrentScreen('login');
              }
            }}
            className="w-full bg-red-50 text-red-600 hover:bg-red-100 font-bold py-3.5 rounded-xl"
          >
            {user ? 'Logout' : 'Back to Login'}
          </button>
        </div>
      ) : currentScreen === 'forgot_password' ? (
        <div>
          <button
            type="button"
            onClick={() => setCurrentScreen('login')}
            className="text-gray-400 hover:text-gray-800 font-bold text-xs flex items-center gap-1 mb-4"
          >
            <ArrowLeft size={14} /> Back to Login
          </button>

          <CardHeader
            icon={<Mail size={28} />}
            title="Reset Password"
            text="Enter your registered email to receive a Firebase password reset link."
          />

          <form onSubmit={handlePasswordReset} className="space-y-4 text-left">
            <div>
              <FieldLabel label="Email" />
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="input-ui"
                placeholder="student@email.com"
              />
            </div>

            {resetMessage && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3.5 py-2.5 leading-relaxed">
                {resetMessage}
              </p>
            )}

            <button type="submit" disabled={loading || resetCooldown > 0} className="btn-primary">
              {loading ? <Loader2 className="animate-spin mx-auto" /> : resetCooldown > 0 ? `Resend in ${resetCooldown}s` : 'Send Reset Link'}
            </button>
          </form>
        </div>
      ) : currentScreen === 'complete_profile' ? (
        <div>
          <CardHeader
            icon={<UserRound size={28} />}
            title="Complete Profile"
            text="Live Expert access ke liye basic student details complete karein."
          />

          <form onSubmit={submitGoogleExtraDetails} className="space-y-4 text-left">
            <FieldLabel label="Mobile Number" />
            <input
              type="tel"
              maxLength="10"
              required
              value={phone}
              onChange={(e) => setPhone(normalizeIndianMobileInput(e.target.value))}
              className="input-ui"
              placeholder="10-digit mobile number"
            />

            <FieldLabel label="Highest Qualification" />
            <QualificationPills qualification={qualification} setQualification={setQualification} />

            <button type="submit" disabled={loading} className="btn-primary mt-2">
              {loading ? 'Saving...' : 'Save & Continue'}
            </button>
            <button type="button" onClick={handleLogout} className="w-full text-red-500 font-bold text-sm mt-3">
              Cancel
            </button>
          </form>
        </div>
      ) : currentScreen === 'signup' ? (
        <div>
          <button
            onClick={() => setCurrentScreen('login')}
            className="text-gray-400 hover:text-gray-800 font-bold text-xs flex items-center gap-1 mb-4"
          >
            <ArrowLeft size={14} /> Back to Login
          </button>

          <CardHeader
            icon={<UserRound size={28} />}
            title="Create Account"
            text="Edufills account banao aur live expert connect karo."
          />

          <form onSubmit={handleEmailSignup} className="space-y-3">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-ui"
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-ui"
            />
            <input
              type="tel"
              maxLength="10"
              required
              placeholder="Mobile Number"
              value={phone}
              onChange={(e) => setPhone(normalizeIndianMobileInput(e.target.value))}
              className="input-ui"
            />

            <QualificationPills qualification={qualification} setQualification={setQualification} />

            <PasswordInput
              password={password}
              setPassword={setPassword}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              placeholder="Create Password"
            />

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Creating...' : 'Sign Up'}
            </button>
          </form>
        </div>
      ) : (
        <div className="text-center">
          <CardHeader
            icon={<LogIn size={30} />}
            title="Login / SignUp"
            text="Sign in securely to connect with experts and track your forms."
            centered
          />

          <button
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full bg-white border-2 border-gray-200 hover:bg-gray-50 text-gray-800 font-bold py-3.5 rounded-xl flex justify-center items-center gap-3 mb-5 transition-all active:scale-95"
          >
            <img
              src="https://www.svgrepo.com/show/475656/google-color.svg"
              className="w-5 h-5"
              alt="Google"
            />
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs font-black text-gray-400 uppercase tracking-widest">OR</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          <form onSubmit={handleLogin} className="space-y-4 text-left">
            <div>
              <FieldLabel label="Email" />
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="input-ui"
                placeholder="student@email.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <FieldLabel label="Password" />
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(loginEmail);
                    setResetMessage('');
                    setCurrentScreen('forgot_password');
                  }}
                  className="text-xs font-black text-emerald-600 hover:underline mb-1"
                >
                  Forgot Password?
                </button>
              </div>
              <PasswordInput
                password={password}
                setPassword={setPassword}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? <Loader2 className="animate-spin mx-auto" /> : 'Login / SignUp'}
            </button>
          </form>

          <p className="text-sm text-gray-500 font-bold mt-5">
            New student?{' '}
            <button
              type="button"
              onClick={() => setCurrentScreen('signup')}
              className="text-emerald-600 cursor-pointer hover:underline font-black"
            >
              Create Account
            </button>
          </p>
        </div>
      )}

      <style>{`
        html, body { overflow-x: hidden; }
        .input-ui {
          width: 100%;
          background: #f8fafc;
          border: 2px solid #e5e7eb;
          padding: 0.82rem;
          border-radius: 0.9rem;
          outline: none;
          font-weight: 700;
          color: #1f2937;
        }
        .input-ui:focus {
          background: white;
          border-color: #10b981;
          box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.12);
        }
        .btn-primary {
          width: 100%;
          background: #059669;
          color: white;
          font-weight: 900;
          padding: 0.95rem;
          border-radius: 1rem;
          box-shadow: 0 12px 28px rgba(5,150,105,.18);
          transition: .2s;
        }
        .btn-primary:hover {
          background: #047857;
        }
      `}</style>
    </div>
  );
}

function FeeBreakdownBox({ feeBreakdown }) {
  return (
    <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 text-left space-y-2 text-xs">
      <div className="flex items-center justify-between font-black uppercase tracking-wider text-emerald-800 text-[10px]">
        <span>Transparent Fee Breakdown</span>
        <span className="bg-white px-2 py-0.5 rounded-md border border-emerald-200">
          {feeBreakdown.category}
        </span>
      </div>
      <div className="flex justify-between font-bold text-gray-700">
        <span>Exam Form Fee ({feeBreakdown.category})</span>
        <span className="font-black text-gray-900">{formatPaiseToInr(feeBreakdown.formFeePaise)}</span>
      </div>
      <div className="flex justify-between font-bold text-gray-700">
        <span>Edufills Fillup Charge</span>
        <span className="font-black text-gray-900">{formatPaiseToInr(feeBreakdown.fillupChargePaise)}</span>
      </div>
      <div className="border-t border-emerald-200 pt-2 flex justify-between text-sm font-black text-gray-950">
        <span>Total Payable</span>
        <span className="text-emerald-700">{formatPaiseToInr(feeBreakdown.totalPaise)}</span>
      </div>
    </div>
  );
}

function RequestForm({
  form,
  setForm,
  examOptions = FALLBACK_SERVICES,
  categories = DEFAULT_FEE_CATEGORIES,
  feeBreakdown,
  handleRequest,
  setIsUploadModalOpen,
  pastForms,
  pastSlots = [],
  onSelectHistoryItem,
  navigate,
  sharedDocsCount = 0,
  hasVaultDocs = false,
}) {
  return (
    <div className="animate-in fade-in duration-500">
      <div className="flex flex-col min-[430px]:flex-row min-[430px]:justify-between min-[430px]:items-start gap-3 sm:gap-4 mb-5 sm:mb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-100 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-700 mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Connect in Seconds
          </div>
          <h3 className="text-xl sm:text-3xl font-black text-gray-950 leading-tight">Start Live Request</h3>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1">Exam &amp; category select karein, documents share karein aur expert se connect hon.</p>
        </div>

        <button
          onClick={() => setIsUploadModalOpen(true)}
          type="button"
          className={`w-full min-[430px]:w-auto px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-colors border shadow-sm shrink-0 ${
            sharedDocsCount > 0
              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
          }`}
        >
          <Upload size={14} />
          {sharedDocsCount > 0
            ? `${sharedDocsCount} Docs Ready to Share ✓`
            : hasVaultDocs
              ? 'Share Vault Docs'
              : 'Upload & Share Docs'}
        </button>
      </div>

      <form onSubmit={handleRequest} className="space-y-4 mb-6">
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3 sm:space-y-4">
          <InputWithIcon
            label="Student Name"
            icon={<UserRound size={17} />}
            value={form.name}
            onChange={(value) => setForm({ ...form, name: value })}
            placeholder="Enter your full name"
          />

          <InputWithIcon
            label="WhatsApp Number"
            icon={<Smartphone size={17} />}
            type="tel"
            maxLength="10"
            value={form.mobile}
            onChange={(value) => setForm({ ...form, mobile: value })}
            placeholder="10-digit number"
          />

          <LiveExamPicker
            examOptions={examOptions}
            selectedExamTitle={form.exam}
            selectedExamId={form.examId}
            onSelectExam={({ title, examId }) =>
              setForm((prev) => ({
                ...prev,
                exam: title,
                examId: examId || '',
              }))
            }
            categories={categories}
            selectedCategory={form.category}
            onSelectCategory={(cat) => setForm((prev) => ({ ...prev, category: cat }))}
            feeBreakdown={feeBreakdown}
            compact
          />
        </div>

        <button
          type="submit"
          className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 text-white font-black text-base sm:text-lg py-4 rounded-2xl shadow-[0_12px_30px_rgba(5,150,105,0.22)] active:scale-95 flex justify-center items-center gap-2"
        >
          <Zap size={22} className="text-yellow-300" fill="currentColor" /> Find Expert Live ({formatPaiseToInr(feeBreakdown.totalPaise)})
        </button>
      </form>

      {(pastForms.length > 0 || pastSlots.length > 0) && (
        <div className="mt-8 border-t border-gray-200 pt-5 space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-1">
              <History size={14} /> Your Past Forms &amp; Booked Slots
            </h4>
            <button onClick={() => navigate('/vault')} className="text-xs font-black text-emerald-600 hover:underline">
              Full History &amp; Receipts ↗
            </button>
          </div>

          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {[
              ...pastSlots.map((s) => ({ ...s, _isSlot: true })),
              ...pastForms.filter((pf) => String(pf.status || '').toLowerCase() !== 'busytimeout'),
            ].map((pf) => {
              const stLow = String(pf.status || '').toLowerCase();
              const isFilled = stLow.includes('complet') || stLow.includes('success') || stLow === 'filled';
              const isCancelled = stLow.includes('cancel') || stLow.includes('fail') || stLow.includes('reject');
              return (
                <button
                  type="button"
                  key={pf.docId || pf.id || pf._id}
                  onClick={() => onSelectHistoryItem?.(pf)}
                  className="w-full text-left bg-white border border-gray-100 p-3 rounded-xl flex justify-between items-center shadow-sm hover:border-emerald-300 transition-colors"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-black text-sm text-gray-800 truncate">
                      {pf.examName || pf.exam}
                      {pf._isSlot && (
                        <span className="ml-1.5 text-[10px] font-black text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">
                          Slot: {pf.selectedDate}
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-gray-500 font-semibold mt-0.5">
                      {pf.category || 'General'}
                      {pf.applicationNumber && pf.applicationNumber !== 'N/A' ? ` • App: ${pf.applicationNumber}` : ''}
                      {pf.paymentStatus ? ` • ${pf.paymentStatus}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-black tracking-wide px-2.5 py-1.5 rounded-lg shrink-0 ${
                      isFilled
                        ? 'bg-emerald-100 text-emerald-700'
                        : isCancelled
                          ? 'bg-red-50 text-red-600'
                          : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {isFilled ? 'FILLED' : isCancelled ? 'CANCELLED' : 'PROCESSING'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function BusyTimeoutState({ form, onBookSlot, onRetry }) {
  return (
    <div className="text-center py-8 animate-in fade-in space-y-5">
      <div className="inline-flex w-20 h-20 rounded-full bg-amber-100 text-amber-600 border-4 border-white shadow-md items-center justify-center">
        <AlertCircle size={38} />
      </div>
      <div>
        <h3 className="text-2xl font-black text-gray-900 mb-2">All Agents Are Busy Right Now</h3>
        <p className="text-sm font-semibold text-gray-600 max-w-sm mx-auto leading-relaxed">
          Our all agents are currently busy helping other students. Book your preferred time slot and an expert will handle your{' '}
          <strong>{form.exam}</strong> ({form.category}) form at your scheduled time!
        </p>
      </div>
      <div className="space-y-3 pt-2">
        <button
          type="button"
          onClick={onBookSlot}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-4 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-base"
        >
          <Calendar size={20} /> Book Your Slot Now
        </button>
        <button
          type="button"
          onClick={onRetry}
          className="w-full bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-black py-3 rounded-2xl text-xs"
        >
          Try Searching Live Expert Again
        </button>
      </div>
    </div>
  );
}

function SearchingState({
  cancelRequest,
  form,
  feeBreakdown,
  setIsUploadModalOpen,
  sharedDocsCount = 0,
}) {
  return (
    <div className="text-center py-6 animate-in fade-in flex flex-col items-center space-y-5">
      <div className="relative w-28 h-28 mx-auto">
        <div className="absolute inset-0 border-4 border-emerald-300 rounded-full animate-ping opacity-20" />
        <div className="absolute inset-4 border-4 border-emerald-400 rounded-full animate-ping opacity-30" />
        <div className="absolute inset-7 bg-gradient-to-tr from-emerald-100 to-blue-50 rounded-full flex items-center justify-center z-10 border-2 border-white shadow-lg">
          <Search className="text-emerald-600 animate-pulse" size={28} />
        </div>
      </div>

      <div>
        <h3 className="text-2xl font-black text-gray-900 mb-1">Finding your Expert...</h3>
        <p className="text-xs sm:text-sm text-gray-500 font-semibold">
          Connecting your <strong>{form?.exam}</strong> ({form?.category}) request to an available expert.
        </p>
      </div>

      <div className="w-full">
        <FeeBreakdownBox feeBreakdown={feeBreakdown} />
      </div>

      <div className="w-full rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3.5 text-left flex items-start gap-2.5">
        <Lock size={16} className="text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-black text-amber-900">Payment Unlocks After Expert Assignment</p>
          <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
            Jaise hi expert aapka form accept karega, Pay Now button yahin activate ho jayega. Tab tak aap apne documents share/upload kar sakte hain.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsUploadModalOpen(true)}
        className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs sm:text-sm"
      >
        <Upload size={16} />
        {sharedDocsCount > 0 ? `${sharedDocsCount} Documents Shared ✓ (Update)` : 'Upload / Share Documents for Expert'}
      </button>

      <button onClick={cancelRequest} className="text-gray-400 hover:text-red-500 font-bold text-xs flex items-center gap-1 pt-1">
        <XCircle size={14} /> Cancel Search
      </button>
    </div>
  );
}

function MatchedState({
  agentDetails,
  setIsUploadModalOpen,
  navigate,
  requestId,
  activeRequest,
  feeBreakdown,
  user,
  form,
  vaultDocuments,
  sharedDocsCount = 0,
  onPaymentSuccess,
  onOpenReceipt,
}) {
  const uploadedDocsCount = sharedDocsCount || getUploadedDocuments(activeRequest?.sharedWithAgent ? activeRequest?.documents : {}).length;
  const [payBusy, setPayBusy] = useState(false);
  const [payNotice, setPayNotice] = useState(null);
  const cleanAgentPhone = String(agentDetails?.phone || '').replace(/\D/g, '').slice(-10);
  const alreadyPaid = String(activeRequest?.paymentStatus || '').toLowerCase() === 'paid' || payNotice?.type === 'success';

  const handlePayNow = async () => {
    if (!requestId) return;
    setPayBusy(true);
    setPayNotice(null);
    try {
      await startBookingPayment({
        bookingId: requestId,
        bookingCollection: 'LiveRequest',
        serviceType: form?.exam || 'Live Form',
        examId: form?.examId || feeBreakdown?.examId || '',
        category: form?.category || 'General',
        examLabel: form?.exam || 'Live Form Filling',
        studentName: form?.name || user?.displayName || '',
        studentEmail: user?.email || '',
        studentPhone: form?.mobile || '',
        onSuccess: (payment) => {
          setPayNotice({
            type: 'success',
            text: `Paid ${formatPaiseToInr(payment?.amount)} (${payment?.paymentId || 'Verified'})`,
          });
          onPaymentSuccess?.(payment);
        },
        onFailure: (reason) => {
          setPayNotice({ type: 'error', text: reason });
        },
      });
    } catch (err) {
      setPayNotice({ type: 'error', text: err?.message || 'Payment could not be completed.' });
    } finally {
      setPayBusy(false);
    }
  };

  return (
    <div className="w-full animate-in zoom-in-95 text-center">
      <div className="flex justify-between items-center gap-2 mb-5 sm:mb-6">
        <button
          onClick={() => navigate('/')}
          className="text-xs font-bold text-gray-600 bg-white hover:bg-gray-100 border border-gray-200 shadow-sm px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
        >
          <Home size={16} /> Home
        </button>
        <button
          onClick={() => setIsUploadModalOpen(true)}
          className="text-xs font-black text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 shadow-sm px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
        >
          <Upload size={16} /> {uploadedDocsCount ? `${uploadedDocsCount} Docs Shared ✓` : 'Share / Upload Docs'}
        </button>
      </div>

      <div className="inline-flex w-20 h-20 bg-emerald-100 text-emerald-600 border-4 border-white rounded-full mb-4 items-center justify-center shadow-md p-4">
        <CheckCircle size={36} />
      </div>
      <h3 className="text-2xl sm:text-3xl font-black text-gray-900 mb-1">Expert Assigned!</h3>
      <p className="text-sm text-gray-500 font-medium mb-6">
        {agentDetails.name} has accepted your {form?.exam || 'exam form'} request.
      </p>

      <div className="bg-white border border-emerald-100 rounded-2xl p-5 text-left mb-5 flex items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-full flex items-center justify-center shrink-0 shadow-md">
            <span className="font-black text-xl">{agentDetails.name.charAt(0).toUpperCase()}</span>
          </div>
          <div className="min-w-0">
            <h4 className="font-black text-xl text-gray-900 truncate">{agentDetails.name}</h4>
            <p className="text-xs text-emerald-600 font-bold flex items-center gap-1.5 mt-1 bg-emerald-50 px-2 py-0.5 rounded-md w-fit">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Working on your form
            </p>
          </div>
        </div>
        {cleanAgentPhone.length === 10 && (
          <a
            href={`https://wa.me/91${cleanAgentPhone}?text=${encodeURIComponent(
              `Hello ${agentDetails.name}, my Edufills Live Request for ${form?.exam || 'Exam Form'} has been assigned to you (Ref: ${requestId}).`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-black text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5"
          >
            <Phone size={14} /> WhatsApp
          </a>
        )}
      </div>

      {feeBreakdown && (
        <div className="mb-4">
          <FeeBreakdownBox feeBreakdown={feeBreakdown} />
        </div>
      )}

      {requestId && (
        <div className="mb-5">
          <FormSessionChat
            bookingId={String(requestId)}
            bookingCollection="LiveRequest"
            firestoreDocId={String(activeRequest?.firebaseRequestId || activeRequest?.id || requestId)}
            role="student"
            counterpartName={agentDetails?.name || 'Edufills Expert'}
            senderName={form?.name || user?.displayName || 'Student'}
          />
        </div>
      )}

      <div className="space-y-3">
        {alreadyPaid ? (
          <button
            type="button"
            onClick={onOpenReceipt}
            className="w-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 font-black py-4 rounded-2xl flex items-center justify-center gap-2 text-base"
          >
            <Receipt size={18} /> Payment Confirmed ✓ (View Receipt)
          </button>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled={payBusy}
              onClick={handlePayNow}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-4 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-base disabled:opacity-60"
            >
              <CreditCard size={18} />
              {payBusy ? 'Opening Razorpay Checkout...' : `Pay ${formatPaiseToInr(feeBreakdown?.totalPaise)} (Form + Fillup Fee)`}
            </button>
            {IS_RAZORPAY_TEST_KEY && (
              <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                {TEST_MODE_PAYMENT_HINT}
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => navigate('/vault')}
          className="w-full bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 text-sm"
        >
          <FileText size={16} /> View Documents &amp; Form History in Vault
        </button>

        {payNotice && (
          <p className={`text-xs font-bold ${payNotice.type === 'success' ? 'text-emerald-700' : 'text-red-600'}`}>
            {payNotice.text}
          </p>
        )}
      </div>
    </div>
  );
}

function SuccessState({
  setStep,
  setRequestId,
  setActiveRequest,
  navigate,
  requestId,
  activeRequest,
  feeBreakdown,
  user,
  form,
  onPaymentSuccess,
  onOpenReceipt,
}) {
  const [payBusy, setPayBusy] = useState(false);
  const [payNotice, setPayNotice] = useState(null);
  const isPaid = String(activeRequest?.paymentStatus || '').toLowerCase() === 'paid';

  const handlePayNow = async () => {
    if (!requestId) return;
    setPayBusy(true);
    setPayNotice(null);
    try {
      await startBookingPayment({
        bookingId: requestId,
        bookingCollection: 'LiveRequest',
        serviceType: form?.exam || 'Live Form',
        examId: form?.examId || feeBreakdown?.examId || '',
        category: form?.category || 'General',
        examLabel: form?.exam || 'Live Form Filling',
        studentName: form?.name || user?.displayName || '',
        studentEmail: user?.email || '',
        studentPhone: form?.mobile || '',
        onSuccess: (payment) => {
          setPayNotice({
            type: 'success',
            text: `Paid ${formatPaiseToInr(payment?.amount)}! Receipt: ${payment?.paymentId || ''}`,
          });
          onPaymentSuccess?.(payment);
        },
        onFailure: (reason) => {
          setPayNotice({ type: 'error', text: reason });
        },
      });
    } catch (err) {
      setPayNotice({ type: 'error', text: err?.message || 'Payment could not be completed.' });
    } finally {
      setPayBusy(false);
    }
  };

  return (
    <div className="text-center animate-in zoom-in-95 duration-500 py-5">
      <div className="inline-flex w-20 h-20 bg-emerald-100 text-emerald-600 border-4 border-emerald-50 rounded-full mb-5 items-center justify-center shadow-lg">
        <CheckCircle size={42} />
      </div>

      <h3 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">Form Completed!</h3>
      <p className="text-gray-500 font-medium mb-4">
        Your <strong>{activeRequest?.exam || form?.exam}</strong> application form has been successfully filled
        {activeRequest?.completedByAgentName ? ` by ${activeRequest.completedByAgentName}` : ' by our expert'}.
      </p>

      {activeRequest?.applicationNumber && activeRequest.applicationNumber !== 'N/A' && (
        <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 mb-4 text-xs font-black tracking-wide">
          Application No: <span className="text-emerald-400 font-mono text-sm ml-1">{activeRequest.applicationNumber}</span>
        </div>
      )}

      <div className="bg-emerald-50 border border-emerald-100 text-emerald-700 px-5 py-4 rounded-2xl flex items-center justify-center gap-3 font-bold text-sm shadow-sm mx-auto mb-6 w-full">
        <CheckCircle size={24} className="shrink-0" />
        <span className="text-left leading-tight">
          Confirmation &amp; full form history are saved in your Edufills Vault.
        </span>
      </div>

      {requestId && (
        <div className="mb-4">
          {isPaid || payNotice?.type === 'success' ? (
            <button
              type="button"
              onClick={onOpenReceipt}
              className="w-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 text-sm"
            >
              <Receipt size={18} /> Payment Verified ✓ (View / Print Receipt)
            </button>
          ) : (
            <button
              type="button"
              disabled={payBusy}
              onClick={handlePayNow}
              className="w-full bg-gray-900 hover:bg-gray-800 text-white font-black py-3.5 rounded-2xl shadow-md flex items-center justify-center gap-2 text-sm disabled:opacity-60"
            >
              <CreditCard size={18} />
              {payBusy ? 'Opening Checkout...' : `Pay Form Fee (${formatPaiseToInr(feeBreakdown?.totalPaise)})`}
            </button>
          )}
          {payNotice && (
            <p className={`mt-2 text-xs font-bold ${payNotice.type === 'success' ? 'text-emerald-700' : 'text-red-600'}`}>
              {payNotice.text}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => {
            setStep('form');
            setRequestId(null);
            setActiveRequest?.(null);
          }}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-4 rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
        >
          Fill Another Form <ArrowRight size={18} />
        </button>

        <button
          onClick={() => navigate('/vault')}
          className="w-full bg-white hover:bg-gray-50 text-emerald-700 border border-emerald-100 font-black py-4 rounded-2xl shadow-sm flex items-center justify-center gap-2 transition-transform active:scale-95"
        >
          Go to Vault
        </button>
      </div>
    </div>
  );
}

function CardHeader({ icon, title, text, centered = false }) {
  return (
    <div className={`${centered ? 'text-center' : 'text-left'} mb-4 sm:mb-6`}>
      <div className={`mb-3 sm:mb-4 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ${centered ? 'mx-auto' : ''}`}>
        {icon}
      </div>
      <h3 className="text-xl sm:text-2xl font-black text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-500 font-medium leading-relaxed">{text}</p>
    </div>
  );
}

function FieldLabel({ label }) {
  return (
    <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1 ml-1">
      {label}
    </label>
  );
}

function QualificationPills({ qualification, setQualification }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {['10th', '12th', 'Graduate'].map((item) => (
        <button
          type="button"
          key={item}
          onClick={() => setQualification(item)}
          className={`flex-1 text-center py-2.5 rounded-xl text-xs font-black cursor-pointer transition-all border-2 ${
            qualification === item
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-gray-200 bg-white text-gray-500'
          }`}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function PasswordInput({ password, setPassword, showPassword, setShowPassword, placeholder = '' }) {
  return (
    <div className="flex bg-gray-50 border-2 border-gray-200 focus-within:border-emerald-400 focus-within:bg-white rounded-xl pr-3 items-center">
      <input
        type={showPassword ? 'text' : 'password'}
        required
        placeholder={placeholder}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full bg-transparent p-3.5 outline-none font-bold text-gray-800"
      />
      <button
        type="button"
        onClick={() => setShowPassword(!showPassword)}
        className="text-gray-400 hover:text-emerald-600"
        aria-label={showPassword ? 'Hide password' : 'Show password'}
      >
        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function InputWithIcon({ label, icon, value, onChange, type = 'text', maxLength, placeholder }) {
  return (
    <div>
      <FieldLabel label={label} />
      <div className="flex items-center gap-2 rounded-xl border-2 border-transparent bg-gray-50 px-3 focus-within:border-emerald-400 focus-within:bg-white">
        <span className="text-gray-400">{icon}</span>
        <input
          type={type}
          maxLength={maxLength}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent p-3 outline-none font-bold text-gray-800 placeholder-gray-400"
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}

function MiniInfo({ icon, title, text }) {
  return (
    <div className="flex items-start gap-3">
      <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <h4 className="text-xs font-black text-gray-900">{title}</h4>
        <p className="text-[11px] font-semibold text-gray-500 mt-0.5">{text}</p>
      </div>
    </div>
  );
}
