import React, { useMemo } from 'react';
import { ArrowRight, Play, Pause } from 'lucide-react';
import { RADIO_STATIONS } from '../services/radioStations';

function StationEmblem({ id }) {
  if (id === 'makkah') {
    return (
      <svg viewBox="0 0 64 64" width="54" height="54" fill="none" aria-hidden="true">
        <polygon points="32,12 52,22 32,32 12,22" fill="#2a2d34" stroke="#d1d5db" strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="12,22 32,32 32,52 12,42" fill="#0f1115" stroke="rgba(229,231,235,0.28)" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="32,32 52,22 52,42 32,52" fill="#181b21" stroke="rgba(229,231,235,0.28)" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="12,29 32,39 32,42.4 12,32.4" fill="#cbd5e1" opacity="0.88" />
        <polygon points="32,39 52,29 52,32.4 32,42.4" fill="#f1f5f9" />
        <polygon points="37.5,38.5 43.2,35.6 43.2,46.2 37.5,49.1" fill="#e2e8f0" opacity="0.72" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" width="54" height="54" fill="none" aria-hidden="true">
      <path d="M32 13v5" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M18 46V35c0-8.5 6.2-15.5 14-17 7.8 1.5 14 8.5 14 17v11" fill="#14161b" stroke="#d1d5db" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 46h36" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M27 46v-7a5 5 0 0 1 10 0v7" fill="rgba(226,232,240,0.18)" stroke="#cbd5e1" strokeWidth="1.2" />
      <path d="M10 46V27l2-3 2 3v19M50 46V27l2-3 2 3v19" stroke="rgba(226,232,240,0.52)" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

const EQ_HEIGHTS = [24, 38, 56, 44, 72, 92, 64, 86, 100, 74, 96, 82, 62, 88, 70, 52, 68, 42, 34, 24];

export default function RadioPage({
  onBack,
  stationIndex = 0,
  playing = false,
  buffering = false,
  onTogglePlay,
  onSwitchStation,
}) {
  const station = RADIO_STATIONS[stationIndex] || RADIO_STATIONS[0];

  const dialTicks = useMemo(() => {
    const list = [];
    for (let i = 0; i < 60; i++) {
      const deg = i * 6;
      const major = i % 5 === 0;
      const rad = ((deg - 90) * Math.PI) / 180;
      const rOut = 122;
      const rIn = major ? 111 : 116;
      list.push({
        i,
        major,
        x1: 132 + rIn * Math.cos(rad),
        y1: 132 + rIn * Math.sin(rad),
        x2: 132 + rOut * Math.cos(rad),
        y2: 132 + rOut * Math.sin(rad),
      });
    }
    return list;
  }, []);

  return (
    <div className={`rx-page rx-silver ${playing ? 'is-playing' : ''}`}>
      <div className="rx-aurora" aria-hidden="true" />
      <div className="rx-grid-vignette" aria-hidden="true" />

      {/* Steady Floating Topbar (no blinking) */}
      <header className="rx-topbar">
        <button
          type="button"
          className="rx-glass-btn"
          onClick={onBack}
          aria-label="رجوع"
          title="رجوع"
        >
          <ArrowRight size={20} />
        </button>

        <div className="rx-top-center">
          <span className="rx-top-title">الإذاعة</span>
          <span className="rx-top-freq">{station.freq}</span>
        </div>

        <span className={`rx-onair rx-onair-steady ${playing ? 'live' : ''}`}>
          <span className="rx-onair-dot" />
          {buffering ? 'اتصال' : playing ? 'مباشر' : 'متوقف'}
        </span>
      </header>

      {/* Perfectly Centered Silver Broadcast Stage */}
      <main className="rx-stage rx-stage-centered">
        <div className="rx-dial-wrap">
          <svg viewBox="0 0 264 264" className="rx-dial-svg" aria-hidden="true">
            <defs>
              <linearGradient id="rxSilverArc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" stopOpacity="1" />
                <stop offset="45%" stopColor="#cbd5e1" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0" />
              </linearGradient>
            </defs>

            <circle cx="132" cy="132" r="127" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

            <circle
              cx="132"
              cy="132"
              r="127"
              fill="none"
              stroke="url(#rxSilverArc)"
              strokeWidth="2.4"
              strokeDasharray="190 610"
              strokeLinecap="round"
              className={`rx-orbit-arc ${playing ? 'spinning' : ''}`}
            />

            {dialTicks.map((t) => (
              <line
                key={t.i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? 'rgba(241,245,249,0.58)' : 'rgba(203,213,225,0.18)'}
                strokeWidth={t.major ? 1.8 : 0.9}
                strokeLinecap="round"
              />
            ))}

            <circle cx="132" cy="132" r="96" fill="#07080a" stroke="rgba(226,232,240,0.14)" strokeWidth="1.2" />
          </svg>

          <button
            type="button"
            className={`rx-disc ${playing ? 'is-playing' : ''}`}
            onClick={onTogglePlay}
            aria-label={playing ? 'إيقاف البث' : 'تشغيل البث'}
          >
            <div className="rx-disc-sheen" aria-hidden="true" />
            <div className="rx-disc-emblem">
              <StationEmblem id={station.id} />
            </div>
          </button>
        </div>

        <h1 className="rx-station-title">{station.label}</h1>

        <div className="rx-eq-shell" aria-hidden="true">
          <div className={`rx-eq ${playing ? 'active' : ''}`}>
            {EQ_HEIGHTS.map((pct, i) => (
              <span
                key={i}
                style={{
                  '--bar-max': `${pct}%`,
                  animationDelay: `${((i % 8) * 0.08).toFixed(2)}s`,
                }}
              />
            ))}
          </div>
          <div className={`rx-eq rx-eq-mirror ${playing ? 'active' : ''}`}>
            {EQ_HEIGHTS.map((pct, i) => (
              <span
                key={i}
                style={{
                  '--bar-max': `${pct}%`,
                  animationDelay: `${((i % 8) * 0.08).toFixed(2)}s`,
                }}
              />
            ))}
          </div>
        </div>

        <div className="rx-switcher" role="tablist" aria-label="اختر المحطة">
          <span
            className="rx-switch-thumb"
            style={{ transform: `translateX(${-stationIndex * 100}%)` }}
            aria-hidden="true"
          />
          {RADIO_STATIONS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === stationIndex}
              className={`rx-switch-btn ${idx === stationIndex ? 'active' : ''}`}
              onClick={() => onSwitchStation(idx)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </main>

      {/* Single Sculpted Centered Play Control */}
      <footer className="rx-play-only-footer">
        <button
          type="button"
          className={`rx-play-btn rx-play-platinum ${playing ? 'is-playing' : ''}`}
          onClick={onTogglePlay}
          aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
        >
          {buffering ? (
            <span className="rx-spinner" />
          ) : playing ? (
            <Pause size={27} fill="currentColor" stroke="currentColor" />
          ) : (
            <Play size={27} fill="currentColor" stroke="currentColor" style={{ marginRight: -2 }} />
          )}
        </button>
      </footer>
    </div>
  );
}
