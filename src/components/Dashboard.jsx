import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Mic, ChevronLeft, Radio } from 'lucide-react';
import { GoldenPinIcon } from './GoldenPin';
import SearchEmptyState from './SearchEmptyState';
import { getCleanSurahName, stripArabicDiacritics } from '../services/surahNames';

export default function Dashboard({
  surahs = [],
  activeSurah,
  activeReciter,
  onSelectSurah,
  pinnedSurahs = [],
  onTogglePinSurah,
  favorites = [],
  setTab,
  isScrolled = false,
  onSearchEmptyChange,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all'); // all | meccan | medinan
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const voiceSupported =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore unmount stop errors
        }
      }
      onSearchEmptyChange?.(false);
    };
  }, [onSearchEmptyChange]);

  const toggleVoiceSearch = () => {
    const SpeechRec =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'ar-EG';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setSearchQuery(transcript.trim());
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;
  const normQuery = stripArabicDiacritics(trimmedQuery).toLowerCase();

  const filteredSurahs = surahs.filter((surah) => {
    const cleanName = getCleanSurahName(surah);
    const normClean = stripArabicDiacritics(cleanName).toLowerCase();
    const matchesSearch =
      !isSearching ||
      normClean.includes(normQuery) ||
      surah.englishName.toLowerCase().includes(normQuery) ||
      surah.number.toString() === trimmedQuery;

    if (!matchesSearch) return false;
    if (!isSearching) {
      if (filterType === 'meccan') return surah.revelationType === 'Meccan';
      if (filterType === 'medinan') return surah.revelationType === 'Medinan';
    }
    return true;
  });

  const pinned = filteredSurahs.filter((s) => pinnedSurahs.includes(s.number));
  const unpinned = filteredSurahs.filter((s) => !pinnedSurahs.includes(s.number));
  const noResults = isSearching && pinned.length === 0 && unpinned.length === 0;
  const showFloatingBar = isScrolled || isSearching || isListening;

  useEffect(() => {
    onSearchEmptyChange?.(noResults);
  }, [noResults, onSearchEmptyChange]);

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const renderSurahCard = (surah) => {
    const isPlayingNow = activeSurah && activeSurah.number === surah.number;
    const isPinnedSurah = pinnedSurahs.includes(surah.number);
    const isFav = favorites.includes(surah.number);
    const typeLabel = surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
    const cleanTitle = getCleanSurahName(surah);

    return (
      <div
        key={surah.number}
        className={`ds-surah-card ${isPlayingNow ? 'is-active' : ''} ${isPinnedSurah ? 'is-pinned' : ''}`}
        onClick={() => {
          onSelectSurah(surah.number);
          setTab('player');
        }}
      >
        <div className="ds-surah-right">
          <span className={`ds-surah-num ${isPlayingNow ? 'is-active' : ''} ${isPinnedSurah ? 'is-pinned' : ''}`}>
            {surah.number}
          </span>
          <div className="ds-surah-names">
            <span className="ds-surah-ar">{cleanTitle}</span>
            <div className="ds-surah-meta-row">
              <span className="ds-surah-type">{typeLabel}</span>
              <span className="ds-meta-dot" aria-hidden="true">·</span>
              <span className="ds-surah-ayahs">{surah.numberOfAyahs} آية</span>
            </div>
          </div>
        </div>

        <div className="ds-surah-actions">
          {isFav && <span className="ds-fav-dot" title="في المفضلة" />}
          <button
            type="button"
            className={`rc-pin-pill ds-pin-btn ${isPinnedSurah ? 'is-pinned' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePinSurah(surah.number);
            }}
            title={isPinnedSurah ? 'إلغاء التثبيت' : 'تثبيت في الأعلى'}
            aria-label={isPinnedSurah ? 'إلغاء التثبيت' : 'تثبيت في الأعلى'}
          >
            <GoldenPinIcon pinned={isPinnedSurah} size={16} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={`ds-page ${noResults ? 'is-search-empty' : ''}`}>
      {/* 2026 Floating Sticky Search Capsule (at top) */}
      <div className={`ds-search-sticky ${showFloatingBar ? 'is-scrolled' : ''}`}>
        <div className={`rc-floating-search ds-search-box ${isListening ? 'is-listening' : ''}`}>
          <Search size={17} className="rc-search-icon" />
          <input
            type="text"
            className="rc-search-input"
            placeholder={isListening ? 'تحدث الآن' : 'ابحث هنا'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="ابحث عن سورة"
          />
          {searchQuery && (
            <button
              type="button"
              className="rc-search-clear"
              onClick={handleClearSearch}
              aria-label="مسح البحث"
            >
              <X size={14} />
            </button>
          )}
          {voiceSupported && (
            <button
              type="button"
              className={`rc-voice-btn ${isListening ? 'is-active' : ''}`}
              onClick={toggleVoiceSearch}
              aria-label={isListening ? 'إيقاف البحث الصوتي' : 'البحث بالصوت'}
            >
              {isListening ? (
                <span className="rc-voice-waves" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                <Mic size={16} />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Hide Radio Bento & Filter Row completely while searching */}
      {!isSearching && (
        <>
          <button
            type="button"
            className="ds-radio-bento"
            onClick={() => setTab('radio')}
          >
            <div className="ds-radio-bento-glow" aria-hidden="true" />
            <div className="ds-radio-icon-box" aria-hidden="true">
              <Radio size={23} strokeWidth={1.8} />
            </div>

            <div className="ds-radio-content">
              <div className="ds-radio-title-row">
                <h3>إذاعة القرآن الكريم</h3>
                <span className="ds-radio-live-chip">
                  <span className="ds-radio-live-dot" />
                  مباشر
                </span>
              </div>
              <div className="ds-radio-sub-row">
                <span>مكة</span>
                <span className="ds-sub-dot">·</span>
                <span>القاهرة</span>
                <span className="ds-mini-eq" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                </span>
              </div>
            </div>

            <span className="rc-hadith-arrow" aria-hidden="true">
              <ChevronLeft size={18} />
            </span>
          </button>

          <div className="ds-segmented-wrap">
            <div className="ds-segmented" role="tablist" aria-label="تصفية السور">
              {[
                { key: 'all', label: 'الكل' },
                { key: 'meccan', label: 'مكية' },
                { key: 'medinan', label: 'مدنية' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={filterType === item.key}
                  className={`ds-seg-btn ${filterType === item.key ? 'active' : ''}`}
                  onClick={() => setFilterType(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {activeReciter && (
              <span className="ds-reciter-chip" title={activeReciter.name}>
                {activeReciter.name}
              </span>
            )}
          </div>
        </>
      )}

      {/* Results or Ultra-Clean Focus Empty State */}
      {noResults ? (
        <SearchEmptyState onClear={handleClearSearch} />
      ) : (
        <div className="ds-grid-sections">
          {pinned.length > 0 && (
            <div className="surah-grid ds-surah-grid">
              {pinned.map(renderSurahCard)}
            </div>
          )}
          {pinned.length > 0 && unpinned.length > 0 && (
            <div className="rc-section-divider" aria-hidden="true" />
          )}
          {unpinned.length > 0 && (
            <div className="surah-grid ds-surah-grid">
              {unpinned.map(renderSurahCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
