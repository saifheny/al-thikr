import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ArrowRight, LocateFixed, RefreshCw, Compass, Navigation, MapPin, ShieldCheck, Smartphone } from 'lucide-react';

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const EARTH_RADIUS_KM = 6371;

function calcQiblaBearing(lat, lng) {
  const phi1 = (lat * Math.PI) / 180;
  const lambda1 = (lng * Math.PI) / 180;
  const phi2 = (KAABA_LAT * Math.PI) / 180;
  const lambda2 = (KAABA_LNG * Math.PI) / 180;
  const dLambda = lambda2 - lambda1;
  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

function calcDistanceKm(lat, lng) {
  const dLat = ((KAABA_LAT - lat) * Math.PI) / 180;
  const dLng = ((KAABA_LNG - lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat * Math.PI) / 180) *
      Math.cos((KAABA_LAT * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c);
}

function getArabicDirection(deg) {
  const d = ((deg % 360) + 360) % 360;
  const dirs = [
    'شمال',
    'شمال شرق',
    'شرق',
    'جنوب شرق',
    'جنوب',
    'جنوب غرب',
    'غرب',
    'شمال غرب',
  ];
  return dirs[Math.round(d / 45) % 8];
}

function shortestAngleDiff(target, current) {
  return ((((target - current) % 360) + 540) % 360) - 180;
}

function normalizeAngle(deg) {
  return ((deg % 360) + 360) % 360;
}

function describeArc(cx, cy, r, startAngleDeg, endAngleDeg) {
  const delta = shortestAngleDiff(endAngleDeg, startAngleDeg);
  if (Math.abs(delta) < 0.8) return '';
  const sweepFlag = delta >= 0 ? 1 : 0;
  const largeArc = Math.abs(delta) > 180 ? 1 : 0;
  const toRad = (a) => ((a - 90) * Math.PI) / 180;
  const sx = cx + r * Math.cos(toRad(startAngleDeg));
  const sy = cy + r * Math.sin(toRad(startAngleDeg));
  const ex = cx + r * Math.cos(toRad(endAngleDeg));
  const ey = cy + r * Math.sin(toRad(endAngleDeg));
  return `M ${sx} ${sy} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${ex} ${ey}`;
}

export default function QiblaCompassPage({ onBack, showNotification }) {
  const [coords, setCoords] = useState(() => {
    try {
      const cached = localStorage.getItem('user_coords');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [accuracy, setAccuracy] = useState(null);
  const [locLoading, setLocLoading] = useState(false);

  const [sensorActive, setSensorActive] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission === 'function'
  );
  const [sensorHeading, setSensorHeading] = useState(0);
  const [manualHeading, setManualHeading] = useState(0);
  const [tilt, setTilt] = useState({ beta: 0, gamma: 0 });
  const [smoothDialAngle, setSmoothDialAngle] = useState(0);

  const isDraggingRef = useRef(false);
  const dragStartAngleRef = useRef(0);
  const dragStartHeadingRef = useRef(0);
  const dialRef = useRef(null);
  const wasAlignedRef = useRef(false);
  const lastRawHeadingRef = useRef(0);

  const qiblaBearing = useMemo(() => {
    if (!coords) return null;
    return calcQiblaBearing(coords.lat, coords.lng);
  }, [coords]);

  const distanceKm = useMemo(() => {
    if (!coords) return null;
    return calcDistanceKm(coords.lat, coords.lng);
  }, [coords]);

  const requestLocation = useCallback(
    (silent = false) => {
      if (!navigator.geolocation) {
        if (!silent) showNotification?.('متصفحك مش بيدعم تحديد الموقع الجغرافي');
        return;
      }
      setLocLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCoords(next);
          setAccuracy(pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null);
          localStorage.setItem('user_coords', JSON.stringify(next));
          setLocLoading(false);
          if (!silent) showNotification?.('تم تحديث موقعك وزاوية القبلة بدقة');
        },
        () => {
          setLocLoading(false);
          if (!silent) showNotification?.('تأكد من السماح بالوصول للموقع لضبط اتجاه القبلة');
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    },
    [showNotification]
  );

  useEffect(() => {
    if (!coords) requestLocation(true);
  }, []);

  const handleOrientation = useCallback((e) => {
    let rawHeading = null;
    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
      rawHeading = e.webkitCompassHeading;
    } else if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
      rawHeading = (360 - e.alpha) % 360;
    }

    if (rawHeading !== null) {
      const prev = lastRawHeadingRef.current;
      const diff = shortestAngleDiff(rawHeading, prev);
      const next = prev + diff * 0.28;
      lastRawHeadingRef.current = normalizeAngle(next);
      setSensorHeading(normalizeAngle(next));
      setSensorActive(true);
    }

    if (typeof e.beta === 'number' && typeof e.gamma === 'number') {
      const beta = Math.max(-45, Math.min(45, e.beta));
      const gamma = Math.max(-45, Math.min(45, e.gamma));
      setTilt({ beta, gamma });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
    if (needsPermission) return;

    const eventName =
      'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(eventName, handleOrientation, true);
    return () => {
      window.removeEventListener(eventName, handleOrientation, true);
    };
  }, [handleOrientation, needsPermission]);

  const enableSensors = async () => {
    try {
      if (
        typeof window.DeviceOrientationEvent !== 'undefined' &&
        typeof window.DeviceOrientationEvent.requestPermission === 'function'
      ) {
        const result = await window.DeviceOrientationEvent.requestPermission();
        if (result === 'granted') {
          setNeedsPermission(false);
          window.addEventListener('deviceorientation', handleOrientation, true);
          showNotification?.('تم تفعيل مستشعر البوصلة الحقيقية');
        } else {
          showNotification?.('لم يتم منح إذن البوصلة — يمكنك السحب يدوياً');
        }
      } else {
        showNotification?.('حرّك الهاتف على شكل رقم 8 لمعايرة البوصلة');
      }
    } catch {
      showNotification?.('تعذّر تفعيل مستشعر الاتجاه');
    }
  };

  const activeHeading = sensorActive ? sensorHeading : manualHeading;

  useEffect(() => {
    setSmoothDialAngle((prev) => {
      const target = -activeHeading;
      const delta = shortestAngleDiff(target, prev);
      return prev + delta;
    });
  }, [activeHeading]);

  const turnDelta = qiblaBearing !== null ? shortestAngleDiff(qiblaBearing, activeHeading) : 0;
  const isAligned = qiblaBearing !== null && Math.abs(turnDelta) <= 4;
  const isLevel = Math.abs(tilt.beta) <= 6 && Math.abs(tilt.gamma) <= 6;

  useEffect(() => {
    if (isAligned && !wasAlignedRef.current) {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(35);
      }
    }
    wasAlignedRef.current = isAligned;
  }, [isAligned]);

  const getPointerAngle = (clientX, clientY) => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleDragStart = (e) => {
    if (sensorActive) return;
    isDraggingRef.current = true;
    const p = e.touches ? e.touches[0] : e;
    dragStartAngleRef.current = getPointerAngle(p.clientX, p.clientY);
    dragStartHeadingRef.current = manualHeading;
  };

  const handleDragMove = (e) => {
    if (!isDraggingRef.current || sensorActive) return;
    const p = e.touches ? e.touches[0] : e;
    const angle = getPointerAngle(p.clientX, p.clientY);
    const delta = angle - dragStartAngleRef.current;
    setManualHeading(normalizeAngle(dragStartHeadingRef.current - delta));
  };

  const handleDragEnd = () => {
    isDraggingRef.current = false;
  };

  const handleSnapToQibla = () => {
    if (qiblaBearing === null || sensorActive) return;
    setManualHeading(qiblaBearing);
  };

  const ticks = useMemo(() => {
    const arr = [];
    for (let deg = 0; deg < 360; deg += 2) {
      const isMajor = deg % 30 === 0;
      const isMedium = deg % 10 === 0 && !isMajor;
      const rad = ((deg - 90) * Math.PI) / 180;
      const rOuter = 148;
      const rInner = isMajor ? 131 : isMedium ? 138 : 142;
      arr.push({
        deg,
        isMajor,
        isMedium,
        x1: 180 + rInner * Math.cos(rad),
        y1: 180 + rInner * Math.sin(rad),
        x2: 180 + rOuter * Math.cos(rad),
        y2: 180 + rOuter * Math.sin(rad),
      });
    }
    return arr;
  }, []);

  const cardinals = useMemo(
    () => [
      { deg: 0, label: 'N', ar: 'ش', isNorth: true },
      { deg: 90, label: 'E', ar: 'ق', isNorth: false },
      { deg: 180, label: 'S', ar: 'ج', isNorth: false },
      { deg: 270, label: 'W', ar: 'غ', isNorth: false },
    ],
    []
  );

  const degreeLabels = useMemo(() => [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], []);

  const qiblaPointerDeg = qiblaBearing !== null ? normalizeAngle(qiblaBearing - activeHeading) : 0;
  const arcPath =
    qiblaBearing !== null && !isAligned ? describeArc(180, 180, 158, 0, turnDelta) : '';

  const bubbleX = Math.max(-22, Math.min(22, tilt.gamma * 0.9));
  const bubbleY = Math.max(-22, Math.min(22, tilt.beta * 0.9));

  return (
    <div className={`qc-page ${isAligned ? 'is-aligned' : ''}`}>
      <div className="qc-ambient-glow" />

      {/* Top Floating Navigation Bar */}
      <header className="qc-topbar">
        <button type="button" className="qc-glass-btn" onClick={onBack} aria-label="العودة لمواقيت الصلاة" title="رجوع">
          <ArrowRight size={20} />
        </button>

        <div className="qc-topbar-center">
          <span className="qc-topbar-title">بوصلة القبلة</span>
          {sensorActive && (
            <span className="qc-sensor-chip live">
              <span className="qc-sensor-dot" />
              مستشعر مباشر
            </span>
          )}
        </div>

        <button
          type="button"
          className="qc-glass-btn"
          onClick={() => requestLocation(false)}
          disabled={locLoading}
          aria-label="تحديث الموقع"
          title="تحديث الموقع"
        >
          {locLoading ? <RefreshCw size={19} className="qc-spin" /> : <LocateFixed size={19} />}
        </button>
      </header>

      {/* Hero Heading Readout */}
      <section className="qc-readout">
        <div className="qc-degree-line">
          <span className="qc-degree-num">{Math.round(activeHeading)}°</span>
          <span className="qc-degree-dir">{getArabicDirection(activeHeading)}</span>
        </div>

        {qiblaBearing !== null ? (
          <div className={`qc-guidance-pill ${isAligned ? 'aligned' : ''}`}>
            {isAligned ? (
              <>
                <ShieldCheck size={15} />
                <span>أنت في اتجاه القبلة تماماً</span>
              </>
            ) : (
              <>
                <Navigation
                  size={14}
                  style={{
                    transform: `rotate(${turnDelta > 0 ? 45 : -45}deg)`,
                  }}
                />
                <span>
                  {turnDelta > 0
                    ? `استدر يميناً ${Math.abs(Math.round(turnDelta))}°`
                    : `استدر يساراً ${Math.abs(Math.round(turnDelta))}°`}
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="qc-guidance-pill">
            <MapPin size={14} />
            <span>اضغط على أيقونة الموقع بالأعلى لحساب القبلة</span>
          </div>
        )}
      </section>

      {/* 2026 Precision Instrument Dial */}
      <section className="qc-dial-stage">
        <div
          ref={dialRef}
          className={`qc-dial-shell ${isAligned ? 'aligned' : ''}`}
          onMouseDown={handleDragStart}
          onMouseMove={handleDragMove}
          onMouseUp={handleDragEnd}
          onMouseLeave={handleDragEnd}
          onTouchStart={handleDragStart}
          onTouchMove={handleDragMove}
          onTouchEnd={handleDragEnd}
          style={{ cursor: sensorActive ? 'default' : 'grab' }}
        >
          <svg viewBox="0 0 360 360" className="qc-svg">
            <defs>
              <radialGradient id="qcDialBg" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#1c1f24" />
                <stop offset="72%" stopColor="#0d0f12" />
                <stop offset="100%" stopColor="#050608" />
              </radialGradient>
              <linearGradient id="qcBezel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                <stop offset="50%" stopColor="rgba(255,255,255,0.04)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.16)" />
              </linearGradient>
              <linearGradient id="qcArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#d4af37" stopOpacity="0.95" />
              </linearGradient>
              <filter id="qcGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Outer Precision Bezel */}
            <circle cx="180" cy="180" r="168" fill="url(#qcDialBg)" stroke="url(#qcBezel)" strokeWidth="1.5" />
            <circle
              cx="180"
              cy="180"
              r="158"
              fill="none"
              stroke={isAligned ? 'rgba(52, 211, 153, 0.45)' : 'rgba(255, 255, 255, 0.06)'}
              strokeWidth={isAligned ? '2.5' : '1'}
            />

            {/* Dynamic Shortest-Path Qibla Turn Arc */}
            {arcPath && (
              <path
                d={arcPath}
                fill="none"
                stroke="url(#qcArcGrad)"
                strokeWidth="3.2"
                strokeLinecap="round"
                filter="url(#qcGlow)"
              />
            )}

            {/* Fixed Top Lubber Pointer (12 o'clock) */}
            <g className="qc-lubber">
              <line
                x1="180"
                y1="4"
                x2="180"
                y2="34"
                stroke={isAligned ? '#34d399' : '#ffffff'}
                strokeWidth="3"
                strokeLinecap="round"
                filter={isAligned ? 'url(#qcGlow)' : undefined}
              />
              <polygon
                points="180,2 174,11 186,11"
                fill={isAligned ? '#34d399' : '#ffffff'}
              />
            </g>

            {/* Rotating Dial Ring */}
            <g
              style={{
                transform: `rotate(${smoothDialAngle}deg)`,
                transformOrigin: '180px 180px',
                transition: isDraggingRef.current ? 'none' : 'transform 0.14s linear',
              }}
            >
              {/* 180 Precision Tick Marks */}
              {ticks.map((t) => (
                <line
                  key={t.deg}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={
                    t.deg === 0
                      ? '#ef4444'
                      : t.isMajor
                        ? 'rgba(255,255,255,0.92)'
                        : t.isMedium
                          ? 'rgba(255,255,255,0.45)'
                          : 'rgba(255,255,255,0.18)'
                  }
                  strokeWidth={t.isMajor ? 2.1 : t.isMedium ? 1.3 : 0.85}
                  strokeLinecap="round"
                />
              ))}

              {/* Upright Outer Degree Numbers every 30° */}
              {degreeLabels.map((deg) => {
                const rad = ((deg - 90) * Math.PI) / 180;
                const x = 180 + 116 * Math.cos(rad);
                const y = 180 + 116 * Math.sin(rad);
                return (
                  <text
                    key={deg}
                    x={x}
                    y={y}
                    fill={deg === 0 ? '#ef4444' : 'rgba(255,255,255,0.58)'}
                    fontSize="10.5"
                    fontWeight={deg % 90 === 0 ? '700' : '500'}
                    fontFamily="Outfit, sans-serif"
                    textAnchor="middle"
                    dominantBaseline="central"
                    style={{
                      transform: `rotate(${-smoothDialAngle}deg)`,
                      transformOrigin: `${x}px ${y}px`,
                    }}
                  >
                    {deg}
                  </text>
                );
              })}

              {/* Cardinal Markers (N/E/S/W + Arabic) */}
              {cardinals.map((c) => {
                const rad = ((c.deg - 90) * Math.PI) / 180;
                const x = 180 + 91 * Math.cos(rad);
                const y = 180 + 91 * Math.sin(rad);
                return (
                  <g
                    key={c.label}
                    style={{
                      transform: `rotate(${-smoothDialAngle}deg)`,
                      transformOrigin: `${x}px ${y}px`,
                    }}
                  >
                    <text
                      x={x}
                      y={y - 2}
                      fill={c.isNorth ? '#ef4444' : '#f8fafc'}
                      fontSize={c.isNorth ? '18' : '15'}
                      fontWeight="800"
                      fontFamily="Outfit, sans-serif"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {c.label}
                    </text>
                    <text
                      x={x}
                      y={y + 12}
                      fill={c.isNorth ? 'rgba(239,68,68,0.85)' : 'rgba(255,255,255,0.42)'}
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="Cairo, sans-serif"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {c.ar}
                    </text>
                  </g>
                );
              })}

              {/* Subtle North Triangle */}
              <polygon points="180,32 175.5,41 184.5,41" fill="#ef4444" />
            </g>

            {/* Inner Concentric Reticle */}
            <circle cx="180" cy="180" r="64" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <line x1="158" y1="180" x2="202" y2="180" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <line x1="180" y1="158" x2="180" y2="202" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />

            {/* Live Qibla Needle + Kaaba Beacon */}
            {qiblaBearing !== null && (
              <g
                style={{
                  transform: `rotate(${qiblaPointerDeg}deg)`,
                  transformOrigin: '180px 180px',
                  transition: isDraggingRef.current ? 'none' : 'transform 0.14s linear',
                }}
              >
                {/* Needle Shaft */}
                <line
                  x1="180"
                  y1="180"
                  x2="180"
                  y2="52"
                  stroke={isAligned ? '#34d399' : '#d4af37'}
                  strokeWidth={isAligned ? '3.4' : '2.6'}
                  strokeLinecap="round"
                  filter="url(#qcGlow)"
                />
                {/* Upgraded 3D Isometric Kaaba Beacon */}
                <circle
                  cx="180"
                  cy="38"
                  r="20"
                  fill={isAligned ? 'rgba(16, 185, 129, 0.24)' : 'rgba(212, 175, 55, 0.14)'}
                  stroke={isAligned ? '#34d399' : 'rgba(245, 208, 97, 0.85)'}
                  strokeWidth="1.5"
                />
                <circle
                  cx="180"
                  cy="38"
                  r="16.5"
                  fill="#050506"
                  stroke="rgba(255, 255, 255, 0.14)"
                  strokeWidth="0.7"
                />
                <g transform="translate(168, 25)">
                  {/* Isometric roof */}
                  <polygon points="12,3 21.5,7.8 12,12.5 2.5,7.8" fill="#23262c" stroke="#d4af37" strokeWidth="0.65" strokeLinejoin="round" />
                  {/* Left shaded wall */}
                  <polygon points="2.5,7.8 12,12.5 12,22.8 2.5,18" fill="#0d0e11" stroke="#3a3320" strokeWidth="0.6" strokeLinejoin="round" />
                  {/* Right sunlit wall */}
                  <polygon points="12,12.5 21.5,7.8 21.5,18 12,22.8" fill="#17181c" stroke="#3a3320" strokeWidth="0.6" strokeLinejoin="round" />
                  {/* Gold Hizam (Kiswah Belt) Left */}
                  <polygon points="2.5,11.2 12,15.9 12,18 2.5,13.3" fill="#f2cc59" />
                  <line x1="4" y1="12.9" x2="10.5" y2="16.1" stroke="#6b4f0b" strokeWidth="0.55" strokeDasharray="1.1 1.1" />
                  {/* Gold Hizam (Kiswah Belt) Right */}
                  <polygon points="12,15.9 21.5,11.2 21.5,13.3 12,18" fill="#fde073" />
                  <line x1="13.5" y1="16.1" x2="20" y2="12.9" stroke="#6b4f0b" strokeWidth="0.55" strokeDasharray="1.1 1.1" />
                  {/* Recessed Gold Door (Multazam) */}
                  <polygon points="14.7,15.8 17.6,14.4 17.6,19.7 14.7,21.2" fill="#e6b83f" stroke="#7c5b0c" strokeWidth="0.45" />
                  {/* Subtle Gold Edge Highlight */}
                  <line x1="12" y1="12.5" x2="12" y2="22.8" stroke="rgba(255,232,150,0.45)" strokeWidth="0.6" />
                  {/* Marble base hint */}
                  <polyline points="2.5,18.4 12,23.2 21.5,18.4" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.7" />
                </g>
              </g>
            )}

            {/* 2026 Precision Tilt / Bubble Level */}
            <circle
              cx={180 + bubbleX}
              cy={180 + bubbleY}
              r="18"
              fill={isAligned ? 'rgba(52, 211, 153, 0.16)' : 'rgba(255,255,255,0.06)'}
              stroke={isAligned ? 'rgba(52, 211, 153, 0.8)' : isLevel ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)'}
              strokeWidth="1.3"
            />
            <circle
              cx="180"
              cy="180"
              r="4.5"
              fill={isAligned ? '#34d399' : '#d4af37'}
              filter="url(#qcGlow)"
            />
          </svg>
        </div>

        {/* Sensor Enable / Manual Simulation Helper */}
        <div className="qc-controls-row">
          {needsPermission && !sensorActive && (
            <button type="button" className="qc-action-btn primary" onClick={enableSensors}>
              <Compass size={16} />
              <span>تفعيل البوصلة الحقيقية</span>
            </button>
          )}
          {!sensorActive && qiblaBearing !== null && (
            <>
              <button type="button" className="qc-action-btn" onClick={handleSnapToQibla}>
                <Navigation size={15} />
                <span>توجيه للقبلة</span>
              </button>
              <input
                type="range"
                min="0"
                max="359"
                value={Math.round(manualHeading)}
                onChange={(e) => setManualHeading(Number(e.target.value))}
                className="qc-heading-slider"
                aria-label="تدوير البوصلة يدوياً"
              />
            </>
          )}
        </div>
      </section>

      {/* Telemetry Bento Cards with subtle traveling outer light border */}
      <section className="qc-telemetry-grid">
        <div className="qc-stat-card" style={{ '--qc-delay': '0s' }}>
          <div className="qc-stat-inner">
            <span className="qc-stat-label">زاوية القبلة</span>
            <span className="qc-stat-value">{qiblaBearing !== null ? `${Math.round(qiblaBearing)}°` : '—'}</span>
            <span className="qc-stat-sub">{qiblaBearing !== null ? getArabicDirection(qiblaBearing) : 'غير محدد'}</span>
          </div>
        </div>

        <div className="qc-stat-card" style={{ '--qc-delay': '-1.1s' }}>
          <div className="qc-stat-inner">
            <span className="qc-stat-label">المسافة لمكة</span>
            <span className="qc-stat-value">
              {distanceKm !== null ? `${distanceKm.toLocaleString('en-US')}` : '—'}
              {distanceKm !== null && <small> كم</small>}
            </span>
            <span className="qc-stat-sub">الكعبة المشرفة</span>
          </div>
        </div>

        <div className="qc-stat-card" style={{ '--qc-delay': '-2.2s' }}>
          <div className="qc-stat-inner">
            <span className="qc-stat-label">الإحداثيات</span>
            <span className="qc-stat-value mono">
              {coords ? `${coords.lat.toFixed(2)}°, ${coords.lng.toFixed(2)}°` : '—'}
            </span>
            <span className="qc-stat-sub">{accuracy ? `دقة ±${accuracy} م` : 'GPS نشط'}</span>
          </div>
        </div>

        <div className="qc-stat-card" style={{ '--qc-delay': '-3.3s' }}>
          <div className="qc-stat-inner">
            <span className="qc-stat-label">توازن الهاتف</span>
            <span className="qc-stat-value">
              <Smartphone size={16} style={{ verticalAlign: '-2px', marginLeft: '5px', opacity: 0.7 }} />
              {isLevel ? 'أفقي' : 'مائل'}
            </span>
            <span className="qc-stat-sub">{isLevel ? 'أفضل دقة قياس' : 'اجعل الهاتف مستوياً'}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
