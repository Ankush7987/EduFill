import {
  buildDatesTimeline,
  extractHttpsHost,
  extractShortFeeRange,
  formatExamDate,
  getDisplayStatus,
  getPrimaryCategory,
  isSafeHttpsUrl,
  parseKVField,
  parseListField,
  slugify,
} from './examFormatters.js';

const DEFAULT_SITE_URL = 'https://edufills.com';

function cleanStr(val = '', maxLen = 220) {
  return String(val || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function fitWithin(text, maxLen, suffix = '') {
  const full = suffix ? `${text}${suffix}` : text;
  if (full.length <= maxLen) return full;
  const budget = Math.max(12, maxLen - suffix.length - 1);
  const clipped = text.slice(0, budget).replace(/\s+\S*$/, '').trim() || text.slice(0, budget).trim();
  return `${clipped}${suffix}`;
}

export function buildExamAutoSeo(input = {}, builders = null, siteUrl = DEFAULT_SITE_URL) {
  const baseUrl = String(siteUrl || DEFAULT_SITE_URL).replace(/\/$/, '');
  const title = cleanStr(input.title || input.examName || '', 160);
  const body = cleanStr(input.conductingBody || input.board || input.department || '', 80);
  const vacancy = cleanStr(input.vacancy || input.totalVacancies || input.seats || '', 50);
  const qual = cleanStr(input.qualification || input.eligibility || input.minMarksOrStream || '', 90);
  const slug = slugify(input.slug || title);
  const rawOfficial = input.officialUrl || input.officialLink || input.applyOnlineLink || input.officialWebsite || '';
  const host = input.officialSourceDomain || extractHttpsHost(rawOfficial);

  const lastRaw = input.lastDate || input.lastDateToApply || '';
  const lastLabel = formatExamDate(lastRaw);
  const examDateLabel = formatExamDate(input.examDate);

  const mergedFeeInput = builders?.feeBreakdown
    ? { ...input, feeBreakdown: builders.feeBreakdown.filter((f) => f.label && f.amount) }
    : input;
  const shortFee = extractShortFeeRange(mergedFeeInput);
  const hasFee = shortFee && shortFee !== 'Check Official';

  let seoTitle = '';
  if (title) {
    const withDatesSuffix = `${title} – Dates, Fee & Eligibility | Edufills`;
    const compactVac = vacancy ? `${title} (${vacancy}) | Edufills` : '';
    const basic = `${title} | Edufills`;
    if (withDatesSuffix.length <= 65) {
      seoTitle = withDatesSuffix;
    } else if (compactVac && compactVac.length <= 65) {
      seoTitle = compactVac;
    } else {
      seoTitle = fitWithin(title, 65, ' | Edufills');
    }
    if (!seoTitle) seoTitle = basic.slice(0, 65);
  }

  let metaDescription = '';
  if (title) {
    const shortBody = body.length > 42 ? `${body.slice(0, 40).trim()}...` : body;
    let base = body && `${title} (${shortBody})`.length <= 105 ? `${title} (${shortBody})` : title;
    if (base.length > 135) base = fitWithin(base, 135, '');

    const segments = [
      lastLabel ? `Last date: ${lastLabel}` : '',
      examDateLabel ? `Exam: ${examDateLabel}` : '',
      hasFee ? `Fee: ${shortFee}` : '',
      qual ? fitWithin(qual, 65, '') : '',
      host ? `Official: ${host}` : '',
    ].filter(Boolean);

    let acc = base;
    for (const seg of segments) {
      const next = `${acc} • ${seg}`;
      if (next.length <= 156) {
        acc = next;
      }
    }
    const cta = `${acc}. Details on Edufills.`;
    metaDescription = cta.length <= 160 ? cta : acc.slice(0, 160);
  }

  const keywordSet = new Set(
    [
      title,
      body,
      title ? `${title} apply online` : '',
      title ? `${title} last date` : '',
      title ? `${title} eligibility` : '',
      title ? `${title} application fee` : '',
      title ? `${title} syllabus` : '',
      title ? `${title} admit card` : '',
      body && title ? `${body} ${title}` : '',
      'Edufills',
      'Edufill',
    ]
      .map((k) => cleanStr(k, 80))
      .filter(Boolean)
  );

  return {
    seoTitle,
    metaDescription,
    keywords: Array.from(keywordSet).slice(0, 12).join(', '),
    slug,
    canonicalUrl: slug ? `${baseUrl}/exam/${slug}` : '',
  };
}

export function buildExamFaqs(exam = {}) {
  const title = cleanStr(exam.title || exam.examName || '', 140);
  if (!title) return [];

  const faqs = [];
  const body = cleanStr(exam.conductingBody || exam.board || exam.department || '', 100);
  const startLabel = formatExamDate(exam.applicationStartDate || exam.startDate);
  const lastLabel = formatExamDate(exam.lastDate || exam.lastDateToApply);
  const examDateLabel = formatExamDate(exam.examDate);
  const admitLabel = formatExamDate(exam.admitCardDate);
  const timeline = buildDatesTimeline(exam);

  if (lastLabel || startLabel || examDateLabel || timeline.length > 0) {
    const bits = [];
    if (startLabel) bits.push(`registration starts on ${startLabel}`);
    if (lastLabel) bits.push(`the last date to apply is ${lastLabel}`);
    if (admitLabel) bits.push(`admit cards are scheduled for ${admitLabel}`);
    if (examDateLabel) bits.push(`the exam date is ${examDateLabel}`);
    if (bits.length === 0 && timeline.length > 0) {
      bits.push(timeline.slice(0, 3).map((d) => `${d.label}: ${d.date}`).join(', '));
    }
    faqs.push({
      question: `What are the important application and exam dates for ${title}?`,
      answer: `For ${title}${body ? ` (${body})` : ''}, ${bits.join('; ')}. Candidates should confirm any schedule extensions on the official portal before submitting.`,
    });
  }

  const feeRows =
    Array.isArray(exam.feeBreakdown) && exam.feeBreakdown.length
      ? exam.feeBreakdown.map((r) => ({ label: r.label, value: r.amount }))
      : parseKVField(exam.fees || exam.applicationFee, 'Category');
  if (feeRows.length > 0) {
    const feeSummary = feeRows
      .slice(0, 6)
      .map((r) => `${cleanStr(r.label, 50)}: ${cleanStr(r.value, 50)}`)
      .join(', ');
    faqs.push({
      question: `What is the application fee for ${title}?`,
      answer: `Category-wise official fee for ${title}: ${feeSummary}.${exam.paymentMode ? ` Accepted payment modes: ${cleanStr(exam.paymentMode, 120)}.` : ''}`,
    });
  }

  const eligList = parseListField(exam.qualification || exam.eligibility);
  if (eligList.length > 0 || exam.minMarksOrStream || exam.ageLimit) {
    const pieces = [];
    if (eligList.length > 0) pieces.push(`Qualification: ${eligList.slice(0, 3).join('; ')}`);
    if (exam.minMarksOrStream) pieces.push(`Minimum marks/stream: ${cleanStr(exam.minMarksOrStream, 120)}`);
    if (exam.ageLimit) pieces.push(`Age limit: ${cleanStr(exam.ageLimit, 120)}`);
    if (exam.ageRelaxation) pieces.push(`Relaxation: ${cleanStr(exam.ageRelaxation, 140)}`);
    faqs.push({
      question: `What is the eligibility and age limit for ${title}?`,
      answer: `${pieces.join('. ')}.`,
    });
  }

  const selection = parseListField(exam.selectionProcess);
  const pattern = parseListField(exam.examPattern);
  if (selection.length > 0 || pattern.length > 0) {
    const bits = [];
    if (selection.length > 0) bits.push(`Selection stages: ${selection.slice(0, 4).join(' -> ')}`);
    if (pattern.length > 0) bits.push(`Exam pattern: ${pattern.slice(0, 4).join(', ')}`);
    faqs.push({
      question: `What is the selection process and exam pattern for ${title}?`,
      answer: `${bits.join('. ')}.`,
    });
  }

  const docs = parseListField(exam.documentsRequired);
  if (docs.length > 0) {
    faqs.push({
      question: `Which documents are required to fill the ${title} form?`,
      answer: `Commonly required documents for ${title}: ${docs.slice(0, 8).join(', ')}. Students can resize photos, signatures, and marksheet PDFs on Edufills Tools before applying.`,
    });
  }

  const rawOfficialUrl = exam.officialUrl || exam.officialLink || exam.applyOnlineLink || exam.officialWebsite || '';
  const safeUrl = isSafeHttpsUrl(rawOfficialUrl) ? rawOfficialUrl.trim() : '';
  const host = exam.officialSourceDomain || extractHttpsHost(safeUrl);
  if (safeUrl || host) {
    faqs.push({
      question: `What is the official website to apply for ${title}?`,
      answer: `The official portal for ${title} is ${safeUrl || `https://${host}`}. Edufills is an independent student support platform and is not affiliated with ${body || 'any conducting authority'}; students can optionally use Edufills guided form-filling assistance (Rs 50 service fee + official exam fee).`,
    });
  }

  return faqs.slice(0, 6);
}

export function evaluateExamSeoAudit(form = {}, builders = {}, siteUrl = DEFAULT_SITE_URL) {
  const auto = buildExamAutoSeo(form, builders, siteUrl);
  const titleLen = String(form.seoTitle || '').trim().length;
  const descLen = String(form.metaDescription || '').trim().length;
  const descContentLen = String(form.description || '').trim().length;
  const hasSlug = Boolean(slugify(form.slug || form.title));
  const hasCanonical = /^https:\/\/edufills\.com\/exam\/[a-z0-9-]+$/i.test(String(form.canonicalUrl || auto.canonicalUrl || '').trim());
  const hasOfficial = isSafeHttpsUrl(form.officialUrl);
  const hasDates = Boolean(form.lastDate || form.examDate || (builders.importantDates || []).some((d) => d.label && d.date));
  const hasFees = Boolean(
    String(form.fees || '').trim() || (builders.feeBreakdown || []).some((f) => f.label && f.amount)
  );
  const hasElig = Boolean(String(form.qualification || '').trim() || String(form.ageLimit || '').trim());
  const hasRichStructure = Boolean(
    (builders.selectionProcess || []).some(Boolean) ||
      (builders.examPattern || []).some(Boolean) ||
      (builders.syllabusHighlights || []).some(Boolean) ||
      (builders.documentsRequired || []).some(Boolean)
  );
  const keywordCount = String(form.keywords || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean).length;
  const isIndexable = (form.robots || 'index, follow') !== 'noindex, nofollow';

  const checks = [
    {
      key: 'title',
      label: `SEO Title length (${titleLen}/65 chars)`,
      points: 15,
      ok: titleLen >= 25 && titleLen <= 70,
      tip: 'Keep between 25–65 chars with Exam Name + Year + Edufills.',
    },
    {
      key: 'desc',
      label: `Meta Description length (${descLen}/160 chars)`,
      points: 15,
      ok: descLen >= 90 && descLen <= 165,
      tip: 'Include last date, fee, eligibility & official portal domain.',
    },
    {
      key: 'slug',
      label: 'Clean Slug & Canonical URL',
      points: 10,
      ok: hasSlug && hasCanonical,
      tip: 'Ensure lowercase hyphenated slug matching edufills.com/exam/<slug>.',
    },
    {
      key: 'official',
      label: 'Verified HTTPS Official URL',
      points: 10,
      ok: hasOfficial,
      tip: 'Link to official .gov.in / .nic.in / .ac.in HTTPS URL for E-E-A-T trust.',
    },
    {
      key: 'overview',
      label: `Detailed Exam Overview (${descContentLen} chars)`,
      points: 10,
      ok: descContentLen >= 100,
      tip: 'Write at least 2–3 informative sentences explaining the exam clearly for Google & AI.',
    },
    {
      key: 'dates',
      label: 'Important Dates Populated',
      points: 10,
      ok: hasDates,
      tip: 'Add Application Last Date, Exam Date, or Timeline milestones.',
    },
    {
      key: 'fees',
      label: 'Structured Application Fees',
      points: 10,
      ok: hasFees,
      tip: 'Fill category-wise Fee Breakdown table for rich search snippets.',
    },
    {
      key: 'elig',
      label: 'Eligibility & Age Limit',
      points: 10,
      ok: hasElig,
      tip: 'Add Qualification and Age Limit so AI engines cite exact criteria.',
    },
    {
      key: 'structure',
      label: 'Pattern / Syllabus / Documents (AEO)',
      points: 5,
      ok: hasRichStructure,
      tip: 'Add Exam Pattern, Syllabus, or Required Documents checklist.',
    },
    {
      key: 'keywords',
      label: `Indexable & Keywords (${keywordCount} tags)`,
      points: 5,
      ok: isIndexable && keywordCount >= 3,
      tip: 'Keep robots set to "index, follow" with 3+ targeted keywords.',
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.ok ? c.points : 0), 0);
  const faqCount = buildExamFaqs({
    ...form,
    importantDates: builders.importantDates || [],
    feeBreakdown: builders.feeBreakdown || [],
    selectionProcess: builders.selectionProcess || [],
    examPattern: builders.examPattern || [],
    documentsRequired: builders.documentsRequired || [],
  }).length;

  return {
    score,
    passedCount: checks.filter((c) => c.ok).length,
    totalCount: checks.length,
    faqCount,
    checks,
  };
}

export function getExamStatusSummary(exam = {}) {
  return {
    displayStatus: getDisplayStatus(exam),
    primaryCat: getPrimaryCategory(exam.category),
  };
}
