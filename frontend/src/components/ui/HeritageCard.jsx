import React from 'react';
import './ui.css';

const HeritageCard = ({ children, interactive = false, framed = false, className = '', ...rest }) => (
  <div
    className={[
      'heritage-card',
      interactive ? 'heritage-card--interactive' : '',
      framed ? 'heritage-card--framed' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </div>
);

export default HeritageCard;
