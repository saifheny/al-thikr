import { sendWebPush } from './webpush.js';

const OBLIGATORY_PRAYERS = [
  { name: 'الفجر', key: 'Fajr' },
  { name: 'الظهر', key: 'Dhuhr' },
  { name: 'العصر', key: 'Asr' },
  { name: 'المغرب', key: 'Maghrib' },
  { name: 'العشاء', key: 'Isha' },
];

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '*';
  const allowed = (env.ALLOWED_ORIGINS || 'https://saifheny.github.io,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin = allowed.includes(origin) || allowed.includes('*') ? origin : allowed[0] || '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...getCorsHeaders(request, env),
    },
  });
}

async function sha256Short(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getLocalClock(timezone) {
  const now = new Date();
  let tz = timezone || 'Africa/Cairo';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(now);
  } catch {
    tz = 'Africa/Cairo';
  }

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map = {};
  for (const p of parts) map[p.type] = p.value;
  const hour = map.hour === '24' ? 0 : parseInt(map.hour, 10);
  const minute = parseInt(map.minute, 10);
  const dateKey = `${map.year}-${map.month}-${map.day}`;
  return { dateKey, hour, minute, totalMinutes: hour * 60 + minute, timezone: tz };
}

async function getTimingsForSubscription(sub, dateKey, env) {
  const lat = Number(sub.lat);
  const lng = Number(sub.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const rLat = lat.toFixed(2);
    const rLng = lng.toFixed(2);
    const cacheKey = `timings:${dateKey}:${rLat}:${rLng}`;
    const cached = await env.PRAYER_SUBS.get(cacheKey, 'json');
    if (cached) return cached;

    try {
      const apiUrl = `https://api.aladhan.com/v1/timings?latitude=${rLat}&longitude=${rLng}&method=4`;
      const res = await fetch(apiUrl);
      if (res.ok) {
        const json = await res.json();
        const timings = json?.data?.timings;
        if (timings) {
          await env.PRAYER_SUBS.put(cacheKey, JSON.stringify(timings), { expirationTtl: 60 * 60 * 30 });
          return timings;
        }
      }
    } catch {
      // Fall back to timings submitted by client
    }
  }
  return sub.timings || null;
}

const APP_BASE_URL = 'https://saifheny.github.io/anamumin/';
const APP_ICON_URL = `${APP_BASE_URL}icon-192.png?v=6`;
const APP_BADGE_URL = `${APP_BASE_URL}favicon-32x32.png?v=6`;

const TTL_EXACT_SECONDS = 60 * 60 * 24; // 24h: keeps Adhan queued while offline so it arrives on reconnect
const TTL_PRE15_SECONDS = 60 * 60 * 2;  // 2h: delivers reminder if reconnected shortly after
const TTL_TEST_SECONDS = 60 * 60;       // 1h

