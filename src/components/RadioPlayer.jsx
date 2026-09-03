import React, { useState, useRef, useEffect } from 'react';
import { Radio, Play, Pause, Volume2, VolumeX, Sparkles, Wifi } from 'lucide-react';

const RADIO_STATIONS = [
  {
    id: 'cairo',
    name: 'إذاعة القرآن الكريم من القاهرة',
    location: 'القاهرة، مصر',
    badge: 'التلاوة المرتلة',
    url: 'https://n06.radiojar.com/8s5u5tpdtwzuv'
  },
  {
    id: 'makkah',
    name: 'إذاعة القرآن الكريم من مكة',
    location: 'مكة المكرمة',
    badge: 'تلاوات الحرم',
    url: 'https://backup.qurango.net/radio/tarateel'
  }
];

export default function RadioPlayer({ onStationPlay }) {
  const [activeStation, setActiveStation] = useState(RADIO_STATIONS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;

    const handleWaiting = () => setIsBuffering(true);
    const handlePlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
    };
    const handlePause = () => setIsPlaying(false);
    const handleError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
    };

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
      if (onStationPlay) onStationPlay();
      if (audioRef.current.src !== activeStation.url) {
        audioRef.current.src = activeStation.url;
      }
      setIsBuffering(true);
      audioRef.current.volume = isMuted ? 0 : volume;
      audioRef.current.play().catch(() => {
        setIsBuffering(false);
        setIsPlaying(false);
      });
    }
  };

  const handleSwitchStation = (station) => {
    setActiveStation(station);
    if (audioRef.current) {
      const wasPlaying = isPlaying;
      audioRef.current.src = station.url;
      if (wasPlaying) {
        setIsBuffering(true);
        if (onStationPlay) onStationPlay();
        audioRef.current.play().catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
        });
      }
    }
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
    if (val > 0) setIsMuted(false);
  };

  const handleToggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  return (
    <div className="modern-radio-card">
      <div className="radio-card-glow-bg"></div>

      <div className="radio-top-bar">
        <div className="radio-branding">
          <div className={`radio-pulse-icon ${isPlaying ? 'live' : ''}`}>
            <Radio size={22} />
          </div>
          <div>
            <div className="radio-title-row">
              <h3 className="radio-title">{activeStation.name}</h3>
              <span className={`live-tag ${isPlaying ? 'active' : ''}`}>
                <span className="live-dot"></span>
                {isPlaying ? (isBuffering ? 'جاري الاتصال...' : 'مباشر الآن') : 'بث مباشر'}
              </span>
            </div>
            <p className="radio-location">
              <Wifi size={13} style={{ display: 'inline', marginLeft: 4 }} />
              {activeStation.location} &bull; {activeStation.badge}
            </p>
          </div>
        </div>

        <div className="radio-controls-cluster">
          {/* Volume Control */}
          <div className="radio-volume-control">
            <button className="radio-vol-btn" onClick={handleToggleMute} title={isMuted ? 'إلغاء الكتم' : 'كتم'}>
              {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="radio-vol-slider"
              title="مستوى الصوت"
            />
          </div>

          {/* Master Play Button */}
          <button
            className={`radio-main-play-btn ${isPlaying ? 'playing' : ''}`}
            onClick={handleTogglePlay}
            title={isPlaying ? 'إيقاف البث' : 'تشغيل البث المباشر'}
          >
            {isBuffering ? (
              <span className="radio-loading-ring"></span>
            ) : isPlaying ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" style={{ marginLeft: -2 }} />
            )}
          </button>
        </div>
      </div>

      {/* Visualizer Waves */}
      {isPlaying && (
        <div className="radio-visualizer-row">
          <div className="radio-vis-bar b1"></div>
          <div className="radio-vis-bar b2"></div>
          <div className="radio-vis-bar b3"></div>
          <div className="radio-vis-bar b4"></div>
          <div className="radio-vis-bar b5"></div>
          <div className="radio-vis-bar b6"></div>
          <div className="radio-vis-bar b7"></div>
          <div className="radio-vis-bar b8"></div>
          <div className="radio-vis-bar b9"></div>
          <div className="radio-vis-bar b10"></div>
          <div className="radio-vis-bar b11"></div>
          <div className="radio-vis-bar b12"></div>
        </div>
      )}

      {/* Station Switcher Pills */}
      <div className="radio-station-pills">
        {RADIO_STATIONS.map((station) => {
          const isSelected = station.id === activeStation.id;
          return (
            <button
              key={station.id}
              className={`radio-station-pill ${isSelected ? 'active' : ''}`}
              onClick={() => handleSwitchStation(station)}
            >
              <Sparkles size={13} className="station-pill-icon" />
              <span>{station.name.replace('إذاعة القرآن الكريم من ', '').replace('إذاعة ', '')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
