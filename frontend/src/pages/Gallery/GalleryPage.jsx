import React from 'react';
import PageHero from '../../components/ui/PageHero';
import ImageGallery from '../../components/ui/ImageGallery';
import SectionHeading from '../../components/ui/SectionHeading';
import { gallery_images } from '../../assets/assets';

const GalleryPage = () => (
  <div className="gallery-page">
    <PageHero
      image="/assets/gallery/gallery-courtyard.webp"
      imageAlt="Courtyard and heritage architecture at THE UTOPIA RESORT"
      eyebrow="Official Photography"
      title="The Utopia Gallery"
      subtitle="Explore verified photographs of our resort architecture, five room categories, pure vegetarian restaurant, swimming pool, and royal wedding venues."
      compact
    />
    <section className="heritage-section">
      <div className="heritage-container">
        <SectionHeading
          eyebrow="Filter by Space"
          title="Curated Moments Across the Property"
          subtitle="Click any photograph to open fullscreen view. Use arrow keys or swipe on mobile to navigate."
        />
        <ImageGallery images={gallery_images} />
      </div>
    </section>
  </div>
);

export default GalleryPage;
