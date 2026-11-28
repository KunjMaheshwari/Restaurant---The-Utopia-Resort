import basket_icon from './basket_icon.png'
import logo from './logo.png'
import search_icon from './search_icon.png'
import menu_1 from './menu_1.png'
import menu_2 from './menu_2.png'
import menu_3 from './menu_3.png'
import menu_4 from './menu_4.png'
import menu_5 from './menu_5.png'
import menu_6 from './menu_6.png'
import menu_7 from './menu_7.png'
import menu_8 from './menu_8.png'

import add_icon_white from './add_icon_white.png'
import add_icon_green from './add_icon_green.png'
import remove_icon_red from './remove_icon_red.png'
import cross_icon from './cross_icon.png'
import selector_icon from './selector_icon.png'
import profile_icon from './profile_icon.png'
import bag_icon from './bag_icon.png'
import logout_icon from './logout_icon.png'
import parcel_icon from './parcel_icon.png'
import checked from './checked.png'
import un_checked from './un_checked.png'

// Visually verified official Utopia Resort photography served locally from /public/assets/
export const resortMedia = {
  // Complete Utopia Resort palace building exterior (domes, chhatris, courtyard & colonnade)
  heroResort: '/assets/resort/resort-grounds-2.webp',
  // Iconic Utopia Resort rooftop chhatris & signboard
  resortSignage: '/assets/resort/resort-grounds-3.webp',
  // Complete Utopia Resort building overlooking turquoise swimming pool
  swimmingPool: '/assets/pool/resort-pool.webp',
  // Illuminated heritage palace facade at night
  resortNight: '/assets/gallery/gallery-evening.webp',
  // Restaurant & pure vegetarian dishes
  restaurantInterior: '/assets/restaurant/restaurant-interior.webp',
  restaurantDining1: '/assets/restaurant/restaurant-dining-1.webp',
  restaurantDining2: '/assets/restaurant/restaurant-dining-2.webp',
  food1: '/assets/food/pure-veg-dish-1.webp',
  food2: '/assets/food/pure-veg-dish-2.jpg',
  food3: '/assets/food/pure-veg-dish-3.webp',
  food4: '/assets/food/pure-veg-dish-4.webp',
  // Weddings, Haldi, Poolside celebrations & Banquets
  weddingCeremony: '/assets/wedding/wedding-ceremony.webp',
  weddingDecor: '/assets/wedding/wedding-decor.webp',
  weddingVenue: '/assets/wedding/wedding-venue.webp',
  weddingSwing: '/assets/resort/resort-grounds-1.webp',
  weddingPoolside: '/assets/gallery/gallery-courtyard.webp',
  weddingBanquet: '/assets/banquet/wedding-banquet.webp',
  // Legacy aliases kept for backwards compatibility
  resortGrounds1: '/assets/resort/resort-grounds-2.webp',
  resortGrounds2: '/assets/resort/resort-grounds-3.webp',
  resortGrounds3: '/assets/gallery/gallery-evening.webp',
}

export const assets = {
  logo,
  basket_icon,
  search_icon,
  add_icon_green,
  add_icon_white,
  remove_icon_red,
  cross_icon,
  selector_icon,
  profile_icon,
  logout_icon,
  bag_icon,
  parcel_icon,
  checked,
  un_checked,
}

export const menu_list = [
  { menu_name: 'Pure Veg', menu_image: menu_6 },
  { menu_name: 'Salad', menu_image: menu_1 },
  { menu_name: 'Rolls', menu_image: menu_2 },
  { menu_name: 'Deserts', menu_image: menu_3 },
  { menu_name: 'Sandwich', menu_image: menu_4 },
  { menu_name: 'Cake', menu_image: menu_5 },
  { menu_name: 'Pasta', menu_image: menu_7 },
  { menu_name: 'Noodles', menu_image: menu_8 },
]

