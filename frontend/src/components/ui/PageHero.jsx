import React from 'react';
import './PageHero.css';

const PageHero = ({ image, imageAlt, eyebrow, title, subtitle, children, compact = false }) => (
  <section className={`page-hero ${compact ? 'page-hero--compact' : ''}`}>
    <div className="page-hero__media" aria-hidden="true">
      <img src={image} alt={imageAlt || title} className="page-hero__img" />
      <div className="page-hero__scrim" />
    </div>
    <div className="heritage-container page-hero__inner">
      {eyebrow && <span className="page-hero__eyebrow">{eyebrow}</span>}
      <h1 className="page-hero__title">{title}</h1>
      {subtitle && <p className="page-hero__subtitle">{subtitle}</p>}
      {children && <div className="page-hero__actions">{children}</div>}
    </div>
  </section>
);

export default PageHero;
