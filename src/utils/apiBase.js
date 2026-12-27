const PROD_API_URL = 'https://edufill-server.onrender.com';
const LOCAL_API_URL = 'http://localhost:5000';
const PROD_HOSTNAMES = new Set(['edufills.com', 'www.edufills.com']);

/**
 * Resolves backend API base URL consistently across local dev/preview and production.
 * Strips trailing slashes and any accidental `/api` suffix so callers can append `/api/...`.
 * Preview / non-production hosts NEVER silently fall back to PROD_API_URL when env vars are missing.
 */
export function getApiBaseUrl() {
  const configured = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');

  if (configured) return configured;

  if (
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    return LOCAL_API_URL;
  }

  if (import.meta.env.DEV) {
    return LOCAL_API_URL;
  }

  if (
    typeof window !== 'undefined' &&
    (PROD_HOSTNAMES.has(window.location.hostname.toLowerCase()) ||
      import.meta.env.VITE_ALLOW_PROD_API_FALLBACK === 'true')
  ) {
    return PROD_API_URL;
  }

  if (typeof console !== 'undefined') {
    console.error(
      'Preview API configuration missing: set VITE_API_BASE_URL in Vercel Preview environment variables (production fallback is blocked on non-production domains).'
    );
  }
  return '';
}

/**
 * Formats backend API/network errors with clear troubleshooting context when a route is missing or offline.
 */
export function formatApiError(err, fallbackMessage = 'Request failed.', apiBase = getApiBaseUrl()) {
  const status = err?.response?.status;
  const serverMessage = err?.response?.data?.message || err?.message || '';

  if (status === 404 && /route not found/i.test(serverMessage)) {
    return `API route not found on ${apiBase}. Make sure the updated backend server is running locally or deployed to Render.`;
  }

  if (!err?.response && err?.message === 'Network Error') {
    return `Cannot reach backend server at ${apiBase}. Ensure backend is running and accessible.`;
  }

  return serverMessage || fallbackMessage;
}
