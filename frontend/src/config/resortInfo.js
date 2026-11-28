// Official verified property, room, restaurant, facility, and booking metadata
// Source of Truth: https://theutopiaresort.com/
export const RESORT_INFO = {
  brandName: 'THE UTOPIA RESORT',
  brandTitleCase: 'The Utopia Resort',
  legalEntity: 'A unit of Vijaykul Hospitality India Pvt. Ltd.',
  tagline: 'Stay Beyond Imagination',
  restaurantName: 'Utopia Pure Vegetarian Restaurant',
  restaurantSubtitle: '100% Pure Vegetarian Multi-Cuisine Dining',
  address: {
    line1: 'Bhopal Vidisha Highway',
    city: 'Sanchi',
    district: 'District Raisen',
    state: 'Madhya Pradesh',
    postalCode: '464661',
    country: 'India',
    full: 'Bhopal Vidisha Highway, Sanchi, District Raisen, Madhya Pradesh – 464661',
  },
  contact: {
    phoneDisplay: '+91-8982249102',
    phoneHref: 'tel:+918982249102',
    whatsappHref:
      'https://wa.me/918982249102?text=Hello%20The%20Utopia%20Resort%2C%20I%20would%20like%20to%20inquire%20about%20a%20stay%2C%20dining%2C%20or%20event.',
    email: 'utopiasanchi@gmail.com',
    emailHref: 'mailto:utopiasanchi@gmail.com',
    secondaryEmail: 'vijaykulsanchi@gmail.com',
    secondaryEmailHref: 'mailto:vijaykulsanchi@gmail.com',
    mapsHref:
      'https://www.google.com/maps/search/?api=1&query=The+Utopia+Resort+Bhopal+Vidisha+Highway+Sanchi+Madhya+Pradesh+464661',
  },
  booking: {
    resAvenueSearchUrl: 'https://bookings.resavenue.com/resBooking/search?regCode=VGTT0420',
    resAvenueFormAction: 'https://bookings.resavenue.com/resBooking4/searchRooms',
    resAvenueDirectPayUrl: 'https://crs.resavenue.com/res_mars_new/proceedtoPayment?pid=VGTT0420',
    regCode: 'VGTT0420',
  },
  links: {
    mainWebsite: 'https://theutopiaresort.com/',
    menuPdf: 'https://theutopiaresort.com/the-second-wife-multicuisine-restaurant-sanchi-menu.pdf',
    menuPdfAlt: 'https://theutopiaresort.com/wp-content/uploads/2023/04/Menu.pdf',
    salonBrochurePdf:
      'https://theutopiaresort.com/wp-content/uploads/2026/04/Utopia-Salon-Brochure-Booklet-Final-3-1.pdf',
    privacyPolicy: 'https://theutopiaresort.com/privacy-policy/',
    refundPolicy: 'https://theutopiaresort.com/refund-policy/',
    cancellationPolicy: 'https://theutopiaresort.com/cancellation-policy/',
    termsAndConditions: 'https://theutopiaresort.com/terms-and-conditions/',
    facebook: 'https://www.facebook.com/profile.php?id=100087242258411&mibextid=LQQJ4d',
    twitter: 'https://twitter.com/utopia_resort?s=21&t=RhqxyEU3try5wJNYhykdeg',
    instagram: 'https://instagram.com/theutopiaresort?igshid=YmMyMTA2M2Y=',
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
      badge: 'Signature Stay',
      image: '/assets/rooms/suite-room.jpg',
      alt: 'Suite Room interior at The Utopia Resort Sanchi',
      description:
        'Our spacious signature accommodation designed for guests seeking elevated royal comfort, tasteful interiors, and tranquil views across The Utopia Resort.',
      highlights: ['Spacious Suite Layout', 'Bay Window / Balcony', '24×7 Room Service'],
    },
    {
      id: 'premier-room',
      name: 'Premier Room',
      badge: 'Family Favorite · 300+ sq. ft.',
      image: '/assets/rooms/premier-room.jpg',
      alt: 'Premier Room with twin king-sized beds at The Utopia Resort Sanchi',
      description:
        'Over 300 square feet featuring two king-sized double beds and lush greenery views — ideal for relaxing family vacations in Sanchi.',
      highlights: ['300+ Sq. Ft. Area', 'Two King-Sized Beds', 'Lush Greenery View'],
    },
    {
      id: 'cottage-family-room',
      name: 'Cottage Family Room',
      badge: 'Nature Retreat',
      image: '/assets/rooms/cottage-family-room.jpg',
      alt: 'Cottage Family Room surrounded by greenery at The Utopia Resort',
      description:
        'Nestled amidst lush greenery and serene water bodies, our Cottage Family Rooms offer an inviting sanctuary to unwind and rejuvenate together.',
      highlights: ['Garden & Water Views', 'Family-Friendly Space', 'Tranquil Setting'],
    },
    {
      id: 'deluxe-room',
      name: 'Deluxe Room',
      badge: 'Modern Comfort',
      image: '/assets/rooms/deluxe-room.jpg',
      alt: 'Deluxe Room with Queen-size bed at The Utopia Resort Sanchi',
      description:
        'Thoughtfully crafted for the modern traveler seeking leisurely comfort, furnished with a spacious Queen-size bed and scenic resort views.',
      highlights: ['Spacious Queen Bed', 'Tasteful Interiors', 'Modern Room Amenities'],
    },
    {
      id: 'interconnected-room',
      name: 'Interconnected Room',
      badge: 'Groups & Families',
      image: '/assets/rooms/interconnected-room.jpg',
      alt: 'Interconnected Room with garden balcony at The Utopia Resort Sanchi',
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
      alt: 'Outdoor swimming pool at The Utopia Resort Sanchi',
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
      alt: 'Banquet and celebration venue at The Utopia Resort Sanchi',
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
        'Prepare for celebrations at our on-site Utopia Salon and stroll across serene manicured lawns near historic Sanchi.',
    },
  ],
};
