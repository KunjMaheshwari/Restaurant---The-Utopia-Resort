import { PROTOTYPE_CONFIG } from './prototypeConfig';

// Centralized property, room, restaurant, facility, and booking metadata.
// In Prototype Mode (default), all contact details, prices, and booking links use
// clearly labelled sample data and internal prototype routes (zero external redirects).
export const RESORT_INFO = {
  isPrototype: PROTOTYPE_CONFIG.isPrototype,
  brandName: 'THE UTOPIA RESORT',
  brandTitleCase: 'The Utopia Resort',
  legalEntity: 'Prototype Presentation for The Utopia Resort Management',
  tagline: 'Stay Beyond Imagination',
  restaurantName: 'Utopia Pure Vegetarian Restaurant',
  restaurantSubtitle: '100% Pure Vegetarian Multi-Cuisine Dining (Sample Menu)',
  address: {
    line1: PROTOTYPE_CONFIG.demoContact.addressLine1,
    city: PROTOTYPE_CONFIG.demoContact.city,
    district: PROTOTYPE_CONFIG.demoContact.district,
    state: PROTOTYPE_CONFIG.demoContact.state,
    postalCode: PROTOTYPE_CONFIG.demoContact.postalCode,
    country: PROTOTYPE_CONFIG.demoContact.country,
    full: PROTOTYPE_CONFIG.demoContact.fullAddress,
  },
  contact: {
    phoneDisplay: PROTOTYPE_CONFIG.demoContact.phoneDisplay,
    phoneHref: '/contact',
    whatsappHref: '/contact',
    email: PROTOTYPE_CONFIG.demoContact.email,
    emailHref: '/contact',
    secondaryEmail: PROTOTYPE_CONFIG.demoContact.secondaryEmail,
    secondaryEmailHref: '/contact',
    mapsHref: '/contact',
  },
  booking: {
    stayInquiryRoute: '/stay#stay-inquiry',
    diningRoute: '/dining',
    contactRoute: '/contact',
    modeLabel: PROTOTYPE_CONFIG.demoBooking.label,
    caption: PROTOTYPE_CONFIG.demoBooking.caption,
  },
  links: {
    menuRoute: '/dining#explore-menu',
    experiencesRoute: '/experiences',
    weddingsRoute: '/weddings',
    contactRoute: '/contact',
    galleryRoute: '/gallery',
  },
  facilities: [
    {
      id: 'airport-transfer',
      title: 'Airport Transfer',
      description: 'Convenient pick-up and drop transportation arranged directly for your stay.',
    },
    {
      id: 'room-service',
      title: '24×7 Room Service',
      description: 'Round-the-clock hospitality delivering fresh vegetarian cuisine and guest care.',
    },
    {
      id: 'parking',
      title: 'Ample Parking',
      description: 'Secure, spacious on-site parking for guests, families, and event visitors.',
    },
    {
      id: 'swimming-pool',
      title: 'Swimming Pool',
      description: 'Refreshing outdoor swimming pool surrounded by serene resort landscaping.',
    },
    {
      id: 'free-wifi',
      title: 'Free Wi-Fi',
      description: 'Complimentary wireless internet access across rooms and common spaces.',
    },
    {
      id: 'breakfast',
      title: 'Breakfast',
      description: 'Wholesome pure vegetarian morning breakfast served with warm hospitality.',
    },
  ],
  roomAmenities: [
    '24×7 Running Hot & Cold Water',
    'Bay Windows / Balconies',
    '32" LCD TV & Telephone',
    'Tea & Coffee Maker',
    'Purified Drinking Water',
    'Complimentary Toiletries',
    'Stand-by Generators',
    'Laundry Services',
  ],
  rooms: [
    {
      id: 'suite-room',
      name: 'Suite Room',
      badge: 'Signature Stay · Sample ₹7,500/night',
      samplePrice: '₹7,500 / night (Sample)',
      image: '/assets/rooms/suite-room.jpg',
      alt: 'Suite Room interior at The Utopia Resort',
      description:
        'Our spacious signature accommodation designed for guests seeking elevated royal comfort, tasteful interiors, and tranquil views across The Utopia Resort.',
      highlights: ['Spacious Suite Layout', 'Bay Window / Balcony', '24×7 Room Service'],
    },
    {
      id: 'premier-room',
      name: 'Premier Room',
      badge: 'Family Favorite · Sample ₹5,800/night',
      samplePrice: '₹5,800 / night (Sample)',
      image: '/assets/rooms/premier-room.jpg',
      alt: 'Premier Room with twin king-sized beds at The Utopia Resort',
      description:
        'Over 300 square feet featuring two king-sized double beds and lush greenery views — ideal for relaxing family vacations.',
      highlights: ['300+ Sq. Ft. Area', 'Two King-Sized Beds', 'Lush Greenery View'],
    },
    {
      id: 'cottage-family-room',
      name: 'Cottage Family Room',
      badge: 'Nature Retreat · Sample ₹6,400/night',
      samplePrice: '₹6,400 / night (Sample)',
      image: '/assets/rooms/cottage-family-room.jpg',
      alt: 'Cottage Family Room surrounded by greenery at The Utopia Resort',
      description:
        'Nestled amidst lush greenery and serene water bodies, our Cottage Family Rooms offer an inviting sanctuary to unwind and rejuvenate together.',
      highlights: ['Garden & Water Views', 'Family-Friendly Space', 'Tranquil Setting'],
    },
    {
      id: 'deluxe-room',
      name: 'Deluxe Room',
      badge: 'Modern Comfort · Sample ₹4,500/night',
      samplePrice: '₹4,500 / night (Sample)',
      image: '/assets/rooms/deluxe-room.jpg',
      alt: 'Deluxe Room with Queen-size bed at The Utopia Resort',
      description:
        'Thoughtfully crafted for the modern traveler seeking leisurely comfort, furnished with a spacious Queen-size bed and scenic resort views.',
      highlights: ['Spacious Queen Bed', 'Tasteful Interiors', 'Modern Room Amenities'],
    },
    {
      id: 'interconnected-room',
      name: 'Interconnected Room',
      badge: 'Groups & Families · Sample ₹8,200/night',
      samplePrice: '₹8,200 / night (Sample)',
      image: '/assets/rooms/interconnected-room.jpg',
      alt: 'Interconnected Room with garden balcony at The Utopia Resort',
      description:
        'Adjoining rooms with private balcony views overlooking manicured gardens — offering both togetherness and privacy for families and groups.',
      highlights: ['Adjoining Rooms', 'Private Balcony', 'Garden Views'],
    },
  ],
  experiences: [
    {
      id: 'swimming-pool',
      eyebrow: 'Leisure',
      title: 'Outdoor Swimming Pool',
      image: '/assets/pool/resort-pool.webp',
      alt: 'Outdoor swimming pool at The Utopia Resort',
      description:
        'Unwind and escape the afternoon sun beside our refreshing outdoor swimming pool set within landscaped resort grounds.',
    },
    {
      id: 'restaurant',
      eyebrow: 'Pure Vegetarian',
      title: 'Utopia Pure Vegetarian Restaurant',
      image: '/assets/restaurant/restaurant-interior.webp',
      alt: 'Dining room inside Utopia Pure Vegetarian Restaurant',
      description:
        'Savor authentic pure vegetarian North Indian, regional, and multi-cuisine dishes freshly prepared in our welcoming dining room or ordered online.',
    },
    {
      id: 'wedding-banquet',
      eyebrow: 'Celebrations',
      title: 'Weddings, Banquets & Conferences',
      image: '/assets/banquet/wedding-banquet.webp',
      alt: 'Banquet and celebration venue at The Utopia Resort',
      description:
        'Customizable Mahal-style halls with separate entrances, manicured gardens, and banquet venues for royal weddings, anniversaries, and corporate meetings.',
    },
    {
      id: 'salon-gardens',
      eyebrow: 'Wellness & Grooming',
      title: 'Utopia Salon & Landscaped Gardens',
      image: '/assets/resort/resort-grounds-2.webp',
      alt: 'Landscaped gardens and heritage facade at The Utopia Resort',
      description:
        'Prepare for celebrations at our on-site Utopia Salon and stroll across serene manicured lawns.',
    },
  ],
};
