import React from 'react';
import { Pin } from 'lucide-react';

export function GoldenPinIcon({ pinned, size = 18 }) {
  return (
    <Pin
      size={size}
      className={`simple-pin ${pinned ? 'active' : ''}`}
      fill={pinned ? "currentColor" : "none"}
      style={{
        color: pinned ? 'var(--sage)' : 'var(--muted)',
        display: 'inline-block',
        verticalAlign: 'middle',
      }}
    />
  );
}

export default GoldenPinIcon;
