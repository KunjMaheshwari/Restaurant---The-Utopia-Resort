import React from 'react';
import PageHero from '../../components/ui/PageHero';
import ImageGallery from '../../components/ui/ImageGallery';
import SectionHeading from '../../components/ui/SectionHeading';
import { gallery_images } from '../../assets/assets';

const GalleryPage = () => (
  <div className="gallery-page">
    <PageHero
      image="/assets/resort/resort-grounds-3.webp"
      imageAlt="The Utopia Resort signage and carved sandstone chhatris in Sanchi"
      eyebrow="Curated Preview Gallery"
      title="The Utopia Gallery"
      subtitle="Explore curated preview imagery showcasing heritage-inspired architecture, five room categories, pure vegetarian dining, swimming pool, and celebration spaces."
      orientation="portrait"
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
