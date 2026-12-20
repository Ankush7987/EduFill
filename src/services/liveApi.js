import { auth, agentAuth } from '../firebase';
import { LIVE_API_BASE } from './liveConfig';

export const getFirebaseIdToken = async (forceRefresh = false, authClient = auth) => {
  const targetAuth = authClient || auth;
  if (!targetAuth) return '';

  try {
    if (typeof targetAuth.authStateReady === 'function') {
      await targetAuth.authStateReady();
    }
    if (!targetAuth.currentUser) return '';
    return await targetAuth.currentUser.getIdToken(forceRefresh);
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
    authClient = auth,
    ...fetchOptions
  } = options;

  const targetAuth = authClient || auth;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const doRequest = async (forceRefresh = false) => {
      const token = authRequired ? await getFirebaseIdToken(forceRefresh, targetAuth) : '';
      if (authRequired && !token) {
        const authErr = new Error('Authentication session expired. Please sign in again.');
        authErr.status = 401;
        throw authErr;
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
    if (response.status === 401 && authRequired && targetAuth?.currentUser) {
      response = await doRequest(true);
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data?.success === false) {
      const err = new Error(data?.message || `Request failed: ${response.status}`);
      err.status = response.status;
      err.code = data?.code;
      throw err;
    }

    return data;
  } finally {
    window.clearTimeout(timeout);
  }
};

export const agentApiFetch = (path, options = {}) =>
  liveApiFetch(path, { ...options, authClient: agentAuth });
