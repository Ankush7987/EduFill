import React from 'react';
import { ShieldCheck, Clock, Users, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

const SITE_URL = 'https://edufills.com';

export default function About() {
  const pageUrl = `${SITE_URL}/about`;

  const aboutSchema = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: 'About Edufills',
    url: pageUrl,
    description:
      'Edufills helps students fill exam forms, admission forms, and related documents with expert support.',
    publisher: {
      '@type': 'Organization',
      name: 'Edufills',
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
    },
  };

  return (
    <>
      <SEO
        title="About Edufills | Trusted Exam Form Filling Support"
        description="Learn about Edufills' mission to make NEET, JEE, CUET, college admission, and exam form filling simpler, safer, and less stressful for students across India."
        keywords="About Edufills, Edufills team, Edufill, exam form filling service, admission form help, student support India"
        url="/about"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'About Us', url: '/about' },
        ]}
        schema={aboutSchema}
      />

      <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8 font-sans">
        <div className="max-w-4xl mx-auto mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-gray-500 hover:text-emerald-600 font-bold transition-colors bg-white px-4 py-2 rounded-xl shadow-sm border border-gray-100"
          >
            <ArrowLeft size={18} aria-hidden="true" /> Back to Home
          </Link>
        </div>

        <main className="max-w-4xl mx-auto bg-white rounded-3xl shadow-sm border border-gray-100 p-8 md:p-12">
          <div className="text-center mb-12">
            <span className="bg-blue-50 text-blue-600 font-bold text-xs uppercase tracking-widest px-3 py-1 rounded-full">
              About Us
            </span>

            <h1 className="text-3xl md:text-4xl font-black text-gray-900 mt-4 mb-4">
              India&apos;s Trusted Form Filling Support Platform
            </h1>

            <p className="text-gray-600 text-lg max-w-2xl mx-auto">
              Skip the cyber cafe queue. Edufills helps students complete complex admission and exam forms with expert guidance.
            </p>
          </div>

          <div className="space-y-8 text-gray-700 leading-relaxed text-lg">
            <p>
              Welcome to <strong>Edufills</strong>. Every year, many students face stress while filling complex admission and exam forms for NEET, JEE, CUET, colleges, and other entrance exams. A small mistake in document upload, category selection, or personal details can create serious problems.
            </p>

            <p>
              We started Edufills with a simple mission:{' '}
              <strong>to make online form filling easier, safer, and more accessible for students.</strong>{' '}
              Our team helps students understand form requirements, upload documents properly, and complete applications with care.
            </p>
          </div>

          <section className="grid md:grid-cols-3 gap-8 mt-12 pt-12 border-t border-gray-100">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <ShieldCheck size={32} aria-hidden="true" />
              </div>
              <h2 className="font-bold text-gray-900 mb-2 text-xl">Careful Checking</h2>
              <p className="text-sm text-gray-500">Details are reviewed carefully before submission.</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Clock size={32} aria-hidden="true" />
              </div>
              <h2 className="font-bold text-gray-900 mb-2 text-xl">Save Time</h2>
              <p className="text-sm text-gray-500">No waiting in long cyber cafe lines.</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Users size={32} aria-hidden="true" />
              </div>
              <h2 className="font-bold text-gray-900 mb-2 text-xl">Expert Support</h2>
              <p className="text-sm text-gray-500">Dedicated support for student queries.</p>
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700 space-y-3">
            <h2 className="text-base font-black text-slate-900">
              Platform Transparency &amp; Official Source Standards
            </h2>
            <p className="leading-relaxed">
              Edufills is an <strong>independent student assistance platform</strong> and is not affiliated with NTA, UPSC, SSC, NMC, MCC, or any central or state government organization. All exam schedules, fee breakdowns, and result portals published on Edufills link directly to verified conducting authority HTTPS domains so students can confirm official notices firsthand.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs font-bold">
              <Link to="/exams" className="text-emerald-700 hover:underline">Latest Exam Alerts</Link>
              <Link to="/results" className="text-emerald-700 hover:underline">Official Result Links</Link>
              <Link to="/college-predictor" className="text-emerald-700 hover:underline">College Predictor</Link>
              <Link to="/disclaimer" className="text-slate-700 hover:underline">Non-Government Disclaimer</Link>
              <Link to="/privacy-policy" className="text-slate-700 hover:underline">Privacy Policy</Link>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}