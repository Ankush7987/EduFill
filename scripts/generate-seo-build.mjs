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
    title: 'Latest Exam Forms & Deadlines 2026 | Edufills',
    description:
      'Find government and private exam deadlines, application fees, eligibility, and direct official links on Edufills.',
    keywords:
      'latest job updates, government jobs 2026, exam forms, admit card, SSC, Railway, NEET, Edufills, Edufill',
    h1: 'Latest Job Updates, Deadlines & Exam Forms',
    summary:
      'Explore active government and entrance exam notifications, eligibility, important dates, and direct application support on Edufills.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/results',
    title: 'Latest Exam Results & Official Links | Edufills',
    description:
      'Check Board, NEET, JEE, CUET, SSC, Railway, and University exam results with verified official portal links and step-by-step guides.',
    keywords:
      'exam results 2026, CBSE result, NTA result, sarkari result links, board result, university result, Edufills',
    h1: 'Latest Exam Results & Direct Official Portal Links',
    summary:
      'Find official result links, server status notices, required credentials, and step-by-step instructions on Edufills.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/blogs',
    title: 'Edufills Blog | Exam Updates & Guides 2026',
    description:
      'Read Edufills Blog for latest exam notifications, admit cards, results, college guides, and preparation tips for Indian students.',
    keywords:
      'Edufills blog, Edufill blog, exam updates, admit card news, result alerts, preparation tips, NEET guide, JEE guide, CUET updates',
    h1: 'Edufills Blog — Exam Updates & Preparation Guides',
    summary:
      'Read verified articles on competitive exams, application guides, college reviews, and career planning for students across India.',
    image: `${SITE_URL}/og-blog-listing.jpg`,
  },
  {
    route: '/college-predictor',
    title: 'Free NEET & 12th College Predictor | Edufills',
    description:
      'Enter your expected score or rank to predict suitable medical and graduation colleges using 2022–2026 state and All India cutoffs.',
    keywords:
      'NEET college predictor 2026, 12th board college predictor, MBBS college predictor, B.Sc admission predictor, cutoff rank predictor, Edufills, Edufill',
    h1: 'Free NEET & 12th Board College Predictor 2026',
    summary:
      'Predict suitable medical and degree colleges based on your expected NEET score, All India Rank, or 12th board percentage.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/mock-test',
    title: 'Free NEET & JEE PYQ Mock Tests | Edufills',
    description:
      'Practice NEET, JEE & CUET previous year question (PYQ) papers in an NTA-style CBT mock test interface with instant scorecards.',
    keywords:
      'Live Mock Test, NEET PYQ mock test, JEE Main PYQ CBT, CUET mock test free, Edufills',
    h1: 'Free Live PYQ Mock Test Engine',
    summary:
      'Attempt previous year question papers with real exam timer, NTA marking scheme, instant scorecard, and step-by-step solutions.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/offline-camp',
    title: 'Edufills Offline Camp | Forms & Counselling',
    description:
      'Join Edufills Offline Camp for error-free NEET form filling, mini mock tests, document scanning, slot booking & college counselling.',
    keywords:
      'Edufills offline camp, Edufill offline camp, NEET form filling camp, NEET mock test camp, score and save challenge, college counselling camp',
    h1: 'Edufills Offline Support Camp — Form Filling, Mock Tests & Counselling',
    summary:
      'Complete exam forms error-free, scan documents, attempt mini mock tests, and get 1-to-1 college counselling at Edufills Offline Camp.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/book-slot',
    title: 'Book Form Filling Slot Online | Edufills',
    description:
      'Book an Edufills expert time slot for NEET, JEE, CUET & college admission form filling and photo/signature verification.',
    keywords:
      'Edufills slot booking, Edufill slot booking, exam form filling slot, NEET form help, JEE form help, CUET form booking, admission form support',
    h1: 'Book Your Form-Filling Slot',
    summary:
      'Reserve a dedicated time slot with Edufills experts to complete your exam or college admission form accurately.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/live-connect',
    title: 'Live Form Expert | Safe Form Filling | Edufills',
    description:
      'Connect with Edufills live form experts for NEET, JEE, CUET & admission form filling with encrypted chat and OTP privacy.',
    keywords:
      'live form expert, online form filling expert, NEET form filling help, JEE form expert, privacy-first form filling, Edufills, Edufill',
    h1: 'Connect With an Edufills Live Form Expert',
    summary:
      'Fill exam and admission forms online with verified Edufills experts via privacy-first in-app chat without sharing your phone number.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/campus-drive',
    title: 'Campus Drive & Institute Camps | Edufills',
    description:
      'Partner with Edufills to organize error-free campus form-filling drives, document verification camps, and mock test arenas.',
    keywords:
      'Edufills campus drive, Edufill campus drive, B2B institute partnership, bulk form filling camp, coaching center tie-up, NEET camp',
    h1: 'Edufills Campus Drive & Institute Partnerships',
    summary:
      'Request an Edufills form-filling and student support camp at your school, college, or coaching institute.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools',
    title: 'Free Exam Photo & PDF Tools | Edufills',
    description:
      'Use free Edufills tools for exam forms: add name and date on photo, resize photo and signature, convert image to PDF, and compress PDFs.',
    keywords:
      'Edufills tools, Edufill tools, photo resizer, signature resizer, image to PDF, PDF compressor, name and date on photo, exam form tools',
    h1: 'Free Online Document & Photo Tools for Exam Forms',
    summary:
      'Format passport photos with name & date, resize signatures to exact KB, convert images to PDF, and compress PDFs right in your browser.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/tools/photo-date',
    title: 'Name & Date on Photo Maker | Edufills Tools',
    description:
      'Free Name & Date on Photo Maker for NEET UG, JEE, SSC & Railway forms with clean white strip and target KB size.',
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
    title: 'NEET UG 2026 Form Filling Help | Edufills',
    description:
      'Let Edufills experts fill your NEET UG 2026 admission form online with photo/signature formatting and privacy-first support.',
    keywords: 'NEET UG 2026 form filling, NEET online application, NEET registration help, Edufills',
    h1: 'NEET UG 2026 Online Form Filling Support',
    summary:
      'Complete your NEET UG 2026 application form online with verified Edufills experts and document verification.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/jee',
    title: 'JEE Main 2026 Form Filling Help | Edufills',
    description:
      'Let Edufills experts fill your JEE Main 2026 registration form online with document formatting and verification.',
    keywords: 'JEE Main 2026 form filling, JEE registration online, engineering entrance form, Edufills',
    h1: 'JEE Main 2026 Online Form Filling Support',
    summary:
      'Get expert assistance for JEE Main 2026 form submission, photo/signature resizing, and verification.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/cuet',
    title: 'CUET UG 2026 Form Filling Help | Edufills',
    description:
      'Let Edufills experts fill your CUET UG 2026 application form online with university subject mapping and verification.',
    keywords: 'CUET UG 2026 form filling, CUET application form, central university admission form, Edufills',
    h1: 'CUET UG 2026 Online Form Filling Support',
    summary:
      'Fill your CUET UG 2026 university admission form accurately with subject mapping and document support.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/apply/govt-college',
    title: '12th Govt College Form Support | Edufills',
    description:
      'Let Edufills experts fill your 12th Govt College & e-Pravesh admission forms accurately with document preparation.',
    keywords: '12th govt college admission form, MP e-Pravesh form filling, UG admission form help, Edufills',
    h1: '12th Govt College Admission Form Filling Support',
    summary:
      'Apply for government college UG admissions and e-Pravesh counselling with Edufills expert guidance.',
    image: `${SITE_URL}/seo-banner.jpg`,
  },
  {
    route: '/vault',
    title: 'Edufills Document Vault | Exam Docs Locker',
    description:
      'Store your passport photo, signature, 10th & 12th marksheets, and certificates securely in Edufills Document Vault.',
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

function buildInitialRootHtml(routeMeta) {
  return `<main style="padding: 28px 20px; max-width: 980px; margin: 0 auto; font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; color: #182430; background: #edf2ee;">
      <header style="border-bottom: 1px solid #d5dfd8; padding-bottom: 16px; margin-bottom: 24px;">
        <p style="margin: 0 0 8px; font-weight: 800; color: #059669; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em;">Edufills Student Support Portal</p>
        <h1 style="margin: 0 0 12px; font-size: 28px; line-height: 1.25; color: #182430;">${escapeHtml(routeMeta.h1)}</h1>
        <p style="margin: 0; font-size: 16px; color: #324150;">${escapeHtml(routeMeta.summary)}</p>
      </header>

      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 20px;">
        <h2 style="margin: 0 0 10px; font-size: 20px; color: #182430;">Online Form Filling, Cutoffs &amp; Exam Preparation on Edufills</h2>
        <p style="margin: 0 0 12px; color: #324150;">
          Edufills helps Indian students prepare and submit NEET UG, JEE Main, CUET UG, board, scholarship, and university admission forms with privacy-first expert support. Instead of sharing personal phone numbers or OTPs at public cyber cafes, students connect via secure in-app chat, track each form stage in real time, and verify every application detail before submission.
        </p>
        <p style="margin: 0; color: #324150;">
          Students can also check 5-year college cutoff trends (2022–2026) using our Rank-wise and Marks-wise College Predictor, practice previous year question papers in a timed CBT Mock Test engine with clear mathematical formulas, and format passport photos with Name and Date strips or exact KB dimensions directly in their browser.
        </p>
      </section>

      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 20px;">
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #182430;">Core Edufills Tools &amp; Services</h2>
        <ul style="margin: 0; padding-left: 20px; color: #324150;">
          <li><a href="/live-connect">Live Form Expert</a> — Privacy-first guided online form filling without sharing your personal mobile number.</li>
          <li><a href="/book-slot">Book Form-Filling Slot</a> — Schedule dedicated form-filling assistance for NEET, JEE, CUET, and college admissions.</li>
          <li><a href="/college-predictor">Free 5-Year College Predictor</a> — Analyze Safe, Target, and Dream colleges with 2022–2026 cutoffs and official college URLs.</li>
          <li><a href="/exams">Latest Exam Alerts &amp; Deadlines</a> — Verified application schedules, category fee breakdowns, and official links.</li>
          <li><a href="/results">Exam Results Directory</a> — Direct links to official conducting authority result portals with required login instructions.</li>
          <li><a href="/mock-test">Live PYQ Mock Tests</a> — Practice NTA-style online tests with instant scorecards and formula rendering.</li>
          <li><a href="/tools">Student Document Tools</a> — Use <a href="/tools/photo-date">Name &amp; Date on Photo Maker</a>, <a href="/tools/resizer">Photo &amp; Signature Resizer</a>, <a href="/tools/pdf-maker">Image to PDF Maker</a>, and <a href="/tools/pdf-compressor">PDF Compressor</a>.</li>
          <li><a href="/blogs">Edufills Guides &amp; Blogs</a> — Preparation checklists, counselling guides, and exam application articles.</li>
        </ul>
      </section>

      <section style="background: #f7f9f6; border: 1px solid #d5dfd8; border-radius: 16px; padding: 20px; margin-bottom: 20px;">
        <h2 style="margin: 0 0 10px; font-size: 18px; color: #182430;">Official Conducting Authority References &amp; Disclaimer</h2>
        <p style="margin: 0 0 12px; color: #324150;">
          <strong>Independent Platform Notice:</strong> Edufills is an independent private student support platform and is not affiliated with NTA, UPSC, SSC, NMC, MCC, or any central or state government authority. Students should always verify final official notifications on the conducting body websites:
          <a href="https://exams.nta.ac.in/" target="_blank" rel="noopener noreferrer">NTA Exams Portal</a>,
          <a href="https://mcc.nic.in/" target="_blank" rel="noopener noreferrer">MCC Counselling</a>,
          <a href="https://upsc.gov.in/" target="_blank" rel="noopener noreferrer">UPSC Official Site</a>, and
          <a href="https://ssc.gov.in/" target="_blank" rel="noopener noreferrer">SSC Official Portal</a>.
        </p>
        <nav aria-label="Edufills Footer Navigation" style="font-size: 14px;">
          <a href="/">Home</a> |
          <a href="/about">About Us</a> |
          <a href="/contact">Contact Support</a> |
          <a href="/privacy-policy">Privacy Policy</a> |
          <a href="/terms-and-conditions">Terms &amp; Conditions</a> |
          <a href="/refund-policy">Refund Policy</a> |
          <a href="/disclaimer">Disclaimer</a> |
          <a href="https://www.instagram.com/edufills/" target="_blank" rel="noopener noreferrer">Instagram</a> |
          <a href="https://youtube.com/@edufills" target="_blank" rel="noopener noreferrer">YouTube</a> |
          <a href="https://whatsapp.com/channel/0029VbE7RxoDzgTD2CJJkv1R" target="_blank" rel="noopener noreferrer">WhatsApp Channel</a>
        </nav>
      </section>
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

  const rootHtml = buildInitialRootHtml(routeMeta);
  html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${rootHtml}</div>`);
  return html;
}

function main() {
  const baseHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(baseHtmlPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');

  const rootEnhanced = injectRouteSeo(baseHtml, {
    route: '/',
    title: 'Edufills | Online Form Filling & College Predictor',
    description:
      'Fill NEET, JEE, CUET & Govt Exam forms online with Edufills. Check exam alerts, official result links, 5-year college predictor & live PYQ mock tests.',
    keywords:
      'Edufills, Edufill, online form filling, NEET 2026 application form, JEE Main registration, CUET form fill up, college predictor, student document vault',
    h1: 'Edufills — Online Form Filling & College Predictor',
    summary:
      'Skip the cyber cafe queue! Fill NEET, JEE, CUET & College admission forms with privacy-first expert support, use our Free 5-Year College Predictor, Document Tools & Live PYQ Mock Tests.',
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
