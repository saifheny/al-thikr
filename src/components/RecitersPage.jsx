import React, { useState, useRef, useEffect } from 'react';
import { Search, X, ChevronLeft, Mic } from 'lucide-react';
import { ReciterAvatar } from './AvatarSvg';
import { GoldenPinIcon } from './GoldenPin';
import SearchEmptyState from './SearchEmptyState';
import { stripArabicDiacritics } from '../services/surahNames';

const TOTAL_HADITHS = 42;

export default function RecitersPage({
  reciters = [],
  pinnedReciters = [],
  onTogglePin,
  onSelectReciter,
  onOpenHadith,
  readHadithsCount = 0,
  scrollTop = 0,
  onSearchEmptyChange,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const searchSupported =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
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

  const filtered = reciters.filter((r) => {
    if (!isSearching) return true;
    const normName = stripArabicDiacritics(r.name).toLowerCase();
    return (
      normName.includes(normQuery) ||
      (r.englishName && r.englishName.toLowerCase().includes(normQuery))
    );
  });

  const pinned = filtered.filter((r) => pinnedReciters.includes(r.id));
  const unpinned = filtered.filter((r) => !pinnedReciters.includes(r.id));
  const noResults = isSearching && pinned.length === 0 && unpinned.length === 0;

  useEffect(() => {
    onSearchEmptyChange?.(noResults);
  }, [noResults, onSearchEmptyChange]);

  const hadithPct = Math.min(100, Math.round((readHadithsCount / TOTAL_HADITHS) * 100));
  const showFloatingSearch = scrollTop >= 64 || isSearching || isListening;

  const handleClearSearch = () => setSearchQuery('');

  const renderCard = (reciter) => {
    const isPinned = pinnedReciters.includes(reciter.id);
    return (
      <div
        key={reciter.id}
        className={`reciter-full-card rc-card-2026 ${isPinned ? 'is-pinned-modern' : ''}`}
        onClick={() => onSelectReciter(reciter)}
      >
        <div className="reciter-full-card-inner">
          <div className={`rc-avatar-ring ${isPinned ? 'is-pinned' : ''}`}>
            <ReciterAvatar reciter={reciter} size={52} />
          </div>
          <div className="reciter-full-info">
            <h4 className="rc-reciter-name">{reciter.name}</h4>
            <span className="reciter-full-style">{reciter.englishName}</span>
          </div>
        </div>
        <button
          type="button"
          className={`rc-pin-pill ${isPinned ? 'is-pinned' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(reciter.id);
          }}
          title={isPinned ? 'إلغاء التثبيت' : 'تثبيت في المقدمة'}
          aria-label={isPinned ? 'إلغاء التثبيت' : 'تثبيت في المقدمة'}
        >
          <GoldenPinIcon pinned={isPinned} size={17} />
        </button>
      </div>
    );
  };

  return (
    <div className={`reciters-page rc-page-2026 ${noResults ? 'is-search-empty' : ''}`}>
      {/* 2026 Floating Search Capsule — appears smoothly after scrolling down or while searching */}
      <div className={`rc-floating-search-fixed ${showFloatingSearch ? 'is-visible' : ''}`}>
        <div className={`rc-floating-search ${isListening ? 'is-listening' : ''}`}>
          <Search size={17} className="rc-search-icon" />
          <input
            type="text"
            className="rc-search-input"
            placeholder={isListening ? 'تحدث الآن' : 'ابحث هنا'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="ابحث هنا"
          />
          {searchQuery && (
            <button
              type="button"
              className="rc-search-clear"
              onClick={handleClearSearch}
              aria-label="مسح البحث"
              title="مسح البحث"
            >
              <X size={14} />
            </button>
          )}
          {searchSupported && (
            <button
              type="button"
              className={`rc-voice-btn ${isListening ? 'is-active' : ''}`}
              onClick={toggleVoiceSearch}
              aria-label={isListening ? 'إيقاف البحث الصوتي' : 'البحث بالصوت'}
              title={isListening ? 'إيقاف البحث الصوتي' : 'البحث بالصوت'}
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

      {/* Hide الأربعون النووية bento card completely while searching */}
      {!isSearching && (
        <button
          type="button"
          className="rc-hadith-bento"
          onClick={onOpenHadith}
        >
          <div className="rc-hadith-icon-box" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="24" height="24" fill="none">
              <rect x="4" y="5" width="16" height="19" rx="3.5" fill="rgba(245,208,97,0.16)" stroke="#f5d061" strokeWidth="1.5" />
              <path d="M8.5 3.5h12A3.5 3.5 0 0 1 24 7v13.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M8.5 11.5h7M8.5 15.5h5" stroke="#f5d061" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>

          <div className="rc-hadith-content">
            <div className="rc-hadith-top">
              <h3>الأربعون النووية</h3>
              <span className="rc-hadith-count">{readHadithsCount}/{TOTAL_HADITHS}</span>
            </div>
            <div className="rc-hadith-track" aria-hidden="true">
              <div className="rc-hadith-fill" style={{ width: `${Math.max(hadithPct, readHadithsCount > 0 ? 4 : 0)}%` }} />
            </div>
          </div>

          <span className="rc-hadith-arrow" aria-hidden="true">
            <ChevronLeft size={18} />
          </span>
        </button>
      )}

      {/* Results or Ultra-Clean Focus Empty State */}
      {noResults ? (
        <SearchEmptyState onClear={handleClearSearch} />
      ) : (
        <div className="rc-grid-sections">
          {pinned.length > 0 && (
            <div className="reciters-full-grid rc-pinned-grid">
              {pinned.map(renderCard)}
            </div>
          )}
          {pinned.length > 0 && unpinned.length > 0 && (
            <div className="rc-section-divider" aria-hidden="true" />
          )}
          {unpinned.length > 0 && (
            <div className="reciters-full-grid">
              {unpinned.map(renderCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
