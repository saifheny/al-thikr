import React from 'react';

export function GoldenPinIcon({ pinned, size = 18 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      className={`modern-pin-svg ${pinned ? 'is-pinned' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M8.5 3.5h7a1.5 1.5 0 0 1 1.38 2.08L15.4 9.1a2 2 0 0 0 .45 2.2l1.82 1.83A1.5 1.5 0 0 1 16.6 15.7H7.4a1.5 1.5 0 0 1-1.06-2.57l1.82-1.83a2 2 0 0 0 .45-2.2L7.12 5.58A1.5 1.5 0 0 1 8.5 3.5Z"
        fill={pinned ? 'currentColor' : 'none'}
        fillOpacity={pinned ? 0.92 : 0}
        stroke="currentColor"
        strokeWidth={pinned ? '1.7' : '1.75'}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M12 15.7v4.8"
        stroke="currentColor"
        strokeWidth={pinned ? '2.1' : '1.75'}
        strokeLinecap="round"
      />
    </svg>
  );
}

export default GoldenPinIcon;
