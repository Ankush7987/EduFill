import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function resolveOutDir() {
  const idx = process.argv.indexOf('--outDir');
  if (idx >= 0 && process.argv[idx + 1]) {
    return path.resolve(ROOT_DIR, process.argv[idx + 1]);
  }
  return path.join(ROOT_DIR, 'dist');
}

const DIST_DIR = resolveOutDir();
const SITE_URL = (process.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sharedFooterHtml = () => `
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-top: 20px;">
        <h2 style="margin: 0 0 10px; font-size: 18px; color: #182430;">Independent Student Support Notice &amp; Navigation</h2>
        <p style="margin: 0 0 12px; color: #324150;">
          <strong>Disclaimer:</strong> Edufills (<a href="https://edufills.com/">edufills.com</a>) is an independent private student support platform and is not affiliated with NTA, MCC, UPSC, SSC, CBSE, or any government body. Always verify official notices on conducting authority portals:
          <a href="https://exams.nta.ac.in/" target="_blank" rel="noopener noreferrer">NTA Exams</a>,
          <a href="https://mcc.nic.in/" target="_blank" rel="noopener noreferrer">MCC Counselling</a>,
          <a href="https://upsc.gov.in/" target="_blank" rel="noopener noreferrer">UPSC</a>, and
          <a href="https://ssc.gov.in/" target="_blank" rel="noopener noreferrer">SSC</a>.
        </p>
        <nav aria-label="Edufills Footer Navigation" style="font-size: 14px;">
          <a href="/">Home</a> |
          <a href="/exams">Exam Alerts</a> |
          <a href="/results">Exam Results</a> |
          <a href="/college-predictor">College Predictor</a> |
          <a href="/mock-test">PYQ Mock Tests</a> |
          <a href="/tools">Photo &amp; PDF Tools</a> |
          <a href="/book-slot">Book Slot</a> |
          <a href="/live-connect">Live Form Expert</a> |
          <a href="/blogs">Blogs</a> |
          <a href="/about">About</a> |
          <a href="/contact">Contact</a> |
          <a href="/privacy-policy">Privacy Policy</a> |
          <a href="/terms-and-conditions">Terms</a> |
          <a href="/refund-policy">Refund Policy</a> |
          <a href="/disclaimer">Disclaimer</a>
        </nav>
      </section>`;

const STATIC_ROUTES = [
  {
    route: '/college-predictor',
    title: 'Free NEET & 12th College Predictor 2027 | Edufills',
    description:
      'Enter your expected score or rank to predict suitable medical and degree colleges using 2022–2026 All India and state counselling cutoffs.',
    keywords:
      'NEET college predictor 2027, 12th board college predictor, MBBS college predictor, B.Sc admission predictor, cutoff rank predictor, Edufills',
    h1: 'Free NEET & 12th Board College Predictor',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Predict realistic MBBS, BDS, AYUSH, and undergraduate degree college options using <strong>historical 2022–2026 closing ranks and cutoff marks</strong> across All India Quota (AIQ) and state counselling rounds.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>How the 5-Year Cutoff Engine Works</h2>
        <ul>
          <li><strong>Rank-Wise &amp; Marks-Wise Search:</strong> Switch between expected All India Rank (AIR) or expected NEET / Class 12 marks and filter by State, Category, and Quota.</li>
          <li><strong>Safe, Target &amp; Dream Tiers:</strong> Strictly excludes colleges whose closing cutoff is tighter than your entered score/rank in recommended matches, while highlighting tougher dream options separately.</li>
          <li><strong>5-Year Historical Trend Labels:</strong> View 2022–2026 cutoff trajectories (<em>Tougher / Easier</em>) with verified official institute website links.</li>
        </ul>
        <p><a href="/exams">Check Exam Deadlines</a> | <a href="/mock-test">Practice NEET PYQ Mock Tests</a> | <a href="/book-slot">Book Form Filling Slot</a></p>
      </section>`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Edufills NEET & 12th College Predictor',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web, Android',
        url: `${SITE_URL}/college-predictor`,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
    ],
  },
  {
    route: '/offline-camp',
    title: 'Edufills Offline Camp | Forms & Counselling',
    description:
      'Join Edufills Offline Camp for error-free NEET, JEE & college form filling, mini mock tests, document scanning, slot booking & counselling support.',
    keywords:
      'Edufills offline camp, NEET form filling camp, NEET mock test camp, student support camp, college counselling camp',
    h1: 'Edufills Offline Support Camp — Form Filling, Mock Tests & Counselling',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Participate in Edufills Offline Camps organized across partner coaching centers and campuses for supervised application form checking, document scanning, mini mock test challenges, and admission guidance.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Offline Camp Highlights</h2>
        <ul>
          <li>On-spot photo, signature, and certificate format verification before uploading to official portals.</li>
          <li>Transparent support pricing: <strong>&#8377;50 Edufills service fee + official exam portal fee</strong>.</li>
          <li>Invite our camp team to your institute via <a href="/campus-drive">Campus Drive Partnership</a> or <a href="/book-slot">Book a Dedicated Slot Online</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/book-slot',
    title: 'Book Form Filling Slot Online | Edufills',
    description:
      'Book an Edufills expert time slot for NEET 2027, JEE Main 2027, CUET UG 2027 & college admission form filling. Transparent ₹50 service fee + official exam fee.',
    keywords:
      'Edufills slot booking, exam form filling slot, NEET 2027 form help, JEE form help, CUET form booking, admission form support',
    h1: 'Book Your Form-Filling Slot',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Reserve a dedicated appointment slot with a verified Edufills form specialist so you never wait in crowded cyber cafe lines or miss an application deadline.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Transparent Slot Pricing &amp; Process</h2>
        <ul>
          <li><strong>Fee Structure:</strong> <strong>&#8377;50 Edufills service fee + official exam/portal fee</strong> (exact category-wise fee shown before payment confirmation).</li>
          <li><strong>Privacy-First Document Sharing:</strong> Share documents only from your private Vault after booking; phone numbers are never shared externally.</li>
          <li><strong>Live Tracking:</strong> Track token progress step-by-step and review your draft before final submission.</li>
        </ul>
        <p><a href="/live-connect">Need Immediate Help? Try Live Form Expert</a> | <a href="/refund-policy">Read Refund Policy</a></p>
      </section>`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'Edufills Exam Form Filling Slot Booking',
        serviceType: 'Online Exam & Admission Form Filling Assistance',
        areaServed: 'IN',
        provider: { '@type': 'Organization', name: 'Edufills', url: SITE_URL },
      },
    ],
  },
  {
    route: '/live-connect',
    title: 'Live Form Expert | Safe Form Filling | Edufills',
    description:
      'Connect with Edufills verified live form experts for NEET, JEE, CUET & admission form filling with private chat & encrypted OTP flow. ₹50 service fee + official exam fee.',
    keywords:
      'live form expert, online form filling expert, NEET form filling help, JEE form expert, privacy-first form filling, Edufills',
    h1: 'Connect With an Edufills Live Form Expert',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Connect directly inside Edufills with a verified form-filling specialist in minutes — built for students who want accurate form submission without sharing personal passwords or phone numbers at public shops.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>How Live Form Connect Protects Your Privacy &amp; Fee</h2>
        <ul>
          <li><strong>Pricing:</strong> <strong>&#8377;50 Edufills service fee + applicable official exam fee</strong> (category-wise total displayed before payment).</li>
          <li><strong>Protected Chat &amp; OTP Handling:</strong> Verification OTPs sent inside session chat are encrypted in transit and wiped automatically once consumed by your assigned expert.</li>
          <li><strong>Vault Gate:</strong> Experts can only view documents after you explicitly click Share Documents for that booking.</li>
        </ul>
        <p><a href="/book-slot">Prefer a Scheduled Time? Book a Slot</a> | <a href="/privacy-policy">Privacy Policy</a></p>
      </section>`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'Edufills Live Form Expert',
        serviceType: 'Live Online Exam Form Filling Assistance',
        areaServed: 'IN',
        provider: { '@type': 'Organization', name: 'Edufills', url: SITE_URL },
      },
    ],
  },
  {
    route: '/campus-drive',
    title: 'Campus Drive & Institute Camps | Edufills',
    description:
      'Partner with Edufills to organize error-free campus form-filling drives, document verification camps, and mock test arenas for coaching institutes and colleges.',
    keywords:
      'Edufills campus drive, B2B institute partnership, bulk form filling camp, coaching center tie-up, student camp',
    h1: 'Edufills Campus Drive & Institute Partnerships',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Schools, junior colleges, and NEET/JEE coaching institutes can partner with Edufills to run structured application drives and document-readiness checks on campus.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Partner Benefits for Coaching Institutes</h2>
        <ul>
          <li>Dedicated form verification specialists for batch registrations (NEET, JEE, CUET, state counselling).</li>
          <li>Zero-error photo, signature, and category certificate compliance checking.</li>
          <li>Reach our coordinator team via <a href="/contact">Contact Support</a> or <a href="/offline-camp">Offline Camp Overview</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/tools',
    title: 'Exam Photo & PDF Tools | Edufills',
    description:
      'Use Edufills web tools for exam forms: add name and date on photo, resize photo & signature to exact KB, convert images to PDF, and compress PDFs.',
    keywords:
      'Edufills tools, photo resizer, signature resizer, image to PDF, PDF compressor, name and date on photo, exam form tools',
    h1: 'Online Document & Photo Tools for Exam Forms',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Format photos, signatures, and academic PDFs directly in your browser to meet exact NTA, SSC, UPSC, and university portal requirements.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Available Browser Tools</h2>
        <ul>
          <li><a href="/tools/photo-date"><strong>Name &amp; Date on Photo Maker</strong></a> — Add candidate name and date strip for passport or 4x6 postcard exam photos.</li>
          <li><a href="/tools/resizer"><strong>Photo &amp; Signature Resizer</strong></a> — Resize pixel dimensions and target KB size accurately.</li>
          <li><a href="/tools/pdf-maker"><strong>Image to PDF Maker</strong></a> — Combine JPG, PNG, and WEBP scans into a single clean PDF.</li>
          <li><a href="/tools/pdf-compressor"><strong>PDF Resizer &amp; Compressor</strong></a> — Shrink PDF file sizes cleanly inside your browser without uploading files to external servers.</li>
        </ul>
      </section>`,
  },
  {
    route: '/tools/photo-date',
    title: 'Name & Date on Photo Maker | Edufills Tools',
    description:
      'Create passport and 4x6 postcard photos with clear candidate Name and Date white strips and target KB limits for NTA NEET, JEE, SSC & Railway forms.',
    keywords:
      'name and date on photo, NEET photo maker, passport size photo date generator, 4x6 postcard photo maker, Edufills tools',
    h1: 'Name & Date on Photo Generator',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Generate compliant passport and postcard-size photos with a crisp Name &amp; Date strip and exact KB size directly in your browser for NEET UG, SSC, and state admission portals.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Supported Presets</h2>
        <ul>
          <li>NTA NEET UG Passport Photo (10 KB – 200 KB) &amp; 4x6 Postcard Photo.</li>
          <li>Custom font size, white footer strip height, and date formatting.</li>
          <li>Related tools: <a href="/tools/resizer">Photo &amp; Signature Resizer</a> | <a href="/tools/pdf-maker">Image to PDF Maker</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/tools/resizer',
    title: 'Photo & Signature Resizer | Edufills Tools',
    description:
      'Resize and compress passport photos and signatures to exact KB limits and dimensions for NTA, SSC, UPSC, and college portals.',
    keywords:
      'photo resizer, signature resizer, compress photo to 50KB, passport photo resizer, exam form photo resize, Edufills tools',
    h1: 'Photo & Signature Resizer',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Crop and compress student photographs and handwritten signatures to portal-exact dimensions and KB limits privately in your browser.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Key Capabilities</h2>
        <ul>
          <li>Instant KB target slider (10 KB to 200 KB+) and pixel/cm aspect presets.</li>
          <li>Privacy-first client-side canvas processing — images stay on your device.</li>
          <li>Explore <a href="/tools/photo-date">Name &amp; Date Photo Tool</a> | <a href="/tools/pdf-compressor">PDF Compressor</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/tools/pdf-maker',
    title: 'Image to PDF Maker | Convert JPG/PNG/WEBP to PDF | Edufills',
    description:
      'Convert JPG, PNG and WEBP scans into a single optimized exam-ready PDF directly in your browser with page size and KB targets.',
    keywords:
      'image to pdf, jpg to pdf, png to pdf, webp to pdf, image to pdf maker, exam form pdf maker, Edufills tools',
    h1: 'Image to PDF Maker',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Merge scanned marksheets, certificates, and ID proofs (JPG, PNG, WEBP) into one ordered A4 PDF file ready for online counselling and admission uploads.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Features</h2>
        <ul>
          <li>Multi-page ordering, margins, A4 fitting, and automatic compression control.</li>
          <li>Runs locally in your browser via JavaScript.</li>
          <li>See also: <a href="/tools/pdf-compressor">PDF Compressor</a> | <a href="/tools">All Edufills Tools</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/tools/pdf-compressor',
    title: 'PDF Resizer & Compressor | Edufills Tools',
    description:
      'Compress marksheet and certificate PDFs to target KB sizes directly in your browser for exam forms and scholarship portals.',
    keywords:
      'PDF compressor, PDF resizer, compress PDF to 100KB, reduce PDF size, exam form PDF compressor, Edufills tools',
    h1: 'PDF Resizer & Compressor',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Reduce oversized certificate, domicile, category, and marksheet PDFs cleanly to target portal KB limits directly in your browser without sending files to third-party servers.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Why Students Use It</h2>
        <ul>
          <li>Preset KB targets for NTA, state scholarship, and university document portals.</li>
          <li>Also check: <a href="/tools/pdf-maker">Image to PDF Maker</a> | <a href="/tools/resizer">Photo &amp; Signature Resizer</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/apply/neet',
    title: 'NEET UG 2027 Form Filling Help | Edufills',
    description:
      'Get expert online form filling help for NEET UG 2027 on Edufills. Transparent ₹50 service fee + official NTA exam fee. Always verify dates on exams.nta.ac.in.',
    keywords: 'NEET UG 2027 form filling, NEET online application, NEET registration help, Edufills',
    h1: 'NEET UG 2027 Online Form Filling Support',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Complete your NEET UG registration accurately with photo/signature compliance checks, category certificate review, and private in-app support on Edufills.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Cycle Info, Pricing &amp; Official Portal</h2>
        <ul>
          <li><strong>Official Schedule:</strong> To be announced / verify latest dates on <a href="https://exams.nta.ac.in/" target="_blank" rel="noopener noreferrer">NTA Official Exams Portal</a>.</li>
          <li><strong>Pricing:</strong> &#8377;50 Edufills service fee + official NTA application fee for your category.</li>
          <li>Next steps: <a href="/book-slot">Book a Dedicated Slot</a> | <a href="/college-predictor">NEET College Predictor</a> | <a href="/mock-test">NEET PYQ Mock Tests</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/apply/jee',
    title: 'JEE Main 2027 Form Filling Help | Edufills',
    description:
      'Get expert online form filling support for JEE Main 2027 on Edufills. Transparent ₹50 service fee + official NTA fee.',
    keywords: 'JEE Main 2027 form filling, JEE registration online, engineering entrance form, Edufills',
    h1: 'JEE Main 2027 Online Form Filling Support',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Get supervised assistance for JEE Main registration, Aadhaar/photo validation, session selection, and confirmation review on Edufills.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Cycle Info, Pricing &amp; Official Portal</h2>
        <ul>
          <li><strong>Official Schedule:</strong> To be announced / verify official bulletins at <a href="https://jeemain.nta.nic.in/" target="_blank" rel="noopener noreferrer">JEE Main Official Portal</a>.</li>
          <li><strong>Pricing:</strong> &#8377;50 Edufills service fee + official NTA exam fee.</li>
          <li><a href="/book-slot">Book Form Filling Slot</a> | <a href="/live-connect">Live Form Expert</a></li>
        </ul>
      </section>`,
  },
  {
    route: '/apply/cuet',
    title: 'CUET UG 2027 Form Filling Help | Edufills',
    description:
      'Get expert assistance for CUET UG 2027 application form filling, university/subject mapping & verification on Edufills. ₹50 service fee + official NTA fee.',
    keywords: 'CUET UG 2027 form filling, CUET application form, central university admission form, Edufills',
    h1: 'CUET UG 2027 Online Form Filling Support',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Avoid subject-mapping and university-selection errors while applying for CUET UG central and participating universities.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Cycle Info, Pricing &amp; Official Portal</h2>
        <ul>
          <li><strong>Official Schedule:</strong> To be announced / check updates on <a href="https://cuet.nta.nic.in/" target="_blank" rel="noopener noreferrer">CUET UG Official Website</a>.</li>
          <li><strong>Pricing:</strong> &#8377;50 Edufills service fee + official CUET application fee.</li>
          <li><a href="/book-slot">Book Form Filling Slot</a> | <a href="/exams">View Active Exam Deadlines</a></li>
        </ul>
      </section>`,
  },
  {
    route: '/apply/govt-college',
    title: '12th Govt College Form Support | Edufills',
    description:
      'Fill 12th Govt College & e-Pravesh admission forms accurately with Edufills expert assistance. ₹50 service fee + official portal fee.',
    keywords: '12th govt college admission form, MP e-Pravesh form filling, UG admission form help, Edufills',
    h1: '12th Govt College Admission Form Filling Support',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Complete undergraduate BA, B.Sc, B.Com, and state e-Pravesh college admission applications with college-preference guidance and document preparation.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Admissions Overview &amp; Pricing</h2>
        <ul>
          <li><strong>Pricing:</strong> &#8377;50 Edufills service fee + official college registration charge.</li>
          <li>Compare eligible degree colleges via <a href="/college-predictor">12th Board College Predictor</a> or <a href="/book-slot">Book Your Slot</a>.</li>
        </ul>
      </section>`,
  },
  {
    route: '/about',
    title: 'About Edufills | Trusted Exam Form Filling Support',
    description:
      "Learn about Edufills' mission to make NEET, JEE, CUET, college admission, and exam form filling simpler, safer, and less stressful for students across India.",
    keywords: 'About Edufills, Edufills team, exam form filling service, admission form help, student support India',
    h1: "India's Trusted Form Filling Support Platform",
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Skip the cyber cafe queue. Edufills helps Indian students complete complex NEET, JEE, CUET, scholarship, and university admission forms with privacy-first expert guidance.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Our Mission &amp; Safeguards</h2>
        <ul>
          <li><strong>Careful Pre-Submission Review:</strong> Category, academic marks, and document specifications are checked before final portal submission.</li>
          <li><strong>Privacy-First Document Access:</strong> Student documents stay private in Scan Vault unless explicitly shared with an assigned specialist via time-limited signed URLs.</li>
          <li><strong>Free Preparation Tools:</strong> Access our <a href="/college-predictor">5-Year College Predictor</a>, <a href="/mock-test">PYQ Mock Tests</a>, and <a href="/tools">Photo &amp; PDF Tools</a>.</li>
        </ul>
      </section>`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'About Edufills',
        url: `${SITE_URL}/about`,
        publisher: { '@type': 'Organization', name: 'Edufills', url: SITE_URL },
      },
    ],
  },
  {
    route: '/contact',
    title: 'Contact Edufills Support | Form Filling Help',
    description:
      'Need help with NEET, JEE, CUET, college admission, or exam form filling? Contact Edufills support via WhatsApp, call (+91 9752519051), or email (support@edufills.com).',
    keywords: 'Edufills contact number, Edufills support, form filling help, NEET form support, support@edufills.com',
    h1: 'Contact Edufills Support',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Need help with an application form, booking token, payment verification, or account request? Reach our support team directly:</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Official Support Channels</h2>
        <ul>
          <li><strong>Phone &amp; WhatsApp Support:</strong> <a href="tel:+919752519051">+91 9752519051</a> (Mon – Sat, 10:00 AM to 7:00 PM IST)</li>
          <li><strong>Email Support:</strong> <a href="mailto:support@edufills.com">support@edufills.com</a></li>
          <li><strong>Account Deletion Requests:</strong> <a href="/delete-account">edufills.com/delete-account</a></li>
        </ul>
      </section>`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: 'Contact Edufills Support',
        url: `${SITE_URL}/contact`,
        publisher: {
          '@type': 'Organization',
          name: 'Edufills',
          url: SITE_URL,
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: '+91-9752519051',
            email: 'support@edufills.com',
            contactType: 'customer support',
            areaServed: 'IN',
          },
        },
      },
    ],
  },
  {
    route: '/feedback',
    title: 'Feedback & Feature Suggestions | Edufills',
    description:
      'Share feedback, report bugs, or suggest new exam alerts and student tools for Edufills.',
    keywords: 'Edufills feedback, Edufills review, report bug, student suggestions',
    h1: 'Help Us Improve Edufills',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Tell us what worked smoothly, report any issue or broken link, or request upcoming entrance exams and cutoffs to add next.</p>
      <p>For urgent booking assistance, visit <a href="/contact">Contact Support</a>.</p>`,
  },
  {
    route: '/privacy-policy',
    title: 'Privacy Policy | Edufills',
    description:
      "Read Edufills' Privacy Policy covering student data, encrypted session OTP handling, expiring private Document Vault access, DPDP minor consent, and deletion.",
    keywords: 'Edufills privacy policy, data security, document safety, DPDP India, account deletion',
    h1: 'Privacy Policy',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p><strong>Last Updated: December 2026</strong></p>
      <p>At Edufills, we respect your privacy. This Privacy Policy explains how we collect, use, store, and protect your information when you use our website, mobile app, and form-filling support services.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>1. Information We Collect</h2>
        <ul>
          <li>Personal details such as name, date of birth, gender, and category.</li>
          <li>Contact details such as phone number, email address, and address.</li>
          <li>Academic records such as marksheets, scores, and qualification details.</li>
          <li>Uploaded documents such as photographs, signatures, IDs, and certificates.</li>
        </ul>
        <h2>2. How We Use Your Information</h2>
        <p>Your information is used strictly to provide requested services including form filling, document preparation, application support, communication, and service improvement. We never sell or rent personal data to third-party marketers.</p>
        <h2>3. Data Protection &amp; Private Vault Access</h2>
        <p>Requests run over HTTPS. New Student Document Vault uploads are stored privately and opened via time-limited signed download links strictly verified against document ownership or explicit booking share consent. Session OTPs shared in form chat are encrypted using AES-256-GCM and purged after verification. However, no internet system can be guaranteed 100% immune to every risk.</p>
        <h2>4. Sensitive Documents &amp; DPDP Act Minor Notice</h2>
        <p>Under India&apos;s Digital Personal Data Protection (DPDP) Act, students under 18 years of age must register and upload academic or identity documents only with the verifiable consent of a parent or legal guardian.</p>
        <h2>5. Account &amp; Data Deletion</h2>
        <p>You may permanently delete your account inside the mobile app (Profile &rarr; Delete Account) or via <a href="/delete-account">edufills.com/delete-account</a> or by emailing <a href="mailto:support@edufills.com">support@edufills.com</a>. Payment transaction IDs may be retained where legally required for Indian tax and financial compliance.</p>
        <h2>6. Contact Us</h2>
        <p>Privacy questions: <a href="mailto:support@edufills.com">support@edufills.com</a> or WhatsApp +91 9752519051.</p>
      </section>`,
  },
  {
    route: '/terms-and-conditions',
    title: 'Terms & Conditions | Edufills',
    description:
      "Read Edufills' Terms and Conditions governing online form filling assistance, service fees, mock tests, and official authority disclaimers.",
    keywords: 'Edufills terms and conditions, terms of service, online form filling terms, Edufills policy',
    h1: 'Terms & Conditions',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p><strong>Last Updated: March 2026</strong></p>
      <p>By accessing and using Edufills, you agree to these Terms and Conditions.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>1. Scope of Service</h2>
        <p>Edufills is an independent form filling, document formatting, and student support platform. Edufills is not affiliated with, endorsed by, or connected to any government body, NTA, CBSE, university, or official exam authority.</p>
        <h2>2. User Responsibilities</h2>
        <p>Users are responsible for providing accurate and complete personal and academic information. Edufills is not responsible for rejection or loss caused by inaccurate information submitted by users.</p>
        <h2>3. No Guarantee of Admission or Selection</h2>
        <p>Our role is limited to form-filling support and educational tools; we do not guarantee exam qualification, college seat allotment, scholarship approval, or employment.</p>
        <h2>4. Service Fees</h2>
        <p>Edufills charges an independent service fee (such as &#8377;50 per form-filling service) separate from official exam/university portal fees, which are payable by the user.</p>
        <h2>5. Official Portal Availability</h2>
        <p>Edufills is not liable for official website downtime, third-party payment gateway outages, or last-minute deadline revisions by conducting bodies.</p>
      </section>`,
  },
  {
    route: '/refund-policy',
    title: 'Refund & Cancellation Policy | Edufills',
    description:
      "Read Edufills' Refund and Cancellation Policy covering eligible refunds, non-refundable submitted applications, and 5–7 working day refund timelines.",
    keywords: 'Edufills refund policy, cancellation policy, online form filling refund, payment support',
    h1: 'Refund & Cancellation Policy',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p><strong>Last Updated: March 2026</strong></p>
      <p>Please read our refund and cancellation terms carefully before confirming a booking payment on Edufills.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>1. Eligible for Refund</h2>
        <ul>
          <li>If payment succeeded but our team could not initiate your requested service due to an issue on our side.</li>
          <li>If a duplicate payment was charged for the same booking token.</li>
          <li>If we fail to submit before the deadline due to a confirmed fault on our side.</li>
        </ul>
        <h2>2. Non-Refundable Scenarios</h2>
        <ul>
          <li>Once an application form has been submitted and official confirmation/receipt has been generated.</li>
          <li>If incorrect, incomplete, or misleading details were provided by the user.</li>
          <li>If the user cancels after the assigned specialist has already started processing the form.</li>
          <li>If the official exam portal crashed due to heavy deadline traffic beyond our control.</li>
        </ul>
        <h2>3. Refund Process &amp; Timeline</h2>
        <p>Email <a href="mailto:support@edufills.com">support@edufills.com</a> with your token number, registered contact, and payment receipt. Approved refunds are typically processed to the original payment method within <strong>5–7 working days</strong>.</p>
      </section>`,
  },
  {
    route: '/disclaimer',
    title: 'Official Disclaimer | Edufills',
    description:
      "Read Edufills' independent platform disclaimer regarding exam notifications, official conducting authority links, and historical cutoff predictions.",
    keywords: 'Edufills disclaimer, non-government disclaimer, independent form filling platform',
    h1: 'Official Disclaimer',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p><strong>Last Updated: December 2026</strong></p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>1. Independent Student Support Platform</h2>
        <p>Edufills (<strong>edufills.com</strong>) is an independent private platform and is <strong>not affiliated with, endorsed by, or connected to any government department, NTA, UPSC, SSC, CBSE, MCC, or university</strong>.</p>
        <h2>2. Exam Alerts &amp; Notifications</h2>
        <p>Schedules, fees, and eligibility summaries are curated from official notices for convenience. Students should verify every detail directly on the official authority portal before submitting any application.</p>
        <h2>3. College Predictor &amp; Mock Tests</h2>
        <p>Predictor outputs use historical cutoff data (2022–2026) and do not guarantee counselling allotment. PYQ mock tests are for educational practice only.</p>
        <h2>4. Corrections</h2>
        <p>Report any outdated link or discrepancy to <a href="mailto:support@edufills.com">support@edufills.com</a>.</p>
      </section>`,
  },
];

