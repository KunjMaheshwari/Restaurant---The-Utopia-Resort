import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import './ui.css';

const ImageGallery = ({ images = [] }) => {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeIndex, setActiveIndex] = useState(null);
  const touchStartX = useRef(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(images.map((img) => img.category).filter(Boolean)));
    return ['All', ...unique];
  }, [images]);

  const visibleImages = useMemo(
    () =>
      selectedCategory === 'All'
        ? images
        : images.filter((img) => img.category === selectedCategory),
    [images, selectedCategory]
  );

  const close = () => setActiveIndex(null);
  const showPrev = () =>
    setActiveIndex((idx) =>
      idx === null ? null : (idx - 1 + visibleImages.length) % visibleImages.length
    );
  const showNext = () =>
    setActiveIndex((idx) => (idx === null ? null : (idx + 1) % visibleImages.length));

  useEffect(() => {
    if (activeIndex === null) return undefined;
    const len = visibleImages.length;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowLeft') {
        setActiveIndex((idx) => (idx === null ? null : (idx - 1 + len) % len));
      }
      if (e.key === 'ArrowRight') {
        setActiveIndex((idx) => (idx === null ? null : (idx + 1) % len));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [activeIndex, visibleImages.length]);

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

  const activeImage = activeIndex !== null ? visibleImages[activeIndex] : null;

  return (
    <>
      {categories.length > 2 && (
        <div
          className="gallery-filter-bar"
          role="tablist"
          aria-label="Filter gallery by category"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '0.6rem',
            marginBottom: '1.75rem',
          }}
        >
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`menu-pill ${selectedCategory === cat ? 'menu-pill--active' : ''}`}
              onClick={() => {
                setSelectedCategory(cat);
                setActiveIndex(null);
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className="heritage-gallery-grid">
        {visibleImages.map((item, idx) => (
          <button
            type="button"
            key={`${item.src}-${idx}`}
            className={`heritage-gallery-item ${
              item.orientation === 'landscape' ? 'heritage-gallery-item--landscape' : ''
            }`}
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

      <AnimatePresence>
        {activeImage && (
          <motion.div
            className="lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={activeImage.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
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

            {visibleImages.length > 1 && (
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

            <motion.div
              key={activeImage.src}
              className="lightbox-content"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={activeImage.src}
                alt={activeImage.alt || activeImage.title}
                className="lightbox-img"
              />
              <div className="lightbox-caption">
                <h3>{activeImage.title}</h3>
                {activeImage.description && <p>{activeImage.description}</p>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ImageGallery;
