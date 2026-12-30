import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BookOpen, Compass, Award, Users, Clock, List, X, Radio, ArrowUp, Pause, ScrollText, ChevronLeft } from 'lucide-react';
import { fetchSurahList, fetchSurahDetail, RECITERS, checkSurahCached, getCachedAudioUrl, cacheSurahAudio, fetchAyahTafsir } from './services/quranApi';
import { RADIO_STATIONS } from './services/radioStations';
import { getCleanSurahName } from './services/surahNames';
import {
  OBLIGATORY_PRAYERS,
  ADHAN_AUDIO_URL,
  ADHAN_SOUND_KEY,
  isStandalonePwa,
  readTodayPrayerTimings,
  hasPrayerAlertBeenSent,
  markPrayerAlertSent,
  sendPrayerNotification,
} from './services/prayerAlerts';
import { ensurePushSubscribed, syncPushSubscriptionIfActive } from './services/pushClient';
import RecitersPage from './components/RecitersPage';
import Dashboard from './components/Dashboard';
import Player from './components/Player';
import Reader from './components/Reader';
import StatsTracker from './components/StatsTracker';
import PrayersPage from './components/PrayersPage';
import QiblaCompassPage from './components/QiblaCompassPage';
import HadithPage from './components/HadithPage';
import RadioPage from './components/RadioPage';
import OnboardingTour from './components/OnboardingTour';