function replaceMetaTag(html, attrName, attrVal, content) {
  const escaped = escapeHtml(content);
  const regex = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*>`, 'i');
  const tag = `<meta ${attrName}="${attrVal}" content="${escaped}" />`;
  if (regex.test(html)) {
    return html.replace(regex, tag);
  }
  return html.replace('</head>', `    ${tag}\n  </head>`);
}

function buildRouteDocumentHtml(routeMeta) {
  return `<main style="padding: 28px 20px; max-width: 980px; margin: 0 auto; font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; color: #182430; background: #edf2ee;">
      <header style="border-bottom: 1px solid #d5dfd8; padding-bottom: 16px; margin-bottom: 24px;">
        <p style="margin: 0 0 8px; font-weight: 800; color: #059669; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em;">
          <img src="/edufill-brand-logo.svg?v=2" alt="Edufill / Edufills Official Logo" title="Edufill — Edufills Student Support Portal" width="36" height="36" style="vertical-align: middle; margin-right: 10px;" />
          Edufills (Edufill) Student Support Portal
        </p>
        <h1 style="margin: 0 0 12px; font-size: 28px; line-height: 1.25; color: #182430;">${escapeHtml(routeMeta.h1)}</h1>
      </header>
      ${routeMeta.bodyHtml}
      ${sharedFooterHtml()}
    </main>`;
}

function injectRouteSeo(baseHtml, routeMeta) {
  const canonicalUrl = `${SITE_URL}${routeMeta.route === '/' ? '/' : routeMeta.route}`;
  let html = baseHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(routeMeta.title)}</title>`);
  html = replaceMetaTag(html, 'name', 'title', routeMeta.title);
  html = replaceMetaTag(html, 'name', 'description', routeMeta.description);
  html = replaceMetaTag(html, 'name', 'keywords', routeMeta.keywords);
  html = replaceMetaTag(html, 'property', 'og:url', canonicalUrl);
  html = replaceMetaTag(html, 'property', 'og:title', routeMeta.title);
  html = replaceMetaTag(html, 'property', 'og:description', routeMeta.description);
  html = replaceMetaTag(html, 'property', 'og:image', routeMeta.image);
  html = replaceMetaTag(html, 'name', 'twitter:card', 'summary_large_image');
  html = replaceMetaTag(html, 'name', 'twitter:url', canonicalUrl);
  html = replaceMetaTag(html, 'name', 'twitter:title', routeMeta.title);
  html = replaceMetaTag(html, 'name', 'twitter:description', routeMeta.description);
  html = replaceMetaTag(html, 'name', 'twitter:image', routeMeta.image);

  const canonicalRegex = /<link\s+rel=["']canonical["'][^>]*>/i;
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`;
  html = canonicalRegex.test(html)
    ? html.replace(canonicalRegex, canonicalTag)
    : html.replace('</head>', `    ${canonicalTag}\n  </head>`);

  const extraSchemas = Array.isArray(routeMeta.jsonLd) ? [...routeMeta.jsonLd] : [];
  if (routeMeta.route !== '/') {
    const label = routeMeta.h1.split('—')[0].trim().slice(0, 60);
    extraSchemas.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: label, item: canonicalUrl },
      ],
    });
  }

  if (extraSchemas.length > 0) {
    const scripts = extraSchemas
      .map((schema) => `    <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`)
      .join('\n');
    html = html.replace('</head>', `${scripts}\n  </head>`);
  }

  const rootHtml = buildRouteDocumentHtml(routeMeta);
  html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${rootHtml}</div>`);
  return html;
}

