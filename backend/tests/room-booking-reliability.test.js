import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPrismaOverride } from '../config/prisma.js';
import {
  isBookingTransitionAllowed,
  validateCreateBookingInput,
} from '../src/modules/roomBookings/roomBooking.validation.js';
import {
  cancelCustomerBooking,
  createRoomBooking,
  getBookingDetails,
  updateAdminBookingStatus,
} from '../src/modules/roomBookings/roomBooking.service.js';

const futureDate = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const BASE_USER = { id: 'cust-1', authUserId: 'cust-1', profileId: 'prof-1', email: 'guest@example.com', role: 'customer' };
const OTHER_USER = { id: 'cust-2', authUserId: 'cust-2', profileId: 'prof-2', email: 'other@example.com', role: 'customer' };
const ADMIN_USER = { id: 'adm-1', authUserId: 'adm-1', email: 'admin@example.com', role: 'admin' };

const ROOM_ROW = {
  id: 'room-uuid-1',
  slug: 'suite-room',
  name: 'Suite Room',
  livePricePerNight: null,
  sampleTariffInr: '7500.00',
  totalInventory: null,
  isActive: true,
};

beforeEach(() => {
  process.env.PROTOTYPE_MODE = 'true';
  vi.clearAllMocks();
});

afterEach(() => {
  setPrismaOverride(null);
});

