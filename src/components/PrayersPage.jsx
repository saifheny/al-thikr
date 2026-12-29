import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, Bell, BellOff, Compass, MapPin, Volume2, VolumeX, LocateFixed, RefreshCw } from 'lucide-react';
import { ensurePushSubscribed, syncPushSubscriptionIfActive, sendTestPush } from '../services/pushClient';

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const PRAYERS_CACHE_KEY = 'prayers_cache_v1';

const PRAYER_ORDER = [
  { name: 'الفجر', key: 'Fajr' },
  { name: 'الشروق', key: 'Sunrise' },
  { name: 'الظهر', key: 'Dhuhr' },
  { name: 'العصر', key: 'Asr' },
  { name: 'المغرب', key: 'Maghrib' },
  { name: 'العشاء', key: 'Isha' }
];

function computeQiblaDeg(lat, lng) {
  const phiUser = (lat * Math.PI) / 180;
  const lambdaUser = (lng * Math.PI) / 180;
  const phiKaaba = (KAABA_LAT * Math.PI) / 180;
  const lambdaKaaba = (KAABA_LNG * Math.PI) / 180;
  const deltaLambda = lambdaKaaba - lambdaUser;
  const y = Math.sin(deltaLambda);
  const x = Math.cos(phiUser) * Math.tan(phiKaaba) - Math.sin(phiUser) * Math.cos(deltaLambda);
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function readCachedCoords() {
  try {
    const raw = localStorage.getItem('user_coords');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readCachedPrayers(coords) {
  if (!coords) return null;
  try {
    const raw = localStorage.getItem(PRAYERS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const sameSpot =
      Math.abs((parsed.lat ?? 999) - coords.lat) < 0.05 &&
      Math.abs((parsed.lng ?? 999) - coords.lng) < 0.05;
    if (parsed.dateKey === getTodayKey() && sameSpot && parsed.timings) {
      return parsed;
    }
    return parsed.timings ? { ...parsed, stale: true } : null;
  } catch {
    return null;
  }
}

function computeCountdownState(timings) {
  if (!timings) return { nextPrayer: null, timeRemaining: '', progressPct: 0 };
  const now = new Date();
  let foundNext = null;
  let minDiff = Infinity;
  let nextName = '';

  const occurrences = [];
  PRAYER_ORDER.forEach((p) => {
    const timeStr = timings[p.key];
    if (!timeStr) return;
    const [hStr, mStr] = timeStr.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    const pToday = new Date();
    pToday.setHours(h, m, 0, 0);
    occurrences.push({ name: p.name, time: pToday });

    const pPrev = new Date(pToday);
    pPrev.setDate(pPrev.getDate() - 1);
    occurrences.push({ name: p.name, time: pPrev });

    const pNext = new Date(pToday);
    pNext.setDate(pNext.getDate() + 1);
    occurrences.push({ name: p.name, time: pNext });

    const candidate = pToday.getTime() > now.getTime() ? pToday : pNext;
    const diff = candidate.getTime() - now.getTime();
    if (diff < minDiff) {
      minDiff = diff;
      foundNext = candidate;
      nextName = p.name;
    }
  });

  if (!foundNext) return { nextPrayer: null, timeRemaining: '', progressPct: 0 };

  let prevTime = null;
  occurrences.forEach((occ) => {
    if (occ.time.getTime() <= now.getTime()) {
      if (!prevTime || occ.time.getTime() > prevTime.getTime()) {
        prevTime = occ.time;
      }
    }
  });

  let progressPct = 0;
  if (prevTime && foundNext.getTime() > prevTime.getTime()) {
    progressPct = Math.round(
      Math.max(0, Math.min(100, ((now.getTime() - prevTime.getTime()) / (foundNext.getTime() - prevTime.getTime())) * 100))
    );
  }

  const totalSecs = Math.max(0, Math.floor((foundNext.getTime() - now.getTime()) / 1000));
  const hrs = Math.floor(totalSecs / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSecs % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSecs % 60).toString().padStart(2, '0');
  return {
    nextPrayer: { name: nextName, time: foundNext },
    timeRemaining: `${hrs}:${mins}:${secs}`,
    progressPct,
  };
}

export default function PrayersPage({
  showNotification,
  onOpenQibla,
  soundEnabled = true,
  onToggleSound,
}) {
  const initialCoordsRef = useRef(readCachedCoords());
  const initialCacheRef = useRef(readCachedPrayers(initialCoordsRef.current));
  const initialCountdownRef = useRef(computeCountdownState(initialCacheRef.current?.timings || null));

  const [coords, setCoords] = useState(initialCoordsRef.current);
  const [locationName, setLocationName] = useState(initialCacheRef.current?.locationName || 'موقعك الحالي');
  const [loading, setLoading] = useState(false);
  const [timings, setTimings] = useState(initialCacheRef.current?.timings || null);
  const [nextPrayer, setNextPrayer] = useState(initialCountdownRef.current.nextPrayer);
  const [timeRemaining, setTimeRemaining] = useState(initialCountdownRef.current.timeRemaining);
  const [prayerProgressPct, setPrayerProgressPct] = useState(initialCountdownRef.current.progressPct || 0);
  const [qiblaDirection, setQiblaDirection] = useState(() =>
    initialCoordsRef.current ? computeQiblaDeg(initialCoordsRef.current.lat, initialCoordsRef.current.lng) : null
  );

  const [notificationPermission, setNotificationPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );

  const fetchPrayers = useCallback(async (lat, lng, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=4`);
      if (!res.ok) throw new Error('Failed to fetch timings');
      const data = await res.json();
      if (data.data) {
        const nextTimings = data.data.timings;
        const nextName = data.data.meta?.timezone || 'موقعك الحالي';
        setTimings(nextTimings);
        setLocationName(nextName);
        localStorage.setItem(
          PRAYERS_CACHE_KEY,
          JSON.stringify({
            dateKey: getTodayKey(),
            lat,
            lng,
            timings: nextTimings,
            locationName: nextName,
          })
        );
        window.dispatchEvent(new Event('prayers-cache-updated'));
        syncPushSubscriptionIfActive({ coords: { lat, lng }, timings: nextTimings });
      }
    } catch {
      showNotification?.('حدث خطأ أثناء تحميل مواقيت الصلاة');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [showNotification]);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      showNotification?.('متصفحك مش بيدعم تحديد المكان');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const newCoords = { lat, lng };
        setCoords(newCoords);
        localStorage.setItem('user_coords', JSON.stringify(newCoords));
        setQiblaDirection(computeQiblaDeg(lat, lng));
        fetchPrayers(lat, lng, true);
      },
      () => {
        setLoading(false);
        showNotification?.('يا ريت تسمح لنا نوصل لمكانك عشان نظبط مواقيت الصلاة والقبلة بالظبط');
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }, [fetchPrayers, showNotification]);

  useEffect(() => {
    const cachedCoords = initialCoordsRef.current;
    const cachedPrayers = initialCacheRef.current;
    if (cachedCoords) {
      if (!cachedPrayers || cachedPrayers.stale) {
        fetchPrayers(cachedCoords.lat, cachedCoords.lng, !cachedPrayers);
      }
    } else {
      requestLocation();
    }
  }, [fetchPrayers, requestLocation]);

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      showNotification('متصفحك لا يدعم إشعارات سطح المكتب');
      return;
    }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      const ok = await ensurePushSubscribed({ coords, timings });
      if (ok) {
        await sendTestPush();
      }
      showNotification('تم تفعيل إشعارات الأذان بنجاح');
    } else {
      showNotification('للأسف رفضت إشعارات الأذان');
    }
  };

  useEffect(() => {
    if (!timings) return;

    const updateTimer = () => {
      const state = computeCountdownState(timings);
      if (state.nextPrayer) {
        setNextPrayer(state.nextPrayer);
        setTimeRemaining(state.timeRemaining);
        setPrayerProgressPct(state.progressPct || 0);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [timings]);

  const toggleSound = () => {
    if (onToggleSound) onToggleSound();
  };

  if (!coords) {
    return (
      <div className="prayers-page-container">
        <button
          type="button"
          onClick={requestLocation}
          className="floating-location-btn"
          disabled={loading}
          aria-label="تحديث الموقع"
          title="تحديث الموقع"
        >
          {loading ? <RefreshCw size={19} className="qc-spin" /> : <LocateFixed size={19} />}
        </button>

        <div className="prayers-header prayers-header-with-float">
          <div className="welcome-title">
            <h1>مواقيت الصلاة والقبلة</h1>
            <p>حدد موقعك لعرض مواعيد الأذان واتجاه القبلة بدقة</p>
          </div>
        </div>

        <div className="prayers-setup-card">
          <button
            type="button"
            className="setup-icon-wrapper setup-compass-trigger"
            onClick={onOpenQibla}
            aria-label="فتح بوصلة القبلة"
            title="فتح بوصلة القبلة المتطورة"
          >
            <Compass size={48} className="pulse-icon" />
          </button>
          <h2>تفعيل مواقيت الصلاة والقبلة</h2>
          <p>
            يحتاج التطبيق للوصول إلى موقعك الجغرافي لحساب مواقيت الأذن اليومية واتجاه القبلة الخاص بك بدقة متناهية.
          </p>
          <button onClick={requestLocation} className="setup-locate-btn" disabled={loading}>
            {loading ? 'جاري تحديد موقعك...' : 'تحديث وتحديد الموقع الآن'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="prayers-page-container">
      {/* Floating Location Refresh Icon — stays completely still on hover */}
      <button
        type="button"
        onClick={requestLocation}
        className="floating-location-btn"
        disabled={loading}
        aria-label="تحديث الموقع"
        title="تحديث الموقع"
      >
        {loading ? <RefreshCw size={19} className="qc-spin" /> : <LocateFixed size={19} />}
      </button>

      <div className="prayers-header prayers-header-with-float">
        <div className="welcome-title">
          <h1>مواقيت الصلاة والقبلة</h1>
          <p className="location-badge">
            <MapPin size={14} />
            <span>{locationName}</span>
          </p>
        </div>
      </div>

      <div className="prayers-content-grid single-col">

        <div className="adhan-card-section">

          {nextPrayer && (
            <div className="next-prayer-widget pr26-hero">
              <div className="pr26-hero-top">
                <div className="next-prayer-details">
                  <span className="next-prayer-label">الصلاة القادمة · {nextPrayer.name}</span>
                  <span className="next-prayer-countdown">{timeRemaining}</span>
                </div>
                <div className="next-prayer-preferences">
                  <button
                    type="button"
                    onClick={onOpenQibla}
                    className="circle-btn qibla-icon-trigger"
                    title="فتح بوصلة القبلة المتطورة"
                    aria-label="فتح بوصلة القبلة المتطورة"
                  >
                    <Compass size={18} strokeWidth={1.75} />
                  </button>
                  <button type="button" onClick={requestNotificationPermission} className="circle-btn pr26-icon-btn" title="تفعيل الإشعارات">
                    {notificationPermission === 'granted' ? <Bell size={18} strokeWidth={1.75} /> : <BellOff size={18} strokeWidth={1.75} />}
                  </button>
                  <button type="button" onClick={toggleSound} className="circle-btn pr26-icon-btn" title="كتم/تفعيل صوت الأذان">
                    {soundEnabled ? <Volume2 size={18} strokeWidth={1.75} /> : <VolumeX size={18} strokeWidth={1.75} />}
                  </button>
                </div>
              </div>
              <div className="pr26-progress-track" aria-hidden="true">
                <div className="pr26-progress-fill" style={{ width: `${prayerProgressPct}%` }} />
              </div>
            </div>
          )}

          {timings ? (
            <div className="timings-grid">
              {[
                { name: 'الفجر', key: 'Fajr', icon: Clock },
                { name: 'الشروق', key: 'Sunrise', icon: Clock },
                { name: 'الظهر', key: 'Dhuhr', icon: Clock },
                { name: 'العصر', key: 'Asr', icon: Clock },
                { name: 'المغرب', key: 'Maghrib', icon: Clock },
                { name: 'العشاء', key: 'Isha', icon: Clock }
              ].map((p) => {
                const isNext = nextPrayer && nextPrayer.name === p.name;
                return (
                  <div key={p.key} className={`timing-row ${isNext ? 'next-active' : ''}`}>
                    <div className="timing-meta">
                      <p.icon size={16} />
                      <span>{p.name}</span>
                    </div>
                    <span className="timing-val">{timings[p.key]}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <Clock size={40} />
              <h3>جاري تحميل مواقيت الصلاة...</h3>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
