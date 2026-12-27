import { auth } from '../firebase';
import { getApiBaseUrl } from './apiBase';

const PRIVATE_REF_PREFIX = 'edufills-vault://private/';
const signedUrlCache = new Map();
const SIGNED_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min (server private_download_url TTL = 15 min)

export function extractStoredDocRef(rawVal) {
  if (!rawVal) return '';
  if (typeof rawVal === 'string') return rawVal.trim();
  if (typeof rawVal === 'object') {
    return String(rawVal.ref || rawVal.url || rawVal.secure_url || rawVal.downloadURL || '').trim();
  }
  return '';
}

export function isPrivateVaultRef(rawVal) {
  if (rawVal && typeof rawVal === 'object' && rawVal.storageType === 'cloudinary_private') {
    return true;
  }
  const ref = extractStoredDocRef(rawVal);
  return ref.startsWith(PRIVATE_REF_PREFIX);
}

export function isPdfDocumentRef(rawVal) {
  const ref = extractStoredDocRef(rawVal).toLowerCase();
  if (!ref) return false;
  if (ref.startsWith(`${PRIVATE_REF_PREFIX}raw/pdf/`)) return true;
  return ref.includes('.pdf') || ref.includes('/raw/upload');
}

export async function uploadPrivateDocument({
  file,
  docKey = 'document',
  bookingId = '',
  bookingCollection = '',
  saveToVault = false,
  targetUid = '',
  authInstance = auth,
} = {}) {
  const currentUser = authInstance?.currentUser || auth?.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required before uploading sensitive documents.');
  }
  if (!file) {
    throw new Error('Please choose a PNG, JPEG, WebP, or PDF file.');
  }

  const token = await currentUser.getIdToken();
  const apiBase = getApiBaseUrl();
  const form = new FormData();
  form.append('file', file, file.name || `${docKey}.jpg`);
  form.append('docKey', docKey);
  if (bookingId) form.append('bookingId', String(bookingId));
  if (bookingCollection) form.append('bookingCollection', String(bookingCollection));
  if (saveToVault) form.append('saveToVault', 'true');
  if (targetUid) form.append('targetUid', String(targetUid));

  const res = await fetch(`${apiBase}/api/live/documents/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ref) {
    throw new Error(data?.message || 'Private document upload failed.');
  }
  return data;
}

export async function resolveDocumentAccessUrl({
  docKey,
  rawValue,
  bookingId = '',
  bookingCollection = '',
  targetUid = '',
  download = false,
  authInstance = auth,
} = {}) {
  const ref = extractStoredDocRef(rawValue);
  const currentUser = authInstance?.currentUser || auth?.currentUser;

  if (!docKey && ref && !isPrivateVaultRef(ref)) {
    return ref;
  }

  if (!currentUser) {
    if (ref && !isPrivateVaultRef(ref)) return ref;
    throw new Error('Please sign in to view private documents.');
  }

  const cacheKey = [
    currentUser.uid,
    docKey || '',
    bookingId || '',
    bookingCollection || '',
    targetUid || '',
    download ? 'dl' : 'view',
    ref,
  ].join('|');

  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAtMs > Date.now()) {
    return cached.url;
  }

  const params = new URLSearchParams();
  params.set('docKey', String(docKey || 'document'));
  if (bookingId) params.set('bookingId', String(bookingId));
  if (bookingCollection) params.set('bookingCollection', String(bookingCollection));
  if (targetUid) params.set('targetUid', String(targetUid));
  if (download) params.set('download', '1');

  const token = await currentUser.getIdToken();
  const apiBase = getApiBaseUrl();
  const res = await fetch(`${apiBase}/api/live/documents/signed-url?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.url) {
    throw new Error(json?.message || 'Unable to generate temporary document access link.');
  }

  signedUrlCache.set(cacheKey, {
    url: json.url,
    expiresAtMs: Date.now() + SIGNED_CACHE_TTL_MS,
  });

  return json.url;
}
