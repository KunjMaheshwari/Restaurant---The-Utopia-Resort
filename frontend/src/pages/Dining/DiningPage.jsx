import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import PageHero from '../../components/ui/PageHero';
import ExploreMenu from '../../components/ExploreMenu/ExploreMenu';
import FoodDisplay from '../../components/FoodDisplay/FoodDisplay';
import BookingInquiryForm from '../../components/ui/BookingInquiryForm';
import HeritageButton from '../../components/ui/HeritageButton';
import SectionHeading from '../../components/ui/SectionHeading';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';

const DiningPage = () => {
  const [category, setCategory] = useState('All');

  return (
    <div className="dining-page">
      <PageHero
        image={resortMedia.restaurantInterior}
        imageAlt="Interior of Utopia Pure Vegetarian Restaurant"
        eyebrow="100% Pure Vegetarian · Sanchi"
        title={RESORT_INFO.restaurantName}
        subtitle="Authentic pure vegetarian North Indian, regional, and multi-cuisine dishes freshly crafted for in-room delivery, takeaway, or unhurried restaurant dining."
      >
        <HeritageButton variant="gold" size="md" href="#explore-menu">
          Browse &amp; Order Online
        </HeritageButton>
        <HeritageButton
          variant="outline-light"
          size="md"
          href={RESORT_INFO.links.menuPdf}
          target="_blank"
        >
          Official Menu PDF <ExternalLink size={15} />
        </HeritageButton>
      </PageHero>

      <ExploreMenu category={category} setCategory={setCategory} />
      <FoodDisplay category={category} setCategory={setCategory} />

      <section id="reservations" className="heritage-section">
        <div className="heritage-container">
          <div className="stay-inquiry-panel">
            <SectionHeading
              eyebrow="Reserve a Table"
              title="Dining Table Reservation Inquiry"
              subtitle={`Planning a family meal or celebration at ${RESORT_INFO.restaurantName}? Submit your preferred date and time — our host desk will confirm availability directly.`}
            />
            <BookingInquiryForm />
          </div>
        </div>
      </section>
    </div>
  );
};

export default DiningPage;
