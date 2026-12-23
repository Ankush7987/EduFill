import { getApiBaseUrl } from '../utils/apiBase';

export const LIVE_API_BASE = (
  import.meta.env.VITE_LIVE_API_URL ||
  getApiBaseUrl()
).replace(/\/$/, '');