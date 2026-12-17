import { auth } from '../firebase';
import { LIVE_API_BASE } from './liveConfig';

export const getFirebaseIdToken = async (forceRefresh = false) => {
  if (!auth.currentUser) return '';

  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch (error) {
    console.error('Unable to get Firebase ID token:', error);
    return '';
  }
};

export const liveApiFetch = async (path, options = {}) => {
  const {
    timeoutMs = 12000,
    headers = {},
    authRequired = true,
    ...fetchOptions
  } = options;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const doRequest = async (forceRefresh = false) => {
      const token = authRequired ? await getFirebaseIdToken(forceRefresh) : '';
      if (authRequired && !token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      return fetch(`${LIVE_API_BASE}${path}`, {
        ...fetchOptions,
        signal: fetchOptions.signal || controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
      });
    };

    let response = await doRequest(false);
    if (response.status === 401 && authRequired && auth.currentUser) {
      response = await doRequest(true);
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data?.success === false) {
      throw new Error(data?.message || `Request failed: ${response.status}`);
    }

    return data;
  } finally {
    window.clearTimeout(timeout);
  }
};
