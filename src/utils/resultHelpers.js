export const RESULT_CATEGORIES = ['All', 'Board', 'Entrance', 'Sarkari', 'University', 'State'];
export const RESULT_STATUSES = ['All', 'Out Now', 'Expected', 'Server Slow', 'Link Updated'];

export function getStatusBadgeStyle(status) {
  switch (status) {
    case 'Out Now':
      return {
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500',
        label: 'Out Now',
      };
    case 'Expected':
      return {
        pill: 'bg-amber-50 text-amber-700 border-amber-200',
        dot: 'bg-amber-500',
        label: 'Expected',
      };
    case 'Server Slow':
      return {
        pill: 'bg-red-50 text-red-700 border-red-200',
        dot: 'bg-red-500',
        label: 'Server Slow',
      };
    case 'Link Updated':
      return {
        pill: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-500',
        label: 'Link Updated',
      };
    default:
      return {
        pill: 'bg-gray-100 text-gray-700 border-gray-200',
        dot: 'bg-gray-500',
        label: status || 'Update',
      };
  }
}

export function formatResultDisplayDate(item = {}) {
  if (item.resultDate) {
    const parsed = new Date(item.resultDate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return item.tentativeDateText || 'Date to be announced';
}

export function formatUpdatedTimestamp(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
