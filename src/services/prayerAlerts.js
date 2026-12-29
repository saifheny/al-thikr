export const PRAYERS_CACHE_KEY = 'prayers_cache_v1';
export const PRAYER_ALERTS_SENT_KEY = 'prayer_alerts_sent_v1';
export const ADHAN_SOUND_KEY = 'adhan_sound_enabled';
export const ADHAN_AUDIO_URL = 'https://download.quranicaudio.com/adhan/adhan_makkah_ali_mulla.mp3';

export const OBLIGATORY_PRAYERS = [
  { name: 'الفجر', key: 'Fajr' },
  { name: 'الظهر', key: 'Dhuhr' },
  { name: 'العصر', key: 'Asr' },
  { name: 'المغرب', key: 'Maghrib' },
  { name: 'العشاء', key: 'Isha' },
];

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function getTodayDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function readTodayPrayerTimings() {
  try {
    const raw = localStorage.getItem(PRAYERS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.timings) return parsed.timings;
    return null;
  } catch {
    return null;
  }
}

function readSentMap() {
  try {
    const today = getTodayDateKey();
    const raw = localStorage.getItem(PRAYER_ALERTS_SENT_KEY);
    if (!raw) return { dateKey: today, sent: {} };
    const parsed = JSON.parse(raw);
    if (parsed?.dateKey !== today || !parsed?.sent) {
      return { dateKey: today, sent: {} };
    }
    return parsed;
  } catch {
    return { dateKey: getTodayDateKey(), sent: {} };
  }
}

export function hasPrayerAlertBeenSent(alertKey) {
  const data = readSentMap();
  return Boolean(data.sent[alertKey]);
}

export function markPrayerAlertSent(alertKey) {
  const data = readSentMap();
  data.sent[alertKey] = true;
  try {
    localStorage.setItem(PRAYER_ALERTS_SENT_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

export async function sendPrayerNotification({ title, body, tag }) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options = {
    body,
    tag,
    icon: './icon-192.png?v=6',
    badge: './favicon-32x32.png?v=6',
    dir: 'rtl',
    lang: 'ar',
    renotify: true,
    vibrate: [200, 100, 200],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fallback to standard Notification API
  }

  try {
    new Notification(title, options);
  } catch {
    // Ignore restricted notification errors
  }
}