describe('Phase 15 — Room Booking Validation, Lifecycle & Inventory Safety', () => {
  it('validates dates, occupancy, and room categories', () => {
    expect(
      validateCreateBookingInput({
        customerName: 'Aarav',
        email: 'aarav@example.com',
        phone: '+919876543210',
        roomCategory: 'Suite Room',
        checkIn: '2020-01-01',
        checkOut: '2020-01-03',
        numberOfRooms: 1,
        adults: 2,
      }).valid
    ).toBe(false);

    expect(
      validateCreateBookingInput({
        customerName: 'Aarav',
        email: 'aarav@example.com',
        phone: '+919876543210',
        roomCategory: 'Suite Room',
        checkIn: futureDate(5),
        checkOut: futureDate(3),
        numberOfRooms: 1,
        adults: 2,
      }).valid
    ).toBe(false);

    expect(
      validateCreateBookingInput({
        customerName: 'Aarav',
        email: 'aarav@example.com',
        phone: '+919876543210',
        roomCategory: 'Suite Room',
        checkIn: futureDate(2),
        checkOut: futureDate(4),
        numberOfRooms: 1,
        adults: 0,
      }).valid
    ).toBe(false);

    const valid = validateCreateBookingInput({
      customerName: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '+919876543210',
      roomCategory: 'Suite Room',
      checkIn: futureDate(2),
      checkOut: futureDate(5),
      numberOfRooms: 1,
      adults: 2,
      children: 1,
    });
    expect(valid.valid).toBe(true);
    expect(valid.data.nights).toBe(3);
  });

  it('enforces server-side booking status transitions', () => {
    expect(isBookingTransitionAllowed('Pending', 'Confirmed')).toBe(true);
    expect(isBookingTransitionAllowed('Confirmed', 'Checked In')).toBe(true);
    expect(isBookingTransitionAllowed('Cancelled', 'Confirmed')).toBe(false);
    expect(isBookingTransitionAllowed('Completed', 'Cancelled')).toBe(false);
  });

  it('returns duplicate booking safely when idempotencyKey already exists', async () => {
    const existing = {
      id: 'rb-dup',
      bookingReference: 'UTR-RB-DUP',
      roomCategoryId: ROOM_ROW.id,
      roomCategory: ROOM_ROW,
      checkIn: new Date(`${futureDate(2)}T00:00:00.000Z`),
      checkOut: new Date(`${futureDate(4)}T00:00:00.000Z`),
      bookingStatus: 'Pending',
      paymentStatus: 'Pending',
      totalAmount: '0.00',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setPrismaOverride({
      roomBooking: { findFirst: vi.fn().mockResolvedValue(existing) },
    });

    const res = await createRoomBooking({
      data: {
        customerName: 'Aarav',
        email: 'guest@example.com',
        phone: '+919876543210',
        roomCategory: 'Suite Room',
        checkIn: futureDate(2),
        checkOut: futureDate(4),
        nights: 2,
        numberOfRooms: 1,
        adults: 2,
        children: 0,
        idempotencyKey: 'idem-1',
      },
      user: BASE_USER,
    });
    expect(res.duplicate).toBe(true);
    expect(res.booking.bookingReference).toBe('UTR-RB-DUP');
  });

  it('prevents double-releasing inventory on Cancelled -> Cancelled admin update', async () => {
    const updateMany = vi.fn();
    const update = vi.fn().mockResolvedValue({
      id: 'rb-1',
      bookingReference: 'UTR-RB-1',
      roomCategory: ROOM_ROW,
      checkIn: new Date(`${futureDate(2)}T00:00:00.000Z`),
      checkOut: new Date(`${futureDate(4)}T00:00:00.000Z`),
      bookingStatus: 'Cancelled',
      paymentStatus: 'Pending',
      totalAmount: '0.00',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    setPrismaOverride({
      roomBooking: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'rb-1',
          roomCategoryId: ROOM_ROW.id,
          roomCategory: ROOM_ROW,
          checkIn: new Date(`${futureDate(2)}T00:00:00.000Z`),
          checkOut: new Date(`${futureDate(4)}T00:00:00.000Z`),
          numberOfRooms: 2,
          bookingMode: 'live_inventory',
          bookingStatus: 'Cancelled',
        }),
      },
      $transaction: async (fn) => fn({ roomAvailability: { updateMany }, roomBooking: { update } }),
    });

    await updateAdminBookingStatus({ id: 'rb-1', nextStatus: 'Cancelled', adminNotes: 'Already cancelled', user: ADMIN_USER });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('releases live inventory once when cancelling an active booking and enforces owner isolation', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 2 });
    const bookingObj = {
      id: 'rb-2',
      bookingReference: 'UTR-RB-2',
      authUserId: BASE_USER.authUserId,
      roomCategoryId: ROOM_ROW.id,
      roomCategory: ROOM_ROW,
      email: BASE_USER.email,
      checkIn: new Date(`${futureDate(2)}T00:00:00.000Z`),
      checkOut: new Date(`${futureDate(4)}T00:00:00.000Z`),
      numberOfRooms: 1,
      bookingMode: 'live_inventory',
      bookingStatus: 'Confirmed',
      paymentStatus: 'Pending',
      totalAmount: '0.00',
      guests: [],
      statusHistory: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setPrismaOverride({
      roomBooking: {
        findUnique: vi.fn().mockResolvedValue(bookingObj),
      },
      $transaction: async (fn) =>
        fn({
          roomAvailability: { updateMany },
          roomBooking: { update: vi.fn().mockResolvedValue({ ...bookingObj, bookingStatus: 'Cancelled' }) },
        }),
    });

    await expect(getBookingDetails({ id: 'rb-2', user: OTHER_USER })).rejects.toThrow(/Not authorized/i);
    await expect(cancelCustomerBooking({ id: 'rb-2', user: OTHER_USER })).rejects.toThrow(/Not authorized/i);

    await cancelCustomerBooking({ id: 'rb-2', user: BASE_USER });
    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it('rejects concurrent overbooking when atomic conditional UPDATE affects 0 rows', async () => {
    setPrismaOverride({
      roomCategory: {
        count: vi.fn().mockResolvedValue(5),
        findMany: vi.fn().mockResolvedValue([ROOM_ROW]),
      },
      roomBooking: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      $transaction: async (fn) =>
        fn({
          roomAvailability: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: '00000000-0000-4000-8000-000000000001',
                date: new Date(`${futureDate(2)}T00:00:00.000Z`),
                totalRooms: 2,
                blockedRooms: 0,
                reservedRooms: 1,
                isBlocked: false,
              },
            ]),
          },
          $executeRaw: vi.fn().mockResolvedValue(0), // simulates concurrent winner taking the last room
          roomBooking: { create: vi.fn() },
        }),
    });

    await expect(
      createRoomBooking({
        data: {
          customerName: 'Aarav',
          email: 'guest@example.com',
          phone: '+919876543210',
          roomCategory: 'Suite Room',
          checkIn: futureDate(2),
          checkOut: futureDate(4),
          nights: 2,
          numberOfRooms: 1,
          adults: 2,
          children: 0,
        },
        user: BASE_USER,
      })
    ).rejects.toThrow(/Insufficient room availability/i);
  });
});
