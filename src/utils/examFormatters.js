export const EXAM_CATEGORIES = ['Entrance', 'Sarkari', 'Board', 'University', 'State'];
export const DISPLAY_STATUSES = ['Open', 'Closing Soon', 'Upcoming', 'Admit Card', 'Closed'];

export function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractHttpsHost(rawUrl = '') {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return '';
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function slugify(value = '') {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export function formatExamDate(value, fallback = '') {
  if (!value) return fallback;
  const raw = String(value).trim();
  if (!raw || /^(n\/a|na|null|undefined|-)$/i.test(raw)) return fallback;

  // Keep human text dates like "May 2027" or "15 Mar – 18 Mar 2027" intact
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw) && Number.isNaN(Date.parse(raw))) {
    return raw;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getDaysLeft(lastDate) {
  if (!lastDate) return null;
  const date = new Date(lastDate);
  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  return Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDisplayStatus(exam = {}) {
  if (exam.displayStatus && DISPLAY_STATUSES.includes(exam.displayStatus)) {
    return exam.displayStatus;
  }
  if (exam.stageStatus && DISPLAY_STATUSES.includes(exam.stageStatus)) {
    return exam.stageStatus;
  }
  if (exam.status === 'Expired') return 'Closed';

  const daysLeft = getDaysLeft(exam.lastDate || exam.lastDateToApply);
  if (daysLeft !== null) {
    if (daysLeft < 0) return exam.admitCardDate ? 'Admit Card' : 'Closed';
    if (daysLeft <= 5) return 'Closing Soon';
  }

  const startRaw = exam.applicationStartDate || exam.startDate;
  if (startRaw) {
    const start = new Date(startRaw);
    if (!Number.isNaN(start.getTime()) && start.getTime() > Date.now()) {
      return 'Upcoming';
    }
  }

  return 'Open';
}

export function getStatusBadgeMeta(status) {
  switch (status) {
    case 'Open':
      return {
        label: 'Open',
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500',
      };
    case 'Closing Soon':
      return {
        label: 'Closing Soon',
        pill: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
      };
    case 'Upcoming':
      return {
        label: 'Upcoming',
        pill: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-500',
      };
    case 'Admit Card':
      return {
        label: 'Admit Card',
        pill: 'bg-purple-50 text-purple-700 border-purple-200',
        dot: 'bg-purple-500',
      };
    case 'Closed':
    default:
      return {
        label: status || 'Closed',
        pill: 'bg-gray-100 text-gray-600 border-gray-200',
        dot: 'bg-gray-400',
      };
  }
}

export function getDeadlineUrgency(lastDate, displayStatus) {
  if (displayStatus === 'Closed') return null;
  const days = getDaysLeft(lastDate);
  if (days === null || days < 0 || days > 15) return null;
  if (days === 0) return 'Last day today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function parseListField(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item || '').trim())
      .filter((item) => item && !/^(n\/a|na|none|not specified)$/i.test(item));
  }
  return String(value)
    .replace(/\r/g, '')
    .split(/\n|\||;|•|\u2022/)
    .map((item) => item.replace(/^\d+[.)]\s*/, '').trim())
    .filter((item) => item && !/^(n\/a|na|none|not specified)$/i.test(item));
}

export function parseKVField(value, fallbackLabel = 'Details') {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === 'object') {
          const label = String(item.label || fallbackLabel).trim();
          const val = String(item.amount ?? item.date ?? item.value ?? '').trim();
          return { label, value: val };
        }
        const str = String(item || '').trim();
        const colonIdx = str.indexOf(':');
        if (colonIdx > 0) {
          return {
            label: str.slice(0, colonIdx).trim(),
            value: str.slice(colonIdx + 1).trim(),
          };
        }
        return { label: fallbackLabel, value: str };
      })
      .filter((r) => r.value && !/^(n\/a|na|null|undefined)$/i.test(r.value));
  }

  return parseListField(value)
    .map((row) => {
      const idx = row.indexOf(':');
      if (idx > 0) {
        return {
          label: row.slice(0, idx).trim() || fallbackLabel,
          value: row.slice(idx + 1).trim(),
        };
      }
      const dashParts = row.split(/\s+[-–]\s+/);
      if (dashParts.length > 1) {
        return {
          label: dashParts[0].trim() || fallbackLabel,
          value: dashParts.slice(1).join(' - ').trim(),
        };
      }
      return { label: fallbackLabel, value: row };
    })
    .filter((r) => r.value && !/^(n\/a|na|null|undefined)$/i.test(r.value));
}

