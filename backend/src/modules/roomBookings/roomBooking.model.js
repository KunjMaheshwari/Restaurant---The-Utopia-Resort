import mongoose from 'mongoose';

export const ROOM_CATEGORIES = [
  'Suite Room',
  'Premier Room',
  'Cottage Family Room',
  'Deluxe Room',
  'Interconnected Room',
];

export const ROOM_BOOKING_STATUSES = [
  'Pending',
  'Confirmed',
  'Rejected',
  'Cancelled',
  'Checked In',
  'Checked Out',
  'Completed',
];

export const ROOM_PAYMENT_STATUSES = [
  'Pending',
  'Submitted',
  'Verified',
  'Rejected',
  'Refunded',
];

export const ROOM_PAYMENT_METHODS = ['PAY_AT_RESORT', 'UPI_QR', 'NONE'];

const roomSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, enum: ROOM_CATEGORIES, unique: true },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    images: { type: [String], default: [] },
    facilities: { type: [String], default: [] },
    sizeSqFt: { type: Number, default: null },
    bedType: { type: String, default: '', trim: true, maxlength: 120 },
    maxAdults: { type: Number, default: 2, min: 1, max: 12 },
    maxChildren: { type: Number, default: 1, min: 0, max: 10 },
    // Clearly labelled sample tariff for Prototype Mode; never represented as verified live pricing
    sampleTariffInr: { type: Number, default: null, min: 0 },
    // Must be explicitly set by resort management before enabling live pricing
    livePricePerNight: { type: Number, default: null, min: 0 },
    // Must be explicitly set by resort management before enabling live inventory blocking
    totalInventory: { type: Number, default: null, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

const roomAvailabilitySchema = new mongoose.Schema(
  {
    roomCategory: { type: String, required: true, enum: ROOM_CATEGORIES, index: true },
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    totalRooms: { type: Number, required: true, min: 0 },
    reservedRooms: { type: Number, default: 0, min: 0 },
    blockedRooms: { type: Number, default: 0, min: 0 },
    isBlocked: { type: Boolean, default: false },
    note: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

roomAvailabilitySchema.index({ roomCategory: 1, date: 1 }, { unique: true, name: 'uniq_room_date_availability' });
roomAvailabilitySchema.index({ date: 1 });

const roomBookingSchema = new mongoose.Schema(
  {
    bookingReference: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    userId: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    roomCategory: { type: String, required: true, enum: ROOM_CATEGORIES, index: true },
    numberOfRooms: { type: Number, required: true, default: 1, min: 1, max: 20 },
    checkIn: { type: String, required: true, trim: true, index: true },
    checkOut: { type: String, required: true, trim: true, index: true },
    nights: { type: Number, required: true, min: 1, max: 90 },
    adults: { type: Number, required: true, default: 2, min: 1, max: 40 },
    children: { type: Number, default: 0, min: 0, max: 40 },
    specialRequests: { type: String, default: '', trim: true, maxlength: 800 },
    pricePerNight: { type: Number, default: null, min: 0 },
    isSamplePricing: { type: Boolean, default: true },
    taxRate: { type: Number, default: 0, min: 0, max: 50 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, enum: ROOM_PAYMENT_METHODS, default: 'PAY_AT_RESORT' },
    paymentStatus: { type: String, enum: ROOM_PAYMENT_STATUSES, default: 'Pending', index: true },
    upiTransactionReference: { type: String, trim: true, uppercase: true, default: null },
    paymentSubmittedAt: { type: Date, default: null },
    paymentVerifiedAt: { type: Date, default: null },
    paymentVerifiedBy: { type: String, default: null },
    paymentVerifiedByEmail: { type: String, default: null },
    paymentRejectionReason: { type: String, default: '', maxlength: 300 },
    bookingStatus: { type: String, enum: ROOM_BOOKING_STATUSES, default: 'Pending', index: true },
    bookingMode: {
      type: String,
      enum: ['booking_request', 'live_inventory'],
      default: 'booking_request',
    },
    inventoryReservedDates: { type: [String], default: [] },
    adminNotes: { type: String, default: '', trim: true, maxlength: 1000 },
    cancellationReason: { type: String, default: '', trim: true, maxlength: 300 },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: String, default: null },
    idempotencyKey: { type: String, default: undefined },
  },
  { timestamps: true }
);

roomBookingSchema.index({ userId: 1, createdAt: -1 });
roomBookingSchema.index({ bookingStatus: 1, checkIn: 1 });
roomBookingSchema.index({ roomCategory: 1, checkIn: 1, checkOut: 1, bookingStatus: 1 });
roomBookingSchema.index({ paymentStatus: 1, createdAt: -1 });
roomBookingSchema.index({ createdAt: -1 });
roomBookingSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
    name: 'uniq_room_booking_idempotency',
  }
);
roomBookingSchema.index(
  { upiTransactionReference: 1 },
  {
    unique: true,
    partialFilterExpression: {
      upiTransactionReference: { $type: 'string' },
      paymentStatus: { $in: ['Submitted', 'Verified'] },
    },
    name: 'uniq_active_room_upi_utr',
  }
);
// Prevent duplicate active pending/confirmed bookings for identical user/room/dates
roomBookingSchema.index(
  { userId: 1, roomCategory: 1, checkIn: 1, checkOut: 1 },
  {
    unique: true,
    partialFilterExpression: {
      bookingStatus: { $in: ['Pending', 'Confirmed', 'Checked In'] },
    },
    name: 'uniq_active_user_room_dates',
  }
);

const roomBookingGuestSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoomBooking',
      required: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    guestType: { type: String, enum: ['adult', 'child'], default: 'adult' },
    age: { type: Number, default: null, min: 0, max: 120 },
    notes: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

const roomBookingStatusHistorySchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoomBooking',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: ['created', 'status_change', 'payment_update', 'note_added', 'cancelled'],
      default: 'status_change',
    },
    previousStatus: { type: String, default: null },
    newStatus: { type: String, default: null },
    previousPaymentStatus: { type: String, default: null },
    newPaymentStatus: { type: String, default: null },
    changedBy: { type: String, default: 'system' },
    changedByEmail: { type: String, default: null },
    changedByRole: { type: String, enum: ['customer', 'admin', 'system'], default: 'system' },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

roomBookingStatusHistorySchema.index({ bookingId: 1, createdAt: -1 });

export const Room = mongoose.models.Room || mongoose.model('Room', roomSchema);
export const RoomAvailability =
  mongoose.models.RoomAvailability || mongoose.model('RoomAvailability', roomAvailabilitySchema);
export const RoomBooking =
  mongoose.models.RoomBooking || mongoose.model('RoomBooking', roomBookingSchema);
export const RoomBookingGuest =
  mongoose.models.RoomBookingGuest || mongoose.model('RoomBookingGuest', roomBookingGuestSchema);
export const RoomBookingStatusHistory =
  mongoose.models.RoomBookingStatusHistory ||
  mongoose.model('RoomBookingStatusHistory', roomBookingStatusHistorySchema);
