import React from 'react';
import { Award, BookOpen, CheckCircle2, Heart, Trophy, Target, Zap, Star, ArrowUpLeft } from 'lucide-react';
import { getCleanSurahName } from '../services/surahNames';

const TOTAL_SURAHS = 114;
const TOTAL_HADITHS = 42;

function ProgressRing({ value, max, size = 78, stroke = 6, accent = '#e2e8f0', track = 'rgba(255,255,255,0.1)' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const offset = c * (1 - pct);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="st26-ring-svg" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={accent}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export default function StatsTracker({
  surahs = [],
  favorites = [],
  memorized = [],
  readHadiths = [],
  onToggleMemorized,
  onSelectSurah,
  setTab,
}) {
  const totalSurahs = surahs.length || TOTAL_SURAHS;
  const memPct = totalSurahs ? Math.round((memorized.length / totalSurahs) * 100) : 0;
  const hadithPct = Math.round((readHadiths.length / TOTAL_HADITHS) * 100);
  const memSurahs = surahs.filter((s) => memorized.includes(s.number));

  const badges = [
    { icon: Heart, label: 'محب القرآن', unlocked: favorites.length > 0 },
    { icon: Target, label: 'بداية الحفظ', unlocked: memorized.length > 0 },
    { icon: BookOpen, label: 'طالب حديث', unlocked: readHadiths.length > 0 },
    { icon: Zap, label: 'مثابر', unlocked: memorized.length >= 10 || readHadiths.length >= 10 },
    { icon: Trophy, label: 'حافظ', unlocked: memorized.length >= 30 },
    { icon: Star, label: 'ختم النووية', unlocked: readHadiths.length >= TOTAL_HADITHS },
  ];

  return (
    <div className="st26-page">
      <header className="st26-header">
        <h1>الإنجازات</h1>
      </header>

      {/* Hero Bento Progress Rings */}
      <section className="st26-rings-grid">
        <div className="st26-hero-card">
          <div className="st26-ring-box">
            <ProgressRing value={memorized.length} max={totalSurahs} accent="#f1f5f9" />
            <span className="st26-ring-num">{memPct}%</span>
          </div>
          <div className="st26-hero-meta">
            <span className="st26-hero-title">الحفظ</span>
            <span className="st26-hero-sub">{memorized.length} / {totalSurahs}</span>
          </div>
        </div>

        <div className="st26-hero-card">
          <div className="st26-ring-box">
            <ProgressRing value={readHadiths.length} max={TOTAL_HADITHS} accent="#93c5ab" />
            <span className="st26-ring-num">{hadithPct}%</span>
          </div>
          <div className="st26-hero-meta">
            <span className="st26-hero-title">الأربعون النووية</span>
            <span className="st26-hero-sub">{readHadiths.length} / {TOTAL_HADITHS}</span>
          </div>
        </div>
      </section>

      {/* Compact Secondary Counters */}
      <section className="st26-mini-stats">
        <div className="st26-mini-card">
          <Heart size={16} strokeWidth={1.7} />
          <span className="st26-mini-val">{favorites.length}</span>
          <span className="st26-mini-lbl">المفضلة</span>
        </div>
        <div className="st26-mini-card">
          <Award size={16} strokeWidth={1.7} />
          <span className="st26-mini-val">{badges.filter((b) => b.unlocked).length} / {badges.length}</span>
          <span className="st26-mini-lbl">الأوسمة</span>
        </div>
      </section>

      {/* Metallic Platinum Badges Grid */}
      <section className="st26-section">
        <h2 className="st26-section-title">الأوسمة</h2>
        <div className="st26-badges-grid">
          {badges.map((b, i) => (
            <div key={i} className={`st26-badge-card ${b.unlocked ? 'is-unlocked' : 'is-locked'}`}>
              <div className="st26-badge-icon">
                <b.icon size={18} strokeWidth={1.7} />
              </div>
              <span>{b.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Memorized Surahs */}
      <section className="st26-section">
        <h2 className="st26-section-title">السور المحفوظة</h2>
        {memSurahs.length === 0 ? (
          <div className="st26-empty">
            <BookOpen size={30} strokeWidth={1.4} />
            <p>لم تسجل سورة محفوظة بعد</p>
          </div>
        ) : (
          <div className="st26-mem-list">
            {memSurahs.map((s) => (
              <div key={s.number} className="st26-mem-row">
                <button
                  type="button"
                  className="st26-mem-main"
                  onClick={() => {
                    onSelectSurah(s.number);
                    setTab('player');
                  }}
                >
                  <span className="st26-mem-num">{s.number}</span>
                  <div className="st26-mem-info">
                    <span className="st26-mem-name">{getCleanSurahName(s)}</span>
                    <span className="st26-mem-sub">
                      {s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · {s.numberOfAyahs} آية
                    </span>
                  </div>
                  <ArrowUpLeft size={15} className="st26-mem-arrow" />
                </button>
                <button
                  type="button"
                  className="st26-mem-check"
                  onClick={() => onToggleMemorized(s.number)}
                  title="إزالة من المحفوظات"
                  aria-label="إزالة من المحفوظات"
                >
                  <CheckCircle2 size={20} strokeWidth={1.8} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