/**
 * Extracts a crisp, short fee range (e.g. "₹500 – ₹1,000", "₹1,000", "Free") for cards/summaries.
 */
export function extractShortFeeRange(exam = {}) {
  const breakdown = Array.isArray(exam.feeBreakdown) && exam.feeBreakdown.length
    ? exam.feeBreakdown
    : parseKVField(exam.fees || exam.applicationFee, 'Fee');

  const rawText = [
    ...breakdown.map((b) => String(b.amount || b.value || '')),
    String(exam.fees || ''),
    String(exam.applicationFee || ''),
  ]
    .filter(Boolean)
    .join(' ');

  if (!rawText.trim()) return 'Check Official';
  if (/\bfree\b|\bno fee\b|\bnil\b|\bexempted\b/i.test(rawText) && !/[1-9]\d{1,}/.test(rawText)) {
    return 'Free / Exempted';
  }

  const nums = [];
  const matches = rawText.matchAll(/(?:₹|Rs\.?|INR)?\s*(\d[\d,]*)/gi);
  for (const m of matches) {
    const val = Number(String(m[1]).replace(/,/g, ''));
    if (!Number.isNaN(val) && val >= 0 && val <= 100000) {
      nums.push(val);
    }
  }

  if (nums.length === 0) {
    const first = breakdown[0]?.amount || breakdown[0]?.value || '';
    if (first && first.length <= 24) return first;
    return 'As per notice';
  }

  const nonZero = nums.filter((n) => n > 0);
  const hasZero = nums.includes(0) || /\bfree\b|\b0\b|\bnil\b/i.test(rawText);

  if (nonZero.length === 0) return 'Free';

  const min = Math.min(...nonZero);
  const max = Math.max(...nonZero);
  const fmtNum = (n) => `₹${n.toLocaleString('en-IN')}`;

  if (min === max) {
    return hasZero ? `₹0 – ${fmtNum(max)}` : fmtNum(max);
  }
  return hasZero ? `₹0 – ${fmtNum(max)}` : `${fmtNum(min)} – ${fmtNum(max)}`;
}

export function buildDatesTimeline(exam = {}) {
  const items = [];
  const pushIf = (label, rawVal, tone = 'slate') => {
    const formatted = formatExamDate(rawVal);
    if (formatted) {
      items.push({ label, date: formatted, tone });
    }
  };

  pushIf('Notification Released', exam.notificationDate || exam.postDate, 'blue');
  pushIf('Application Starts', exam.applicationStartDate || exam.startDate, 'emerald');
  pushIf('Last Date to Apply', exam.lastDate || exam.lastDateToApply, 'red');
  pushIf('Fee Payment Last Date', exam.feeLastDate || exam.payFeeLastDate, 'amber');
  pushIf('Correction Window', exam.correctionWindow, 'indigo');
  pushIf('Admit Card Release', exam.admitCardDate, 'purple');
  pushIf('Exam Date', exam.examDate, 'slate');

  if (Array.isArray(exam.importantDates)) {
    exam.importantDates.forEach((row) => {
      if (row?.label && row?.date) {
        const already = items.some(
          (i) => i.label.toLowerCase() === String(row.label).trim().toLowerCase()
        );
        if (!already) {
          pushIf(row.label, row.date, 'emerald');
        }
      }
    });
  }

  return items;
}

export function getPrimaryCategory(categoryRaw = '') {
  const text = String(categoryRaw || '').trim();
  const matched = EXAM_CATEGORIES.find((cat) => text.toLowerCase().includes(cat.toLowerCase()));
  return matched || text.split(',')[0]?.trim() || 'Exam';
}
