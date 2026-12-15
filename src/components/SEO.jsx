import React from 'react';
import { Helmet } from 'react-helmet-async';

const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');
const DEFAULT_IMAGE = `${SITE_URL}/seo-banner.jpg`;

function makeAbsoluteUrl(value, fallback = SITE_URL) {
  if (!value) return fallback;
  const str = String(value).trim();
  if (/^https?:\/\//i.test(str)) {
    return str.length > SITE_URL.length && str.endsWith('/') ? str.slice(0, -1) : str;
  }
  const normalizedPath = str.startsWith('/') ? str : `/${str}`;
  if (normalizedPath === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${normalizedPath.replace(/\/+$/, '')}`;
}

function truncateText(text = '', max = 160) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.length > max ? `${clean.substring(0, max - 3).trim()}...` : clean;
}

function cleanKeywords(keywords) {
  if (Array.isArray(keywords)) return keywords.filter(Boolean).join(', ');
  return String(keywords || '').trim();
}

function normalizeSchema(schema) {
  if (!schema) return [];
  return Array.isArray(schema) ? schema.filter(Boolean) : [schema];
}

export default function SEO({
  title = "Edufills | India's #1 Online Form Filling & Exam Portal",
  description = 'Edufills helps students fill NEET, JEE, CUET & govt exam forms online with privacy-first expert support, exam results, college predictor, mock tests and document tools.',
  keywords = 'Edufills, Edufill, exam form filling, NEET form, JEE form, CUET form, latest jobs, exam results, exam updates, college predictor, mock tests',
  url = '/',
  canonical,
  image = DEFAULT_IMAGE,
  imageAlt = 'Edufills - Online Form Filling & Exam Support Platform',
  type = 'website',

  // old prop support
  schemaMarkup = null,
  noindex = false,

  // new prop support
  schema = null,
  breadcrumbs = null,
  robots,
  author = 'Edufills',
  publishedTime,
  modifiedTime,
  section,
  tags = [],
}) {
  const fullUrl = makeAbsoluteUrl(url);
  const canonicalUrl = makeAbsoluteUrl(canonical || url);
  const finalImage = makeAbsoluteUrl(image, DEFAULT_IMAGE);
  const safeDescription = truncateText(description, 160);
  const safeKeywords = cleanKeywords(keywords);
  const normalizedTags = Array.isArray(tags)
    ? tags.filter(Boolean)
    : String(tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  const finalRobots = noindex
    ? 'noindex, nofollow, noarchive'
    : robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Edufills',
    alternateName: ['Edufill', 'EduFills'],
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/logo.png`,
    },
    image: DEFAULT_IMAGE,
    description:
      "India's privacy-first platform for online exam form filling, latest exam updates, college prediction, mock tests, and document tools.",
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+91-9752519051',
      contactType: 'customer service',
      email: 'support@edufills.com',
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi'],
    },
    sameAs: [
      'https://www.instagram.com/edufills',
      'https://x.com/EduFills',
      'https://www.linkedin.com/company/edufills/',
      'https://www.youtube.com/channel/UCJ7CAoqsawF-6fTI4Z9q1uQ',
    ],
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: 'Edufills',
    alternateName: ['Edufill', 'EduFills'],
    url: SITE_URL,
    inLanguage: 'en-IN',
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/exams?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  const webpageSchema = !noindex
    ? {
        '@context': 'https://schema.org',
        '@type': type === 'article' ? 'Article' : 'WebPage',
        headline: title,
        name: title,
        description: safeDescription,
        url: canonicalUrl,
        inLanguage: 'en-IN',
        image: finalImage,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        author: {
          '@type': 'Organization',
          name: typeof author === 'object' ? author?.name || 'Edufills' : author || 'Edufills',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Edufills',
          logo: {
            '@type': 'ImageObject',
            url: `${SITE_URL}/logo.png`,
          },
        },
        ...(publishedTime ? { datePublished: publishedTime } : {}),
        ...(modifiedTime ? { dateModified: modifiedTime } : {}),
        ...(section ? { articleSection: section } : {}),
        ...(normalizedTags.length ? { keywords: normalizedTags.join(', ') } : {}),
      }
    : null;

  const breadcrumbSchema =
    Array.isArray(breadcrumbs) && breadcrumbs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbs.map((crumb, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: crumb.name,
            item: makeAbsoluteUrl(crumb.url),
          })),
        }
      : null;

  // Deduplicate schema & schemaMarkup if identical references/JSON are passed
  const customCandidates = [...normalizeSchema(schema), ...normalizeSchema(schemaMarkup)];
  const seenSchemas = new Set();
  const customSchemas = customCandidates.filter((item) => {
    const serialized = JSON.stringify(item);
    if (seenSchemas.has(serialized)) return false;
    seenSchemas.add(serialized);
    return true;
  });

  const finalSchemas = noindex
    ? []
    : [
        organizationSchema,
        websiteSchema,
        webpageSchema,
        breadcrumbSchema,
        ...customSchemas,
      ].filter(Boolean);

  return (
    <Helmet>
      <html lang="en-IN" />
      <title>{title}</title>
      <meta name="description" content={safeDescription} />
      {safeKeywords ? <meta name="keywords" content={safeKeywords} /> : null}
      <meta name="author" content={typeof author === 'object' ? author?.name || 'Edufills' : author} />
      <meta name="publisher" content="Edufills" />
      <meta name="robots" content={finalRobots} />
      <meta name="googlebot" content={finalRobots} />
      <meta name="bingbot" content={finalRobots} />
      <meta name="theme-color" content="#10b981" />

      <link rel="canonical" href={canonicalUrl} />

      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={safeDescription} />
      <meta property="og:image" content={finalImage} />
      <meta property="og:image:secure_url" content={finalImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={imageAlt || title} />
      <meta property="og:site_name" content="Edufills" />
      <meta property="og:locale" content="en_IN" />

      {publishedTime ? <meta property="article:published_time" content={publishedTime} /> : null}
      {modifiedTime ? <meta property="article:modified_time" content={modifiedTime} /> : null}
      {section ? <meta property="article:section" content={section} /> : null}
      {normalizedTags.map((tag) => (
        <meta key={tag} property="article:tag" content={tag} />
      ))}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@EduFills" />
      <meta name="twitter:url" content={canonicalUrl} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={safeDescription} />
      <meta name="twitter:image" content={finalImage} />
      <meta name="twitter:image:alt" content={imageAlt || title} />

      {finalSchemas.map((item, index) => (
        <script key={index} type="application/ld+json">
          {JSON.stringify(item)}
        </script>
      ))}
    </Helmet>
  );
}
