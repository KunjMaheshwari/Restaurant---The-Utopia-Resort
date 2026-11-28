/**
 * Centralized Prototype / Demo Mode Configuration (Backend)
 *
 * SAFETY DEFAULT: Prototype mode is ENABLED unless PROTOTYPE_MODE is explicitly set to 'false'.
 * Production integrations (live SMTP, live Stripe, external ResAvenue redirects) cannot activate
 * accidentally due to a missing environment variable.
 */
export const isPrototypeMode = () => process.env.PROTOTYPE_MODE !== 'false';

export const DEMO_CONTACT = {
  brandName: 'THE UTOPIA RESORT (Prototype Demo)',
  phoneDisplay: '+91 00000 00000 (Demo)',
  email: 'demo@theutopiaresort.example.com',
  secondaryEmail: 'concierge-demo@theutopiaresort.example.com',
  address: 'Sample Heritage Highway, Demo Sanchi Region, MP – 000000 (Prototype Sample Address)',
};

export const getPrototypeConfig = () => {
  const prototypeMode = isPrototypeMode();
  return {
    prototypeMode,
    bannerText: prototypeMode ? 'DEMO WEBSITE — Prototype for The Utopia Resort' : null,
    externalRedirectsAllowed: !prototypeMode,
    contact: DEMO_CONTACT,
    booking: prototypeMode
      ? {
          mode: 'prototype_demo',
          liveInventoryProvider: 'Prototype Demo Desk (No External Booking)',
          bookingUrl: '/stay#stay-inquiry',
          note: 'Demo prototype mode: room tariffs are illustrative samples and stay inquiries are demonstrations only. No real room booking is created.',
        }
      : {
          mode: 'external_provider',
          liveInventoryProvider: process.env.BOOKING_PROVIDER_NAME || 'External Booking Engine',
          bookingUrl: process.env.BOOKING_ENGINE_URL || '/stay#stay-inquiry',
          note: 'Live availability is managed via the configured external booking provider.',
        },
    payment: {
      mode: prototypeMode ? 'prototype_demo' : 'production',
      supportedMethods: ['COD', 'UPI_QR'],
      allowLiveStripe: false,
      upiQrAssetPath: '/assets/upi/utopia-upi-qr.png',
      realUpiCollectionEnabled: !prototypeMode,
      upiDeepLinkEnabled: false,
    },
    notifications: {
      mode: prototypeMode ? 'prototype-preview' : 'smtp',
      allowLiveSmtp: !prototypeMode,
    },
    emailOtp: {
      enabled: true,
      deliveryMode: prototypeMode ? 'prototype-mock' : 'resend',
      allowLiveResend: !prototypeMode,
    },
  };
};
