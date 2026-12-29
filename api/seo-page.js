import fs from 'node:fs';
import path from 'node:path';
import {
  buildDatesTimeline,
  extractHttpsHost,
  formatExamDate,
  getPrimaryCategory,
  isSafeHttpsUrl,
  parseKVField,
  parseListField,
} from '../src/utils/examFormatters.js';
import { buildExamAutoSeo, buildExamFaqs } from '../src/utils/examSeoHelpers.js';

const SITE_URL = (process.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');

function resolveServerApiBase() {
  const explicit = (process.env.VITE_API_BASE_URL || process.env.API_BASE_URL || process.env.VITE_API_URL || '').trim();
  if (explicit) return explicit.replace(/\/$/, '');
  // Never hit production API silently in Vercel Preview environments
  if (process.env.VERCEL_ENV === 'preview') return '';
  return 'https://edufill-server.onrender.com';
}

const API_BASE = resolveServerApiBase();

// Short-lived serverless RAM cache so slow backend cold-starts do not stall repeated SSR hits
const ssrMemoryCache = new Map();
const SSR_CACHE_TTL_MS = 5 * 60 * 1000;
const SSR_CACHE_MAX = 80;

function getMemoryCached(key) {
  const entry = ssrMemoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    ssrMemoryCache.delete(key);
    return null;
  }
  return entry.value;
}

function setMemoryCached(key, value) {
  if (ssrMemoryCache.size >= SSR_CACHE_MAX) {
    const oldestKey = ssrMemoryCache.keys().next().value;
    if (oldestKey) ssrMemoryCache.delete(oldestKey);
  }
  ssrMemoryCache.set(key, { value, expiresAt: Date.now() + SSR_CACHE_TTL_MS });
}

async function loadIndexTemplate() {
  try {
    const mod = await import('./_template.js');
    if (mod?.INDEX_HTML) return mod.INDEX_HTML;
  } catch {
    // Fallback if _template.js was not generated prior to function bundling
  }

  try {
    const distPath = path.join(process.cwd(), 'dist', 'index.html');
    if (fs.existsSync(distPath)) return fs.readFileSync(distPath, 'utf8');
  } catch {
    // Ignore filesystem miss
  }

  return '<!DOCTYPE html><html lang="en-IN"><head><meta charset="UTF-8" /><title>Edufills</title></head><body><div id="root"></div></body></html>';
}

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const stripTags = (html = '') =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const slugifyTitle = (text = '') =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

