import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, Wifi, Radio, ArrowLeft } from 'lucide-react';

const STATIONS = [
  {
    id: 'makkah',
    name: 'إذاعة القرآن الكريم من مكة',
    title: 'إذاعة مكة المكرمة',
    location: 'مكة المكرمة - الحرم المكي',
    badge: 'تلاوات الحرم',
    url: 'https://backup.qurango.net/radio/tarateel',
  },
  {
    id: 'cairo',
    name: 'إذاعة القرآن الكريم من القاهرة',
    title: 'إذاعة القاهرة',
    location: 'القاهرة، مصر',
    badge: 'التلاوة المرتلة',
    url: 'https://n06.radiojar.com/8s5u5tpdtwzuv',
  }
];

export default function RadioPage({ onBack }) {
  const [station, setStation] = useState(STATIONS[0]);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [vol, setVol] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const audio = useRef(null);

  useEffect(() => {
    const a = new Audio();
    a.preload = 'none';
    audio.current = a;
    const onWait = () => setBuffering(true);
    const onPlay = () => { setBuffering(false); setPlaying(true); };
    const onPause = () => setPlaying(false);
    const onErr = () => { setBuffering(false); setPlaying(false); };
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

  const toggle = () => {
    if (!audio.current) return;
    if (playing) {
      audio.current.pause();
    } else {
      if (audio.current.src !== station.url) audio.current.src = station.url;
      setBuffering(true);
      audio.current.volume = muted ? 0 : vol;
      audio.current.play().catch(() => { setBuffering(false); setPlaying(false); });
    }
  };

  const switchStation = (s) => {
    setStation(s);
    if (audio.current) {
      const was = playing;
      audio.current.src = s.url;
      if (was) {
        setBuffering(true);
        audio.current.play().catch(() => { setBuffering(false); setPlaying(false); });
      }
    }
  };

  const changeVol = (e) => {
    const v = parseFloat(e.target.value);
    setVol(v);
    if (audio.current) audio.current.volume = v;
    if (v > 0) setMuted(false);
  };

  const toggleMute = () => {
    if (!audio.current) return;
    if (muted) { audio.current.volume = vol; setMuted(false); }
    else { audio.current.volume = 0; setMuted(true); }
  };

  return (
    <div className="rp-container">
      {/* Top Header with circular Back Button on the LEFT */}
      <div className="rp-top-bar">
        <div className="rp-top-titles">
          <h2>إذاعة القرآن الكريم</h2>
          <span className="rp-top-status">
            <span className={`rp-live-dot ${playing ? 'live' : ''}`} />
            {playing ? 'بث حي مباشر' : 'جاهز للتشغيل'}
          </span>
        </div>

        {/* Circular back button on the left */}
        <button className="rp-back-circle" onClick={onBack} title="الرجوع للفهرس" aria-label="رجوع">
          <ArrowLeft size={20} />
        </button>
      </div>

      {/* Main Player Display */}
      <div className="rp-player-card">
        {/* Central Spinning Cover */}
        <div className="rp-cover-wrapper">
          <div className={`rp-cover-disk ${playing ? 'playing' : ''}`}>
            <img src="./custom-icon.jpg" alt="إذاعة القرآن" className="rp-cover-image" />
          </div>
        </div>

        {/* Station Title and Subtitle */}
        <div className="rp-info-center">
          <h1 className="rp-active-name">{station.name}</h1>
          <p className="rp-active-sub">
            <Wifi size={15} /> {station.location}
          </p>
        </div>

        {/* Animated Visualizer */}
        <div className={`rp-visualizer-bars ${playing ? 'active' : ''}`}>
          {Array.from({ length: 22 }).map((_, i) => (
            <div
              key={i}
              className="rp-vbar"
              style={{ animationDelay: `${(i * 0.05).toFixed(2)}s` }}
            />
          ))}
        </div>

        {/* Primary Play Button & Volume */}
        <div className="rp-controls-row">
          <div className="rp-vol-pill">
            <button className="rp-vol-icon-btn" onClick={toggleMute} title={muted ? 'إلغاء الكتم' : 'كتم'}>
              {muted || vol === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={muted ? 0 : vol}
              onChange={changeVol}
              className="rp-vol-range"
            />
          </div>

          <button
            className={`rp-master-play ${playing ? 'is-playing' : ''}`}
            onClick={toggle}
            title={playing ? 'إيقاف مؤقت' : 'تشغيل'}
          >
            {buffering ? (
              <span className="rp-btn-spinner" />
            ) : playing ? (
              <Pause size={32} fill="currentColor" />
            ) : (
              <Play size={32} fill="currentColor" style={{ marginRight: -3 }} />
            )}
          </button>
        </div>
      </div>

      {/* Advanced Station Selector */}
      <div className="rp-selector-section">
        <h3 className="rp-selector-heading">اختر المحطة الإذاعية</h3>
        <div className="rp-stations-dual-grid">
          {STATIONS.map((s) => {
            const isSelected = s.id === station.id;
            return (
              <div
                key={s.id}
                className={`rp-station-card-adv ${isSelected ? 'active' : ''}`}
                onClick={() => switchStation(s)}
              >
                <div className="rp-card-status-indicator">
                  <div className={`rp-radio-pill ${isSelected ? 'selected' : ''}`}>
                    {isSelected && <span className="rp-inner-dot" />}
                  </div>
                </div>
                <div className="rp-station-text-wrap">
                  <h4>{s.title}</h4>
                  <span className="rp-station-badge-txt">{s.badge}</span>
                </div>
                {isSelected && playing && (
                  <span className="rp-card-live-glow" title="تعمل الآن">بث مباشر</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
