import React, { useState, useRef, useMemo, useId } from 'react';
import {
  Play, Pause, SkipForward, SkipBack, Repeat, Repeat1,
  ChevronUp, ChevronDown, BookOpen, Languages,
  Heart, BookmarkCheck, X, Sparkles, Timer, Gauge, ArrowUp
} from 'lucide-react';
import { GoldenPinIcon } from './GoldenPin';
import { getCleanSurahName } from '../services/surahNames';

function formatTimerShort(secs) {
  if (!secs || secs <= 0) return '';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function WavyProgress({ progressPct, duration, currentTime, onSeek, mini = false }) {
  const containerRef = useRef(null);
  const clipId = useId().replace(/:/g, '');
  const isDraggingRef = useRef(false);
  const [dragPct, setDragPct] = useState(null);

  const W = 280;
  const H = mini ? 22 : 30;
  const amplitude = mini ? 2.5 : 3.5;
  const frequency = 0.055;

  const wavePath = useMemo(() => {
    let d = `M0,${H / 2}`;
    for (let x = 0; x <= W; x += 2) {
      const y = H / 2 + Math.sin(x * frequency) * amplitude;
      d += ` L${x},${y}`;
    }
    return d;
  }, [H, amplitude]);

  const validDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const displayedPct = dragPct !== null ? dragPct : Math.max(0, Math.min(100, progressPct || 0));
  const fillWidth = (displayedPct / 100) * W;
  const knobY = H / 2 + Math.sin(fillWidth * frequency) * amplitude;
  const displayedTime = dragPct !== null && validDuration ? (dragPct / 100) * validDuration : currentTime;

  const formatTime = (secs) => {
    if (!secs || !Number.isFinite(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getRatioFromClientX = (clientX) => {
    if (!containerRef.current) return null;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e) => {
    if (!validDuration) return;
    isDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore browsers without pointer capture
    }
    const ratio = getRatioFromClientX(e.clientX);
    if (ratio !== null) setDragPct(ratio * 100);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current || !validDuration) return;
    const ratio = getRatioFromClientX(e.clientX);
    if (ratio !== null) setDragPct(ratio * 100);
  };

  const finishScrub = (e) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
    const ratio = getRatioFromClientX(e.clientX);
    const finalPct = ratio !== null ? ratio * 100 : dragPct;
    setDragPct(null);
    if (validDuration && finalPct !== null) {
      onSeek((finalPct / 100) * validDuration);
    }
  };

  return (
    <div className={`progress-section ${mini ? 'is-mini' : ''}`} dir="ltr">
      <div
        ref={containerRef}
        className={`wavy-progress-container ${mini ? 'is-mini' : ''} ${dragPct !== null ? 'is-scrubbing' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishScrub}
        onPointerCancel={finishScrub}
        role="slider"
        aria-label="شريط وقت التلاوة"
        aria-valuemin={0}
        aria-valuemax={Math.round(validDuration)}
        aria-valuenow={Math.round(displayedTime || 0)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={H}>
          <defs>
            <clipPath id={`waveClip-${clipId}`}>
              <rect x="0" y="0" width={fillWidth} height={H} />
            </clipPath>
          </defs>

          <path d={wavePath} stroke="var(--progress-track)" strokeWidth={mini ? '3' : '3.5'} fill="none" strokeLinecap="round" />

          <path
            d={wavePath}
            stroke="var(--accent-sage)"
            strokeWidth={mini ? '3' : '3.5'}
            fill="none"
            strokeLinecap="round"
            clipPath={`url(#waveClip-${clipId})`}
          />

          <circle
            cx={Math.max(5.5, Math.min(W - 5.5, fillWidth))}
            cy={knobY}
            r={dragPct !== null ? 6.5 : mini ? 5 : 6}
            fill="var(--accent-sage-dark)"
          />
        </svg>
      </div>
      <div className="progress-time-labels" dir="ltr">
        <span>{formatTime(displayedTime)}</span>
        <span>{formatTime(validDuration)}</span>
      </div>
    </div>
  );
}

const SurahArtworkCard = ({ surahNumber, title, isPlaying }) => (
  <div className={`pl26-artwork ${isPlaying ? 'is-playing' : ''}`}>
    <div className="pl26-artwork-arch" aria-hidden="true" />
    <span className="pl26-artwork-num">{String(surahNumber || '').padStart(2, '0')}</span>
    <span className="pl26-artwork-title">{title}</span>
    <div className={`pl26-artwork-eq ${isPlaying ? 'active' : ''}`} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
      <span />
    </div>
  </div>
);

export default function Player({
  activeSurah, activeReciter, isPlaying, currentTime, duration,
  speed, activeAyahIndex, onPlayPause, onNext, onPrev, onSpeedChange,
  onSeek, isLoopSurah, isLoopAyah, onSetLoopMode,
  sleepRemainingSec = 0, onSetSleepTimer,
  sheetOpen, setSheetOpen, showTranslation, setShowTranslation,
  isMobile, isFavorite, onToggleFavorite, isMemorized, onToggleMemorized, onAyahClick,
  isPinned, onTogglePin, onClose, onOpenTafsir
}) {
  const [showPlaybackSheet, setShowPlaybackSheet] = useState(false);
  const [selectedSleepMin, setSelectedSleepMin] = useState(0);
  const [fontSize, setFontSize] = useState(1.55);
  const [readerFooterVisible, setReaderFooterVisible] = useState(true);
  const [showReaderScrollTop, setShowReaderScrollTop] = useState(false);
  const readerScrollRef = useRef(null);
  const readerLastScrollRef = useRef(0);
  const progressPct = duration ? (currentTime / duration) * 100 : 0;

  const cleanSurahTitle = getCleanSurahName(activeSurah);

  const handleCloseReader = () => {
    setShowPlaybackSheet(false);
    setReaderFooterVisible(true);
    setShowReaderScrollTop(false);
    setSheetOpen(false);
  };

  const handleOpenReader = () => {
    setReaderFooterVisible(true);
    setSheetOpen(true);
    if (readerScrollRef.current) {
      readerLastScrollRef.current = readerScrollRef.current.scrollTop;
    }
  };

  const handleReaderScroll = (e) => {
    const st = e.currentTarget.scrollTop;
    const delta = st - readerLastScrollRef.current;
    setShowReaderScrollTop(st > 180);

    if (st < 60) {
      setReaderFooterVisible(true);
    } else if (delta > 6 && st > 85) {
      setReaderFooterVisible(false);
    } else if (delta < -4) {
      setReaderFooterVisible(true);
    }
    readerLastScrollRef.current = st;
  };

  const handleReaderScrollTop = () => {
    if (readerScrollRef.current) {
      readerScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const loopMode = isLoopAyah ? 'ayah' : isLoopSurah ? 'surah' : 'off';

  if (!activeSurah) {
    return (
      <div className={isMobile ? 'mobile-player-view' : 'desktop-player-widget empty'}>
        <div className="empty-state">
          <BookOpen size={48} strokeWidth={1.5} />
          <h3>اختر سورة للبدء</h3>
          <p>تصفح الفهرس واختر السورة والشيخ المفضل لديك.</p>
        </div>
      </div>
    );
  }

  const Controls = ({ compact, mini = false }) => {
    const btnSize = mini ? 46 : compact ? 58 : 56;
    const iconSize = mini ? 22 : 25;
    const playIconSize = mini ? 21 : 25;
    const hasCustomSettings = loopMode !== 'off' || sleepRemainingSec > 0;

    return (
      <div className={`controls-wrapper ${mini ? 'is-mini' : ''}`}>
        <WavyProgress
          progressPct={progressPct}
          duration={duration}
          currentTime={currentTime}
          onSeek={onSeek}
          mini={mini}
        />
        <div className={`${compact ? 'compact-controls' : 'player-controls'} ${mini ? 'is-mini' : ''}`}>
          <button
            type="button"
            className={`ctrl-btn speed-chip-btn ${speed !== 1 ? 'active' : ''}`}
            onClick={() => setShowPlaybackSheet(true)}
            title="سرعة التلاوة ومؤقت النوم"
            aria-label="سرعة التلاوة"
          >
            <span>{speed}x</span>
          </button>

          <button type="button" className="ctrl-btn" onClick={onPrev} aria-label="السابق" title="السابق">
            <SkipBack size={iconSize} fill="currentColor" />
          </button>

          <button
            type="button"
            className="ctrl-btn play-btn"
            onClick={onPlayPause}
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            style={{ width: btnSize, height: btnSize }}
          >
            {isPlaying
              ? <Pause size={playIconSize} fill="#080706" stroke="#080706" />
              : <Play size={playIconSize} fill="#080706" stroke="#080706" style={{ marginLeft: 2 }} />}
          </button>

          <button type="button" className="ctrl-btn" onClick={onNext} aria-label="التالي" title="التالي">
            <SkipForward size={iconSize} fill="currentColor" />
          </button>

          <button
            type="button"
            className={`ctrl-btn repeat-trigger-btn ${hasCustomSettings ? 'active' : ''}`}
            onClick={() => setShowPlaybackSheet(true)}
            title="التكرار ومؤقت النوم والسرعة"
            aria-label="إعدادات التكرار والوقت"
          >
            {isLoopAyah ? <Repeat1 size={mini ? 19 : 21} /> : <Repeat size={mini ? 19 : 21} />}
            {sleepRemainingSec > 0 && <span className="ctrl-active-dot" />}
          </button>
        </div>
      </div>
    );
  };

  const renderPlaybackSheet = () => {
    if (!showPlaybackSheet) return null;
    return (
      <div className="pb-sheet-backdrop" onClick={() => setShowPlaybackSheet(false)}>
        <div className="pb-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="إعدادات التشغيل">
          <div className="pb-sheet-handle" />
          <div className="pb-sheet-header">
            <h3>إعدادات التشغيل</h3>
            <button type="button" className="pb-sheet-close" onClick={() => setShowPlaybackSheet(false)} aria-label="إغلاق">
              <X size={18} />
            </button>
          </div>

          <div className="pb-section">
            <div className="pb-section-label">
              <Repeat size={15} />
              <span>تكرار التلاوة</span>
            </div>
            <div className="pb-segmented">
              {[
                { key: 'off', label: 'إيقاف' },
                { key: 'ayah', label: 'تكرار الآية' },
                { key: 'surah', label: 'تكرار السورة' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`pb-seg-btn ${loopMode === opt.key ? 'active' : ''}`}
                  onClick={() => onSetLoopMode?.(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pb-section">
            <div className="pb-section-label">
              <Gauge size={15} />
              <span>سرعة التلاوة</span>
            </div>
            <div className="pb-pills-row">
              {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`pb-pill-btn ${speed === s ? 'active' : ''}`}
                  onClick={() => onSpeedChange(s)}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div className="pb-section">
            <div className="pb-section-label">
              <Timer size={15} />
              <span>مؤقت الإيقاف التلقائي</span>
              {sleepRemainingSec > 0 && (
                <span className="pb-timer-live">{formatTimerShort(sleepRemainingSec)}</span>
              )}
            </div>
            <div className="pb-pills-row">
              {[
                { min: 0, label: 'إيقاف' },
                { min: 10, label: '10 د' },
                { min: 20, label: '20 د' },
                { min: 30, label: '30 د' },
                { min: 60, label: '60 د' },
              ].map((opt) => {
                const isActive =
                  opt.min === 0
                    ? sleepRemainingSec <= 0
                    : sleepRemainingSec > 0 && selectedSleepMin === opt.min;
                return (
                  <button
                    key={opt.min}
                    type="button"
                    className={`pb-pill-btn pb-pill-ar ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedSleepMin(opt.min);
                      onSetSleepTimer?.(opt.min);
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderVerses = (fs) => (
    <div className="verses-container mushaf-paper-sheet">
      {activeSurah.number !== 1 && activeSurah.number !== 9 && (
        <div className="mushaf-bismillah-frame">
          <div className="mushaf-bismillah-orn" aria-hidden="true">
            <span />
            <i />
            <span />
          </div>
          <div className="bismillah-container" style={{ fontSize: `${(fs || fontSize) * 0.88}rem` }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>
          <div className="mushaf-bismillah-orn" aria-hidden="true">
            <span />
            <i />
            <span />
          </div>
        </div>
      )}
      <div className="mushaf-flow-container" style={{ fontSize: `${fs || fontSize}rem` }}>
        {activeSurah.ayahs.map((ayah, i) => {
          const active = i === activeAyahIndex;
          let text = ayah.text;
          if (i === 0 && activeSurah.number !== 1 && text.startsWith('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')) {
            text = text.replace('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', '').trim();
          }
          return (
            <React.Fragment key={ayah.number}>
              <span id={`ayah-${i}`} className={`mushaf-ayah ${active ? 'active' : ''}`} onClick={() => onAyahClick(i)}>
                {text} <span className="ayah-end">﴿{ayah.numberInSurah}﴾</span>
              </span>
              {active && (
                <span className="mushaf-translation-row" style={{ fontSize: `${(fs || fontSize) * 0.48}rem` }}>
                  {showTranslation && <span>{ayah.translation}</span>}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); if (onOpenTafsir) onOpenTafsir(ayah); }}
                    style={{ background: 'var(--sage-glow)', color: 'var(--sage-dark)', border: 'none', padding: '0.3rem 0.8rem', borderRadius: '12px', fontSize: '0.8rem', cursor: 'pointer', fontFamily: 'var(--font)' }}
                  >
                    <Sparkles size={12} style={{ display: 'inline', marginRight: '4px' }} /> التفسير
                  </button>
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <div className="mobile-player-view pl26-view">
        <div className="mobile-player-compact pl26-compact">

          <div className="mobile-player-header pl26-topbar">
            <button type="button" className="mobile-close-btn pl26-close" onClick={onClose} title="إغلاق المشغل" aria-label="إغلاق المشغل">
              <X size={18} strokeWidth={1.85} />
            </button>
            <span className="pl26-header-chip">
              سورة {activeSurah.number} · {activeSurah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}
            </span>
            <span className="pl26-topbar-spacer" aria-hidden="true" />
          </div>

          <div className="pl26-stage-block">
            <SurahArtworkCard surahNumber={activeSurah.number} title={cleanSurahTitle} isPlaying={isPlaying} />

            <div className="mobile-surah-info pl26-info">
              <h2 className="mobile-surah-arabic">{cleanSurahTitle}</h2>
              <span className="mobile-surah-english">{activeSurah.numberOfAyahs} آية · {activeReciter.name}</span>
            </div>
          </div>

          <div className="pl26-controls-card">
            <Controls compact={true} />

            <div className="mobile-actions-row pl26-actions">
              <button type="button" className={`action-pill ${showTranslation ? 'active' : ''}`} onClick={() => setShowTranslation(v => !v)}>
                <Languages size={14} strokeWidth={1.75} /> ترجمة
              </button>
              <button type="button" className={`action-pill ${isPinned ? 'pinned-gold-active' : ''}`} onClick={onTogglePin} title={isPinned ? 'إلغاء التثبيت' : 'تثبيت السورة في الأعلى'}>
                <GoldenPinIcon pinned={isPinned} size={14} /> {isPinned ? 'مثبتة' : 'تثبيت'}
              </button>
              <button type="button" className={`action-pill ${isFavorite ? 'active' : ''}`} onClick={onToggleFavorite}>
                <Heart size={14} strokeWidth={1.75} fill={isFavorite ? 'currentColor' : 'none'} /> مفضلة
              </button>
              <button type="button" className={`action-pill ${isMemorized ? 'active' : ''}`} onClick={onToggleMemorized}>
                <BookmarkCheck size={14} strokeWidth={1.75} /> {isMemorized ? 'محفوظة' : 'حفظ'}
              </button>
            </div>
          </div>

          <button type="button" className="swipe-hint-btn pl26-mushaf-pill" onClick={handleOpenReader}>
            <BookOpen size={15} strokeWidth={1.8} />
            <span>فتح المصحف</span>
            <ChevronUp size={16} strokeWidth={1.9} />
          </button>
        </div>

        <div className={`mobile-reader-expanded ${sheetOpen ? 'open' : ''}`} aria-hidden={!sheetOpen}>
          <div className="mobile-reader-topbar">
            <button type="button" className="reader-float-back" onClick={handleCloseReader} aria-label="إغلاق المصحف">
              <ChevronDown size={21} />
            </button>
            <div className="reader-title-center">
              <span className="reader-surah-title">{cleanSurahTitle}</span>
              <span className="reader-surah-sub">
                {activeSurah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · {activeSurah.numberOfAyahs} آية
              </span>
            </div>
            <div className="reader-float-tools">
              <button type="button" className="reader-tool-btn" onClick={() => setFontSize(p => Math.max(1.15, p - 0.1))}>A-</button>
              <button type="button" className="reader-tool-btn" onClick={() => setFontSize(p => Math.min(2.5, p + 0.1))}>A+</button>
              <button type="button" className={`reader-tool-btn ${showTranslation ? 'active' : ''}`} onClick={() => setShowTranslation(v => !v)}>EN</button>
            </div>
          </div>

          <div
            ref={readerScrollRef}
            className="mobile-reader-scroll"
            onScroll={handleReaderScroll}
          >
            {renderVerses(fontSize)}
          </div>

          {/* Transparent Frosted Glass Scroll-to-Top Button */}
          <button
            type="button"
            className={`reader-scroll-top-glass ${showReaderScrollTop ? 'is-visible' : ''} ${readerFooterVisible ? 'above-dock' : ''}`}
            onClick={handleReaderScrollTop}
            aria-label="الصعود لأول السورة"
            title="الصعود لأول السورة"
          >
            <ArrowUp size={18} strokeWidth={2} />
          </button>

          <div className={`mobile-reader-footer ${readerFooterVisible ? '' : 'is-hidden'}`}>
            <Controls compact={true} mini={true} />
          </div>
        </div>

        {renderPlaybackSheet()}
      </div>
    );
  }

  return (
    <div className="desktop-player-widget">
      <div className="player-widget-header">
        <button type="button" className="widget-close-btn" onClick={onClose} title="إيقاف التلاوة وإغلاق المشغل">
          <X size={18} />
        </button>
        <span className="widget-status-text">تلاوة نشطة</span>
      </div>

      <SurahArtworkCard surahNumber={activeSurah.number} title={cleanSurahTitle} isPlaying={isPlaying} />

      <div className="widget-surah-info">
        <h2 className="widget-surah-title">
          {cleanSurahTitle}
        </h2>
        <span className="widget-surah-details">
          سورة {activeSurah.number} · {activeSurah.numberOfAyahs} آية
        </span>
        <div className="widget-reciter-name">{activeReciter.name}</div>
      </div>

      <Controls compact={false} />

      <div className="widget-actions-row">
        <button type="button" className={`action-pill ${showTranslation ? 'active' : ''}`} onClick={() => setShowTranslation(v => !v)}>
          <Languages size={15} /> ترجمة
        </button>
        <button type="button" className={`action-pill ${isPinned ? 'pinned-gold-active' : ''}`} onClick={onTogglePin} title={isPinned ? 'إلغاء التثبيت' : 'تثبيت السورة في الأعلى'}>
          <GoldenPinIcon pinned={isPinned} size={15} /> {isPinned ? 'مثبتة' : 'تثبيت'}
        </button>
        <button type="button" className={`action-pill ${isFavorite ? 'active' : ''}`} onClick={onToggleFavorite}>
          <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} /> مفضلة
        </button>
        <button type="button" className={`action-pill ${isMemorized ? 'active' : ''}`} onClick={onToggleMemorized}>
          <BookmarkCheck size={15} /> {isMemorized ? 'محفوظة' : 'حفظ'}
        </button>
      </div>

      {renderPlaybackSheet()}
    </div>
  );
}