export const gallery_images = [
  {
    src: '/assets/resort/resort-grounds-2.webp',
    title: 'The Utopia Resort Palace Architecture',
    category: 'Resort',
    orientation: 'portrait',
    description:
      'Complete architectural view of The Utopia Resort sandstone Mahal facade, domes, and courtyard in Sanchi.',
    alt: 'Complete exterior view of The Utopia Resort heritage building in Sanchi',
  },
  {
    src: '/assets/pool/resort-pool.webp',
    title: 'Resort Building & Swimming Pool',
    category: 'Pool',
    orientation: 'portrait',
    description:
      'Our serene outdoor swimming pool framed against the sandstone heritage facade of The Utopia Resort.',
    alt: 'Outdoor swimming pool with the complete Utopia Resort building in the background',
  },
  {
    src: '/assets/resort/resort-grounds-3.webp',
    title: 'Heritage Chhatris & Utopia Entrance',
    category: 'Resort',
    orientation: 'portrait',
    description:
      'Carved Rajasthani sandstone domes and rooftop chhatris welcoming guests to Sanchi.',
    alt: 'Utopia Resort signage framed by carved sandstone chhatris',
  },
  {
    src: '/assets/gallery/gallery-evening.webp',
    title: 'Illuminated Mahal Colonnade at Night',
    category: 'Resort',
    orientation: 'portrait',
    description:
      'Evening architectural lighting across the scalloped arches and palace facade.',
    alt: 'The Utopia Resort heritage arches illuminated at night',
  },
  {
    src: '/assets/rooms/suite-room.jpg',
    title: 'Suite Room',
    category: 'Rooms',
    orientation: 'landscape',
    description: 'Signature Suite Room offering spacious marble interiors and natural daylight.',
    alt: 'Suite Room interior at The Utopia Resort',
  },
  {
    src: '/assets/rooms/premier-room.jpg',
    title: 'Premier Room',
    category: 'Rooms',
    orientation: 'landscape',
    description: 'Over 300 sq. ft. with refined wood paneling and tranquil comfort for families.',
    alt: 'Premier Room interior at The Utopia Resort',
  },
  {
    src: '/assets/rooms/cottage-family-room.jpg',
    title: 'Cottage Family Room',
    category: 'Rooms',
    orientation: 'landscape',
    description: 'Warm, spacious cottage-style accommodation designed for family getaways.',
    alt: 'Cottage Family Room at The Utopia Resort',
  },
  {
    src: '/assets/rooms/deluxe-room.jpg',
    title: 'Deluxe Room',
    category: 'Rooms',
    orientation: 'landscape',
    description: 'Modern Queen-bed accommodation with tasteful furnishings.',
    alt: 'Deluxe Room at The Utopia Resort',
  },
  {
    src: '/assets/restaurant/restaurant-interior.webp',
    title: 'Utopia Pure Vegetarian Restaurant',
    category: 'Restaurant',
    orientation: 'portrait',
    description: 'Chandelier-lit pure vegetarian dining room with warm hospitality.',
    alt: 'Interior dining room of Utopia Pure Vegetarian Restaurant',
  },
  {
    src: '/assets/food/pure-veg-dish-1.webp',
    title: 'Pure Vegetarian Culinary Craft',
    category: 'Restaurant',
    orientation: 'portrait',
    description: 'Freshly prepared vegetarian specialties served at Utopia.',
    alt: 'Pure vegetarian dishes served at Utopia Restaurant',
  },
  {
    src: '/assets/wedding/wedding-ceremony.webp',
    title: 'Royal Mahal Wedding Stage',
    category: 'Wedding',
    orientation: 'portrait',
    description: 'Grand palace backdrop illuminated for royal destination weddings.',
    alt: 'Royal wedding ceremony setup in front of The Utopia Resort facade',
  },
  {
    src: '/assets/banquet/wedding-banquet.webp',
    title: 'Banquet & Celebration Dining',
    category: 'Wedding',
    orientation: 'portrait',
    description: 'Festive chandelier-lit banquet seating for weddings and gatherings.',
    alt: 'Banquet dining hall setup at The Utopia Resort',
  },
  {
    src: '/assets/gallery/gallery-courtyard.webp',
    title: 'Poolside Haldi & Celebration Decor',
    category: 'Wedding',
    orientation: 'portrait',
    description: 'Vibrant daytime poolside celebration setup for pre-wedding festivities.',
    alt: 'Poolside Haldi celebration decor at The Utopia Resort',
  },
  {
    src: '/assets/resort/resort-grounds-1.webp',
    title: 'Floral Wedding Swing Setup',
    category: 'Wedding',
    orientation: 'portrait',
    description: 'Handcrafted marigold and rose floral swing arranged for wedding ceremonies.',
    alt: 'Traditional floral wedding swing at The Utopia Resort',
  },
]
