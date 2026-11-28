/**
 * Centralized Prototype / Demo Mode Configuration (Customer Frontend)
 *
 * Prototype mode is ON by default until explicit management approval is granted
 * and VITE_PROTOTYPE_MODE is explicitly set to 'false'.
 */
export const PROTOTYPE_MODE = import.meta.env.VITE_PROTOTYPE_MODE !== 'false';

export const PROTOTYPE_CONFIG = {
  isPrototype: PROTOTYPE_MODE,
  bannerTitle: 'DEMO WEBSITE — Prototype for The Utopia Resort',
  bannerSubtext: 'Illustrative sample information, pricing & demo inquiries only — no real booking or payment is made.',
  externalRedirectsAllowed: !PROTOTYPE_MODE,
  demoContact: {
    phoneDisplay: '+91 00000 00000 (Demo)',
    email: 'demo@theutopiaresort.example.com',
    secondaryEmail: 'concierge-demo@theutopiaresort.example.com',
    addressLine1: 'Sample Heritage Highway',
    city: 'Sanchi Region (Demo)',
    district: 'Demo District',
    state: 'Madhya Pradesh',
    postalCode: '000000',
    country: 'India',
    fullAddress: 'Sample Heritage Highway, Sanchi Region, Madhya Pradesh – 000000 (Prototype Sample Address)',
  },
  demoBooking: {
    label: 'Request Demo Stay',
    caption: 'Prototype demonstration — opens internal sample stay inquiry (no real booking).',
    route: '/stay#stay-inquiry',
  },
  demoPayment: {
    codLabel: 'Demo Cash on Delivery',
    codDescription: 'Simulated order placement for prototype review (no real charge)',
    stripeNotice: 'Online card payments are disabled in Prototype Mode. Please use Demo Cash on Delivery.',
  },
};
