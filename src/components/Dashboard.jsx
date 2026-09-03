import React, { useState } from 'react';
import { Search, BookOpen, Star, X, Radio } from 'lucide-react';
import { GoldenPinIcon } from './GoldenPin';

export default function Dashboard({
  surahs,
  activeSurah,
  activeReciter,
  onSelectSurah,
  pinnedSurahs = [],
  onTogglePinSurah,
  favorites = [],
  setTab,
  onPlayRadio
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');

  const filteredSurahs = surahs.filter((surah) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      surah.englishName.toLowerCase().includes(query) ||
      surah.name.includes(query) ||
      surah.number.toString() === query;

    if (!matchesSearch) return false;
    if (filterType === 'meccan') return surah.revelationType === 'Meccan';
    if (filterType === 'medinan') return surah.revelationType === 'Medinan';
    if (filterType === 'favorites') return favorites.includes(surah.number);
    if (filterType === 'pinned') return pinnedSurahs.includes(surah.number);
    return true;
  });

  const pinned = filteredSurahs.filter((s) => pinnedSurahs.includes(s.number));
  const unpinned = filteredSurahs.filter((s) => !pinnedSurahs.includes(s.number));
  const ordered = [...pinned, ...unpinned];

  return (
    <div className="dashboard-container">
      {/* 1. Radio Widget (Half Size, links to Radio Page) */}
      <div className="radio-widget-banner" onClick={() => setTab('radio')}>
        <div className="radio-widget-info">
          <div className="radio-widget-icon">
            <Radio size={24} />
          </div>
          <div>
            <h3>إذاعة القرآن الكريم</h3>
            <p>من مكة والقاهرة • بث مباشر</p>
          </div>
        </div>
        <button className="radio-widget-btn">
          تشغيل
        </button>
      </div>

      {/* Index Image (Center, No borders) */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '2rem' }}>
        <img 
          src="./custom-icon.jpg" 
          alt="فهرس القرآن" 
          style={{ width: '220px', height: 'auto', objectFit: 'cover', borderRadius: '16px' }} 
        />
      </div>

      {/* 2. Surah Catalog Header */}
      <div className="dashboard-header">
        <div className="welcome-title">
          <h1>فهرس السور الشريفة</h1>
          <p>بصوت فضيلة الشيخ {activeReciter.name}</p>
        </div>
        <div className="search-bar-container">
          <input
            type="text"
            className="search-input"
            placeholder="ابحث باسم السورة أو رقمها..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search size={16} className="search-icon" />
          {searchQuery && (
            <button
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              title="مسح"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* 3. Filter Pills */}
      <div className="filter-row">
        {[
          { key: 'all', label: 'جميع السور' },
          { key: 'meccan', label: 'مكية' },
          { key: 'medinan', label: 'مدنية' },
          { key: 'pinned', label: `المثبتة (${pinnedSurahs.length})` },
          { key: 'favorites', label: `المفضلة (${favorites.length})` }
        ].map((t) => (
          <button
            key={t.key}
            className={`option-btn ${filterType === t.key ? 'active' : ''}`}
            onClick={() => setFilterType(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 4. Surah Grid */}
      {ordered.length === 0 ? (
        <div className="empty-state">
          <BookOpen size={40} strokeWidth={1.5} />
          <h3>لا توجد نتائج مطابقة</h3>
          <p>جرب البحث بطريقة أخرى أو قم بتغيير التصفية المختارة.</p>
          <button
            className="option-btn active"
            onClick={() => {
              setSearchQuery('');
              setFilterType('all');
            }}
            style={{ marginTop: '0.5rem' }}
          >
            عرض الكل
          </button>
        </div>
      ) : (
        <div className="surah-grid">
          {ordered.map((surah) => {
            const isPlayingNow = activeSurah && activeSurah.number === surah.number;
            const isFav = favorites.includes(surah.number);
            const isPinnedSurah = pinnedSurahs.includes(surah.number);

            return (
              <div
                key={surah.number}
                className={`surah-card ${isPlayingNow ? 'active' : ''} ${isPinnedSurah ? 'pinned-gold' : ''}`}
                onClick={() => {
                  onSelectSurah(surah.number);
                  setTab('player');
                }}
              >
                <div className="surah-meta">
                  <span className="surah-number">{surah.number}</span>
                  <div className="surah-info">
                    <span className="surah-title-en">{surah.englishName}</span>
                    <span className="surah-details">
                      {surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} &middot; {surah.numberOfAyahs} آية
                    </span>
                  </div>
                </div>

                <div className="surah-card-actions">
                  {isPinnedSurah && <span className="pinned-golden-tag">مثبتة</span>}
                  <span className="surah-title-ar">{surah.name.replace('سُورَةُ ', '')}</span>

                  <button
                    className={`golden-pin-action-btn ${isPinnedSurah ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePinSurah(surah.number);
                    }}
                    title={isPinnedSurah ? 'إلغاء تثبيت السورة' : 'تثبيت السورة في الأعلى'}
                  >
                    <GoldenPinIcon pinned={isPinnedSurah} size={15} />
                  </button>

                  {isFav && <Star size={13} fill="#d4af37" color="#d4af37" />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
