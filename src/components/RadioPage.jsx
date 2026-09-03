import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, Sparkles, Wifi, Radio } from 'lucide-react';

const RADIO_STATIONS = [
  {
    id: 'cairo',
    name: 'إذاعة القرآن الكريم من القاهرة',
    location: 'القاهرة، مصر',
    badge: 'التلاوة المرتلة',
    url: 'https://n06.radiojar.com/8s5u5tpdtwzuv',
    cover: 'https://i.pinimg.com/736x/8f/c9/89/8fc989dffecb1d034a781b0f5cd3d7dc.jpg'
  },
  {
    id: 'makkah',
    name: 'إذاعة القرآن الكريم من مكة',
    location: 'مكة المكرمة',
    badge: 'تلاوات الحرم',
    url: 'https://backup.qurango.net/radio/tarateel',
    cover: 'https://i.pinimg.com/736x/21/53/78/215378413158e2bf4b802613ceeb8fb2.jpg'
  }
];

export default function RadioPage() {
  const [activeStation, setActiveStation] = useState(RADIO_STATIONS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;

    const handleWaiting = () => setIsBuffering(true);
    const handlePlaying = () => { setIsBuffering(false); setIsPlaying(true); };
    const handlePause = () => setIsPlaying(false);
    const handleError = () => { setIsBuffering(false); setIsPlaying(false); };

    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
      audio.src = '';
    };
  }, []);

  const handleTogglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      if (audioRef.current.src !== activeStation.url) audioRef.current.src = activeStation.url;
      setIsBuffering(true);
      audioRef.current.volume = isMuted ? 0 : volume;
      audioRef.current.play().catch(() => { setIsBuffering(false); setIsPlaying(false); });
    }
  };

  const handleSwitchStation = (station) => {
    setActiveStation(station);
    if (audioRef.current) {
      const wasPlaying = isPlaying;
      audioRef.current.src = station.url;
      if (wasPlaying) {
        setIsBuffering(true);
        audioRef.current.play().catch(() => { setIsBuffering(false); setIsPlaying(false); });
      }
    }
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) audioRef.current.volume = val;
    if (val > 0) setIsMuted(false);
  };

  const handleToggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) { audioRef.current.volume = volume; setIsMuted(false); }
    else { audioRef.current.volume = 0; setIsMuted(true); }
  };

  return (
    <div className="radio-page">
      <div className="radio-page-header">
        <h1>الإذاعة المباشرة</h1>
        <p>استمع للبث المباشر لإذاعة القرآن الكريم بنقاء عالي</p>
      </div>

      <div className="radio-page-content">
        <div className="radio-full-player">
          <div className="radio-cover-wrapper">
            <img src={activeStation.cover} alt="Station" className={`radio-cover ${isPlaying ? 'spinning' : ''}`} />
            <div className="radio-overlay-glow"></div>
          </div>
          
          <div className="radio-info-large">
            <div className={`radio-pulse-icon-large ${isPlaying ? 'live' : ''}`}>
              <Radio size={28} />
            </div>
            <h2>{activeStation.name}</h2>
            <p className="radio-loc-large"><Wifi size={16} /> {activeStation.location} • {activeStation.badge}</p>
          </div>

          <div className={`radio-visualizer-large ${isPlaying ? 'active' : ''}`}>
            {Array.from({ length: 24 }).map((_, i) => (
              <div key={i} className="vis-bar-l" style={{ animationDelay: `${Math.random() * 0.5}s` }}></div>
            ))}
          </div>

          <div className="radio-controls-large">
            <div className="radio-vol-group">
              <button className="radio-vol-btn" onClick={handleToggleMute}>
                {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
              <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={handleVolumeChange} className="radio-vol-slider-large" />
            </div>

            <button className={`radio-play-btn-large ${isPlaying ? 'playing' : ''}`} onClick={handleTogglePlay}>
              {isBuffering ? <span className="radio-loading-spinner-l"></span> : isPlaying ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" style={{ marginLeft: -4 }} />}
            </button>
          </div>
        </div>

        <div className="radio-stations-list">
          <h3>المحطات المتاحة</h3>
          <div className="radio-stations-grid">
            {RADIO_STATIONS.map((station) => {
              const isSelected = station.id === activeStation.id;
              return (
                <div key={station.id} className={`radio-station-card ${isSelected ? 'active' : ''}`} onClick={() => handleSwitchStation(station)}>
                  <div className="station-card-icon"><Sparkles size={20} /></div>
                  <div className="station-card-info">
                    <h4>{station.name.replace('إذاعة القرآن الكريم من ', '')}</h4>
                    <span>{station.location}</span>
                  </div>
                  {isSelected && isPlaying && <div className="station-live-dot"></div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
