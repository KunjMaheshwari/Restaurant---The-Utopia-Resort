import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEMO_CONTACT,
  getContactForNotifications,
  getMissingProductionContactVars,
  getPrototypeConfig,
  isPrototypeMode,
} from '../config/prototypeConfig.js';
import { validateEnv } from '../config/env.js';
import { renderHeritageEmail } from '../services/notificationService.js';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.PROTOTYPE_MODE;
  delete process.env.RESORT_BRAND_NAME;
  delete process.env.RESORT_CONTACT_PHONE;
  delete process.env.RESORT_CONTACT_EMAIL;
  delete process.env.RESORT_CONCIERGE_EMAIL;
  delete process.env.RESORT_ADDRESS;
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('Phase 11 — Prototype Configuration & R-02 Safety Hardening', () => {
  it('defaults to PROTOTYPE_MODE=true safely when unset and preserves DEMO_CONTACT for demos', () => {
    expect(isPrototypeMode()).toBe(true);
    const cfg = getPrototypeConfig();
    expect(cfg.prototypeMode).toBe(true);
    expect(cfg.contactConfigured).toBe(true);
    expect(cfg.contact).toEqual(DEMO_CONTACT);
    expect(cfg.bannerText).toContain('DEMO WEBSITE');
  });

  it('never leaks DEMO_CONTACT when PROTOTYPE_MODE=false and official env vars are missing', () => {
    process.env.PROTOTYPE_MODE = 'false';
    const cfg = getPrototypeConfig();
    expect(cfg.prototypeMode).toBe(false);
    expect(cfg.contactConfigured).toBe(false);
    expect(cfg.contact).toBeNull();
    expect(cfg.missingProductionConfig).toEqual([
      'RESORT_CONTACT_PHONE',
      'RESORT_CONTACT_EMAIL',
      'RESORT_ADDRESS',
    ]);
    expect(JSON.stringify(cfg)).not.toContain('demo@theutopiaresort.example.com');
    expect(JSON.stringify(cfg)).not.toContain('00000 00000');
    expect(JSON.stringify(cfg)).not.toContain('Sample Heritage Highway');
    expect(getContactForNotifications()).toBeNull();

    const emailHtml = renderHeritageEmail({ heading: 'Test', bodyHtml: '<p>Hello</p>' });
    expect(emailHtml).not.toContain('demo@theutopiaresort.example.com');
    expect(emailHtml).not.toContain('00000 00000');
    expect(emailHtml).not.toContain('Sample Heritage Highway');
  });

  it('rejects demo placeholder values in production contact configuration', () => {
    process.env.PROTOTYPE_MODE = 'false';
    process.env.DATABASE_URL = 'postgresql://db:pass@localhost:5432/utopia';
    process.env.SUPABASE_URL = 'https://example-project.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key';
    process.env.RESORT_CONTACT_PHONE = '+91 00000 00000 (Demo)';
    process.env.RESORT_CONTACT_EMAIL = 'demo@theutopiaresort.example.com';
    process.env.RESORT_ADDRESS = 'Sample Heritage Highway, MP';

    expect(getMissingProductionContactVars()).toEqual([
      'RESORT_CONTACT_PHONE',
      'RESORT_CONTACT_EMAIL',
      'RESORT_ADDRESS',
    ]);
    expect(() => validateEnv({ enforceInTest: true })).toThrow(
      /Missing or placeholder production contact environment variables/i
    );
  });

  it('returns official env contact details and passes validateEnv when PROTOTYPE_MODE=false and properly configured', () => {
    process.env.PROTOTYPE_MODE = 'false';
    process.env.DATABASE_URL = 'postgresql://db:pass@localhost:5432/utopia';
    process.env.SUPABASE_URL = 'https://real-project.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key';
    process.env.RESORT_BRAND_NAME = 'THE UTOPIA RESORT';
    process.env.RESORT_CONTACT_PHONE = '+91 755 123 4567';
    process.env.RESORT_CONTACT_EMAIL = 'reservations@theutopiaresort.in';
    process.env.RESORT_ADDRESS = 'Approved Resort Road, Sanchi, Madhya Pradesh';

    expect(() => validateEnv({ enforceInTest: true })).not.toThrow();

    const cfg = getPrototypeConfig();
    expect(cfg.prototypeMode).toBe(false);
    expect(cfg.contactConfigured).toBe(true);
    expect(cfg.contact).toEqual({
      brandName: 'THE UTOPIA RESORT',
      phoneDisplay: '+91 755 123 4567',
      email: 'reservations@theutopiaresort.in',
      secondaryEmail: null,
      address: 'Approved Resort Road, Sanchi, Madhya Pradesh',
    });

    const emailHtml = renderHeritageEmail({ heading: 'Confirmed', bodyHtml: '<p>Welcome</p>' });
    expect(emailHtml).toContain('reservations@theutopiaresort.in');
    expect(emailHtml).not.toContain('demo@theutopiaresort.example.com');
  });
});
