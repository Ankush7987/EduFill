import { getApiBaseUrl } from './apiBase';

const FAKE_SEQUENTIAL_PHONES = new Set([
  '0123456789',
  '1234567890',
  '6789012345',
  '7890123456',
  '8901234567',
  '9012345678',
  '9876543210',
  '8765432109',
  '7654321098',
  '6543210987',
]);

export function normalizeIndianMobileInput(raw = '') {
  return String(raw || '').replace(/\D/g, '').slice(0, 10);
}

export function normalizeIndianMobileStrict(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return '';
}

export function validateIndianMobileLocal(raw = '') {
  const normalizedPhone = normalizeIndianMobileStrict(raw);
  if (!normalizedPhone || !/^[6-9]\d{9}$/.test(normalizedPhone)) {
    return {
      valid: false,
      code: 'INVALID_PHONE',
      normalizedPhone,
      message: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }

  if (/(\d)\1{7,}/.test(normalizedPhone) || FAKE_SEQUENTIAL_PHONES.has(normalizedPhone)) {
    return {
      valid: false,
      code: 'INVALID_PHONE',
      normalizedPhone,
      message: 'Please enter your real mobile number. Dummy or sequential numbers are not accepted.',
    };
  }

  return {
    valid: true,
    code: 'OK',
    normalizedPhone,
    message: '',
  };
}

export async function verifyAvailablePhoneBeforeSignup(rawPhone, currentUser = null) {
  const local = validateIndianMobileLocal(rawPhone);
  if (!local.valid) return local;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const headers = { 'Content-Type': 'application/json' };
    if (currentUser && typeof currentUser.getIdToken === 'function') {
      const token = await currentUser.getIdToken().catch(() => '');
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${getApiBaseUrl()}/api/auth/validate-phone`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone: local.normalizedPhone }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.valid === false) {
      return {
        valid: false,
        code: data.code || (res.status === 409 ? 'PHONE_ALREADY_IN_USE' : 'INVALID_PHONE'),
        normalizedPhone: local.normalizedPhone,
        message:
          data.message ||
          'This mobile number cannot be used. It may be invalid or already registered with another account.',
      };
    }

    return local;
  } catch {
    return {
      valid: false,
      code: 'NETWORK_ERROR',
      normalizedPhone: local.normalizedPhone,
      message: 'Unable to verify mobile number right now. Please check your connection and try again.',
    };
  }
}

export async function claimPhoneForCurrentUser(rawPhone, currentUser) {
  const local = validateIndianMobileLocal(rawPhone);
  if (!local.valid) return local;

  if (!currentUser || typeof currentUser.getIdToken !== 'function') {
    return {
      valid: false,
      code: 'AUTH_REQUIRED',
      normalizedPhone: local.normalizedPhone,
      message: 'Session expired. Please login again.',
    };
  }

  try {
    const token = await currentUser.getIdToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${getApiBaseUrl()}/api/auth/claim-phone`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ phone: local.normalizedPhone }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.valid === false) {
      return {
        valid: false,
        code: data.code || (res.status === 409 ? 'PHONE_ALREADY_IN_USE' : 'INVALID_PHONE'),
        normalizedPhone: local.normalizedPhone,
        message:
          data.message ||
          'This mobile number is already registered with another account. Please use a different mobile number.',
      };
    }

    return local;
  } catch {
    return {
      valid: false,
      code: 'NETWORK_ERROR',
      normalizedPhone: local.normalizedPhone,
      message: 'Unable to verify mobile number right now. Please check your connection and try again.',
    };
  }
}
