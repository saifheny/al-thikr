import React from 'react';
import { X } from 'lucide-react';

export default function SearchEmptyState({ onClear }) {
  return (
    <div className="se-empty-wrap" role="status" aria-live="polite">
      <div className="se-icon-shell" aria-hidden="true">
        <span className="se-ring-outer" />
        <svg viewBox="0 0 64 64" width="54" height="54" fill="none" className="se-svg">
          <circle cx="28" cy="28" r="16" stroke="currentColor" strokeWidth="2.4" opacity="0.92" />
          <circle cx="28" cy="28" r="10.5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.35" />
          <line x1="23" y1="23" x2="33" y2="33" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" opacity="0.65" />
          <line x1="33" y1="23" x2="23" y2="33" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" opacity="0.65" />
          <path d="M40.5 40.5L51.5 51.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>

      <h3 className="se-title">لا يوجد نتائج</h3>

      {onClear && (
        <button type="button" className="se-clear-pill" onClick={onClear}>
          <X size={14} />
          <span>مسح البحث</span>
        </button>
      )}
    </div>
  );
}
