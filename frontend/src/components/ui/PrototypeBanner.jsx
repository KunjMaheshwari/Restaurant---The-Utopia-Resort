import React from 'react';
import { Info } from 'lucide-react';
import { PROTOTYPE_CONFIG } from '../../config/prototypeConfig';
import './PrototypeBanner.css';

const PrototypeBanner = () => {
  if (!PROTOTYPE_CONFIG.isPrototype) return null;

  return (
    <div className="prototype-banner" role="region" aria-label="Prototype website notice">
      <div className="heritage-container prototype-banner__inner">
        <span className="prototype-banner__badge">
          <Info size={13} aria-hidden="true" />
          <strong>{PROTOTYPE_CONFIG.bannerTitle}</strong>
        </span>
        <span className="prototype-banner__text">{PROTOTYPE_CONFIG.bannerSubtext}</span>
      </div>
    </div>
  );
};

export default PrototypeBanner;
