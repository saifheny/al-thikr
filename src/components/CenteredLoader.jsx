import React from 'react';

export default function CenteredLoader({
  message = 'جاري التحميل...',
  subMessage = 'نسأل الله القبول والتيسير'
}) {
  return (
    <div className="centered-loader-backdrop" role="status" aria-live="polite">
      <div className="centered-loader-card">
        <div className="islamic-spinner-container">
          {/* Outer Golden Orbit */}
          <div className="spinner-outer-gold"></div>
          {/* Inner Emerald Orbit */}
          <div className="spinner-inner-emerald"></div>
          {/* Core Official App Icon */}
          <div className="spinner-app-logo">
            <img
              src="./icon-192.png"
              alt="الذكر الحكيم"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = './custom-icon.jpg';
              }}
            />
          </div>
        </div>

        <div className="loader-text-box">
          <h3 className="loader-main-title">{message}</h3>
          {subMessage && <p className="loader-sub-title">{subMessage}</p>}
        </div>

        <div className="loader-shimmer-bar">
          <div className="loader-shimmer-thumb"></div>
        </div>
      </div>
    </div>
  );
}
