import { auth } from '../firebase';
import { getApiBaseUrl } from './apiBase';

function getIstDateKey() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export async function pingWebActivity(action = 'web_visit', force = false) {
  try {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return null;

    const todayKey = getIstDateKey();
    const storageKey = `edufill_web_ping_${user.uid}_${todayKey}`;
    if (!force && action === 'web_visit') {
      try {
        if (localStorage.getItem(storageKey) === '1') return null;
      } catch {}
    }

    const token = await user.getIdToken().catch(() => '');
    if (!token) return null;

    const res = await fetch(`${getApiBaseUrl()}/api/profile/activity/ping`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ platform: 'web', action }),
    });

    if (res.ok && action === 'web_visit') {
      try {
        localStorage.setItem(storageKey, '1');
      } catch {}
    }

    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}
