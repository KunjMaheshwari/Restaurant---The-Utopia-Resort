/**
 * Centralized Prototype / Demo Mode Configuration (Backend)
 *
 * SAFETY DEFAULT: Prototype mode is ENABLED unless PROTOTYPE_MODE is explicitly set to 'false'.
 * Production integrations (live SMTP, live email delivery, official contact details) cannot
 * activate accidentally due to a missing environment variable.
 *
 * R-02 HARDENING: DEMO_CONTACT is NEVER returned as production business contact info when
 * PROTOTYPE_MODE=false. Missing or placeholder production contact values fail safely.
 */
export const isPrototypeMode = () => process.env.PROTOTYPE_MODE !== 'false';

export const DEMO_CONTACT = Object.freeze({
  brandName: 'THE UTOPIA RESORT (Prototype Demo)',
  phoneDisplay: '+91 00000 00000 (Demo)',
  email: 'demo@theutopiaresort.example.com',
  secondaryEmail: 'concierge-demo@theutopiaresort.example.com',
  address: 'Sample Heritage Highway, Demo Sanchi Region, MP – 000000 (Prototype Sample Address)',
});

const DEMO_PLACEHOLDER_PATTERNS = [
  /example\.com/i,
  /00000\s*00000/,
  /sample heritage highway/i,
  /prototype demo/i,
  /prototype sample/i,
];

const cleanEnv = (raw) => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

export const containsDemoPlaceholder = (value) => {
  const str = String(value || '');
  return DEMO_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(str));
};

export const getMissingProductionContactVars = () => {
  const required = [
    ['RESORT_CONTACT_PHONE', cleanEnv(process.env.RESORT_CONTACT_PHONE)],
    ['RESORT_CONTACT_EMAIL', cleanEnv(process.env.RESORT_CONTACT_EMAIL)],
    ['RESORT_ADDRESS', cleanEnv(process.env.RESORT_ADDRESS)],
  ];
  return required
    .filter(([, value]) => !value || containsDemoPlaceholder(value))
    .map(([key]) => key);
};

/**
 * Returns validated official production contact info from environment variables,
 * or null if mandatory production contact variables are missing or contain demo placeholders.
 */
export const getProductionContactConfig = () => {
  const missing = getMissingProductionContactVars();
  if (missing.length > 0) return null;

  const secondaryEmail = cleanEnv(process.env.RESORT_CONCIERGE_EMAIL);
  return {
    brandName: cleanEnv(process.env.RESORT_BRAND_NAME) || 'THE UTOPIA RESORT',
    phoneDisplay: cleanEnv(process.env.RESORT_CONTACT_PHONE),
    email: cleanEnv(process.env.RESORT_CONTACT_EMAIL),
    secondaryEmail:
      secondaryEmail && !containsDemoPlaceholder(secondaryEmail) ? secondaryEmail : null,
    address: cleanEnv(process.env.RESORT_ADDRESS),
  };
};

/**
 * Returns contact details suitable for transactional email footers.
 * Uses DEMO_CONTACT ONLY when prototype mode is active; returns null/clean object in production.
 */
export const getContactForNotifications = () => {
  if (isPrototypeMode()) return DEMO_CONTACT;
  return getProductionContactConfig();
};

export const getPricingConfig = () => {
  const rawDelivery = cleanEnv(process.env.DELIVERY_CHARGE_INR);
  const deliveryNum = rawDelivery === '' ? 50 : Number(rawDelivery);
  const deliveryChargeInr = Number.isFinite(deliveryNum) && deliveryNum >= 0 ? deliveryNum : 50;

  const rawTax = cleanEnv(process.env.TAX_RATE_PERCENT);
  const taxNum = rawTax === '' ? 0 : Number(rawTax);
  const taxRatePercent = Number.isFinite(taxNum) && taxNum >= 0 && taxNum <= 50 ? taxNum : 0;

  return {
    currency: 'INR',
    currencySymbol: '₹',
    deliveryChargeInr,
    taxRatePercent,
    authoritativeSource: 'server',
  };
};

export const getPrototypeConfig = () => {
  const prototypeMode = isPrototypeMode();
  const productionContact = prototypeMode ? null : getProductionContactConfig();
  const missingProductionVars = prototypeMode ? [] : getMissingProductionContactVars();

  return {
    prototypeMode,
    bannerText: prototypeMode ? 'DEMO WEBSITE — Prototype for The Utopia Resort' : null,
    externalRedirectsAllowed: !prototypeMode,
    contact: prototypeMode ? DEMO_CONTACT : productionContact,
    contactConfigured: prototypeMode ? true : Boolean(productionContact),
    ...(missingProductionVars.length > 0 ? { missingProductionConfig: missingProductionVars } : {}),
    pricing: getPricingConfig(),
    booking: prototypeMode
      ? {
          mode: 'prototype_demo',
          liveInventoryProvider: 'Prototype Demo Desk (No External Booking)',
          bookingUrl: '/stay#stay-inquiry',
          note: 'Demo prototype mode: room tariffs are illustrative samples and stay inquiries are demonstrations only. No real room booking is created.',
        }
      : {
          mode: 'external_provider',
          liveInventoryProvider: cleanEnv(process.env.BOOKING_PROVIDER_NAME) || 'External Booking Engine',
          bookingUrl: cleanEnv(process.env.BOOKING_ENGINE_URL) || '/stay#stay-inquiry',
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
      mode: prototypeMode ? 'prototype-preview' : 'brevo',
      allowLiveDelivery: !prototypeMode,
    },
    emailOtp: {
      enabled: true,
      deliveryMode: prototypeMode ? 'prototype-mock' : 'supabase_auth_brevo_smtp',
      allowLiveEmail: !prototypeMode,
    },
  };
};
