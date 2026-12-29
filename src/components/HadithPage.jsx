import React, { useState, useEffect } from 'react';
import { ArrowRight, ChevronRight, ChevronLeft } from 'lucide-react';

export default function HadithPage({ onBack, readHadiths = [], onMarkRead }) {
  const [hadiths, setHadiths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    async function loadHadith() {
      try {
        const res = await fetch('https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ara-nawawi.json');
        const data = await res.json();
        setHadiths(data.hadiths || []);
      } catch (err) {
        console.error('Failed to load hadith', err);
      } finally {
        setLoading(false);
      }
    }
    loadHadith();
  }, []);

  useEffect(() => {
    if (hadiths.length > 0 && onMarkRead) {
      const currentHadith = hadiths[currentIndex];
      if (currentHadith) {
        onMarkRead(currentHadith.hadithnumber);
      }
    }
  }, [currentIndex, hadiths, onMarkRead]);

  const handleNext = () => {
    if (currentIndex < hadiths.length - 1) setCurrentIndex((prev) => prev + 1);
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex((prev) => prev - 1);
  };

  if (loading) {
    return (
      <div className="hd-page">
        <div className="hd-topbar">
          <button type="button" className="hd-back-btn" onClick={onBack} aria-label="رجوع">
            <ArrowRight size={20} />
          </button>
          <span className="hd-topbar-title">الأربعون النووية</span>
          <span className="hd-counter-spacer" />
        </div>
      </div>
    );
  }

  if (hadiths.length === 0) {
    return (
      <div className="hd-page">
        <div className="hd-topbar">
          <button type="button" className="hd-back-btn" onClick={onBack} aria-label="رجوع">
            <ArrowRight size={20} />
          </button>
          <span className="hd-topbar-title">الأربعون النووية</span>
          <span className="hd-counter-spacer" />
        </div>
        <div className="hd-stage">
          <div className="hd-card">
            <p className="hd-text">لم نتمكن من تحميل الأحاديث حالياً.</p>
          </div>
        </div>
      </div>
    );
  }

  const currentHadith = hadiths[currentIndex];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === hadiths.length - 1;
  const progressPct = ((currentIndex + 1) / hadiths.length) * 100;

  return (
    <div className="hd-page">
      <div className="hd-progress-track" aria-hidden="true">
        <div className="hd-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <header className="hd-topbar">
        <button type="button" className="hd-back-btn" onClick={onBack} aria-label="رجوع">
          <ArrowRight size={20} />
        </button>
        <span className="hd-topbar-title">الأربعون النووية</span>
        <span className="hd-counter">
          {currentIndex + 1} / {hadiths.length}
        </span>
      </header>

      <main className="hd-stage">
        <article className="hd-card" key={currentHadith.hadithnumber}>
          <div className="hd-badge">الحديث {currentHadith.hadithnumber}</div>

          <div className="hd-ornament" aria-hidden="true">
            <span className="hd-orn-line" />
            <span className="hd-orn-diamond" />
            <span className="hd-orn-line" />
          </div>

          <p className="hd-text">{currentHadith.text}</p>

          <div className="hd-ornament bottom" aria-hidden="true">
            <span className="hd-orn-line" />
            <span className="hd-orn-diamond" />
            <span className="hd-orn-line" />
          </div>
        </article>
      </main>

      <footer className="hd-nav-wrap">
        <div className="hd-nav-bar">
          <button
            type="button"
            className="hd-nav-btn prev"
            onClick={handlePrev}
            disabled={isFirst}
          >
            <ChevronRight size={20} />
            <span>السابق</span>
          </button>

          <button
            type="button"
            className="hd-nav-btn next"
            onClick={handleNext}
            disabled={isLast}
          >
            <span>التالي</span>
            <ChevronLeft size={20} />
          </button>
        </div>
      </footer>
    </div>
  );
}
