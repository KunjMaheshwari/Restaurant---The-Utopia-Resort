import React from 'react';
import './PageHero.css';

const PageHero = ({
  image,
  imageAlt,
  eyebrow,
  title,
  subtitle,
  children,
  orientation = 'portrait',
}) => (
  <section className="page-hero">
    <div className="page-hero__backdrop" aria-hidden="true" />
    <div className="heritage-container page-hero__grid">
      <div className="page-hero__copy fade-in">
        {eyebrow && <span className="page-hero__eyebrow">{eyebrow}</span>}
        <h1 className="page-hero__title">{title}</h1>
        {subtitle && <p className="page-hero__subtitle">{subtitle}</p>}
        {children && <div className="page-hero__actions">{children}</div>}
      </div>
      {image && (
        <figure className={`page-hero__frame page-hero__frame--${orientation} fade-in`}>
          <img src={image} alt={imageAlt || title} className="page-hero__img" />
        </figure>
      )}
    </div>
  </section>
);

export default PageHero;
