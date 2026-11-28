import React from 'react';
import OrnamentalDivider from './OrnamentalDivider';
import './ui.css';

const SectionHeading = ({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  light = false,
  showDivider = true,
  as: Tag = 'h2',
  className = '',
}) => (
  <div
    className={`section-heading section-heading--${align} ${light ? 'section-heading--light' : ''} ${className}`}
  >
    {eyebrow && <span className="section-heading__eyebrow">{eyebrow}</span>}
    <Tag className="section-heading__title">{title}</Tag>
    {showDivider && <OrnamentalDivider />}
    {subtitle && <p className="section-heading__subtitle">{subtitle}</p>}
  </div>
);

export default SectionHeading;