export default function App() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [tab, setTab] = useState('reciters');
  const [loading, setLoading] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [isTablet, setIsTablet] = useState(window.innerWidth > 768 && window.innerWidth <= 1140);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(window.innerWidth <= 1140);
  const lastIsTabletRef = useRef(window.innerWidth <= 1140);

  const [surahs, setSurahs] = useState([]);
  const [activeSurahNum, setActiveSurahNum] = useState(null);
  const [activeSurah, setActiveSurah] = useState(null);
  const [activeReciter, setActiveReciter] = useState(RECITERS[0]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [activeAyahIndex, setActiveAyahIndex] = useState(0);
  const [isLoopSurah, setIsLoopSurah] = useState(false);
  const [isLoopAyah, setIsLoopAyah] = useState(false);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);

  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem('favorites') || '[]'));
  const [memorized, setMemorized] = useState(() => JSON.parse(localStorage.getItem('memorized') || '[]'));
  const [readHadiths, setReadHadiths] = useState(() => JSON.parse(localStorage.getItem('readHadiths') || '[]'));
  const [pinnedReciters, setPinnedReciters] = useState(() => JSON.parse(localStorage.getItem('pinnedReciters') || '[]'));
  const [pinnedSurahs, setPinnedSurahs] = useState(() => JSON.parse(localStorage.getItem('pinnedSurahs') || '[]'));

  const [downloadProgress, setDownloadProgress] = useState(null);
  const [cachedSurahNums, setCachedSurahNums] = useState(() => JSON.parse(localStorage.getItem('cachedSurahs') || '[]'));

  const [tafsirData, setTafsirData] = useState(null); 
  const [showTour, setShowTour] = useState(() => !localStorage.getItem('tourCompleted'));

  const audioRef = useRef(new Audio());
  const radioAudioRef = useRef(null);
  const adhanAudioRef = useRef(null);
  const [adhanSoundEnabled, setAdhanSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(ADHAN_SOUND_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [radioStationIndex, setRadioStationIndex] = useState(0);
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [radioBuffering, setRadioBuffering] = useState(false);
  const mainRef = useRef(null);
  const lastScrollTopRef = useRef(0);
  const scrollRafRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [bottomNavVisible, setBottomNavVisible] = useState(true);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isSearchEmpty, setIsSearchEmpty] = useState(false);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'auto' });
    lastScrollTopRef.current = 0;
    setIsScrolled(false);
    setBottomNavVisible(true);
    setShowScrollTop(false);
    setIsSearchEmpty(false);
  }, [tab]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleMainScroll = (e) => {
    const st = e.currentTarget.scrollTop;
    if (scrollRafRef.current) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const currentSt = mainRef.current ? mainRef.current.scrollTop : st;
      const delta = currentSt - lastScrollTopRef.current;

      // Hysteresis prevents flickering/bouncing around the compact search threshold
      setIsScrolled((prev) => {
        if (!prev && currentSt >= 72) return true;
        if (prev && currentSt <= 36) return false;
        return prev;
      });
      setShowScrollTop((prev) => {
        const next = currentSt > 240;
        return prev === next ? prev : next;
      });

      if (currentSt < 60) {
        setBottomNavVisible((prev) => (prev ? prev : true));
      } else if (delta > 8 && currentSt > 90) {
        setBottomNavVisible((prev) => (prev ? false : prev));
      } else if (delta < -6) {
        setBottomNavVisible((prev) => (prev ? prev : true));
      }
      lastScrollTopRef.current = currentSt;
    });
  };

  const handleScrollToTop = () => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    let showTimer = null;

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);

      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
      if (isStandalone) return;

      if (showTimer) clearTimeout(showTimer);
      showTimer = setTimeout(() => {
        setShowInstallPrompt(true);
      }, 30000);
    };

    const handleAppInstalled = () => {
      setShowInstallPrompt(false);
      setDeferredPrompt(null);
      if (showTimer) clearTimeout(showTimer);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (showTimer) clearTimeout(showTimer);
    };
  }, []);

  const handleInstallApp = async () => {
    setShowInstallPrompt(false);
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    }
  };

  useEffect(() => {
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'ar';
    const metaDesc = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');

    const seoMap = {
      reciters: {
        title: 'أنا مؤمن - أشهر 18 قارئاً للقرآن الكريم واستماع مباشر',
        desc: 'استمع لتلاوات 18 قارئاً من أشهر قراء العالم الإسلامي مثل العفاسي والمنشاوي والحصري وعبد الباسط والسديس مع البحث الصوتي والتثبيت.',
      },
      dashboard: {
        title: 'فهرس سور القرآن الكريم (114 سورة) | أنا مؤمن',
        desc: 'تصفح جميع سور القرآن الكريم المكية والمدنية واستمع واقرأ كل سورة مع التفسير الميسّر وبحث سريع بالصوت أو الاسم.',
      },
      player: {
        title: activeSurah
          ? `سورة ${getCleanSurahName(activeSurah)} بصوت ${activeReciter.name} | أنا مؤمن`
          : 'المصحف الشريف والمشغل الصوتي | أنا مؤمن',
        desc: activeSurah
          ? `اقرأ واستمع لسورة ${getCleanSurahName(activeSurah)} بصوت ${activeReciter.name} مع التفسير الميسّر والترجمة الإنجليزية.`
          : 'اقرأ واستمع للقرآن الكريم كاملاً مع التفسير الميسّر الفوري، تكرار الآيات، ومؤقت الإيقاف التلقائي.',
      },
      prayers: {
        title: 'مواقيت الصلاة والأذان اليوم حسب موقعك | أنا مؤمن',
        desc: 'تعرف على مواقيت الصلاة الخمس والشروق بدقة حسب موقعك الجغرافي مع عداد تنازلي للصلاة القادمة وتنبيهات الأذان.',
      },
      qibla: {
        title: 'بوصلة القبلة الرقمية الدقيقة | أنا مؤمن',
        desc: 'حدد اتجاه القبلة نحو الكعبة المشرفة بدقة مع بوصلة رقمية متطورة، زاوية القبلة، المسافة لمكة، وميزان توازن الهاتف.',
      },
      radio: {
        title: 'إذاعة القرآن الكريم بث مباشر (القاهرة ومكة) | أنا مؤمن',
        desc: 'استمع للبث الحي المباشر لإذاعة القرآن الكريم من القاهرة ومكة المكرمة على مدار الساعة بجودة عالية واستمرار في الخلفية.',
      },
      hadith: {
        title: 'الأربعون النووية كاملة | أنا مؤمن',
        desc: 'اقرأ أحاديث الأربعون النووية للإمام النووي كاملة بتنسيق مريح وهادئ مع تتبع تقدمك في القراءة.',
      },
      stats: {
        title: 'متابعة الإنجازات والحفظ | أنا مؤمن',
        desc: 'تابع تقدمك في حفظ سور القرآن الكريم وقراءة الأربعون النووية والأوسمة المكتسبة داخل تطبيق أنا مؤمن.',
      },
    };

    const current = seoMap[tab] || seoMap.reciters;
    document.title = current.title;
    if (metaDesc) metaDesc.setAttribute('content', current.desc);
    if (ogTitle) ogTitle.setAttribute('content', current.title);
  }, [tab, activeSurah, activeReciter]);

  useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      const mobile = w <= 768;
      const tablet = w > 768 && w <= 1140;
      setIsMobile(mobile);
      setIsTablet(tablet);
      // Auto-collapse when shrinking across the tablet/laptop breakpoint, auto-expand on wide desktop
      if (tablet && !lastIsTabletRef.current) {
        setSidebarCollapsed(true);
      } else if (!tablet && !mobile && lastIsTabletRef.current) {
        setSidebarCollapsed(false);
      }
      lastIsTabletRef.current = tablet || mobile;
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const showNotification = useCallback(() => {}, []);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await fetchSurahList();
        setSurahs(data);
      } catch {
        showNotification('حصلت مشكلة وإحنا بنحمل قائمة السور');
      } finally {
        setLoading(false);
      }
    })();

    if ("Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission().then((perm) => {
          if (perm === 'granted') ensurePushSubscribed();
        }).catch(() => {});
      } else if (Notification.permission === "granted") {
        syncPushSubscriptionIfActive();
      }
    }
  }, []);

  const persist = (key, val) => localStorage.setItem(key, JSON.stringify(val));

  const handleToggleFavorite = (num) => {
    if (!num) return;
    setFavorites(prev => {
      const next = prev.includes(num) ? prev.filter(n => n !== num) : [...prev, num];
      persist('favorites', next);
      showNotification(prev.includes(num) ? 'أُزيلت من المفضلة' : 'أُضيفت للمفضلة');
      return next;
    });
  };

  const handleToggleMemorized = (num) => {
    if (!num) return;
    setMemorized(prev => {
      const next = prev.includes(num) ? prev.filter(n => n !== num) : [...prev, num];
      persist('memorized', next);
      showNotification(prev.includes(num) ? 'أُزيلت من المحفوظات' : 'تم تسجيلها محفوظة ✓');
      return next;
    });
  };

  const handleMarkHadithRead = (num) => {
    if (!num) return;
    setReadHadiths(prev => {
      const next = prev.includes(num) ? prev : [...prev, num];
      persist('readHadiths', next);
      return next;
    });
  };

  const handleTogglePinReciter = (id) => {
    setPinnedReciters(prev => { const next = prev.includes(id) ? prev.filter(n => n !== id) : [...prev, id]; persist('pinnedReciters', next); return next; });
  };

  const handleTogglePinSurah = (num) => {
    setPinnedSurahs(prev => { const next = prev.includes(num) ? prev.filter(n => n !== num) : [...prev, num]; persist('pinnedSurahs', next); return next; });
  };

  const handleSelectSurah = async (surahNumber) => {
    try {
      setLoading(true);
      setActiveSurahNum(surahNumber);
      const detail = await fetchSurahDetail(surahNumber, activeReciter.id);
      setActiveSurah(detail);
      setActiveAyahIndex(0);
      setIsPlaying(false);
      setCurrentTime(0);
      setSheetOpen(false);
    } catch {
      showNotification('في مشكلة في تحميل تفاصيل السورة');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectReciter = (reciter) => {
    setActiveReciter(reciter);
    setTab('dashboard');
  };

  // Global persistent pre-warmed Radio audio engine (ready immediately on tap)
  useEffect(() => {
    const a = new Audio();
    a.preload = 'auto';
    a.src = RADIO_STATIONS[0].url;
    try {
      a.load();
    } catch {
      // Ignore preload errors in restricted browsers
    }
    radioAudioRef.current = a;

    const onWait = () => setRadioBuffering(true);
    const onPlay = () => {
      setRadioBuffering(false);
      setRadioPlaying(true);
    };
    const onPause = () => {
      setRadioPlaying(false);
      setRadioBuffering(false);
    };
    const onErr = () => {
      setRadioBuffering(false);
      setRadioPlaying(false);
    };

    a.addEventListener('waiting', onWait);
    a.addEventListener('playing', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('error', onErr);

    return () => {
      a.pause();
      a.removeEventListener('waiting', onWait);
      a.removeEventListener('playing', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('error', onErr);
      a.src = '';
    };
  }, []);

  // Global persistent Prayer Notification (15 min before + exact time)
  // Plays Adhan sound ONLY when installed as a PWA (standalone mode).
  useEffect(() => {
    const adhanAudio = new Audio(ADHAN_AUDIO_URL);
    adhanAudio.preload = 'auto';
    adhanAudioRef.current = adhanAudio;

    const checkPrayerAlerts = () => {
      const timings = readTodayPrayerTimings();
      if (!timings) return;

      const now = new Date();
      const installedPwa = isStandalonePwa();

      OBLIGATORY_PRAYERS.forEach((p) => {
        const rawTime = timings[p.key];
        if (!rawTime) return;
        const cleanTime = String(rawTime).split(' ')[0];
        const [hStr, mStr] = cleanTime.split(':');
        const h = parseInt(hStr, 10);
        const m = parseInt(mStr, 10);
        if (Number.isNaN(h) || Number.isNaN(m)) return;

        const prayerDate = new Date();
        prayerDate.setHours(h, m, 0, 0);
        const diffMs = prayerDate.getTime() - now.getTime();

        // 1) 15 minutes before prayer — notification only
        const warnKey = `${p.key}_pre15`;
        if (diffMs > 13.5 * 60 * 1000 && diffMs <= 15 * 60 * 1000 && !hasPrayerAlertBeenSent(warnKey)) {
          markPrayerAlertSent(warnKey);
          sendPrayerNotification({
            title: `باقي 15 دقيقة على صلاة ${p.name}`,
            body: `استعد للصلاة • موعد أذان ${p.name} الساعة ${cleanTime}`,
            tag: `ana-mumin-pre15-${p.key}`,
          });
        }

        // 2) Exact prayer time — notification always, Adhan sound ONLY in installed PWA
        const exactKey = `${p.key}_exact`;
        if (diffMs <= 15000 && diffMs >= -45000 && !hasPrayerAlertBeenSent(exactKey)) {
          markPrayerAlertSent(exactKey);
          sendPrayerNotification({
            title: `حان الآن موعد أذان ${p.name}`,
            body: `حي على الصلاة، حي على الفلاح • أنا مؤمن`,
            tag: `ana-mumin-adhan-${p.key}`,
          });

          if (installedPwa && adhanSoundEnabled && adhanAudioRef.current) {
            adhanAudioRef.current.currentTime = 0;
            adhanAudioRef.current.play().catch(() => {});
          }
        }
      });
    };

    checkPrayerAlerts();
    const interval = setInterval(checkPrayerAlerts, 10000);
    const onCacheUpdated = () => {
      checkPrayerAlerts();
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        syncPushSubscriptionIfActive();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkPrayerAlerts();
    };
    const onSwMessage = (event) => {
      const msg = event?.data;
      if (msg?.type === 'PRAYER_PUSH_RECEIVED' && msg.data?.prayerKey) {
        if (msg.data.kind === 'pre15') {
          markPrayerAlertSent(`${msg.data.prayerKey}_pre15`);
        } else if (msg.data.kind === 'exact') {
          const exactKey = `${msg.data.prayerKey}_exact`;
          const already = hasPrayerAlertBeenSent(exactKey);
          markPrayerAlertSent(exactKey);
          if (!already && isStandalonePwa() && adhanSoundEnabled && adhanAudioRef.current) {
            adhanAudioRef.current.currentTime = 0;
            adhanAudioRef.current.play().catch(() => {});
          }
        }
      }
    };

    window.addEventListener('prayers-cache-updated', onCacheUpdated);
    document.addEventListener('visibilitychange', onVisible);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener('prayers-cache-updated', onCacheUpdated);
      document.removeEventListener('visibilitychange', onVisible);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      adhanAudio.pause();
    };
  }, [adhanSoundEnabled]);

  const handleToggleAdhanSound = useCallback(() => {
    setAdhanSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADHAN_SOUND_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (!next && adhanAudioRef.current) {
        adhanAudioRef.current.pause();
      } else if (next && isStandalonePwa() && adhanAudioRef.current) {
        // Prime audio playback permission inside the user gesture
        adhanAudioRef.current
          .play()
          .then(() => {
            adhanAudioRef.current.pause();
            adhanAudioRef.current.currentTime = 0;
          })
          .catch(() => {});
      }
      return next;
    });
  }, []);

  const stopRadio = useCallback(() => {
    const a = radioAudioRef.current;
    if (a) {
      a.pause();
    }
    setRadioPlaying(false);
    setRadioBuffering(false);
  }, []);

  const toggleRadioPlay = useCallback(() => {
    const a = radioAudioRef.current;
    if (!a) return;
    const station = RADIO_STATIONS[radioStationIndex] || RADIO_STATIONS[0];
    if (radioPlaying || radioBuffering) {
      a.pause();
      setRadioPlaying(false);
      setRadioBuffering(false);
    } else {
      // Pause Quran audio only when user explicitly starts Radio
      setIsPlaying(false);
      audioRef.current.pause();

      if (a.src !== station.url) {
        a.src = station.url;
      }
      setRadioBuffering(true);
      a.play().catch(() => {
        setRadioBuffering(false);
        setRadioPlaying(false);
      });
    }
  }, [radioStationIndex, radioPlaying, radioBuffering]);

  const switchRadioStation = useCallback((idx) => {
    if (idx === radioStationIndex) return;
    const next = RADIO_STATIONS[idx];
    if (!next) return;
    setRadioStationIndex(idx);
    const a = radioAudioRef.current;
    if (!a) return;
    const wasActive = radioPlaying || radioBuffering;
    a.src = next.url;
    a.preload = 'auto';
    if (wasActive) {
      setIsPlaying(false);
      audioRef.current.pause();
      setRadioBuffering(true);
      a.play().catch(() => {
        setRadioBuffering(false);
        setRadioPlaying(false);
      });
    }
  }, [radioStationIndex, radioPlaying, radioBuffering]);

  const handlePlayPause = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) stopRadio();
      return next;
    });
  };

  const handleNext = useCallback(() => {
    if (!activeSurah) return;
    if (activeAyahIndex < activeSurah.ayahs.length - 1) {
      setActiveAyahIndex(prev => prev + 1);
    } else if (isLoopSurah) {
      setActiveAyahIndex(0);
    } else {
      const next = activeSurah.number + 1;
      if (next <= 114) handleSelectSurah(next);
      else showNotification('وصلت إلى نهاية المصحف الشريف');
    }
  }, [activeSurah, activeAyahIndex, isLoopSurah]);

  const handlePrev = () => {
    if (!activeSurah) return;
    if (activeAyahIndex > 0) setActiveAyahIndex(prev => prev - 1);
    else { const prev = activeSurah.number - 1; if (prev >= 1) handleSelectSurah(prev); }
  };

  const handleSpeedChange = (s) => { setSpeed(s); audioRef.current.playbackRate = s; };
  const handleSeek = (t) => {
    const dur = audioRef.current?.duration;
    if (!Number.isFinite(t) || !Number.isFinite(dur) || dur <= 0) return;
    const clamped = Math.max(0, Math.min(dur, t));
    audioRef.current.currentTime = clamped;
    setCurrentTime(clamped);
  };
  const handleToggleLoopSurah = () => {
    setIsLoopSurah(p => {
      const next = !p;
      if (next) setIsLoopAyah(false);
      return next;
    });
  };
  const handleToggleLoopAyah = () => {
    setIsLoopAyah(p => {
      const next = !p;
      if (next) setIsLoopSurah(false);
      return next;
    });
  };
  const handleSetLoopMode = (mode) => {
    setIsLoopAyah(mode === 'ayah');
    setIsLoopSurah(mode === 'surah');
  };
  const handleSetSleepTimer = (minutes) => {
    if (!minutes) {
      setSleepTimerEndsAt(null);
      setSleepRemainingSec(0);
      return;
    }
    setSleepTimerEndsAt(Date.now() + minutes * 60 * 1000);
    setSleepRemainingSec(minutes * 60);
  };
  const handleAyahClick = (index) => {
    stopRadio();
    setActiveAyahIndex(index);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(left);
      if (left <= 0) {
        setIsPlaying(false);
        audioRef.current.pause();
        setSleepTimerEndsAt(null);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sleepTimerEndsAt]);

  const handleClosePlayer = () => {
    setIsPlaying(false);
    audioRef.current.pause();
    setActiveSurah(null);
    setActiveSurahNum(null);
    setCurrentTime(0);
    setDuration(0);
    setSheetOpen(false);
  };

  const handleDownload = async () => {
    if (!activeSurah) return;
    try {
      showNotification(`جاري تحميل سورة ${activeSurah.name.replace('سُورَةُ ', '')} للاستماع دون اتصال...`);
      setDownloadProgress({ current: 0, total: activeSurah.ayahs.length, surahNum: activeSurah.number });

      await cacheSurahAudio(activeSurah.ayahs, (current, total) => {
        setDownloadProgress({ current, total, surahNum: activeSurah.number });
      });

      setCachedSurahNums(prev => {
        const next = prev.includes(activeSurah.number) ? prev : [...prev, activeSurah.number];
        localStorage.setItem('cachedSurahs', JSON.stringify(next));
        return next;
      });

      setDownloadProgress(null);
      showNotification(`✓ تم حفظ سورة ${activeSurah.name.replace('سُورَةُ ', '')} بنجاح! يمكنك الآن تشغيلها دون اتصال بالإنترنت.`);
    } catch (e) {
      setDownloadProgress(null);
      showNotification('معلش، السورة منزلتش. ياريت تتأكد من النت عندك.');
    }
  };

  const handleOpenTafsir = async (ayah) => {
    if (ayah?.tafsir) {
      setTafsirData({ ayah, text: ayah.tafsir, loading: false });
      return;
    }
    setTafsirData({ ayah, text: '', loading: true });
    try {
      const text = await fetchAyahTafsir(ayah.number);
      setTafsirData({ ayah, text, loading: false });
    } catch {
      setTafsirData({ ayah, text: 'تعذر تحميل التفسير حالياً، تأكد من الاتصال بالإنترنت.', loading: false });
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onDur = () => setDuration(audio.duration || 0);
    const onEnd = () => { if (isLoopAyah) { audio.currentTime = 0; audio.play().catch(() => {}); } else handleNext(); };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('durationchange', onDur);
    audio.addEventListener('ended', onEnd);
    return () => { audio.removeEventListener('timeupdate', onTime); audio.removeEventListener('durationchange', onDur); audio.removeEventListener('ended', onEnd); };
  }, [activeSurah, activeAyahIndex, isLoopAyah, handleNext]);

  useEffect(() => {
    if (!activeSurah) return;
    const ayah = activeSurah.ayahs[activeAyahIndex];
    if (!ayah?.audio) return;

    let active = true;
    (async () => {
      const src = await getCachedAudioUrl(ayah.audio);
      if (!active) return;
      audioRef.current.pause();
      audioRef.current.src = src;
      audioRef.current.load();
      audioRef.current.playbackRate = speed;
      if (isPlaying) audioRef.current.play().catch(() => {});
    })();

    return () => {
      active = false;
    };
  }, [activeSurah, activeAyahIndex]);

  useEffect(() => {
    if (isPlaying) { if (audioRef.current.src) audioRef.current.play().catch(() => {}); }
    else audioRef.current.pause();
  }, [isPlaying]);

  useEffect(() => {
    const el = document.getElementById(`ayah-${activeAyahIndex}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeAyahIndex]);

  const RecitersNavIcon = ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={active ? 2.05 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
      <path d="M12 18v3" />
      <path d="M8.5 21h7" />
    </svg>
  );

  const SurahsNavIcon = ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={active ? 2.05 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="3.5" width="7" height="7" rx="2.2" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2.2" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2.2" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2.2" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} />
    </svg>
  );

  const MushafNavIcon = ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={active ? 2.05 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M12 6.2C10.3 4.8 7.8 4.2 5 4.4c-1.1.08-1.9.95-1.9 2.05v10.9c0 1.05.9 1.88 1.95 1.8 2.65-.2 5 .35 6.95 1.65 1.95-1.3 4.3-1.85 6.95-1.65 1.05.08 1.95-.75 1.95-1.8V6.45c0-1.1-.8-1.97-1.9-2.05-2.8-.2-5.3.4-7 1.8Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.15 : 0}
      />
      <path d="M12 6.2v14.6" />
      <path d="M6.4 9.5h2.6" />
      <path d="M6.4 12.8h2.6" />
      <path d="M15 9.5h2.6" />
      <path d="M15 12.8h2.6" />
    </svg>
  );

  const PrayersNavIcon = ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={active ? 2.05 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="8.8" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : 0} />
      <path
        d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.85 : 0}
      />
    </svg>
  );

  const StatsNavIcon = ({ active }) => (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={active ? 2.05 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M7.5 4.5h9v5.2a4.5 4.5 0 0 1-9 0V4.5Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.16 : 0}
      />
      <path d="M7.5 6.5H5.2a1.7 1.7 0 0 0-1.7 1.7v.6a3 3 0 0 0 3 3h1" />
      <path d="M16.5 6.5h2.3a1.7 1.7 0 0 1 1.7 1.7v.6a3 3 0 0 1-3 3h-1" />
      <path d="M12 14.2v4.3" />
      <path d="M8.5 19.5h7" />
    </svg>
  );

  const navItems = [
    { key: 'reciters', icon: Users, mobileIcon: RecitersNavIcon, label: 'القراء', mobileLabel: 'القراء' },
    { key: 'dashboard', icon: List, mobileIcon: SurahsNavIcon, label: 'السور', mobileLabel: 'السور' },
    { key: 'player', icon: BookOpen, mobileIcon: MushafNavIcon, label: 'المصحف', mobileLabel: 'المصحف' },
    { key: 'prayers', icon: Clock, mobileIcon: PrayersNavIcon, label: 'الأذان والقبلة', mobileLabel: 'المواقيت' },
    { key: 'stats', icon: Award, mobileIcon: StatsNavIcon, label: 'الإنجازات', mobileLabel: 'الإنجازات' },
  ];

  const activeNavIndex = navItems.findIndex(n => n.key === tab);

  const MushafIcon = () => (
    <svg viewBox="0 0 32 32" width="24" height="24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="brandSilverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      <path
        d="M16 9.8C13.9 8.1 10.7 7.6 7.4 8.1c-1.15.17-1.9 1.12-1.9 2.26v12.9c0 1.2.98 2.13 2.17 1.98 3.16-.4 6.17.28 8.33 2.01 2.16-1.73 5.17-2.41 8.33-2.01 1.19.15 2.17-.78 2.17-1.98v-12.9c0-1.14-.75-2.09-1.9-2.26-3.3-.5-6.5 0-8.6 1.7Z"
        fill="rgba(226, 232, 240, 0.1)"
        stroke="url(#brandSilverGrad)"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <line x1="16" y1="10.2" x2="16" y2="26.6" stroke="url(#brandSilverGrad)" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="9.2" y1="14.2" x2="12.8" y2="14.2" stroke="url(#brandSilverGrad)" strokeWidth="1.4" strokeLinecap="round" opacity="0.82" />
      <line x1="9.2" y1="18.2" x2="12.4" y2="18.2" stroke="url(#brandSilverGrad)" strokeWidth="1.4" strokeLinecap="round" opacity="0.62" />
      <line x1="19.2" y1="14.2" x2="22.8" y2="14.2" stroke="url(#brandSilverGrad)" strokeWidth="1.4" strokeLinecap="round" opacity="0.82" />
      <line x1="19.6" y1="18.2" x2="22.8" y2="18.2" stroke="url(#brandSilverGrad)" strokeWidth="1.4" strokeLinecap="round" opacity="0.62" />
      <rect x="14.7" y="3.5" width="2.6" height="2.6" rx="0.6" transform="rotate(45 16 4.8)" fill="#e2d1be" />
    </svg>
  );

  return (
    <div className="app-container">
      {showTour && (
        <OnboardingTour onComplete={() => {
          setShowTour(false);
          localStorage.setItem('tourCompleted', 'true');
        }} />
      )}

      {showInstallPrompt && (
        <div className="install-prompt-small" role="dialog" aria-label="تثبيت تطبيق أنا مؤمن">
          <div className="install-prompt-small-content">
            <img
              src="./icon-192.png?v=6"
              alt="أنا مؤمن"
              className="install-icon-small"
              onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = './custom-icon.jpg?v=6'; }}
            />
            <div className="install-text-wrap">
              <strong>تثبيت تطبيق أنا مؤمن</strong>
              <span>وصول أسرع من شاشتك الرئيسية</span>
            </div>
          </div>
          <div className="install-actions-small">
            <button type="button" className="btn-install-small" onClick={handleInstallApp}>تثبيت</button>
            <button type="button" className="btn-dismiss-small" onClick={() => setShowInstallPrompt(false)} aria-label="إغلاق">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {!isMobile && (
        <>
          {isTablet && !sidebarCollapsed && (
            <div
              className="sb26-backdrop"
              onClick={() => setSidebarCollapsed(true)}
              aria-hidden="true"
            />
          )}
          <aside
            className={`sidebar sb26-sidebar ${sidebarCollapsed ? 'is-collapsed' : ''} ${isTablet && !sidebarCollapsed ? 'is-drawer-open' : ''}`}
            aria-label="القائمة الجانبية"
          >
            <div className="sb26-top">
              <div className="sb26-brand-card">
                <button
                  type="button"
                  className="sb26-brand-main"
                  onClick={() => {
                    if (sidebarCollapsed) {
                      setSidebarCollapsed(false);
                    } else {
                      setTab('reciters');
                      setSheetOpen(false);
                    }
                  }}
                  title={sidebarCollapsed ? 'توسيع القائمة' : 'أنا مؤمن'}
                  aria-label={sidebarCollapsed ? 'توسيع القائمة' : 'أنا مؤمن'}
                >
                  <div className="sb26-brand-icon" aria-hidden="true">
                    <img
                      src="./icon-192.png?v=6"
                      alt="أنا مؤمن"
                      className="sb26-brand-logo-img"
                    />
                  </div>
                  <div className="sb26-brand-meta">
                    <span className="sb26-brand-title">أنا مؤمن</span>
                    <span className="sb26-brand-sub">القرآن الكريم الشامل</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="sb26-toggle-btn"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  aria-label={sidebarCollapsed ? 'فتح القائمة الجانبية' : 'تصغير القائمة الجانبية'}
                  title={sidebarCollapsed ? 'فتح القائمة الجانبية' : 'تصغير القائمة الجانبية'}
                  aria-expanded={!sidebarCollapsed}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="16" rx="3.5" />
                    <line x1="15" y1="4" x2="15" y2="20" />
                    {sidebarCollapsed ? (
                      <polyline points="11 9.5 8.5 12 11 14.5" />
                    ) : (
                      <polyline points="9.5 9.5 12 12 9.5 14.5" />
                    )}
                  </svg>
                </button>
              </div>

              <nav className="sb26-nav-group" aria-label="التنقل الرئيسي">
                <span className="sb26-group-label">التنقل</span>
                <ul className="nav-links sb26-nav-list">
                  {navItems.map((n) => {
                    const active = tab === n.key;
                    const NavSvg = n.mobileIcon;
                    return (
                      <li key={n.key}>
                        <button
                          type="button"
                          className={`sb26-nav-btn ${active ? 'active' : ''}`}
                          onClick={() => {
                            setTab(n.key);
                            setSheetOpen(false);
                            if (isTablet) setSidebarCollapsed(true);
                          }}
                          aria-current={active ? 'page' : undefined}
                          title={sidebarCollapsed ? n.label : undefined}
                        >
                          <span className="sb26-nav-icon">
                            <NavSvg active={active} />
                            {n.key === 'player' && isPlaying && (
                              <span className="sb26-live-dot" title="تلاوة جارية" />
                            )}
                          </span>
                          <span className="sb26-nav-text">{n.label}</span>
                          {active && <span className="sb26-active-bar" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <nav className="sb26-nav-group" aria-label="وصول سريع">
                <span className="sb26-group-label">وصول سريع</span>
                <div className="sb26-quick-list">
                  <button
                    type="button"
                    className={`sb26-quick-btn ${tab === 'radio' ? 'active' : ''}`}
                    onClick={() => {
                      setTab('radio');
                      setSheetOpen(false);
                      if (isTablet) setSidebarCollapsed(true);
                    }}
                    title={sidebarCollapsed ? 'إذاعة القرآن' : undefined}
                  >
                    <span className="sb26-quick-icon"><Radio size={16} strokeWidth={1.75} /></span>
                    <span className="sb26-quick-text">إذاعة القرآن</span>
                    <span className={`sb26-quick-badge ${radioPlaying ? 'is-live' : ''}`}>
                      {radioPlaying ? 'مباشر' : 'بث'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`sb26-quick-btn ${tab === 'hadith' ? 'active' : ''}`}
                    onClick={() => {
                      setTab('hadith');
                      setSheetOpen(false);
                      if (isTablet) setSidebarCollapsed(true);
                    }}
                    title={sidebarCollapsed ? 'الأربعون النووية' : undefined}
                  >
                    <span className="sb26-quick-icon"><ScrollText size={16} strokeWidth={1.75} /></span>
                    <span className="sb26-quick-text">الأربعون النووية</span>
                    <span className="sb26-quick-badge">{readHadiths.length}/42</span>
                  </button>

                  <button
                    type="button"
                    className={`sb26-quick-btn ${tab === 'qibla' ? 'active' : ''}`}
                    onClick={() => {
                      setTab('qibla');
                      setSheetOpen(false);
                      if (isTablet) setSidebarCollapsed(true);
                    }}
                    title={sidebarCollapsed ? 'بوصلة القبلة' : undefined}
                  >
                    <span className="sb26-quick-icon"><Compass size={16} strokeWidth={1.75} /></span>
                    <span className="sb26-quick-text">بوصلة القبلة</span>
                    <ChevronLeft size={14} className="sb26-quick-arrow" />
                  </button>
                </div>
              </nav>
            </div>

            <div className="sb26-footer">
              {(radioPlaying || radioBuffering || (isPlaying && activeSurah)) && (
                <div className="sb26-mini-player">
                  <button
                    type="button"
                    className="sb26-mini-main"
                    onClick={() => {
                      setTab(radioPlaying || radioBuffering ? 'radio' : 'player');
                      if (isTablet) setSidebarCollapsed(true);
                    }}
                    title={sidebarCollapsed ? 'العودة للصوت' : undefined}
                  >
                    <span className="sb26-mini-eq" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="sb26-mini-meta">
                      <span className="sb26-mini-title">
                        {radioPlaying || radioBuffering
                          ? (RADIO_STATIONS[radioStationIndex] || RADIO_STATIONS[0]).label
                          : getCleanSurahName(activeSurah)}
                      </span>
                      <span className="sb26-mini-sub">
                        {radioPlaying || radioBuffering ? 'إذاعة القرآن' : activeReciter.name}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="sb26-mini-stop"
                    onClick={() => {
                      if (radioPlaying || radioBuffering) stopRadio();
                      else {
                        setIsPlaying(false);
                        audioRef.current.pause();
                      }
                    }}
                    aria-label="إيقاف الصوت"
                    title="إيقاف الصوت"
                  >
                    <Pause size={13} fill="currentColor" stroke="currentColor" />
                  </button>
                </div>
              )}

              <div className="sb26-copyright">
                <span>SA © 2026</span>
                <span className="sb26-dot" aria-hidden="true">·</span>
                <span>أنا مؤمن</span>
              </div>
            </div>
          </aside>
        </>
      )}

      <main className="main-content" ref={mainRef} onScroll={handleMainScroll}>
        {tab === 'reciters' && (
          <RecitersPage
            reciters={RECITERS}
            pinnedReciters={pinnedReciters}
            onTogglePin={handleTogglePinReciter}
            onSelectReciter={handleSelectReciter}
            onOpenHadith={() => setTab('hadith')}
            readHadithsCount={readHadiths.length}
            isScrolled={isScrolled}
            onSearchEmptyChange={setIsSearchEmpty}
          />
        )}

        {tab === 'dashboard' && (
          <Dashboard
            surahs={surahs}
            activeSurah={activeSurah}
            activeReciter={activeReciter}
            onSelectSurah={handleSelectSurah}
            pinnedSurahs={pinnedSurahs}
            onTogglePinSurah={handleTogglePinSurah}
            favorites={favorites}
            setTab={setTab}
            onPlayRadio={() => {
              if (isPlaying) {
                setIsPlaying(false);
                audioRef.current.pause();
              }
            }}
            isScrolled={isScrolled}
            onSearchEmptyChange={setIsSearchEmpty}
          />
        )}

        {tab === 'hadith' && <HadithPage onBack={() => setTab('reciters')} readHadiths={readHadiths} onMarkRead={handleMarkHadithRead} />}

        {tab === 'player' && (
          !activeSurah ? (
            <div className="pl26-empty-screen">
              <div className="pl26-empty-card">
                <div className="pl26-empty-icon" aria-hidden="true">
                  <MushafIcon />
                </div>
                <h2>المصحف الشريف</h2>
                <p>اختر سورة من الفهرس لبدء القراءة والاستماع مع التفسير الميسّر</p>
                <div className="pl26-empty-actions">
                  <button
                    type="button"
                    className="pl26-empty-btn primary"
                    onClick={() => setTab('dashboard')}
                  >
                    <List size={17} />
                    <span>تصفح السور</span>
                  </button>
                  <button
                    type="button"
                    className="pl26-empty-btn secondary"
                    onClick={() => setTab('reciters')}
                  >
                    <Users size={17} />
                    <span>القراء</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="quran-workspace">
              <div className="player-pane">
                <Player
                  activeSurah={activeSurah} activeReciter={activeReciter} isPlaying={isPlaying} currentTime={currentTime}
                  duration={duration} speed={speed} activeAyahIndex={activeAyahIndex} onPlayPause={handlePlayPause}
                  onNext={handleNext} onPrev={handlePrev} onSpeedChange={handleSpeedChange} onSeek={handleSeek}
                  isLoopSurah={isLoopSurah} isLoopAyah={isLoopAyah} onToggleLoopSurah={handleToggleLoopSurah}
                  onToggleLoopAyah={handleToggleLoopAyah} onSetLoopMode={handleSetLoopMode}
                  sleepRemainingSec={sleepRemainingSec} onSetSleepTimer={handleSetSleepTimer}
                  sheetOpen={sheetOpen}
                  setSheetOpen={setSheetOpen} showTranslation={showTranslation} setShowTranslation={setShowTranslation}
                  isMobile={isMobile} isFavorite={activeSurahNum ? favorites.includes(activeSurahNum) : false}
                  onToggleFavorite={() => handleToggleFavorite(activeSurahNum)}
                  isMemorized={activeSurahNum ? memorized.includes(activeSurahNum) : false}
                  onToggleMemorized={() => handleToggleMemorized(activeSurahNum)}
                  isPinned={activeSurahNum ? pinnedSurahs.includes(activeSurahNum) : false}
                  onTogglePin={() => handleTogglePinSurah(activeSurahNum)}
                  onAyahClick={handleAyahClick} downloadProgress={downloadProgress}
                  isCached={activeSurahNum ? cachedSurahNums.includes(activeSurahNum) : false}
                  onClose={handleClosePlayer} onOpenTafsir={handleOpenTafsir}
                />
              </div>
              {!isMobile && (
                <Reader
                  activeSurah={activeSurah} activeAyahIndex={activeAyahIndex} onAyahClick={handleAyahClick}
                  showTranslation={showTranslation} setShowTranslation={setShowTranslation}
                  isFavorite={activeSurahNum ? favorites.includes(activeSurahNum) : false}
                  onToggleFavorite={() => handleToggleFavorite(activeSurahNum)}
                  isMemorized={activeSurahNum ? memorized.includes(activeSurahNum) : false}
                  onToggleMemorized={() => handleToggleMemorized(activeSurahNum)}
                  isPinned={activeSurahNum ? pinnedSurahs.includes(activeSurahNum) : false}
                  onTogglePin={() => handleTogglePinSurah(activeSurahNum)}
                  onOpenTafsir={handleOpenTafsir}
                />
              )}
            </div>
          )
        )}

        {tab === 'prayers' && (
          <PrayersPage
            showNotification={showNotification}
            onOpenQibla={() => setTab('qibla')}
            soundEnabled={adhanSoundEnabled}
            onToggleSound={handleToggleAdhanSound}
          />
        )}

        {tab === 'qibla' && (
          <QiblaCompassPage onBack={() => setTab('prayers')} showNotification={showNotification} />
        )}

        {tab === 'stats' && (
          <StatsTracker surahs={surahs} favorites={favorites} memorized={memorized} readHadiths={readHadiths} onToggleMemorized={handleToggleMemorized} onSelectSurah={handleSelectSurah} setTab={setTab} />
        )}

        {tab === 'radio' && (
          <RadioPage
            onBack={() => setTab('dashboard')}
            stationIndex={radioStationIndex}
            playing={radioPlaying}
            buffering={radioBuffering}
            onTogglePlay={toggleRadioPlay}
            onSwitchStation={switchRadioStation}
          />
        )}
      </main>

      {/* 2026/2027 Floating Side Persistent Audio Pill & Scroll-to-Top */}
      {(() => {
        const showRadioPill = (radioPlaying || radioBuffering) && tab !== 'radio';
        const showQuranPill = !showRadioPill && isPlaying && activeSurah && tab !== 'player' && tab !== 'radio';
        const hasLiveOrb = showRadioPill || showQuranPill;

        const isRadio = showRadioPill;
        const activeStation = RADIO_STATIONS[radioStationIndex] || RADIO_STATIONS[0];
        const label = isRadio ? activeStation.label : (activeSurah ? getCleanSurahName(activeSurah) : '');
        const subLabel = isRadio ? (radioBuffering ? 'اتصال' : 'إذاعة') : 'المصحف';

        const handleOpenSource = () => {
          setTab(isRadio ? 'radio' : 'player');
        };

        const handleQuickStop = (e) => {
          e.stopPropagation();
          if (isRadio) {
            stopRadio();
          } else {
            setIsPlaying(false);
            audioRef.current.pause();
          }
        };

        return (
          <>
            {hasLiveOrb && (
              <div
                className={`live-side-orb ${isMobile && bottomNavVisible ? 'above-nav' : ''}`}
                role="region"
                aria-label={isRadio ? `الإذاعة تعمل: ${label}` : `التلاوة تعمل: ${label}`}
              >
                <button
                  type="button"
                  className="live-side-main"
                  onClick={handleOpenSource}
                  title={isRadio ? 'العودة إلى الإذاعة' : 'العودة إلى المصحف'}
                >
                  <span className="live-side-icon" aria-hidden="true">
                    {isRadio ? <Radio size={17} strokeWidth={1.85} /> : <BookOpen size={17} strokeWidth={1.85} />}
                  </span>
                  <span className="live-side-meta">
                    <span className="live-side-title">{label}</span>
                    <span className="live-side-sub">
                      <span className="live-side-eq" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      {subLabel}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="live-side-stop"
                  onClick={handleQuickStop}
                  aria-label="إيقاف الصوت"
                  title="إيقاف الصوت"
                >
                  <Pause size={13} fill="currentColor" stroke="currentColor" />
                </button>
              </div>
            )}

            {tab !== 'hadith' && tab !== 'qibla' && tab !== 'radio' && !isSearchEmpty && (
              <button
                type="button"
                className={`scroll-top-floating ${showScrollTop ? 'is-visible' : ''} ${isMobile && bottomNavVisible ? 'above-nav' : ''} ${isMobile && hasLiveOrb ? 'has-live-orb' : ''}`}
                onClick={handleScrollToTop}
                aria-label="الصعود للأعلى"
                title="الصعود للأعلى"
              >
                <ArrowUp size={18} strokeWidth={2.2} />
              </button>
            )}
          </>
        );
      })()}

      {isMobile && tab !== 'hadith' && tab !== 'qibla' && tab !== 'radio' && !isSearchEmpty && (
        <nav className={`mobile-bottom-nav ${bottomNavVisible ? '' : 'is-hidden'}`} aria-label="التنقل السفلي">
          <div
            className="mob-nav-indicator"
            style={{
              opacity: activeNavIndex >= 0 ? 1 : 0,
              transform: `translateX(${-Math.max(activeNavIndex, 0) * 100}%)`,
              width: `calc((100% - 10px) / ${navItems.length})`,
            }}
          />
          {navItems.map(n => {
            const active = tab === n.key;
            const MobileIcon = n.mobileIcon;
            return (
              <button
                key={n.key}
                type="button"
                className={`mob-nav-btn ${active ? 'active' : ''}`}
                onClick={() => setTab(n.key)}
                title={n.label}
                aria-current={active ? 'page' : undefined}
              >
                <span className="mob-nav-icon-wrap">
                  <MobileIcon active={active} />
                  {n.key === 'player' && isPlaying && (
                    <span className="mob-nav-playing-dot" title="تلاوة جارية" />
                  )}
                </span>
                <span className="mob-nav-text">{n.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      )}

      {tafsirData && (
        <div className="pb-sheet-backdrop tf26-backdrop" onClick={() => setTafsirData(null)}>
          <div className="pb-sheet tf26-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="التفسير الميسر">
            <div className="pb-sheet-handle" />
            <div className="pb-sheet-header">
              <h3>التفسير الميسر</h3>
              <button type="button" className="pb-sheet-close" onClick={() => setTafsirData(null)} aria-label="إغلاق">
                <X size={18} />
              </button>
            </div>
            <div className="tf26-ayah-box">
              <p className="tf26-ayah-text">{tafsirData.ayah.text}</p>
              <span className="tf26-ayah-num">الآية {tafsirData.ayah.numberInSurah}</span>
            </div>
            <div className="tf26-body">
              {tafsirData.loading ? (
                <div className="tf26-loading">
                  <span className="spinner" />
                </div>
              ) : (
                <p className="tf26-text">{tafsirData.text}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
