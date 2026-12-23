const THEME_STORAGE_KEY = 'edufill_reading_theme';
const THEME_EVENT = 'edufill-theme-change';

const EXCLUDED_ROUTE_PREFIXES = [
  '/admin',
  '/admin-secret-panel',
  '/agent',
  '/write-blog',
  '/exam-results-admin',
];

export function isThemeExcludedPath(pathname = '/') {
  const path = String(pathname || '/').toLowerCase();
  return EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

export function getReadingTheme() {
  if (typeof window === 'undefined') return 'day';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'night' || saved === 'day') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'day';
}

export function applyReadingTheme(mode, pathname = typeof window !== 'undefined' ? window.location.pathname : '/') {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  const shouldUseNight = mode === 'night' && !isThemeExcludedPath(pathname);
  html.classList.toggle('edufill-night', shouldUseNight);
  html.dataset.readingTheme = mode === 'night' ? 'night' : 'day';
}

export function setReadingTheme(mode) {
  const normalized = mode === 'night' ? 'night' : 'day';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // ignore storage restriction
    }
    applyReadingTheme(normalized, window.location.pathname);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function toggleReadingTheme() {
  return setReadingTheme(getReadingTheme() === 'night' ? 'day' : 'night');
}

export function subscribeReadingTheme(callback) {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = (event) => {
    callback(event?.detail || getReadingTheme());
  };
  const handleStorage = (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      const next = getReadingTheme();
      applyReadingTheme(next, window.location.pathname);
      callback(next);
    }
  };
  window.addEventListener(THEME_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function syncThemeForRoute(pathname) {
  applyReadingTheme(getReadingTheme(), pathname);
}
