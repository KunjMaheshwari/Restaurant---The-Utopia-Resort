import React, { useState } from 'react';
import { ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Header from '../../components/Header/Header';
import StayBookingBar from '../../components/BookingBar/StayBookingBar';
import ResortStory from '../../components/ResortStory/ResortStory';
import RoomsShowcase from '../../components/RoomsShowcase/RoomsShowcase';
import ExploreMenu from '../../components/ExploreMenu/ExploreMenu';
import FoodDisplay from '../../components/FoodDisplay/FoodDisplay';
import WeddingEvents from '../../components/WeddingEvents/WeddingEvents';
import ImageGallery from '../../components/ui/ImageGallery';
import BookingInquiryForm from '../../components/ui/BookingInquiryForm';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import SectionHeading from '../../components/ui/SectionHeading';
import { gallery_images } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import './Home.css';

const Home = () => {
  const [category, setCategory] = useState('All');

  return (
    <>
      <Header />
      <StayBookingBar />
      <ResortStory />
      <RoomsShowcase />
      <ExploreMenu setCategory={setCategory} category={category} />
      <FoodDisplay category={category} setCategory={setCategory} />
      <WeddingEvents />

      <section id="gallery" className="heritage-section home-gallery">
        <div className="heritage-container">
          <SectionHeading
            eyebrow="Official Property Gallery"
            title="Inside THE UTOPIA RESORT"
            subtitle="Filter by Resort, Rooms, Restaurant, Pool, or Weddings. Click any photograph for fullscreen view with keyboard and swipe navigation."
          />
          <ImageGallery images={gallery_images} />
        </div>
      </section>

      <section id="reservations" className="heritage-section home-reservations">
        <div className="heritage-container">
          <div className="home-reservations__panel">
            <SectionHeading
              eyebrow="Pure Vegetarian Dining"
              title="Table Reservation Inquiry"
              subtitle={`Reserve a dining table at ${RESORT_INFO.restaurantName}. Inquiries are confirmed directly by our hospitality desk.`}
            />
            <BookingInquiryForm />
          </div>
        </div>
      </section>

      <section id="location" className="heritage-section home-location">
        <div className="heritage-container">
          <SectionHeading
            eyebrow="Visit Us in Sanchi"
            title="Location & Direct Contact"
            subtitle="Located on Bhopal Vidisha Highway in Sanchi, District Raisen, Madhya Pradesh."
          />
          <div className="home-location__grid">
            <HeritageCard framed className="location-card">
              <div className="location-card__block">
                <MapPin size={20} className="location-card__icon" />
                <div>
                  <h3>Official Address</h3>
                  <p>{RESORT_INFO.address.full}</p>
                </div>
              </div>
              <div className="location-card__block">
                <Phone size={20} className="location-card__icon" />
                <div>
                  <h3>Front Desk &amp; Reservations</h3>
                  <p>
                    <a href={RESORT_INFO.contact.phoneHref}>{RESORT_INFO.contact.phoneDisplay}</a>
                  </p>
                </div>
              </div>
              <div className="location-card__block">
                <Mail size={20} className="location-card__icon" />
                <div>
                  <h3>Official Emails</h3>
                  <p>
                    <a href={RESORT_INFO.contact.emailHref}>{RESORT_INFO.contact.email}</a>
                    {' · '}
                    <a href={RESORT_INFO.contact.secondaryEmailHref}>
                      {RESORT_INFO.contact.secondaryEmail}
                    </a>
                  </p>
                </div>
              </div>
              <div className="location-card__actions">
                <HeritageButton variant="primary" size="sm" href={RESORT_INFO.contact.phoneHref}>
                  <Phone size={14} /> Call Resort
                </HeritageButton>
                <HeritageButton
                  variant="secondary"
                  size="sm"
                  href={RESORT_INFO.contact.whatsappHref}
                  target="_blank"
                >
                  <MessageCircle size={14} /> WhatsApp
                </HeritageButton>
                <HeritageButton
                  variant="secondary"
                  size="sm"
                  href={RESORT_INFO.contact.mapsHref}
                  target="_blank"
                >
                  <MapPin size={14} /> Google Maps
                </HeritageButton>
              </div>
            </HeritageCard>

            <HeritageCard className="stay-banner">
              <span className="stay-banner__eyebrow">Official ResAvenue Booking Engine</span>
              <h3>Book Your Stay at THE UTOPIA RESORT</h3>
              <p>
                Check live room availability across Suite, Premier, Cottage Family, Deluxe, and
                Interconnected rooms directly on our verified ResAvenue reservation portal.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <HeritageButton
                  variant="gold"
                  size="md"
                  href={RESORT_INFO.booking.resAvenueSearchUrl}
                  target="_blank"
                >
                  Book Your Stay <ExternalLink size={16} />
                </HeritageButton>
                <HeritageButton
                  variant="outline-light"
                  size="md"
                  href={RESORT_INFO.booking.resAvenueDirectPayUrl}
                  target="_blank"
                >
                  Direct Pay <ExternalLink size={15} />
                </HeritageButton>
              </div>
            </HeritageCard>
          </div>
        </div>
      </section>
    </>
  );
};

export default Home;
