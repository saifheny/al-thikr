export const PUSH_WORKER_URL = (
  import.meta.env.VITE_PUSH_WORKER_URL || 'https://ana-mumin-prayer-push.sayfhenyi2.workers.dev'
).replace(/\/+$/, '');

const PUSH_SUB_ACTIVE_KEY = 'ana_mumin_push_active_v1';
const PRAYERS_CACHE_KEY = 'prayers_cache_v1';

function urlBase64ToUint8Array(base64String) {
  const clean = String(base64String || '').trim();
  const padding = '='.repeat((4 - (clean.length % 4)) % 4);
  const base64 = (clean + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
}

function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readCachedState() {
  let coords = null;
  let timings = null;
  try {
    const rawCoords = localStorage.getItem('user_coords');
    if (rawCoords) coords = JSON.parse(rawCoords);
  } catch {
    // ignore
  }
  try {
    const rawPrayers = localStorage.getItem(PRAYERS_CACHE_KEY);
    if (rawPrayers) {
      const parsed = JSON.parse(rawPrayers);
      timings = parsed?.timings || null;
      if (!coords && Number.isFinite(parsed?.lat) && Number.isFinite(parsed?.lng)) {
        coords = { lat: parsed.lat, lng: parsed.lng };
      }
    }
  } catch {
    // ignore
  }
  return { coords, timings };
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

async function fetchVapidPublicKey() {
  const res = await fetch(`${PUSH_WORKER_URL}/vapid-public-key`);
  if (!res.ok) throw new Error('Failed to fetch VAPID public key');
  const data = await res.json();
  if (!data?.publicKey) throw new Error('Missing VAPID public key');
  return data.publicKey;
}

async function getReadyRegistration() {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg) return reg;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((resolve) => setTimeout(() => resolve(null), 6000)),
  ]);
}

async function uploadSubscription(subscription, { coords, timings } = {}) {
  const cached = readCachedState();
  const finalCoords = coords || cached.coords;
  const finalTimings = timings || cached.timings;

  const res = await fetch(`${PUSH_WORKER_URL}/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscription: subscription.toJSON(),
      lat: finalCoords?.lat ?? null,
      lng: finalCoords?.lng ?? null,
      timezone: getTimezone(),
      timings: finalTimings || null,
      dateKey: getTodayDateKey(),
    }),
  });

  if (!res.ok) throw new Error(`Subscribe failed with HTTP ${res.status}`);
  try {
    localStorage.setItem(PUSH_SUB_ACTIVE_KEY, '1');
  } catch {
    // ignore
  }
  return true;
}

export async function ensurePushSubscribed({ coords, timings } = {}) {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  try {
    const reg = await getReadyRegistration();
    if (!reg || !reg.pushManager) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const publicKey = await fetchVapidPublicKey();
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    await uploadSubscription(sub, { coords, timings });
    return true;
  } catch {
    return false;
  }
}

export async function syncPushSubscriptionIfActive({ coords, timings } = {}) {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  try {
    const reg = await getReadyRegistration();
    if (!reg || !reg.pushManager) return false;

    const sub = await reg.pushManager.getSubscription();
    if (!sub) {
      // If permission is already granted and user previously had push active or has coords, register quietly
      const cached = readCachedState();
      if (localStorage.getItem(PUSH_SUB_ACTIVE_KEY) === '1' || cached.coords || coords) {
        return ensurePushSubscribed({ coords, timings });
      }
      return false;
    }

    await uploadSubscription(sub, { coords, timings });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestPush() {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  try {
    const reg = await getReadyRegistration();
    if (!reg || !reg.pushManager) return false;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return false;
    const res = await fetch(`${PUSH_WORKER_URL}/test-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
