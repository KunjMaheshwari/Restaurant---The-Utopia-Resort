import React, { useState } from 'react';
import { ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Header from '../../components/Header/Header';
import ResortStory from '../../components/ResortStory/ResortStory';
import ExploreMenu from '../../components/ExploreMenu/ExploreMenu';
import FoodDisplay from '../../components/FoodDisplay/FoodDisplay';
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
      <ResortStory />
      <ExploreMenu setCategory={setCategory} category={category} />
      <FoodDisplay category={category} setCategory={setCategory} />

      <section id="gallery" className="heritage-section home-gallery">
        <div className="heritage-container">
          <SectionHeading
            eyebrow="Visual Journey"
            title="Architecture, Ambiance & Cuisine"
            subtitle="Step inside our sandstone courtyards, dining room, and culinary traditions. Select any photograph to view in full screen."
          />
          <ImageGallery images={gallery_images} />
        </div>
      </section>

      <section id="reservations" className="heritage-section home-reservations">
        <div className="heritage-container">
          <div className="home-reservations__panel">
            <SectionHeading
              eyebrow="Dining Inquiry"
              title="Reserve a Table at The Second Wife"
              subtitle="Planning a family dinner, celebration, or group meal near Sanchi? Share your preferred date and party size and our restaurant team will confirm availability."
            />
            <BookingInquiryForm />
          </div>
        </div>
      </section>

      <section id="location" className="heritage-section home-location">
        <div className="heritage-container">
          <SectionHeading
            eyebrow="Visit Us in Sanchi"
            title="Location & Direct Concierge"
            subtitle="Conveniently situated in Gram Nonakhedi, Block Sanchi, with effortless access to the UNESCO World Heritage Sanchi Stupa."
          />
          <div className="home-location__grid">
            <HeritageCard framed className="location-card">
              <div className="location-card__block">
                <MapPin size={20} className="location-card__icon" />
                <div>
                  <h3>Property Address</h3>
                  <p>{RESORT_INFO.address.full}</p>
                </div>
              </div>
              <div className="location-card__block">
                <Phone size={20} className="location-card__icon" />
                <div>
                  <h3>Reservations &amp; Front Desk</h3>
                  <p>
                    <a href={RESORT_INFO.contact.phoneHref}>{RESORT_INFO.contact.phoneDisplay}</a>
                  </p>
                </div>
              </div>
              <div className="location-card__block">
                <Mail size={20} className="location-card__icon" />
                <div>
                  <h3>Email Inquiries</h3>
                  <p>
                    <a href={RESORT_INFO.contact.emailHref}>{RESORT_INFO.contact.email}</a>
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
              <span className="stay-banner__eyebrow">Accommodation Partner</span>
              <h3>Planning an Overnight Stay in Sanchi?</h3>
              <p>
                Explore Deluxe Rooms, Premier Rooms, and Cottage Family Rooms at The Utopia Resort
                with live room availability and verified rates on our official Agoda listing.
              </p>
              <HeritageButton
                variant="gold"
                size="md"
                href={RESORT_INFO.links.agodaBooking}
                target="_blank"
              >
                Check Room Availability on Agoda <ExternalLink size={16} />
              </HeritageButton>
            </HeritageCard>
          </div>
        </div>
      </section>
    </>
  );
};

export default Home;
