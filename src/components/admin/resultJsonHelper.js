const RESULT_CATEGORIES = ['Board', 'Entrance', 'Sarkari', 'University', 'State'];
const RESULT_STATUSES = ['Expected', 'Out Now', 'Server Slow', 'Link Updated'];

export const RESULT_SAMPLE_JSON = {
  title: 'CBSE Class 12th Board Result 2026',
  slug: 'cbse-class-12th-board-result-2026',
  board: 'CBSE',
  category: 'Board',
  status: 'Out Now',
  resultDate: '2026-05-15',
  tentativeDateText: 'Expected May 2026',
  officialLinks: [
    {
      label: 'Server 1 (Official)',
      url: 'https://cbseresults.nic.in/',
      isPrimary: true,
      isWorking: true,
    },
    {
      label: 'Server 2 (Digilocker)',
      url: 'https://results.digilocker.gov.in/',
      isPrimary: false,
      isWorking: true,
    },
  ],
  requiredCredentials: ['Roll Number', 'School Number', 'Admit Card ID'],
  stepsToCheck: [
    'Visit the official CBSE result portal link below.',
    'Enter your Roll Number, School Number, and Admit Card ID.',
    'Submit details to view and download your scorecard PDF.',
  ],
  shortNote: 'If Server 1 is slow due to heavy traffic, try Server 2.',
  isPinned: true,
  isPublished: true,
};

export const RESULT_SAMPLE_JSON_STRING = JSON.stringify(RESULT_SAMPLE_JSON, null, 2);

const slugifyResultTitle = (val = '') =>
  String(val || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

function matchEnumCaseInsensitive(raw, allowedList, fallback) {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return fallback;
  const exact = allowedList.find((item) => item.toLowerCase() === clean);
  return exact || fallback;
}

function normalizeInputDate(rawDate) {
  const clean = String(rawDate || '').trim();
  if (!clean) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().split('T')[0];
}

function normalizeStringArrayField(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return null;
}

function normalizeOfficialLinksField(obj) {
  if (Array.isArray(obj.officialLinks) && obj.officialLinks.length > 0) {
    const normalized = obj.officialLinks
      .map((item, idx) => {
        if (typeof item === 'string') {
          return {
            label: `Server ${idx + 1} (Official)`,
            url: item.trim(),
            isPrimary: idx === 0,
            isWorking: true,
          };
        }
        if (!item || typeof item !== 'object') return null;
        return {
          label: String(item.label || `Server ${idx + 1}`).trim(),
          url: String(item.url || '').trim(),
          isPrimary: Boolean(item.isPrimary),
          isWorking: item.isWorking !== false,
        };
      })
      .filter(Boolean);

    if (normalized.length > 0) {
      if (!normalized.some((l) => l.isPrimary)) {
        normalized[0].isPrimary = true;
      }
      return normalized;
    }
  }

  const singleUrl = String(obj.officialUrl || obj.resultLink || obj.url || '').trim();
  if (singleUrl) {
    return [
      {
        label: 'Server 1 (Official)',
        url: singleUrl,
        isPrimary: true,
        isWorking: true,
      },
    ];
  }

  return null;
}

/**
 * Parses pasted JSON (including optional markdown code fences) and returns normalized
 * ResultFormModal form state updates.
 */
export function parseResultJsonForForm(rawText, currentForm) {
  const cleanedText = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleanedText) {
    return { ok: false, error: 'Please paste Exam Result JSON first.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(cleanedText);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err?.message || 'Please check quotes, commas, and brackets.'}`,
    };
  }

  const target = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!target || typeof target !== 'object' || Array.isArray(target)) {
    return {
      ok: false,
      error: 'JSON must be an object matching the Sample JSON Format.',
    };
  }

  const nextTitle = String(target.title ?? target.examTitle ?? target.name ?? currentForm.title ?? '').trim();
  const hasExplicitSlug = typeof target.slug === 'string' && target.slug.trim().length > 0;
  const nextSlug = hasExplicitSlug
    ? slugifyResultTitle(target.slug)
    : slugifyResultTitle(nextTitle || currentForm.slug);

  const nextBoard = String(
    target.board ?? target.authority ?? target.conductingBody ?? target.department ?? currentForm.board ?? ''
  ).trim();

  const nextCategory = matchEnumCaseInsensitive(
    target.category,
    RESULT_CATEGORIES,
    currentForm.category || 'Board'
  );
  const nextStatus = matchEnumCaseInsensitive(
    target.status,
    RESULT_STATUSES,
    currentForm.status || 'Expected'
  );

  const nextResultDate =
    target.resultDate !== undefined ? normalizeInputDate(target.resultDate) : currentForm.resultDate;
  const nextTentativeText =
    target.tentativeDateText !== undefined
      ? String(target.tentativeDateText ?? '').trim()
      : currentForm.tentativeDateText;

  const parsedLinks = normalizeOfficialLinksField(target);
  const parsedCreds = normalizeStringArrayField(target.requiredCredentials ?? target.credentials);
  const parsedSteps = normalizeStringArrayField(target.stepsToCheck ?? target.steps ?? target.howToCheck);

  const nextShortNote =
    target.shortNote !== undefined
      ? String(target.shortNote ?? '').trim()
      : target.note !== undefined
        ? String(target.note ?? '').trim()
        : currentForm.shortNote;

  const nextForm = {
    ...currentForm,
    title: nextTitle,
    slug: nextSlug,
    board: nextBoard,
    category: nextCategory,
    status: nextStatus,
    resultDate: nextResultDate,
    tentativeDateText: nextTentativeText,
    officialLinks: parsedLinks || currentForm.officialLinks,
    requiredCredentials: parsedCreds !== null ? parsedCreds : currentForm.requiredCredentials,
    stepsToCheck:
      parsedSteps !== null && parsedSteps.length > 0 ? parsedSteps : currentForm.stepsToCheck,
    shortNote: nextShortNote,
    isPinned:
      typeof target.isPinned === 'boolean' ? target.isPinned : Boolean(currentForm.isPinned),
    isPublished:
      typeof target.isPublished === 'boolean'
        ? target.isPublished
        : Boolean(currentForm.isPublished),
  };

  return {
    ok: true,
    form: nextForm,
    hasExplicitSlug,
  };
}
