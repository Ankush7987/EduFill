import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');
const API_BASE = (
  process.env.VITE_API_BASE_URL ||
  process.env.VITE_API_URL ||
  'https://edufill-server.onrender.com'
).replace(/\/$/, '');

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

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${SITE_URL}/index.html`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) return await res.text();
  } catch {
    // Ignore network fallback failure
  }

  return '<!DOCTYPE html><html lang="en-IN"><head><meta charset="UTF-8" /><title>Edufills</title></head><body><noscript></noscript><div id="root"></div></body></html>';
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

function replaceMetaTag(html, attrName, attrVal, content) {
  const escaped = escapeHtml(content);
  const regex = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*>`, 'i');
  const tag = `<meta ${attrName}="${attrVal}" content="${escaped}" />`;
  if (regex.test(html)) return html.replace(regex, tag);
  return html.replace('</head>', `    ${tag}\n  </head>`);
}

function injectHeadMeta(baseHtml, { title, description, keywords, canonicalUrl, image, type = 'article', robots = 'index, follow, max-image-preview:large', jsonLd = [], noscriptHtml = '' }) {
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
      .map((schema) => `    <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`)
      .join('\n');
    html = html.replace('</head>', `${scripts}\n  </head>`);
  }

  if (noscriptHtml) {
    if (/<div id="root">[\s\S]*?<\/div>/i.test(html)) {
      html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${noscriptHtml}</div>`);
    }
    if (/<noscript>[\s\S]*?<\/noscript>/i.test(html)) {
      html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, `<noscript>${noscriptHtml}</noscript>`);
    }
  }

  return html;
}

async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    return { status: res.status, data: res.ok ? await res.json() : null };
  } finally {
    clearTimeout(timer);
  }
}

const formatSlugTitle = (slug = '') =>
  String(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();

export default async function handler(req, res) {
  const INDEX_HTML = await loadIndexTemplate();
  const type = String(req.query?.type || '').toLowerCase();
  const slug = String(req.query?.slug || '').trim();

  if (!slug || !['blog', 'exam', 'result', 'mock'].includes(type)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(INDEX_HTML);
  }

  if (type === 'mock') {
    const cleanTitle = formatSlugTitle(slug) || 'PYQ Live Mock Test';
    const canonicalUrl = `${SITE_URL}/mock-test/${encodeURIComponent(slug)}`;
    const title = `${cleanTitle} — Free NTA CBT Mock Test | Edufills`;
    const description = `Practice ${cleanTitle} in a timed CBT mock test interface with instant scorecard, negative marking accuracy, and step-by-step solutions on Edufills.`;
    const html = injectHeadMeta(INDEX_HTML, {
      title,
      description,
      keywords: `${cleanTitle}, mock test, PYQ practice, NEET JEE CUET mock test, Edufills`,
      canonicalUrl,
      image: `${SITE_URL}/seo-banner.jpg`,
      type: 'website',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: `${cleanTitle} | Edufills Mock Test Engine`,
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
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Live Mock Tests', item: `${SITE_URL}/mock-test` },
            { '@type': 'ListItem', position: 3, name: cleanTitle, item: canonicalUrl },
          ],
        },
      ],
      noscriptHtml: `<main style="padding:24px;max-width:860px;margin:0 auto;font-family:sans-serif"><h1>${escapeHtml(cleanTitle)} — Live Mock Test</h1><p>${escapeHtml(description)}</p><p><a href="/mock-test">All Mock Tests</a> | <a href="/college-predictor">College Predictor</a> | <a href="/exams">Exam Alerts</a></p></main>`,
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).send(html);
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
    const { status, data } = await fetchJsonWithTimeout(endpoint, 3500);

    if (status === 404) {
      const notFoundHtml = injectHeadMeta(INDEX_HTML, {
        title:
          type === 'blog'
            ? 'Article Not Found | Edufills'
            : type === 'result'
              ? 'Result Not Found | Edufills'
              : 'Exam Not Found | Edufills',
        description: 'The requested page could not be found on Edufills.',
        canonicalUrl: fallbackCanonical,
        robots: 'noindex, nofollow',
        noscriptHtml: `<main style="padding:24px;font-family:sans-serif"><h1>Page Not Found</h1><p><a href="/">Return to Edufills Home</a></p></main>`,
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.status(404).send(notFoundHtml);
    }

    const item =
      type === 'blog'
        ? data?.blog || data?.data || data
        : type === 'result'
          ? data?.data || data?.result || data
          : data?.exam || data?.data || data;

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
      const image = `${SITE_URL}/seo-banner.jpg`;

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
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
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
        image,
        type: 'article',
        robots: 'index, follow, max-image-preview:large, max-snippet:-1',
        jsonLd,
        noscriptHtml: `<main style="padding:24px;max-width:860px;margin:0 auto;font-family:sans-serif"><h1>${escapeHtml(item.title)}</h1><p>${escapeHtml(description)}</p><p>Conducting Board: ${escapeHtml(item.board || 'Official Board')} | Status: ${escapeHtml(item.status || 'Active')} | Official Source: ${escapeHtml(item.officialSourceDomain || 'Verified Official Portal')}</p><p><a href="/results">View all Edufills Exam Results</a> | <a href="/exams">Latest Exams</a> | <a href="/college-predictor">College Predictor</a></p></main>`,
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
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
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Blogs', item: `${SITE_URL}/blogs` },
            { '@type': 'ListItem', position: 3, name: item.title, item: canonicalUrl },
          ],
        },
      ];

      const noscriptFaq = faqItems.length > 0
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
        noscriptHtml: `<article style="padding:24px;max-width:860px;margin:0 auto;font-family:sans-serif"><h1>${escapeHtml(item.title)}</h1><p>By ${escapeHtml(authorName)}</p><p>${escapeHtml(description)}</p>${noscriptFaq}<p><a href="/blogs">Browse all Edufills articles</a> | <a href="/exams">Exam Alerts</a> | <a href="/college-predictor">College Predictor</a></p></article>`,
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.status(200).send(html);
    }

    // Exam page
    const cleanSlug = item.slug || slug;
    const rawCanonical = item.canonicalUrl || '';
    const canonicalUrl = rawCanonical.includes('edufills.com/exam/') ? rawCanonical : `${SITE_URL}/exam/${cleanSlug}`;
    const title = item.seoTitle || `${item.title} | Edufills`;
    const description =
      item.metaDescription ||
      item.shortInfo ||
      `Check ${item.title} important dates, application fee, age limit, vacancies and eligibility.`;
    const image = item.ogImage || `${SITE_URL}/seo-banner.jpg`;

    const isSarkariJob =
      String(item.category || '').toLowerCase() === 'sarkari' ||
      (Array.isArray(item.category) && item.category.some((c) => String(c).toLowerCase() === 'sarkari'));
    const orgName = item.conductingBody || item.board || item.department || 'Conducting Authority';

    const primarySchema = isSarkariJob
      ? {
          '@context': 'https://schema.org',
          '@type': 'JobPosting',
          title: item.title,
          description,
          hiringOrganization: { '@type': 'Organization', name: orgName },
          datePosted: item.postDate || item.createdAt,
          ...(item.lastDate ? { validThrough: item.lastDate } : {}),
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
          publisher: { '@type': 'Organization', name: 'Edufills', url: SITE_URL },
        };

    const jsonLd = [
      primarySchema,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Latest Exams', item: `${SITE_URL}/exams` },
          { '@type': 'ListItem', position: 3, name: item.title, item: canonicalUrl },
        ],
      },
    ];

    const html = injectHeadMeta(INDEX_HTML, {
      title,
      description,
      keywords: item.keywords || `${item.title}, ${orgName}, Edufills`,
      canonicalUrl,
      image,
      type: 'article',
      robots: item.robots || 'index, follow, max-image-preview:large, max-snippet:-1',
      jsonLd,
      noscriptHtml: `<main style="padding:24px;max-width:860px;margin:0 auto;font-family:sans-serif"><h1>${escapeHtml(item.title)}</h1><p>${escapeHtml(description)}</p><p>Conducting Body: ${escapeHtml(orgName)}${item.lastDate ? ` | Last Date: ${escapeHtml(String(item.lastDate).slice(0, 10))}` : ''}</p><p><a href="/exams">View all latest exams</a> | <a href="/college-predictor">College Predictor</a> | <a href="/book-slot">Book Form Filling Slot</a></p></main>`,
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).send(html);
  } catch {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(INDEX_HTML);
  }
}
