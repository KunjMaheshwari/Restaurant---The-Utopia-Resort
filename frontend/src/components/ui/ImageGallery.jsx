import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import './ui.css';

const ImageGallery = ({ images = [] }) => {
  const [activeIndex, setActiveIndex] = useState(null);
  const touchStartX = useRef(null);

  const close = () => setActiveIndex(null);
  const showPrev = () =>
    setActiveIndex((idx) => (idx === null ? null : (idx - 1 + images.length) % images.length));
  const showNext = () =>
    setActiveIndex((idx) => (idx === null ? null : (idx + 1) % images.length));

  useEffect(() => {
    if (activeIndex === null) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') showPrev();
      if (e.key === 'ArrowRight') showNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [activeIndex, images.length]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 45) {
      if (delta > 0) showPrev();
      else showNext();
    }
    touchStartX.current = null;
  };

  const activeImage = activeIndex !== null ? images[activeIndex] : null;

  return (
    <>
      <div className="heritage-gallery-grid">
        {images.map((item, idx) => (
          <button
            type="button"
            key={item.title || idx}
            className={`heritage-gallery-item ${item.featured ? 'heritage-gallery-item--featured' : ''}`}
            onClick={() => setActiveIndex(idx)}
            aria-label={`View ${item.title}`}
          >
            <img src={item.src} alt={item.alt || item.title} loading="lazy" />
            <div className="heritage-gallery-item__caption">
              <span>{item.category}</span>
              <strong>{item.title}</strong>
            </div>
          </button>
        ))}
      </div>

      {activeImage && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeImage.title}
          onClick={close}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={close}
            aria-label="Close gallery"
          >
            <X size={20} />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav lightbox-nav--prev"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrev();
                }}
                aria-label="Previous image"
              >
                <ChevronLeft size={22} />
              </button>
              <button
                type="button"
                className="lightbox-nav lightbox-nav--next"
                onClick={(e) => {
                  e.stopPropagation();
                  showNext();
                }}
                aria-label="Next image"
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}

          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img
              src={activeImage.src}
              alt={activeImage.alt || activeImage.title}
              className="lightbox-img"
            />
            <div className="lightbox-caption">
              <h3>{activeImage.title}</h3>
              {activeImage.description && <p>{activeImage.description}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ImageGallery;
