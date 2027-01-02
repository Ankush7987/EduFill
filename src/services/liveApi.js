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
  let didTimeout = false;
  const timeout = window.setTimeout(() => {
    didTimeout = true;
    try {
      controller.abort(new Error('REQUEST_TIMEOUT'));
    } catch {
      controller.abort();
    }
  }, timeoutMs);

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

    const rawText = await response.text().catch(() => '');
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
    }

    if (!response.ok || data?.success === false) {
      const err = new Error(
        data?.message ||
          data?.error ||
          `Server returned error (${response.status}). Please check backend status or try again.`
      );
      err.status = response.status;
      err.code = data?.code;
      err.data = data;
      throw err;
    }

    return data;
  } catch (err) {
    if (didTimeout || err?.name === 'AbortError' || /aborted/i.test(String(err?.message || ''))) {
      const timeoutErr = new Error(
        'Server response timed out (backend wake-up ya OTP email service me delay ho raha hai). 10 seconds baad dubara try karein.'
      );
      timeoutErr.status = 504;
      timeoutErr.code = 'REQUEST_TIMEOUT';
      throw timeoutErr;
    }
    if (!err?.status && (err?.name === 'TypeError' || /failed to fetch|networkerror/i.test(String(err?.message || '')))) {
      const netErr = new Error(
        'Backend server se connection nahi ho pa raha. Internet check karein ya kuch seconds baad retry karein.'
      );
      netErr.status = 0;
      netErr.code = 'NETWORK_ERROR';
      throw netErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
  }
};

export const agentApiFetch = (path, options = {}) =>
  liveApiFetch(path, { ...options, authClient: agentAuth });