async function sendAndCleanup(subId, sub, payload, env, pushOptions = {}) {
  const result = await sendWebPush(sub.subscription, payload, {
    vapidPublicKey: env.VAPID_PUBLIC_KEY,
    vapidPrivateKey: env.VAPID_PRIVATE_KEY,
    vapidSubject: env.VAPID_SUBJECT || 'mailto:contact@ana-mumin.app',
    ttl: pushOptions.ttl ?? TTL_EXACT_SECONDS,
    urgency: pushOptions.urgency ?? 'high',
    topic: pushOptions.topic,
  });
  if (result.status === 404 || result.status === 410) {
    await env.PRAYER_SUBS.delete(`sub:${subId}`);
  } else if (!result.ok) {
    console.error('WebPush send failed', { subId, status: result.status, error: result.error });
  }
  return result;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: getCorsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'GET' && path === '/health') {
      return jsonResponse({ ok: true, service: 'ana-mumin-prayer-push' }, 200, request, env);
    }

    if (request.method === 'GET' && path === '/vapid-public-key') {
      if (!env.VAPID_PUBLIC_KEY) {
        return jsonResponse({ error: 'VAPID_PUBLIC_KEY not configured' }, 500, request, env);
      }
      return jsonResponse({ publicKey: env.VAPID_PUBLIC_KEY }, 200, request, env);
    }

    if (request.method === 'POST' && path === '/subscribe') {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
      }

      const { subscription, lat, lng, timezone, timings, dateKey } = body || {};
      if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        return jsonResponse({ error: 'Missing valid PushSubscription' }, 400, request, env);
      }

      const subId = await sha256Short(subscription.endpoint);
      const record = {
        id: subId,
        subscription,
        lat: Number.isFinite(Number(lat)) ? Number(lat) : null,
        lng: Number.isFinite(Number(lng)) ? Number(lng) : null,
        timezone: timezone || 'Africa/Cairo',
        timings: timings || null,
        dateKey: dateKey || null,
        updatedAt: new Date().toISOString(),
      };

      await env.PRAYER_SUBS.put(`sub:${subId}`, JSON.stringify(record));
      return jsonResponse({ ok: true, id: subId }, 200, request, env);
    }

    if (request.method === 'POST' && path === '/unsubscribe') {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
      }
      const endpoint = body?.endpoint;
      if (!endpoint) return jsonResponse({ error: 'Missing endpoint' }, 400, request, env);
      const subId = await sha256Short(endpoint);
      await env.PRAYER_SUBS.delete(`sub:${subId}`);
      return jsonResponse({ ok: true }, 200, request, env);
    }

    if (request.method === 'POST' && path === '/test-push') {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
      }
      const subscription = body?.subscription;
      if (!subscription?.endpoint) {
        return jsonResponse({ error: 'Missing subscription' }, 400, request, env);
      }
      const subId = await sha256Short(subscription.endpoint);
      const res = await sendAndCleanup(
        subId,
        { subscription },
        {
          title: 'أنا مؤمن',
          body: 'تم تفعيل إشعارات الصلاة بنجاح — ستصلك قبل الصلاة بـ 15 دقيقة وفي موعدها حتى والتطبيق مغلق أو بعد عودة الإنترنت.',
          tag: 'ana-mumin-test',
          kind: 'test',
          icon: APP_ICON_URL,
          badge: APP_BADGE_URL,
          url: APP_BASE_URL,
          sentAt: Date.now(),
        },
        env,
        { ttl: TTL_TEST_SECONDS, topic: 'ana-mumin-test' }
      );
      return jsonResponse({ ok: res.ok, status: res.status }, res.ok ? 200 : 502, request, env);
    }

    return jsonResponse({ error: 'Not found' }, 404, request, env);
  },

  async scheduled(_event, env, ctx) {
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;

    const work = (async () => {
      let cursor;
      do {
        const list = await env.PRAYER_SUBS.list({ prefix: 'sub:', cursor, limit: 100 });
        for (const key of list.keys) {
          const sub = await env.PRAYER_SUBS.get(key.name, 'json');
          if (!sub?.subscription?.endpoint) continue;

          const clock = getLocalClock(sub.timezone);
          const timings = await getTimingsForSubscription(sub, clock.dateKey, env);
          if (!timings) continue;

          for (const p of OBLIGATORY_PRAYERS) {
            const raw = timings[p.key];
            if (!raw) continue;
            const cleanTime = String(raw).split(' ')[0];
            const [hStr, mStr] = cleanTime.split(':');
            const ph = parseInt(hStr, 10);
            const pm = parseInt(mStr, 10);
            if (Number.isNaN(ph) || Number.isNaN(pm)) continue;

            const prayerMin = ph * 60 + pm;
            const diffMin = prayerMin - clock.totalMinutes;

            // 1) 15 minutes before prayer (grace window against cron jitter, deduped via KV)
            if (diffMin <= 15 && diffMin >= 12) {
              const sentKey = `sent:${clock.dateKey}:${sub.id}:${p.key}:pre15`;
              const already = await env.PRAYER_SUBS.get(sentKey);
              if (!already) {
                const res = await sendAndCleanup(
                  sub.id,
                  sub,
                  {
                    title: diffMin === 15 ? `باقي 15 دقيقة على صلاة ${p.name}` : `اقتربت صلاة ${p.name}`,
                    body: `استعد للصلاة • موعد أذان ${p.name} الساعة ${cleanTime}`,
                    tag: `ana-mumin-pre15-${p.key}`,
                    kind: 'pre15',
                    prayerKey: p.key,
                    icon: APP_ICON_URL,
                    badge: APP_BADGE_URL,
                    url: APP_BASE_URL,
                    sentAt: Date.now(),
                  },
                  env,
                  { ttl: TTL_PRE15_SECONDS, topic: `pre15-${p.key}` }
                );
                if (res.ok || res.status === 404 || res.status === 410) {
                  await env.PRAYER_SUBS.put(sentKey, '1', { expirationTtl: 60 * 60 * 30 });
                }
              }
            }

            // 2) Exact prayer time (grace window against cron jitter, 24h TTL for offline delivery)
            if (diffMin <= 0 && diffMin >= -3) {
              const sentKey = `sent:${clock.dateKey}:${sub.id}:${p.key}:exact`;
              const already = await env.PRAYER_SUBS.get(sentKey);
              if (!already) {
                const res = await sendAndCleanup(
                  sub.id,
                  sub,
                  {
                    title: `حان الآن موعد أذان ${p.name}`,
                    body: `الساعة ${cleanTime} • حي على الصلاة، حي على الفلاح`,
                    tag: `ana-mumin-adhan-${p.key}`,
                    kind: 'exact',
                    prayerKey: p.key,
                    icon: APP_ICON_URL,
                    badge: APP_BADGE_URL,
                    url: APP_BASE_URL,
                    sentAt: Date.now(),
                  },
                  env,
                  { ttl: TTL_EXACT_SECONDS, topic: `exact-${p.key}` }
                );
                if (res.ok || res.status === 404 || res.status === 410) {
                  await env.PRAYER_SUBS.put(sentKey, '1', { expirationTtl: 60 * 60 * 30 });
                }
              }
            }
          }
        }
        cursor = list.list_complete ? undefined : list.cursor;
      } while (cursor);
    })();

    ctx.waitUntil(work);
  },
};
