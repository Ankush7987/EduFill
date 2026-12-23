import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const SITE_URL = (process.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

const STATIC_ROUTES = [
  {
    route: '/exams',
    title: 'Latest Job Updates & Exam Forms 2026 | Edufills',
    description:
      'Find government and private jobs, application deadlines, eligibility, exam dates and verified job updates in one place. Apply online instantly.',
    keywords:
      'latest job updates, government jobs 2026, private jobs, exam forms, admit card, result, SSC, Railway, Banking, NEET, Edufills, Edufill',
    h1: 'Latest Job Updates, Deadlines & Exam Forms',
    summary:
      'Explore active government and entrance exam notifications, eligibility, important dates, and direct application support on Edufills.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/results',
    title: 'Latest Exam Results 2026 — Board, Entrance & Sarkari Links | Edufills',
    description:
      'Check declared and expected Board, NEET, JEE, CUET, SSC, Railway, Sarkari and University exam results with verified official links and step-by-step guides.',
    keywords:
      'exam results 2026, CBSE result, NTA result, sarkari result links, board result, university result, Edufills',
    h1: 'Latest Exam Results & Direct Official Portal Links',
    summary:
      'Find official result links, server status notices, required credentials, and step-by-step instructions on Edufills.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/blogs',
    title: 'Edufills Blog | Latest Exam Updates, Results & Preparation Tips 2026',
    description:
      'Stay ahead with Edufills Blog — latest exam notifications, admit cards, results, job alerts, college reviews, and preparation tips for Indian students.',
    keywords:
      'Edufills blog, Edufill blog, exam updates, admit card news, result alerts, preparation tips, NEET guide, JEE guide, CUET updates',
    h1: 'Edufills Blog — Exam Updates & Preparation Guides',
    summary:
      'Read verified articles on competitive exams, application guides, college reviews, and career planning for students across India.',
    image: `${SITE_URL}/og-blog-listing.jpg`,
  },
  {
    route: '/college-predictor',
    title: 'Free NEET & 12th Board College Predictor 2026 | Edufills',
    description:
      'Enter your expected score or rank to instantly predict your dream medical or graduation college. Accurate state quota and All India Rank cutoffs for MBBS, BDS, B.Sc & B.Com.',
    keywords:
      'NEET college predictor 2026, 12th board college predictor, MBBS college predictor, B.Sc admission predictor, cutoff rank predictor, Edufills, Edufill',
    h1: 'Free NEET & 12th Board College Predictor 2026',
    summary:
      'Predict suitable medical and degree colleges based on your expected NEET score, All India Rank, or 12th board percentage.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/mock-test',
    title: 'Free NEET & JEE PYQ Mock Test Engine 2026 | Edufills',
    description:
      'Practice NEET, JEE & CUET previous year question (PYQ) papers in a real NTA-style CBT mock test interface with instant scorecards and bilingual solutions.',
    keywords:
      'Live Mock Test, NEET PYQ mock test, JEE Main PYQ CBT, CUET mock test free, Edufills',
    h1: 'Free Live PYQ Mock Test Engine',
    summary:
      'Attempt previous year question papers with real exam timer, NTA marking scheme, instant scorecard, and step-by-step solutions.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/offline-camp',
    title: 'Edufills Offline Camp | NEET Form Filling, Mock Tests & Counselling',
    description:
      'Join Edufills Offline Camp for error-free NEET form filling, 15-minute Score & Save mock test challenge, document scanning, smart slot booking & college counselling.',
    keywords:
      'Edufills offline camp, Edufill offline camp, NEET form filling camp, NEET mock test camp, score and save challenge, college counselling camp',
    h1: 'Edufills Offline Support Camp — Form Filling, Mock Tests & Counselling',
    summary:
      'Complete exam forms error-free, scan documents, attempt mini mock tests, and get 1-to-1 college counselling at Edufills Offline Camp.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/book-slot',
    title: 'Book Your Slot | Online & Camp Form Filling Support | Edufills',
    description:
      'Book an Edufills expert time slot for NEET, JEE, CUET & college admission form filling, photo/signature formatting, and document verification without waiting in queues.',
    keywords:
      'Edufills slot booking, Edufill slot booking, exam form filling slot, NEET form help, JEE form help, CUET form booking, admission form support',
    h1: 'Book Your Form-Filling Slot',
    summary:
      'Reserve a dedicated time slot with Edufills experts to complete your exam or college admission form accurately.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/live-connect',
    title: 'Live Form Expert | Privacy-First Online Form Filling | Edufills',
    description:
      'Connect instantly with Edufills verified live form experts for NEET, JEE, CUET & college admission form filling with encrypted in-app chat, OTP safety, and document support.',
    keywords:
      'live form expert, online form filling expert, NEET form filling help, JEE form expert, privacy-first form filling, Edufills, Edufill',
    h1: 'Connect With an Edufills Live Form Expert',
    summary:
      'Fill exam and admission forms online with verified Edufills experts via privacy-first in-app chat without sharing your phone number.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/campus-drive',
    title: 'Campus Drive & Institute Form-Filling Partnerships | Edufills',
    description:
      'Partner with Edufills to organize error-free campus form-filling drives, document verification camps, PYQ mock test arenas, and admission support at your school or coaching institute.',
    keywords:
      'Edufills campus drive, Edufill campus drive, B2B institute partnership, bulk form filling camp, coaching center tie-up, NEET camp',
    h1: 'Edufills Campus Drive & Institute Partnerships',
    summary:
      'Request an Edufills form-filling and student support camp at your school, college, or coaching institute.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools',
    title: 'Edufills Tools | Free Photo Resizer, PDF Maker & Document Tools',
    description:
      'Use free Edufills tools for exam forms: add name and date on photo, resize photo and signature, convert image to PDF, and compress PDF files online.',
    keywords:
      'Edufills tools, Edufill tools, photo resizer, signature resizer, image to PDF, PDF compressor, name and date on photo, exam form tools',
    h1: 'Free Online Document & Photo Tools for Exam Forms',
    summary:
      'Format passport photos with name & date, resize signatures to exact KB, convert images to PDF, and compress PDFs right in your browser.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools/photo-date',
    title: 'Name & Date on Photo Generator for NEET, JEE & Govt Exams | Edufills Tools',
    description:
      'Free online Name & Date on Photo Maker for NEET UG, JEE, SSC & Railway forms. Automatically add white strip with student name, date, white background & exact KB size.',
    keywords:
      'name and date on photo, NEET photo maker with name and date, passport size photo date generator, 4x6 postcard photo maker, SSC photo date tool',
    h1: 'Name & Date on Photo Generator',
    summary:
      'Create official passport and 4x6 postcard photos with name & date strip and target KB compression for NEET, JEE, and govt forms.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools/resizer',
    title: 'Photo & Signature Resizer | Edufills Tools',
    description:
      'Resize and compress passport photos and signatures to exact KB sizes for government exam forms, admission forms and document uploads.',
    keywords:
      'photo resizer, signature resizer, compress photo to 50KB, passport photo resizer, exam form photo resize, Edufills tools',
    h1: 'Photo & Signature Resizer',
    summary:
      'Resize and compress passport photos and signatures to exact KB limits required by NTA, SSC, UPSC, and college portals.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools/pdf-maker',
    title: 'Image to PDF Maker | Convert JPG/PNG/WEBP to PDF | Edufills',
    description:
      'Convert JPG, PNG and WEBP images into one optimized PDF directly in your browser. Choose page size, margins and target KB for exam form uploads.',
    keywords:
      'image to pdf, jpg to pdf, png to pdf, webp to pdf, image to pdf maker, exam form pdf maker, Edufills tools',
    h1: 'Image to PDF Maker',
    summary:
      'Merge JPG, PNG, and WEBP scans into a single clean PDF with target KB optimization inside your browser.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools/pdf-compressor',
    title: 'PDF Resizer & Compressor | Edufills Tools',
    description:
      'Compress PDF files to target KB sizes directly in your browser for exam forms, government forms, scholarship forms and document uploads.',
    keywords:
      'PDF compressor, PDF resizer, compress PDF to 100KB, reduce PDF size, exam form PDF compressor, Edufills tools',
    h1: 'PDF Resizer & Compressor',
    summary:
      'Reduce PDF file size to match portal upload limits privately in your browser without uploading documents to third-party servers.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/neet',
    title: 'Fill NEET UG 2026 Application Form Online Error-Free | Edufills',
    description:
      'Skip the cyber cafe queue! Let Edufills experts fill your NEET UG 2026 admission form with 100% accuracy and zero rejection support.',
    keywords: 'NEET UG 2026 form filling, NEET online application, NEET registration help, Edufills',
    h1: 'NEET UG 2026 Online Form Filling Support',
    summary:
      'Complete your NEET UG 2026 application form online with verified Edufills experts and document verification.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/jee',
    title: 'Fill JEE Main 2026 Application Form Online Error-Free | Edufills',
    description:
      'Skip the cyber cafe queue! Let Edufills experts fill your JEE Main 2026 registration form with 100% accuracy and document formatting.',
    keywords: 'JEE Main 2026 form filling, JEE registration online, engineering entrance form, Edufills',
    h1: 'JEE Main 2026 Online Form Filling Support',
    summary:
      'Get expert assistance for JEE Main 2026 form submission, photo/signature resizing, and verification.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/cuet',
    title: 'Fill CUET UG 2026 Application Form Online Error-Free | Edufills',
    description:
      'Skip the cyber cafe queue! Let Edufills experts fill your CUET UG 2026 application form with perfect subject mapping and verification.',
    keywords: 'CUET UG 2026 form filling, CUET application form, central university admission form, Edufills',
    h1: 'CUET UG 2026 Online Form Filling Support',
    summary:
      'Fill your CUET UG 2026 university admission form accurately with subject mapping and document support.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/govt-college',
    title: 'Fill 12th Govt College Admission Form Online Error-Free | Edufills',
    description:
      'Skip the cyber cafe queue! Let Edufills experts fill your 12th Govt College & e-Pravesh admission forms with 100% accuracy.',
    keywords: '12th govt college admission form, MP e-Pravesh form filling, UG admission form help, Edufills',
    h1: '12th Govt College Admission Form Filling Support',
    summary:
      'Apply for government college UG admissions and e-Pravesh counselling with Edufills expert guidance.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/vault',
    title: 'Edufills Student Document Vault | Secure Exam Document Locker',
    description:
      'Store your passport photo, signature, 10th & 12th marksheets, Aadhaar, caste & domicile certificates securely in Edufills Document Vault for fast exam form filling.',
    keywords:
      'Edufills document vault, Edufill document vault, student document locker, exam form document storage, secure marksheet vault',
    h1: 'Edufills Student Document Vault',
    summary:
      'Keep your exam photos, signatures, marksheets, and certificates organized securely in one place for instant form filling.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/about',
    title: 'About Edufills | Trusted Exam Form Filling Support',
    description:
      "Learn about Edufills' mission to make NEET, JEE, CUET, college admission, and exam form filling simpler, safer, and less stressful for students across India.",
    keywords: 'About Edufills, Edufills team, Edufill, exam form filling service, admission form help, student support India',
    h1: "India's Trusted Form Filling Support Platform",
    summary:
      'Edufills simplifies exam and admission form filling for Indian students with privacy-first expert support, document tools, and mock tests.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/contact',
    title: 'Contact Edufills Support | Form Filling Help',
    description:
      'Need help with NEET, JEE, CUET, college admission, or exam form filling? Contact Edufills support via WhatsApp, call, or email.',
    keywords: 'Edufills contact number, Edufills support, Edufill, form filling help, NEET form support, JEE registration assistance',
    h1: 'Contact Edufills Support',
    summary:
      'Reach Edufills support at +91 97525 19051 or support@edufills.com for exam form filling, slot booking, and admission help.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/feedback',
    title: 'Feedback & Feature Suggestions | Edufills',
    description:
      'Help us improve Edufills by sharing your review, reporting bugs, or suggesting new student tools and exam updates.',
    keywords: 'Edufills feedback, Edufills review, Edufill feedback, report bug, student suggestions',
    h1: 'Help Us Improve Edufills',
    summary: 'Share your feedback, bug reports, or feature ideas directly with the Edufills product team.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/privacy-policy',
    title: 'Privacy Policy | Edufills',
    description:
      "Read Edufills' Privacy Policy to understand how we collect, use, store, and protect student information and uploaded documents.",
    keywords: 'Edufills privacy policy, data security, document safety, student data protection',
    h1: 'Privacy Policy',
    summary: 'How Edufills collects, protects, and handles student details and documents with privacy-first safeguards.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/terms-and-conditions',
    title: 'Terms & Conditions | Edufills',
    description:
      "Read Edufills' Terms and Conditions for online form filling, student support, mock tests, and related services.",
    keywords: 'Edufills terms and conditions, terms of service, online form filling terms',
    h1: 'Terms & Conditions',
    summary: 'Terms governing use of Edufills form-filling assistance, student tools, college predictor, and mock tests.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/refund-policy',
    title: 'Refund & Cancellation Policy | Edufills',
    description:
      "Read Edufills' Refund and Cancellation Policy for online form filling and related student support services.",
    keywords: 'Edufills refund policy, cancellation policy, online form filling refund',
    h1: 'Refund & Cancellation Policy',
    summary: 'Eligibility, timeline, and cancellation rules for Edufills form-filling and student support services.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/disclaimer',
    title: 'Disclaimer | Edufills',
    description:
      "Read Edufills' official disclaimer regarding independent online form filling services, exam notifications, college predictor estimates, and third-party official portals.",
    keywords: 'Edufills disclaimer, independent form filling platform, exam notification disclaimer',
    h1: 'Official Disclaimer',
    summary: 'Edufills is an independent student support platform and is not affiliated with any government authority.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/delete-account',
    title: 'Delete Account & Data | Edufills',
    description:
      'Request permanent deletion of your Edufills mobile app and web account, profile details, Scan Vault documents, and personal data.',
    keywords: 'Edufills delete account, data deletion request, privacy request',
    h1: 'Delete Your Edufills Account & Personal Data',
    summary: 'Self-service and web-based account & data deletion request form for Edufills users.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
];

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function replaceMetaTag(html, attrName, attrVal, content) {
  const escaped = escapeHtml(content);
  const regex = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*>`, 'i');
  const tag = `<meta ${attrName}="${attrVal}" content="${escaped}" />`;
  if (regex.test(html)) {
    return html.replace(regex, tag);
  }
  return html.replace('</head>', `    ${tag}\n  </head>`);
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

  const noscriptBlock = `<noscript>
      <main style="padding: 24px; max-width: 960px; margin: 0 auto; font-family: sans-serif; line-height: 1.6;">
        <h1>${escapeHtml(routeMeta.h1)}</h1>
        <p>${escapeHtml(routeMeta.summary)}</p>
        <p><strong>Platform Notice:</strong> Edufills is an independent student assistance portal in India (not affiliated with NTA, UPSC, SSC, or any government body). Always verify final notices on official conducting portals linked inside each page.</p>
        <nav aria-label="Edufills Links">
          <a href="/">Home</a> |
          <a href="/exams">Latest Exams</a> |
          <a href="/results">Exam Results</a> |
          <a href="/blogs">Blogs</a> |
          <a href="/college-predictor">College Predictor</a> |
          <a href="/mock-test">Mock Tests</a> |
          <a href="/tools">Document Tools</a> |
          <a href="/offline-camp">Offline Camp</a> |
          <a href="/book-slot">Book Slot</a> |
          <a href="/disclaimer">Disclaimer</a>
        </nav>
      </main>
    </noscript>`;

  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, noscriptBlock);
  return html;
}

function main() {
  const baseHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(baseHtmlPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');

  // Enhance root index.html noscript with crawlable links too
  const rootEnhanced = injectRouteSeo(baseHtml, {
    route: '/',
    title: "Edufills | India's #1 Online Form Filling, College Predictor & PYQ Mock Tests",
    description:
      'Skip the cyber cafe queue! Fill NEET, JEE, CUET & College admission forms with 100% accuracy. Use our Free College Predictor & Live Mock Tests.',
    keywords:
      'Edufills, Edufill, online form filling, NEET 2026 application form, JEE Main registration, CUET form fill up, dream college predictor, online cyber cafe, student document vault',
    h1: "Edufills | India's #1 Online Form Filling & College Predictor",
    summary:
      'Skip the cyber cafe queue! Fill NEET, JEE, CUET & College admission forms with 100% accuracy. Use our Free College Predictor, Free Document Tools & Live PYQ Mock Tests.',
    image: `${SITE_URL}/seo-banner.jpg`,
  });
  fs.writeFileSync(baseHtmlPath, rootEnhanced, 'utf8');

  for (const routeMeta of STATIC_ROUTES) {
    const cleanRel = routeMeta.route.replace(/^\/+/, '');
    const targetDir = path.join(DIST_DIR, cleanRel);
    fs.mkdirSync(targetDir, { recursive: true });
    const html = injectRouteSeo(baseHtml, routeMeta);
    fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
  }

  // Emit template module for Vercel serverless dynamic SEO routes (/blog/:slug, /exam/:slug)
  const templateOutPath = path.join(ROOT_DIR, 'api', '_template.js');
  const templateContent = `// Auto-generated by scripts/generate-seo-build.mjs\nexport const INDEX_HTML = ${JSON.stringify(baseHtml)};\n`;
  fs.writeFileSync(templateOutPath, templateContent, 'utf8');

  console.log(`Generated SEO static HTML for ${STATIC_ROUTES.length} routes + api/_template.js`);
}

main();
