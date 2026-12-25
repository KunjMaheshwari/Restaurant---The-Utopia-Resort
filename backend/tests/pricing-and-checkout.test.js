import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPrismaOverride } from '../config/prisma.js';
import { getPricingConfig, getPrototypeConfig } from '../config/prototypeConfig.js';
import { buildAuthoritativeOrderItems } from '../services/orderService.js';

const FOOD_A = '11111111-1111-4111-8111-111111111101';
const FOOD_B = '11111111-1111-4111-8111-111111111102';
const FOOD_UNAVAILABLE = '11111111-1111-4111-8111-111111111103';

const ORIGINAL_ENV = { ...process.env };

const mockPrismaFoods = (foods) => {
  setPrismaOverride({
    foodItem: {
      findMany: vi.fn().mockResolvedValue(foods),
    },
  });
};

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  process.env.PROTOTYPE_MODE = 'true';
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.TAX_RATE_PERCENT = '0';
  mockPrismaFoods([
    { id: FOOD_A, name: 'Paneer Tikka Masala', price: '340.00', available: true, category: { name: 'Mains' } },
    { id: FOOD_B, name: 'Tandoori Kulcha', price: '120.00', available: true, category: { name: 'Breads' } },
    { id: FOOD_UNAVAILABLE, name: 'Seasonal Dish', price: '250.00', available: false, category: { name: 'Specials' } },
  ]);
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  setPrismaOverride(null);
  vi.clearAllMocks();
});

describe('Phase 14 — Authoritative Pricing, Tax & Checkout Consistency', () => {
  it('computes authoritative subtotal, delivery charge, and zero tax in prototype mode', async () => {
    const res = await buildAuthoritativeOrderItems([
      { _id: FOOD_A, quantity: 2 },
      { _id: FOOD_B, quantity: 3 },
    ]);
    expect(res.subtotal).toBe(1040);
    expect(res.taxRate).toBe(0);
    expect(res.taxAmount).toBe(0);
    expect(res.deliveryCharge).toBe(50);
    expect(res.totalAmount).toBe(1090);
  });

  it('ignores manipulated client-submitted prices and computes from DB records', async () => {
    const res = await buildAuthoritativeOrderItems([
      { _id: FOOD_A, quantity: 2, price: 1, lineTotal: 2 },
    ]);
    expect(res.subtotal).toBe(680);
    expect(res.totalAmount).toBe(730);
    expect(res.verifiedItems[0].unitPrice).toBe('340.00');
  });

  it('applies configured TAX_RATE_PERCENT accurately and mirrors it in /api/config/mode pricing', async () => {
    process.env.TAX_RATE_PERCENT = '5';
    process.env.DELIVERY_CHARGE_INR = '60';

    const res = await buildAuthoritativeOrderItems([{ _id: FOOD_A, quantity: 1 }]);
    expect(res.subtotal).toBe(340);
    expect(res.taxRate).toBe(5);
    expect(res.taxAmount).toBe(17);
    expect(res.deliveryCharge).toBe(60);
    expect(res.totalAmount).toBe(417);

    const cfg = getPrototypeConfig();
    expect(cfg.pricing).toEqual(getPricingConfig());
    expect(cfg.pricing.deliveryChargeInr).toBe(60);
    expect(cfg.pricing.taxRatePercent).toBe(5);
  });

  it('rejects invalid quantities, empty carts, and unavailable dishes', async () => {
    await expect(buildAuthoritativeOrderItems([])).rejects.toThrow(/Cart is empty/i);
    await expect(buildAuthoritativeOrderItems([{ _id: FOOD_A, quantity: 0 }])).rejects.toThrow(/Invalid item/i);
    await expect(buildAuthoritativeOrderItems([{ _id: FOOD_A, quantity: 51 }])).rejects.toThrow(/Invalid item/i);
    await expect(buildAuthoritativeOrderItems([{ _id: FOOD_UNAVAILABLE, quantity: 1 }])).rejects.toThrow(/currently unavailable/i);
  });
});
