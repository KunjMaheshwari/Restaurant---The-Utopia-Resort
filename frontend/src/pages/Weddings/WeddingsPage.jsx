import React from 'react';
import PageHero from '../../components/ui/PageHero';
import WeddingEvents from '../../components/WeddingEvents/WeddingEvents';
import { resortMedia } from '../../assets/assets';

const WeddingsPage = () => (
  <div className="weddings-page">
    <PageHero
      image={resortMedia.weddingCeremony}
      imageAlt="Royal wedding setup at THE UTOPIA RESORT Sanchi"
      eyebrow="Celebrations & Corporate Gatherings"
      title="Weddings, Banquets & Conferences"
      subtitle="Customizable Mahal venues with separate entrances, manicured lawns, and banquet spaces designed for unforgettable milestones in Sanchi."
    />
    <WeddingEvents />
  </div>
);

export default WeddingsPage;