function replaceMetaTag(html, attrName, attrVal, content) {
  const escaped = escapeHtml(content);
  const regex = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*>`, 'i');
  const tag = `<meta ${attrName}="${attrVal}" content="${escaped}" />`;
  if (regex.test(html)) return html.replace(regex, tag);
  return html.replace('</head>', `    ${tag}\n  </head>`);
}

function injectHeadMeta(baseHtml, { title, description, keywords, canonicalUrl, image, type = 'website', robots = 'index, follow, max-image-preview:large', jsonLd = [], rootHtml = '', ssrPayload = null }) {
  let html = baseHtml;
  const safeDesc = String(description || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const safeImage = image && /^https?:\/\//i.test(image) ? image : `${SITE_URL}/seo-banner.jpg`;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = replaceMetaTag(html, 'name', 'title', title);
  html = replaceMetaTag(html, 'name', 'description', safeDesc);
  if (keywords) html = replaceMetaTag(html, 'name', 'keywords', keywords);
  html = replaceMetaTag(html, 'name', 'robots', robots);
  html = replaceMetaTag(html, 'property', 'og:type', type);
  html = replaceMetaTag(html, 'property', 'og:url', canonicalUrl);
  html = replaceMetaTag(html, 'property', 'og:title', title);
  html = replaceMetaTag(html, 'property', 'og:description', safeDesc);
  html = replaceMetaTag(html, 'property', 'og:image', safeImage);
  html = replaceMetaTag(html, 'name', 'twitter:card', 'summary_large_image');
  html = replaceMetaTag(html, 'name', 'twitter:url', canonicalUrl);
  html = replaceMetaTag(html, 'name', 'twitter:title', title);
  html = replaceMetaTag(html, 'name', 'twitter:description', safeDesc);
  html = replaceMetaTag(html, 'name', 'twitter:image', safeImage);

  const canonicalRegex = /<link\s+rel=["']canonical["'][^>]*>/i;
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`;
  html = canonicalRegex.test(html)
    ? html.replace(canonicalRegex, canonicalTag)
    : html.replace('</head>', `    ${canonicalTag}\n  </head>`);

  if (jsonLd.length > 0) {
    const scripts = jsonLd
      .map((schema) => `    <script type="application/ld+json" data-ssr-schema="true">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`)
      .join('\n');
    html = html.replace('</head>', `${scripts}\n  </head>`);
  }

  if (ssrPayload) {
    const payloadScript = `    <script id="__EDUFILLS_SSR_DATA__" type="application/json">${JSON.stringify(ssrPayload).replace(/</g, '\\u003c')}</script>`;
    html = html.replace('</head>', `${payloadScript}\n  </head>`);
  }

  if (rootHtml) {
    if (/<div id="root">[\s\S]*?<\/div>/i.test(html)) {
      html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${rootHtml}</div>`);
    }
  }

  return html;
}

async function fetchJsonCached(url, timeoutMs = 8000) {
  if (!API_BASE) return { status: 503, data: null };
  const cached = getMemoryCached(url);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const data = res.ok ? await res.json() : null;
    const result = { status: res.status, data };
    if (res.status === 200) {
      setMemoryCached(url, result);
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}

const ssrFooterLinks = `
  <section style="margin-top:24px;padding-top:16px;border-top:1px solid #d5dfd8;font-size:14px;color:#324150">
    <p><strong>Disclaimer:</strong> Edufills is an independent student support platform and is not affiliated with NTA, UPSC, SSC, MCC, or any government body. Always verify official notices directly on conducting authority portals.</p>
    <nav aria-label="Edufills Directory Links">
      <a href="/">Home</a> | <a href="/exams">Latest Exams</a> | <a href="/results">Exam Results</a> | <a href="/college-predictor">College Predictor</a> | <a href="/mock-test">PYQ Mock Tests</a> | <a href="/tools">Photo &amp; PDF Tools</a> | <a href="/book-slot">Book Slot (&#8377;50 Service Fee + Exam Fee)</a> | <a href="/blogs">Blogs</a> | <a href="/privacy-policy">Privacy Policy</a> | <a href="/disclaimer">Disclaimer</a>
    </nav>
  </section>`;

function sendNotFound(res, INDEX_HTML, { title = '404 Page Not Found | Edufills', canonicalUrl = `${SITE_URL}/404`, message = 'The requested page does not exist or may have been removed.' } = {}) {
  const html = injectHeadMeta(INDEX_HTML, {
    title,
    description: message,
    canonicalUrl,
    robots: 'noindex, nofollow',
    rootHtml: `<main style="padding:28px 20px;max-width:780px;margin:0 auto;font-family:system-ui,sans-serif;color:#182430"><h1>404 - Page Not Found</h1><p>${escapeHtml(message)}</p><p><a href="/">Return to Edufills Home</a> | <a href="/exams">Browse Exams</a> | <a href="/blogs">Read Blogs</a></p></main>`,
  });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
  return res.status(404).send(html);
}

async function handleDirectoryRoute(route, INDEX_HTML, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');

  if (route === 'exams') {
    const canonicalUrl = `${SITE_URL}/exams`;
    let exams = [];
    try {
      const { status, data } = await fetchJsonCached(`${API_BASE}/api/exams`);
      if (status === 200) {
        exams = Array.isArray(data) ? data : data?.exams || data?.data || [];
      }
    } catch {
      exams = [];
    }

    const itemsHtml = exams.slice(0, 40).map((e) => {
      const slug = e.slug || slugifyTitle(e.seoTitle || e.title) || e._id;
      const lastDate = e.lastDate ? String(e.lastDate).slice(0, 10) : 'To be announced';
      const body = e.conductingBody || e.board || e.department || 'Conducting Authority';
      return `<li style="margin-bottom:12px"><a href="/exam/${escapeHtml(slug)}"><strong>${escapeHtml(e.title)}</strong></a> — ${escapeHtml(body)} | Last Date: ${escapeHtml(lastDate)}${e.officialUrl ? ` | <a href="${escapeHtml(e.officialUrl)}" target="_blank" rel="noopener noreferrer">Official Link</a>` : ''}</li>`;
    }).join('\n');

    const title = 'Latest Exam Forms, Alerts & Deadlines 2027 | Edufills';
    const description = 'Browse verified Indian entrance, board, and government exam schedules, category application fees, eligibility, and direct official links on Edufills.';
    const rootHtml = `<main style="padding:28px 20px;max-width:980px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430;background:#edf2ee">
      <h1>Latest Exam Forms, Alerts &amp; Deadlines 2027</h1>
      <p>${escapeHtml(description)} Service charge for guided form filling starts at <strong>&#8377;50 + official exam fee</strong>.</p>
      <section style="background:#f7f9f6;border:1px solid #d5dfd8;border-radius:16px;padding:20px">
        <h2>Active Exam Notifications (${exams.length})</h2>
        ${itemsHtml ? `<ul>${itemsHtml}</ul>` : `<p>Live exam schedules are synced directly from conducting authority notices. Visit <a href="/book-slot">Book Form Filling Slot</a> or check back shortly.</p>`}
      </section>
      ${ssrFooterLinks}
    </main>`;

    const itemListElements = exams.slice(0, 30).map((e, idx) => {
      const slug = e.slug || slugifyTitle(e.seoTitle || e.title) || e._id;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        name: e.title,
        url: `${SITE_URL}/exam/${slug}`,
      };
    });

    const jsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        url: canonicalUrl,
        description,
      },
      ...(itemListElements.length > 0
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: 'Active Exam Alerts on Edufills',
              numberOfItems: itemListElements.length,
              itemListElement: itemListElements,
            },
          ]
        : []),
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Latest Exams', item: canonicalUrl },
        ],
      },
    ];

    return res.status(200).send(injectHeadMeta(INDEX_HTML, { title, description, keywords: 'exam forms 2027, NEET 2027, JEE 2027, CUET 2027, latest exam deadlines, Edufills, Edufill', canonicalUrl, jsonLd, rootHtml }));
  }

  if (route === 'results') {
    const canonicalUrl = `${SITE_URL}/results`;
    let results = [];
    try {
      const { status, data } = await fetchJsonCached(`${API_BASE}/api/results`);
      if (status === 200) {
        results = Array.isArray(data) ? data : data?.data || data?.results || [];
      }
    } catch {
      results = [];
    }

    const itemsHtml = results.slice(0, 40).map((r) => {
      const slug = r.slug || slugifyTitle(r.title) || r._id;
      return `<li style="margin-bottom:12px"><a href="/results/${escapeHtml(slug)}"><strong>${escapeHtml(r.title)}</strong></a> (${escapeHtml(r.status || 'Active')}) — ${escapeHtml(r.board || 'Official Board')}${r.officialSourceDomain ? ` | Official Source: ${escapeHtml(r.officialSourceDomain)}` : ''}</li>`;
    }).join('\n');

    const title = 'Latest Exam Results & Official Portal Links 2027 | Edufills';
    const description = 'Check Board, NEET, JEE, CUET, SSC, Railway, and University exam results with verified official portal links and login credential checklists.';
    const rootHtml = `<main style="padding:28px 20px;max-width:980px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430;background:#edf2ee">
      <h1>Latest Exam Results &amp; Direct Official Links</h1>
      <p>${escapeHtml(description)}</p>
      <section style="background:#f7f9f6;border:1px solid #d5dfd8;border-radius:16px;padding:20px">
        <h2>Published Result Portals (${results.length})</h2>
        ${itemsHtml ? `<ul>${itemsHtml}</ul>` : `<p>Result updates link directly to official conducting boards and universities.</p>`}
      </section>
      ${ssrFooterLinks}
    </main>`;

    const jsonLd = [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: canonicalUrl, description },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Exam Results', item: canonicalUrl },
        ],
      },
    ];

    return res.status(200).send(injectHeadMeta(INDEX_HTML, { title, description, keywords: 'exam results 2027, board results, NTA scorecard link, Edufills results', canonicalUrl, jsonLd, rootHtml }));
  }

  if (route === 'blogs') {
    const canonicalUrl = `${SITE_URL}/blogs`;
    let blogs = [];
    try {
      const { status, data } = await fetchJsonCached(`${API_BASE}/api/blogs`);
      if (status === 200) {
        blogs = Array.isArray(data) ? data : data?.blogs || data?.data || [];
      }
    } catch {
      blogs = [];
    }

    const itemsHtml = blogs.slice(0, 40).map((b) => {
      const excerpt = b.excerpt || stripTags(b.content).slice(0, 140);
      return `<li style="margin-bottom:14px"><a href="/blog/${escapeHtml(b.slug)}"><strong>${escapeHtml(b.title)}</strong></a><br /><span>${escapeHtml(excerpt)}</span></li>`;
    }).join('\n');

    const title = 'Edufills Blog | Exam Guides, Counselling & Cutoffs 2027';
    const description = 'Read verified exam guides, NEET & JEE preparation checklists, counselling processes, and admission updates on Edufills Blog.';
    const rootHtml = `<main style="padding:28px 20px;max-width:980px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430;background:#edf2ee">
      <h1>Edufills Blog — Exam Updates &amp; Preparation Guides</h1>
      <p>${escapeHtml(description)}</p>
      <section style="background:#f7f9f6;border:1px solid #d5dfd8;border-radius:16px;padding:20px">
        <h2>Latest Student Articles (${blogs.length})</h2>
        ${itemsHtml ? `<ul>${itemsHtml}</ul>` : `<p>Explore verified exam checklists, cutoff explainers, and application guides on Edufills.</p>`}
      </section>
      ${ssrFooterLinks}
    </main>`;

    const jsonLd = [
      { '@context': 'https://schema.org', '@type': 'Blog', name: 'Edufills Blog', url: canonicalUrl, description },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Blogs', item: canonicalUrl },
        ],
      },
    ];

    return res.status(200).send(injectHeadMeta(INDEX_HTML, { title, description, keywords: 'Edufills blog, NEET 2027 guide, JEE preparation, CUET updates, counselling articles', canonicalUrl, image: `${SITE_URL}/og-blog-listing.jpg`, jsonLd, rootHtml }));
  }

  if (route === 'mock-test') {
    const canonicalUrl = `${SITE_URL}/mock-test`;
    let tests = [];
    try {
      const { status, data } = await fetchJsonCached(`${API_BASE}/api/mock-tests`);
      if (status === 200) {
        tests = data?.tests || [];
      }
    } catch {
      tests = [];
    }

    const itemsHtml = tests.slice(0, 50).map((t) => {
      return `<li style="margin-bottom:12px"><a href="/mock-test/${escapeHtml(t.slug)}"><strong>${escapeHtml(t.title)}</strong></a> — ${escapeHtml(t.category || 'Entrance Exam')}${t.questionCount ? ` (${escapeHtml(t.questionCount)} Questions, ${escapeHtml(t.durationMinutes || 180)} mins)` : ''}</li>`;
    }).join('\n');

    const title = 'Free NEET, JEE & CUET PYQ Live Mock Tests | Edufills';
    const description = 'Practice timed previous year question (PYQ) papers in an NTA-style Computer-Based Test (CBT) interface with instant scorecards and solutions.';
    const rootHtml = `<main style="padding:28px 20px;max-width:980px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430;background:#edf2ee">
      <h1>Free Live PYQ Mock Test Engine</h1>
      <p>${escapeHtml(description)}</p>
      <section style="background:#f7f9f6;border:1px solid #d5dfd8;border-radius:16px;padding:20px">
        <h2>Available PYQ Mock Tests (${tests.length})</h2>
        ${itemsHtml ? `<ul>${itemsHtml}</ul>` : `<p>Attempt previous year question papers with negative marking analysis and bilingual English/Hindi support directly on Edufills.</p>`}
      </section>
      ${ssrFooterLinks}
    </main>`;

    const jsonLd = [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: canonicalUrl, description },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'PYQ Mock Tests', item: canonicalUrl },
        ],
      },
    ];

    return res.status(200).send(injectHeadMeta(INDEX_HTML, { title, description, keywords: 'NEET PYQ mock test, JEE Main PYQ CBT, CUET mock test free, Edufills', canonicalUrl, jsonLd, rootHtml }));
  }

  return sendNotFound(res, INDEX_HTML);
}

const formatSlugTitle = (slug = '') =>
  String(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\b(neet|pyq|jee|cuet|nta|cbt)\b/gi, (m) => m.toUpperCase())
    .replace(/\b([a-z])(\w*)/g, (_, first, rest) => `${first.toUpperCase()}${rest}`)
    .trim();

const buildConciseMockTitle = (cleanTitle) => {
  const full = `${cleanTitle} | Mock Test | Edufills`;
  if (full.length <= 58) return full;
  const medium = `${cleanTitle} | Edufills`;
  if (medium.length <= 58) return medium;
  return `${cleanTitle.slice(0, 47).trim()} | Edufills`;
};

const buildMockRootHtml = ({ slug, testInfo, cleanTitle, description }) => {
  const lower = String(slug || '').toLowerCase();
  const examLabel = testInfo?.category || (lower.includes('neet') ? 'NEET UG' : lower.includes('jee') ? 'JEE Main' : lower.includes('cuet') ? 'CUET UG' : 'Competitive Entrance Exam');
  const qCountText = testInfo?.questionCount ? `${testInfo.questionCount} questions, ${testInfo.durationMinutes || 180} minutes` : 'Standard exam duration and NTA-style negative marking';
  return `
  <main style="padding:28px 20px;max-width:900px;margin:0 auto;font-family:system-ui,-apple-system,sans-serif;line-height:1.65;color:#182430;background:#edf2ee">
    <h1>${escapeHtml(cleanTitle)} — Free Online Mock Test</h1>
    <p>${escapeHtml(description)}</p>
    <h2>Paper Overview &amp; Pattern (${escapeHtml(examLabel)})</h2>
    <p>Attempt <strong>${escapeHtml(cleanTitle)}</strong> in an exam-realistic Computer-Based Test (CBT) interface on Edufills (${escapeHtml(qCountText)}).</p>
    <ul>
      <li><strong>Marking Rules:</strong> Timed question palette with live negative marking (+4 / -1 where applicable) and instant accuracy scorecard.</li>
      <li><strong>Language Support:</strong> ${escapeHtml(testInfo?.language || 'English / Bilingual')} view switching and clear formula rendering.</li>
      <li><strong>Explore More:</strong> <a href="/mock-test">All PYQ Mock Tests</a> | <a href="/college-predictor">College Predictor</a> | <a href="/exams">Exam Alerts</a></li>
    </ul>
    ${ssrFooterLinks}
  </main>`;
};

export default async function handler(req, res) {
  const INDEX_HTML = await loadIndexTemplate();
  const route = String(req.query?.route || '').toLowerCase().trim();
  const type = String(req.query?.type || '').toLowerCase().trim();
  const slug = String(req.query?.slug || '').trim();

  if (route === 'notfound') {
    return sendNotFound(res, INDEX_HTML);
  }

  if (['exams', 'results', 'blogs', 'mock-test'].includes(route)) {
    return handleDirectoryRoute(route, INDEX_HTML, res);
  }

  if (!slug || !['blog', 'exam', 'result', 'mock'].includes(type)) {
    return sendNotFound(res, INDEX_HTML);
  }

  if (type === 'mock') {
    try {
      const { status, data } = await fetchJsonCached(`${API_BASE}/api/mock-tests/${encodeURIComponent(slug)}`, 4000);
      if (status === 404 || (status === 200 && !data?.test?.title)) {
        return sendNotFound(res, INDEX_HTML, {
          title: 'Mock Test Not Found | Edufills',
          canonicalUrl: `${SITE_URL}/mock-test/${encodeURIComponent(slug)}`,
          message: 'This mock test paper is not available or may have been removed.',
        });
      }
      const testInfo = data?.test || null;
      const cleanTitle = testInfo?.title || formatSlugTitle(slug) || 'PYQ Live Mock Test';
      const cleanSlug = testInfo?.slug || slug;
      const canonicalUrl = `${SITE_URL}/mock-test/${encodeURIComponent(cleanSlug)}`;
      const title = buildConciseMockTitle(cleanTitle);
      const description = `Practice ${cleanTitle} in a timed CBT mock test interface with instant scorecard and accuracy breakdown on Edufills.`;
      const html = injectHeadMeta(INDEX_HTML, {
        title,
        description,
        keywords: `${cleanTitle}, mock test, PYQ practice, Edufills`,
        canonicalUrl,
        image: `${SITE_URL}/seo-banner.jpg`,
        type: 'website',
        robots: 'index, follow, max-image-preview:large, max-snippet:-1',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: `${cleanTitle} | Edufills Mock Test`,
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web, Android',
            url: canonicalUrl,
            description,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: 'Live Mock Tests', item: `${SITE_URL}/mock-test` },
              { '@type': 'ListItem', position: 3, name: cleanTitle, item: canonicalUrl },
            ],
          },
        ],
        rootHtml: buildMockRootHtml({ slug: cleanSlug, testInfo, cleanTitle, description }),
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.status(200).send(html);
    } catch {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(INDEX_HTML);
    }
  }

  const endpoint =
    type === 'blog'
      ? `${API_BASE}/api/blogs/${encodeURIComponent(slug)}`
      : type === 'result'
        ? `${API_BASE}/api/results/${encodeURIComponent(slug)}`
        : `${API_BASE}/api/exams/${encodeURIComponent(slug)}`;

  const fallbackCanonical =
    type === 'result'
      ? `${SITE_URL}/results/${encodeURIComponent(slug)}`
      : `${SITE_URL}/${type}/${encodeURIComponent(slug)}`;

  try {
    const { status, data } = await fetchJsonCached(endpoint, 8000);

    if (status === 404) {
      return sendNotFound(res, INDEX_HTML, {
        title:
          type === 'blog'
            ? 'Article Not Found | Edufills'
            : type === 'result'
              ? 'Result Not Found | Edufills'
              : 'Exam Not Found | Edufills',
        canonicalUrl: fallbackCanonical,
      });
    }

    const item =
      type === 'blog'
        ? data?.blog || data?.data || data
        : type === 'result'
          ? data?.data || data?.result || data
          : data?.exam || data?.data || data;

    if (status === 200 && (!item || !item.title)) {
      return sendNotFound(res, INDEX_HTML, { canonicalUrl: fallbackCanonical });
    }

    if (!item || !item.title) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(INDEX_HTML);
    }

    if (type === 'result') {
      const cleanSlug = item.slug || slug;
      const canonicalUrl = `${SITE_URL}/results/${cleanSlug}`;
      const title = `${item.title} (${item.status || 'Result'}) | Edufills Results`;
      const description =
        item.shortNote ||
        `Check ${item.title} by ${item.board || 'Official Board'} on Edufills. Official source: ${item.officialSourceDomain || 'official portal'}.`;

      const jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: title,
          description,
          url: canonicalUrl,
          publisher: { '@type': 'Organization', name: 'Edufills', url: SITE_URL },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Exam Results', item: `${SITE_URL}/results` },
            { '@type': 'ListItem', position: 3, name: item.title, item: canonicalUrl },
          ],
        },
      ];

      const html = injectHeadMeta(INDEX_HTML, {
        title,
        description,
        keywords: `${item.title}, ${item.board || ''}, exam result, official link, Edufills`,
        canonicalUrl,
        image: `${SITE_URL}/seo-banner.jpg`,
        type: 'article',
        robots: 'index, follow, max-image-preview:large, max-snippet:-1',
        jsonLd,
        ssrPayload: { type: 'result', slug: cleanSlug, item },
        rootHtml: `<main style="padding:28px 20px;max-width:860px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430"><h1>${escapeHtml(item.title)}</h1><p>${escapeHtml(description)}</p><p>Conducting Board: ${escapeHtml(item.board || 'Official Board')} | Status: ${escapeHtml(item.status || 'Active')} | Official Source: ${escapeHtml(item.officialSourceDomain || 'Official Portal')}</p><p><a href="/results">All Exam Results</a> | <a href="/exams">Latest Exams</a> | <a href="/college-predictor">College Predictor</a></p>${ssrFooterLinks}</main>`,
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.status(200).send(html);
    }

    if (type === 'blog') {
      const cleanSlug = item.slug || slug;
      const canonicalUrl = item.canonicalUrl || `${SITE_URL}/blog/${cleanSlug}`;
      const title = item.metaTitle || `${item.title} | Edufills Insights`;
      const description = item.metaDescription || item.excerpt || stripTags(item.content).slice(0, 155);
      const keywords = Array.isArray(item.seoKeywords)
        ? item.seoKeywords.join(', ')
        : item.seoKeywords || (Array.isArray(item.tags) ? item.tags.join(', ') : '');
      const image = item.ogImage || item.coverImage || `${SITE_URL}/seo-banner.jpg`;
      const authorName = typeof item.author === 'object' ? item.author?.name || 'Edufills Experts' : item.author || 'Edufills Experts';
      const isOrgAuthor = /edufill|team|editorial|staff|expert/i.test(authorName);
      const faqItems = Array.isArray(item.faqItems)
        ? item.faqItems.filter((f) => f && String(f.question || '').trim() && String(f.answer || '').trim())
        : [];
      const bodyPreview = stripTags(item.content).slice(0, 900);

      const jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: item.title,
          description,
          image,
          url: canonicalUrl,
          datePublished: item.publishedAt || item.createdAt,
          dateModified: item.updatedAt || item.publishedAt || item.createdAt,
          author: {
            '@type': isOrgAuthor ? 'Organization' : 'Person',
            name: authorName,
            ...(isOrgAuthor ? { url: SITE_URL } : {}),
          },
          publisher: {
            '@type': 'Organization',
            name: 'Edufills',
            url: SITE_URL,
            logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
          },
        },
        ...(faqItems.length > 0
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faqItems.map((faq) => ({
                  '@type': 'Question',
                  name: String(faq.question).trim(),
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: String(faq.answer).trim(),
                  },
                })),
              },
            ]
          : []),
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Blogs', item: `${SITE_URL}/blogs` },
            { '@type': 'ListItem', position: 3, name: item.title, item: canonicalUrl },
          ],
        },
      ];

      const faqHtml = faqItems.length > 0
        ? `<h2>Frequently Asked Questions</h2><ul>${faqItems.slice(0, 6).map((f) => `<li><strong>${escapeHtml(f.question)}</strong>: ${escapeHtml(f.answer)}</li>`).join('')}</ul>`
        : '';

      const html = injectHeadMeta(INDEX_HTML, {
        title,
        description,
        keywords,
        canonicalUrl,
        image,
        type: 'article',
        robots: item.noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1',
        jsonLd,
        ssrPayload: { type: 'blog', slug: cleanSlug, item },
        rootHtml: `<article style="padding:28px 20px;max-width:860px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430"><h1>${escapeHtml(item.title)}</h1><p>By ${escapeHtml(authorName)}</p><p>${escapeHtml(description)}</p>${bodyPreview ? `<p>${escapeHtml(bodyPreview)}</p>` : ''}${faqHtml}<p><a href="/blogs">Browse all articles</a> | <a href="/exams">Exam Alerts</a> | <a href="/college-predictor">College Predictor</a></p>${ssrFooterLinks}</article>`,
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.status(200).send(html);
    }

    // Exam page
    const cleanSlug = item.slug || slug;
    const rawCanonical = item.canonicalUrl || '';
    const canonicalUrl = rawCanonical.includes('edufills.com/exam/') ? rawCanonical : `${SITE_URL}/exam/${cleanSlug}`;
    const seoFallback = buildExamAutoSeo(item, null, SITE_URL);
    const title = item.seoTitle || seoFallback.seoTitle || `${item.title} | Edufills`;
    const overviewText = String(item.description || item.shortDescription || item.overview || item.shortInfo || '').trim();
    const description =
      item.metaDescription ||
      overviewText ||
      seoFallback.metaDescription;
    const image = item.ogImage || `${SITE_URL}/seo-banner.jpg`;

    const primaryCat = getPrimaryCategory(item.category);
    const isSarkariJob = String(primaryCat || '').toLowerCase() === 'sarkari';
    const orgName = item.conductingBody || item.board || item.department || 'Conducting Authority';
    const examFaqs = buildExamFaqs(item);

    const timelineDates = buildDatesTimeline(item);
    const feeRows =
      Array.isArray(item.feeBreakdown) && item.feeBreakdown.length
        ? item.feeBreakdown.map((r) => ({ label: r.label, value: r.amount }))
        : parseKVField(item.fees || item.applicationFee, 'Category');
    const eligibilityItems = parseListField(item.qualification || item.eligibility);
    const selectionSteps = parseListField(item.selectionProcess).length
      ? parseListField(item.selectionProcess)
      : parseListField(item.howToApply);
    const patternRows = parseListField(item.examPattern);
    const syllabusList = parseListField(item.syllabusHighlights);
    const docsList = parseListField(item.documentsRequired);
    const rawOfficialUrl = item.officialUrl || item.applyOnlineLink || item.officialLink || item.officialWebsite || '';
    const safeOfficialUrl = isSafeHttpsUrl(rawOfficialUrl) ? rawOfficialUrl.trim() : '';
    const officialHost = item.officialSourceDomain || extractHttpsHost(safeOfficialUrl);
    const lastDateLabel = formatExamDate(item.lastDate || item.lastDateToApply) || 'To be announced';
    const vacancyText = String(item.vacancy || item.totalVacancies || item.seats || '').trim();

    const primarySchema = isSarkariJob
      ? {
          '@context': 'https://schema.org',
          '@type': 'JobPosting',
          title: item.title,
          description,
          hiringOrganization: { '@type': 'Organization', name: orgName },
          datePosted: item.postDate || item.createdAt,
          ...(item.lastDate ? { validThrough: item.lastDate } : {}),
          ...(item.notificationNumber || cleanSlug
            ? {
                identifier: {
                  '@type': 'PropertyValue',
                  name: orgName,
                  value: item.notificationNumber || cleanSlug,
                },
              }
            : {}),
          employmentType: 'FULL_TIME',
          url: canonicalUrl,
          jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'IN' } },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: title,
          description,
          url: canonicalUrl,
          inLanguage: 'en-IN',
          about: { '@type': 'Thing', name: item.title },
          ...(item.updatedAt || item.postDate ? { dateModified: item.updatedAt || item.postDate } : {}),
          publisher: { '@type': 'Organization', name: 'Edufills', url: SITE_URL },
        };

    const jsonLd = [
      primarySchema,
      ...(examFaqs.length > 0
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: examFaqs.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: { '@type': 'Answer', text: faq.answer },
              })),
            },
          ]
        : []),
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Latest Exams', item: `${SITE_URL}/exams` },
          { '@type': 'ListItem', position: 3, name: item.title, item: canonicalUrl },
        ],
      },
    ];

    const datesHtml = timelineDates.length
      ? `<section><h2>Important Dates</h2><ul>${timelineDates.map((d) => `<li><strong>${escapeHtml(d.label)}:</strong> ${escapeHtml(d.date)}</li>`).join('')}</ul></section>`
      : '';
    const feesHtml = feeRows.length
      ? `<section><h2>Application Fee Breakdown</h2><ul>${feeRows.map((f) => `<li><strong>${escapeHtml(f.label)}:</strong> ${escapeHtml(f.value)}</li>`).join('')}</ul>${item.paymentMode ? `<p>Payment Mode: ${escapeHtml(item.paymentMode)}</p>` : ''}</section>`
      : '';
    const eligHtml = (eligibilityItems.length || item.minMarksOrStream || item.ageLimit)
      ? `<section><h2>Eligibility &amp; Age Limit</h2><ul>${eligibilityItems.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}${item.minMarksOrStream ? `<li><strong>Minimum Marks / Stream:</strong> ${escapeHtml(item.minMarksOrStream)}</li>` : ''}${item.ageLimit ? `<li><strong>Age Limit:</strong> ${escapeHtml(item.ageLimit)}</li>` : ''}${item.ageRelaxation ? `<li><strong>Age Relaxation:</strong> ${escapeHtml(item.ageRelaxation)}</li>` : ''}</ul></section>`
      : '';
    const patternHtml = (selectionSteps.length || patternRows.length || syllabusList.length)
      ? `<section><h2>Selection Process, Exam Pattern &amp; Syllabus</h2>${selectionSteps.length ? `<h3>Selection Stages</h3><ol>${selectionSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>` : ''}${patternRows.length ? `<h3>Exam Pattern</h3><ul>${patternRows.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>` : ''}${syllabusList.length ? `<h3>Syllabus Highlights</h3><ul>${syllabusList.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>` : ''}</section>`
      : '';
    const docsHtml = docsList.length
      ? `<section><h2>Documents Required Checklist</h2><ul>${docsList.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul></section>`
      : '';
    const faqHtml = examFaqs.length
      ? `<section><h2>Frequently Asked Questions — ${escapeHtml(item.title)}</h2><ul>${examFaqs.map((f) => `<li><strong>${escapeHtml(f.question)}</strong><br />${escapeHtml(f.answer)}</li>`).join('')}</ul></section>`
      : '';

    const html = injectHeadMeta(INDEX_HTML, {
      title,
      description,
      keywords: item.keywords || seoFallback.keywords,
      canonicalUrl,
      image,
      type: 'article',
      robots: item.robots || 'index, follow, max-image-preview:large, max-snippet:-1',
      jsonLd,
      ssrPayload: { type: 'exam', slug: cleanSlug, item },
      rootHtml: `<main style="padding:28px 20px;max-width:920px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.65;color:#182430;background:#edf2ee">
        <header>
          <p><strong>${escapeHtml(orgName)}</strong> • ${escapeHtml(primaryCat)}${vacancyText ? ` • Vacancies/Seats: ${escapeHtml(vacancyText)}` : ''}</p>
          <h1>${escapeHtml(item.title)}</h1>
          <p>${escapeHtml(overviewText || description)}</p>
          <p><strong>Last Date:</strong> ${escapeHtml(lastDateLabel)}${safeOfficialUrl ? ` | <a href="${escapeHtml(safeOfficialUrl)}" target="_blank" rel="noopener noreferrer">Official Portal (${escapeHtml(officialHost || 'Official Site')})</a>` : ''}</p>
        </header>
        ${datesHtml}
        ${feesHtml}
        ${eligHtml}
        ${patternHtml}
        ${docsHtml}
        ${faqHtml}
        <section>
          <h2>Guided Form Support &amp; Related Exam Tools on Edufills (Edufill)</h2>
          <p>Need help filling ${escapeHtml(item.title)} accurately without visiting a cyber cafe? Connect with verified specialists via <a href="/live-connect">Live Form Expert</a> or <a href="/book-slot">Book Form Slot</a> (<strong>&#8377;50 Edufills service fee + official exam fee</strong>). Prepare your photos and PDFs using <a href="/tools/photo-date">Name &amp; Date on Photo</a>, <a href="/tools/resizer">Photo &amp; Signature Resizer</a>, or check cutoffs on <a href="/college-predictor">College Predictor</a> and <a href="/mock-test">PYQ Mock Tests</a>.</p>
        </section>
        ${ssrFooterLinks}
      </main>`,
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).send(html);
  } catch {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(INDEX_HTML);
  }
}
