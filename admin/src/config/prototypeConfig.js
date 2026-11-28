/**
 * Centralized Prototype / Demo Mode Configuration (Admin Console)
 *
 * Prototype mode is ON by default unless VITE_PROTOTYPE_MODE is explicitly set to 'false'.
 */
export const PROTOTYPE_MODE = import.meta.env.VITE_PROTOTYPE_MODE !== 'false';

export const ADMIN_PROTOTYPE_CONFIG = {
  isPrototype: PROTOTYPE_MODE,
  bannerTitle: 'DEMO ADMIN CONSOLE — Prototype Mode for The Utopia Resort',
  bannerSubtext: 'Sample submissions & demonstration data only — no real guest communications or charges.',
  demoAdminPlaceholder: 'admin@theutopiaresort.example.com',
};
