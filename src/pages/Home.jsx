import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDoc, collection, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

import { db, auth } from '../firebase';
import SEO from '../components/SEO';
import Footer from '../components/Footer.jsx';

import Header from '../components/home/Header';
import HeroSection from '../components/home/HeroSection';
import ProductCardsSection from '../components/home/ProductCardsSection';
import TrustStrip from '../components/home/TrustStrip';

const Chatbot = lazy(() => import('../components/Chatbot'));
const FeedbackModal = lazy(() => import('../components/home/FeedbackModal'));
const CounsellingModal = lazy(() => import('../components/home/CounsellingModal'));
const CounsellingPlansSection = lazy(() => import('../components/home/CounsellingPlansSection'));
const HowItWorksSection = lazy(() => import('../components/home/HowItWorksSection'));
const ExamSlotSection = lazy(() => import('../components/home/ExamSlotSection'));
const LatestResultsSection = lazy(() => import('../components/home/LatestResultsSection'));
const StatsSection = lazy(() => import('../components/home/StatsSection'));
const FaqFeedbackCtaSection = lazy(() => import('../components/home/FaqFeedbackCtaSection'));

import { defaultContentFallback, examLayoutConfig, faqs } from '../data/homeData';
import { sanitizeText, scrollToSelector } from '../data/homeUtils';

const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');
const FEEDBACK_COLLECTION = 'EduFill_Feedback';
const FEEDBACK_COOLDOWN_MS = 20 * 1000;

const initialFeedbackForm = {
  name: '',
  mobile: '',
  email: '',
  message: '',
};

function normalizeMobile(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}

function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function createHomeSchema() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Edufills',
        alternateName: ['Edufill', 'EduFills'],
        url: SITE_URL,
        logo: `${SITE_URL}/edufill-brand-logo.svg`,
        description:
          'Privacy-first online form filling platform for students with secure expert assistance, slot booking, college predictor and PYQ mock tests.',
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-9752519051',
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['Hindi', 'English'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'Edufills',
        alternateName: ['Edufill', 'EduFills'],
        url: SITE_URL,
        publisher: {
          '@id': `${SITE_URL}/#organization`,
        },
      },
      {
        '@type': 'Service',
        '@id': `${SITE_URL}/#service`,
        name: 'Online Exam Form Filling Support',
        provider: {
          '@id': `${SITE_URL}/#organization`,
        },
        areaServed: 'India',
        serviceType: 'Online form filling and student support',
        description:
          'Edufills helps students fill NEET, JEE, CUET and college admission forms with expert guidance, secure slot booking and document tools.',
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };
}

