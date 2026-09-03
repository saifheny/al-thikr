import React, { useState } from 'react';
import { Search, X, BookOpen, Sparkles, Filter, ChevronLeft } from 'lucide-react';
import { ReciterAvatar } from './AvatarSvg';
import { GoldenPinIcon } from './GoldenPin';

export default function RecitersPage({
  reciters = [],
  pinnedReciters = [],
  onTogglePin,
  onSelectReciter,
  onOpenHadith,
  readHadithsCount = 0
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStyle, setFilterStyle] = useState('all'); // all, Murattal, Mujawwad, pinned

  // Filter reciters
  const filtered = reciters.filter((r) => {
    const query = searchQuery.trim().toLowerCase();
    const matchName =
      !query ||
      r.name.toLowerCase().includes(query) ||
      (r.englishName && r.englishName.toLowerCase().includes(query)) ||
      (r.style && r.style.toLowerCase().includes(query));

    if (!matchName) return false;

    if (filterStyle === 'Murattal') return r.style === 'Murattal';
    if (filterStyle === 'Mujawwad') return r.style === 'Mujawwad';
    if (filterStyle === 'pinned') return pinnedReciters.includes(r.id);

    return true;
  });

  const pinned = filtered.filter((r) => pinnedReciters.includes(r.id));
  const unpinned = filtered.filter((r) => !pinnedReciters.includes(r.id));
  const ordered = [...pinned, ...unpinned];

  return (
    <div className="reciters-page">
      {/* 1. Header Section */}
      <div className="reciters-page-header">
        <div className="reciters-title-wrap">
          <h1>اختر القارئ</h1>
          <p>استمع لنخبة من كبار قراء العالم الإسلامي بأعذب التلاوات القرآنية</p>
        </div>
      </div>

      {/* 2. Advanced Modern Search Bar */}
      <div className="reciters-search-container">
        <div className="modern-search-box">
          <Search size={18} className="modern-search-icon" />
          <input
            type="text"
            className="modern-search-input"
            placeholder="ابحث باسم الشيخ (مثال: عبد الباسط، العفاسي، المنشاوي)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              className="modern-search-clear"
              onClick={() => setSearchQuery('')}
              title="مسح البحث"
            >
              <X size={16} />
            </button>
          )}
          <span className="search-count-pill">{ordered.length} قارئ</span>
        </div>

        {/* Filter Pills */}
        <div className="reciters-filter-pills">
          {[
            { key: 'all', label: 'جميع القراء' },
            { key: 'Murattal', label: 'المصحف المرتل' },
            { key: 'Mujawwad', label: 'المصحف المجوّد' },
            { key: 'pinned', label: `المفضلون (${pinnedReciters.length})` }
          ].map((item) => (
            <button
              key={item.key}
              className={`reciter-pill ${filterStyle === item.key ? 'active' : ''}`}
              onClick={() => setFilterStyle(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Reciters Section Title */}
      <div className="reciters-section-header">
        <h2 className="reciters-section-title">
          <BookOpen size={18} />
          <span>قائمة القراء</span>
        </h2>
      </div>

      {/* 5. Reciters Grid */}
      {ordered.length === 0 ? (
        <div className="empty-state">
          <Filter size={42} strokeWidth={1.5} />
          <h3>لم نعثر على قارئ بهذا الاسم</h3>
          <p>تأكد من كتابة الاسم بصورة صحيحة أو قم بمسح نص البحث</p>
          <button
            className="option-btn active"
            onClick={() => {
              setSearchQuery('');
              setFilterStyle('all');
            }}
            style={{ marginTop: '0.5rem' }}
          >
            عرض كافة القراء
          </button>
        </div>
      ) : (
        <div className="reciters-full-grid">
          {ordered.map((reciter) => {
            const isPinned = pinnedReciters.includes(reciter.id);
            return (
              <div
                key={reciter.id}
                className={`reciter-full-card ${isPinned ? 'pinned' : ''}`}
                onClick={() => onSelectReciter(reciter)}
              >
                <div className="reciter-full-card-inner">
                  <ReciterAvatar reciter={reciter} size={54} />
                  <div className="reciter-full-info">
                    <h4>{reciter.name}</h4>
                    <span className="reciter-full-style">{reciter.englishName}</span>
                    <span className="reciter-full-badge">
                      {reciter.style === 'Murattal' ? 'مرتل' : 'مجود'}
                    </span>
                  </div>
                </div>
                <button
                  className={`reciter-pin-btn ${isPinned ? 'pinned' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(reciter.id);
                  }}
                  title={isPinned ? 'إلغاء التثبيت' : 'تثبيت الشيخ في المقدمة'}
                >
                  <GoldenPinIcon pinned={isPinned} size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Nawawi Forty Banner at the bottom */}
      <div className="hadith-promo-card modern-hadith-card" onClick={onOpenHadith}>
        <div className="hadith-promo-inner">
          <div className="hadith-promo-icon-wrap">
            <BookOpen size={30} />
          </div>
          <div className="hadith-promo-info">
            <div className="hadith-tag-row">
              <span className="hadith-read-counter" style={{color: 'var(--sage)'}}>كتاب الأحاديث المختارة</span>
              {readHadithsCount > 0 && (
                <span className="hadith-read-counter"> • قرأت {readHadithsCount} من 42</span>
              )}
            </div>
            <h3>الأربعون النووية</h3>
            <p>أحاديث نبوية جامعة في أصول الدين وقواعد الإسلام بتنسيق مريح للحفظ والمطالعة</p>
          </div>
        </div>
        <button className="hadith-action-btn">
          <span>تصفح</span>
          <ChevronLeft size={18} />
        </button>
      </div>
    </div>
  );
}