function main() {
  const baseHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(baseHtmlPath)) {
    throw new Error(`${baseHtmlPath} not found. Run vite build first.`);
  }

  const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');

  const homeEnhanced = injectRouteSeo(baseHtml, {
    route: '/',
    title: 'Edufills | Online Form Filling & College Predictor 2027',
    description:
      'Fill NEET 2027, JEE Main 2027, CUET UG & college admission forms online with Edufills. Check exam alerts, official result links, 5-year college predictor & PYQ mock tests.',
    keywords:
      'Edufills, Edufill, online form filling, NEET 2027 application form, JEE Main 2027 registration, CUET form fill up, college predictor, student document vault',
    h1: 'Edufills (Edufill) — Online Form Filling & College Predictor',
    image: `${SITE_URL}/seo-banner.jpg`,
    bodyHtml: `
      <p>Skip cyber cafe queues with <strong>Edufills</strong> (also searched as <strong>Edufill</strong>): complete NEET, JEE, CUET, board, and university admission forms online with verified specialists (<strong>&#8377;50 service fee + official exam fee</strong>), private Document Vault protection, a 5-year (2022–2026) College Predictor, PYQ Mock Tests, and browser Photo/PDF utilities.</p>
      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 16px;">
        <h2>Explore Edufills (Edufill) Student Services &amp; Tools</h2>
        <ul>
          <li><a href="/exams"><strong>Latest Exam Alerts &amp; Deadlines</strong></a> — Verified exam schedules, category fee breakdowns, and official portal links.</li>
          <li><a href="/results"><strong>Official Exam Results Directory</strong></a> — Direct links to official conducting authority result portals.</li>
          <li><a href="/college-predictor"><strong>Free 5-Year College Predictor</strong></a> — Predict Safe, Target &amp; Dream colleges using 2022–2026 cutoffs.</li>
          <li><a href="/mock-test"><strong>Live PYQ Mock Tests</strong></a> — Attempt previous year NEET/JEE/CUET papers with NTA-style CBT interface.</li>
          <li><a href="/live-connect"><strong>Live Form Expert</strong></a> &amp; <a href="/book-slot"><strong>Book Slot</strong></a> — Guided online form filling (&#8377;50 service fee + official exam fee).</li>
          <li><a href="/tools"><strong>Document &amp; Photo Tools</strong></a> — Name &amp; Date on Photo Maker, Photo/Sign Resizer, Image to PDF Maker, PDF Compressor.</li>
          <li><a href="/blogs"><strong>Exam &amp; Counselling Guides</strong></a> — Step-by-step articles for Indian competitive exams.</li>
        </ul>
      </section>`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: 'Edufills',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/logo.png`,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-9752519051',
          email: 'support@edufills.com',
          contactType: 'customer support',
          areaServed: 'IN',
        },
      },
    ],
  });
  fs.writeFileSync(baseHtmlPath, homeEnhanced, 'utf8');

  for (const routeMeta of STATIC_ROUTES) {
    const cleanRel = routeMeta.route.replace(/^\/+/, '');
    const targetDir = path.join(DIST_DIR, cleanRel);
    fs.mkdirSync(targetDir, { recursive: true });
    const html = injectRouteSeo(baseHtml, routeMeta);
    fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
  }

  // Emit clean template module for Vercel serverless SSR (/exams, /results, /blogs, /mock-test, detail slugs & 404s)
  const templateOutPath = path.join(ROOT_DIR, 'api', '_template.js');
  const templateContent = `// Auto-generated by scripts/generate-seo-build.mjs\nexport const INDEX_HTML = ${JSON.stringify(baseHtml)};\n`;
  fs.writeFileSync(templateOutPath, templateContent, 'utf8');

  console.log(`Generated page-specific SEO HTML for ${STATIC_ROUTES.length + 1} routes in ${DIST_DIR} + api/_template.js`);
}

main();