export default function HomePage() {
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState(null);
  const [isCounsellingModalOpen, setIsCounsellingModalOpen] = useState(false);
  const [openFAQ, setOpenFAQ] = useState(0);
  const [activeExams, setActiveExams] = useState({});
  const [dbExamContent, setDbExamContent] = useState(defaultContentFallback);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackType, setFeedbackType] = useState('feedback');
  const [feedbackForm, setFeedbackForm] = useState(initialFeedbackForm);

  const homeSchema = useMemo(() => createHomeSchema(), []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

    const controlsRef = doc(db, 'PlatformSettings', 'examControls');
    const contentRef = doc(db, 'PlatformSettings', 'examContent');

    const unsubAdmin = onSnapshot(
      controlsRef,
      (docSnap) => {
        setActiveExams(docSnap.exists() ? docSnap.data() : {});
      },
      (error) => {
        if (import.meta.env.DEV) {
          console.warn('Home exam controls listener failed:', error);
        }
        setActiveExams({});
      }
    );

    const unsubContent = onSnapshot(
      contentRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          setDbExamContent(defaultContentFallback);
          return;
        }

        setDbExamContent({
          ...defaultContentFallback,
          ...docSnap.data(),
        });
      },
      (error) => {
        if (import.meta.env.DEV) {
          console.warn('Home exam content listener failed:', error);
        }
        setDbExamContent(defaultContentFallback);
      }
    );

    return () => {
      unsubAdmin();
      unsubContent();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        setCurrentUser(user || null);
      },
      (error) => {
        if (import.meta.env.DEV) {
          console.warn('Home auth listener failed:', error);
        }
        setCurrentUser(null);
      }
    );

    return () => unsubscribe();
  }, []);

  const finalExamsData = useMemo(() => {
    return examLayoutConfig.map((config) => ({
      ...config,
      ...(dbExamContent?.[config.id] || defaultContentFallback[config.id] || {}),
      isActive: Boolean(activeExams?.[config.id]),
    }));
  }, [activeExams, dbExamContent]);

  // 🚀 NAYA LOGIC: Sirf active (LIVE) exams ko filter karo upar banner ke liye
  const currentlyLiveExams = useMemo(() => {
    return finalExamsData.filter(exam => exam.isActive);
  }, [finalExamsData]);

  const openFeedback = (type = 'feedback') => {
    setFeedbackType(sanitizeText(type, 30) || 'feedback');
    setFeedbackOpen(true);
  };

  const closeFeedback = () => {
    setFeedbackOpen(false);
    setFeedbackType('feedback');
    setFeedbackForm(initialFeedbackForm);
  };

  const handleFeedbackSubmit = async (event) => {
    event.preventDefault();

    const normalizedMobile = normalizeMobile(feedbackForm.mobile);
    const normalizedEmail = sanitizeText(feedbackForm.email, 120).toLowerCase();

    const payload = {
      type: sanitizeText(feedbackType, 30) || 'feedback',
      name: sanitizeText(feedbackForm.name, 80),
      mobile: normalizedMobile || null,
      email: normalizedEmail || null,
      message: sanitizeText(feedbackForm.message, 1000),
      status: 'Pending',
      source: 'homepage',
      pageUrl: window.location.href,
      userAgent: navigator.userAgent || 'unknown',
      createdAt: serverTimestamp(),
    };

    if (!payload.name || payload.name.length < 2) {
      alert('Please enter your valid name.');
      return;
    }

    if (!payload.message || payload.message.length < 10) {
      alert('Please write your message in at least 10 characters.');
      return;
    }

    if (payload.mobile && !/^[6-9]\d{9}$/.test(payload.mobile)) {
      alert('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (!isValidEmail(payload.email)) {
      alert('Please enter a valid email address.');
      return;
    }

    const lastFeedbackSubmit = Number(localStorage.getItem('edufill_home_feedback_last_submit') || 0);
    if (Date.now() - lastFeedbackSubmit < FEEDBACK_COOLDOWN_MS) {
      alert('Please wait a few seconds before submitting again.');
      return;
    }

    setFeedbackLoading(true);

    try {
      await addDoc(collection(db, FEEDBACK_COLLECTION), payload);
      localStorage.setItem('edufill_home_feedback_last_submit', String(Date.now()));
      alert('Thank you! Your feedback has been submitted.');
      closeFeedback();
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('Homepage feedback submit failed:', error);
      }

      alert('Failed to submit. Please try again or contact Edufills support.');
    } finally {
      setFeedbackLoading(false);
    }
  };

  const goToProduct = (route) => {
    if (!route) return;

    if (route.startsWith('#')) {
      scrollToSelector(route);
      return;
    }

    navigate(route);
  };

  const handleOpenExamPage = (exam) => {
    const route = exam?.pageRoute || `/apply/${exam?.id || ''}`;
    navigate(route);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans relative selection:bg-emerald-200 pb-24 lg:pb-0 overflow-x-hidden">
      <SEO
        title="Edufills | Online Form Filling & College Predictor"
        description="Edufills helps students fill NEET, JEE, CUET and college admission forms online with privacy-first expert support, exam alerts, official result links, college predictor and PYQ mock tests."
        url="/"
        keywords="Edufills, Edufill, online form filling, NEET form filling, JEE form filling, CUET form filling, secure form filling, college predictor, PYQ mock test"
        image={`${SITE_URL}/seo-banner.jpg`}
        schema={homeSchema}
      />

      <Suspense fallback={null}>
        <CounsellingModal
          isOpen={isCounsellingModalOpen}
          onClose={() => setIsCounsellingModalOpen(false)}
        />

        <FeedbackModal
          isOpen={feedbackOpen}
          type={feedbackType}
          form={feedbackForm}
          loading={feedbackLoading}
          onClose={closeFeedback}
          onSubmit={handleFeedbackSubmit}
          onChange={setFeedbackForm}
        />
      </Suspense>

      <Header currentUser={currentUser} onOpenFeedback={openFeedback} />

      {/* 🚀 NAYA UI: LIVE EXAM BANNER (Sirf tabhi dikhega jab koi form live ho) */}
      {currentlyLiveExams.length > 0 && (
        <div className="bg-[#0f172a] text-white py-2.5 px-4 md:px-8 border-b border-gray-800 shadow-md relative z-40">
          <div className="max-w-[1400px] mx-auto flex items-center justify-start sm:justify-center overflow-x-auto custom-scrollbar gap-3 sm:gap-5">
            <div className="flex items-center gap-1.5 shrink-0 bg-red-500/20 text-red-400 text-[10px] sm:text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full border border-red-500/30">
              <span className="relative flex h-2 w-2 mr-1">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              Live Now
            </div>
            
            <div className="flex items-center gap-4 sm:gap-6 text-sm font-bold text-gray-300 shrink-0">
              {currentlyLiveExams.map((exam, index) => (
                <div key={exam.id} className="flex items-center gap-4 sm:gap-6">
                  <span 
                    onClick={() => handleOpenExamPage(exam)}
                    className="cursor-pointer hover:text-white hover:underline underline-offset-4 decoration-emerald-500 transition-all flex items-center gap-1.5"
                  >
                    {exam.title} <span className="hidden sm:inline">Form Filling</span>
                  </span>
                  {/* Dot separator between exam names */}
                  {index < currentlyLiveExams.length - 1 && (
                    <span className="w-1 h-1 rounded-full bg-gray-600"></span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 w-full">
        <HeroSection />
        <ProductCardsSection onGoToProduct={goToProduct} />
        <TrustStrip />
        <Suspense fallback={<div className="min-h-[320px]" aria-hidden="true" />}>
          <HowItWorksSection />
          <ExamSlotSection exams={finalExamsData} onOpenExamPage={handleOpenExamPage} />
          <LatestResultsSection />
          <CounsellingPlansSection onOpenCounselling={() => setIsCounsellingModalOpen(true)} />
          <StatsSection />
          <FaqFeedbackCtaSection
            openFAQ={openFAQ}
            setOpenFAQ={setOpenFAQ}
            onOpenFeedback={openFeedback}
          />
        </Suspense>
      </main>

      <Footer />

      <div data-edufill-chatbot-offset>
        <Suspense fallback={null}>
          <Chatbot />
        </Suspense>
      </div>

      <style>{`
        html,
        body {
          overflow-x: hidden;
        }

        .line-clamp-3 {
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        /* 🚀 NAYA STYLE: Banner ke andar scroll bar hide karne ke liye */
        .custom-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .custom-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        [data-edufill-chatbot-offset] .fixed {
          z-index: 60 !important;
        }

        @media (max-width: 1023px) {
          [data-edufill-chatbot-offset] .fixed {
            right: 0.85rem !important;
            bottom: calc(4.75rem + env(safe-area-inset-bottom)) !important;
          }
        }

        @media (max-width: 380px) {
          [data-edufill-chatbot-offset] .fixed {
            right: 0.75rem !important;
            bottom: calc(4.5rem + env(safe-area-inset-bottom)) !important;
          }
        }

        @media (min-width: 1024px) {
          [data-edufill-chatbot-offset] .fixed {
            right: 1.5rem !important;
            bottom: 1.5rem !important;
          }
        }
      `}</style>
    </div>
  );
}