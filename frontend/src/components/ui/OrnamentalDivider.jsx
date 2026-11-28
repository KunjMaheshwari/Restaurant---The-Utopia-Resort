import React from 'react';
import './ui.css';

const OrnamentalDivider = ({ wide = false, className = '' }) => (
  <div
    className={`ornamental-divider ${wide ? 'ornamental-divider--wide' : ''} ${className}`}
    aria-hidden="true"
  >
    <span className="ornamental-divider__line" />
    <svg width="26" height="14" viewBox="0 0 26 14" fill="none">
      <path
        d="M13 1L17.5 7L13 13L8.5 7L13 1Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="rgba(214, 183, 122, 0.25)"
      />
      <circle cx="3" cy="7" r="1.5" fill="currentColor" />
      <circle cx="23" cy="7" r="1.5" fill="currentColor" />
    </svg>
    <span className="ornamental-divider__line" />
  </div>
);

export default OrnamentalDivider;
