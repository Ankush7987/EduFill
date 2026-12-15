import React from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

export default function Disclaimer() {
  return (
    <>
      <SEO
        title="Disclaimer | Edufills"
        description="Read Edufills' official disclaimer regarding independent online form filling services, exam notifications, college predictor estimates, and third-party official portals."
        keywords="Edufills disclaimer, Edufill disclaimer, independent form filling platform, exam notification disclaimer, college predictor accuracy"
        url="/disclaimer"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Disclaimer', url: '/disclaimer' },
        ]}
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
          <div className="inline-flex items-center gap-2 bg-amber-50 text-amber-700 text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-full mb-4 border border-amber-100">
            <ShieldAlert size={14} aria-hidden="true" /> Important Notice
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-2">
            Official Disclaimer
          </h1>

          <p className="text-gray-500 text-sm font-bold mb-8 uppercase tracking-widest">
            Last Updated: December 2026
          </p>

          <div className="space-y-8 text-gray-700 leading-relaxed text-base md:text-lg">
            <section>
              <h2 className="text-2xl font-black mb-3 text-gray-900">
                1. Independent Student Support Platform
              </h2>
              <p>
                Edufills (<strong className="text-gray-900">edufills.com</strong>) is an independent
                online form-filling assistance, document preparation, and educational tools platform.
                Edufills is <strong className="text-red-600">not affiliated with, endorsed by, or officially connected to</strong> any
                government department, NTA, UPSC, SSC, CBSE, state admission portal, or university.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black mb-3 text-gray-900">
                2. Exam Alerts & Job Notifications
              </h2>
              <p>
                Exam schedules, vacancies, fees, eligibility criteria, and admit card updates published
                on Edufills are compiled from official notifications for informational convenience.
                Students are strongly advised to verify all dates and rules on the respective official
                authority website before final submission.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black mb-3 text-gray-900">
                3. College Predictor & Mock Tests
              </h2>
              <p>
                Our College Predictor uses historical cutoff trends and rank data to provide realistic
                estimates. Actual counselling cutoffs vary every year based on seat matrix, category,
                and difficulty level. Similarly, PYQ mock tests are for educational practice only.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black mb-3 text-gray-900">
                4. Contact for Corrections
              </h2>
              <p>
                If you notice any outdated link or discrepancy in an exam update or article, please write
                to{' '}
                <a href="mailto:support@edufills.com" className="text-emerald-600 font-bold underline">
                  support@edufills.com
                </a>{' '}
                or visit our{' '}
                <Link to="/contact" className="text-emerald-600 font-bold underline">
                  Contact Support
                </Link>{' '}
                page.
              </p>
            </section>
          </div>
        </main>
      </div>
    </>
  );
}
