/**
 * Converts Prisma Decimal / numeric values cleanly to plain JS Numbers.
 */
export const toNum = (value, fallback = 0) => {
  if (value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const toIsoDateString = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return '';
};

export const mapFoodItem = (row) => {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    description: row.description,
    price: toNum(row.price),
    image: row.imageUrl,
    imageUrl: row.imageUrl,
    category: row.category?.name || row.categoryName || '',
    categoryId: row.categoryId,
    isVegetarian: row.isVegetarian !== false,
    dietaryTags: row.dietaryTags || ['Pure Veg'],
    available: row.available !== false,
    featured: Boolean(row.featured),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapGalleryItem = (row) => {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    title: row.title,
    category: row.category,
    imageUrl: row.imageUrl,
    description: row.description || '',
    sortOrder: row.sortOrder || 0,
    published: row.published !== false,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapOrder = (row) => {
  if (!row) return null;
  const paymentRow = Array.isArray(row.payments) && row.payments.length > 0 ? row.payments[0] : null;
  const nameParts = String(row.customerName || '').trim().split(/\s+/);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  return {
    _id: row.id,
    id: row.id,
    orderReference: row.orderReference,
    userId: row.authUserId || row.userProfileId || null,
    userProfileId: row.userProfileId || null,
    items: (row.items || []).map((it) => ({
      _id: it.foodItemId || it.id,
      name: it.itemName,
      category: it.category || '',
      price: toNum(it.unitPrice),
      quantity: it.quantity,
      lineTotal: toNum(it.lineTotal),
    })),
    subtotal: toNum(row.subtotal),
    taxRate: toNum(row.taxRate),
    taxAmount: toNum(row.taxAmount),
    discount: toNum(row.discount),
    deliveryCharge: toNum(row.deliveryCharge),
    amount: toNum(row.grandTotal),
    address: {
      firstName,
      lastName,
      email: row.email,
      phone: row.phone,
      street: row.deliveryStreet,
      city: row.deliveryCity,
      state: row.deliveryState,
      zipcode: row.deliveryZipcode,
      country: row.deliveryCountry || 'India',
    },
    specialInstructions: row.specialInstructions || '',
    adminNotes: row.adminNotes || '',
    status: row.orderStatus === 'OutForDelivery' ? 'Out for Delivery' : row.orderStatus,
    statusHistory: Array.isArray(row.statusHistoryJson) ? row.statusHistoryJson : [],
    date: row.createdAt,
    payment: row.paymentStatus === 'Verified',
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    upiTransactionReference: paymentRow?.upiTransactionReference || null,
    paymentSubmittedAt: paymentRow?.submittedAt || null,
    paymentVerifiedAt: paymentRow?.verifiedAt || null,
    paymentRejectionReason: paymentRow?.rejectionReason || '',
    stripeSessionId: paymentRow?.stripeSessionId || null,
    cancelledAt: row.cancelledAt || null,
    cancellationReason: row.cancellationReason || '',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapRoomCategory = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    images: row.images || [],
    image: row.images?.[0] || '',
    facilities: row.facilities || [],
    sizeSqFt: row.sizeSqFt ?? null,
    bedType: row.bedType || '',
    maxAdults: row.maxAdults,
    maxChildren: row.maxChildren,
    sampleTariffInr: row.sampleTariffInr !== null ? toNum(row.sampleTariffInr) : null,
    livePricePerNight: row.livePricePerNight !== null ? toNum(row.livePricePerNight) : null,
    totalInventory: row.totalInventory ?? null,
    pricingMode: row.livePricePerNight !== null ? 'live' : 'sample_only',
    bookingMode: row.totalInventory !== null ? 'live_inventory' : 'booking_request',
  };
};

export const mapRoomBooking = (row) => {
  if (!row) return null;
  const statusMap = { CheckedIn: 'Checked In', CheckedOut: 'Checked Out' };
  return {
    _id: row.id,
    id: row.id,
    bookingReference: row.bookingReference,
    userId: row.authUserId || row.userProfileId || null,
    userProfileId: row.userProfileId || null,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    roomId: row.roomCategoryId,
    roomCategory: row.roomCategory?.name || '',
    numberOfRooms: row.numberOfRooms,
    checkIn: toIsoDateString(row.checkIn),
    checkOut: toIsoDateString(row.checkOut),
    nights: row.nights,
    adults: row.adults,
    children: row.children,
    specialRequests: row.specialRequests || '',
    pricePerNight: row.pricePerNight !== null ? toNum(row.pricePerNight) : null,
    isSamplePricing: Boolean(row.isSamplePricing),
    taxRate: toNum(row.taxRate),
    taxAmount: toNum(row.taxAmount),
    totalAmount: toNum(row.totalAmount),
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    upiTransactionReference: row.upiTransactionReference || null,
    bookingStatus: statusMap[row.bookingStatus] || row.bookingStatus,
    bookingMode: row.bookingMode,
    adminNotes: row.adminNotes || '',
    cancellationReason: row.cancellationReason || '',
    cancelledAt: row.cancelledAt || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapReservation = (row) => {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.authUserId || row.userProfileId || null,
    name: row.name,
    phone: row.phone,
    email: row.email,
    date: toIsoDateString(row.reservationDate),
    time: row.timeSlot,
    guests: row.guests,
    specialRequests: row.specialRequests || '',
    adminNotes: row.adminNotes || '',
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapEventInquiry = (row) => {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.authUserId || row.userProfileId || null,
    name: row.name,
    email: row.email,
    phone: row.phone,
    eventType: row.eventType,
    eventDate: toIsoDateString(row.eventDate),
    guestCount: row.guestCount,
    venuePreference: row.venuePreference || '',
    budgetRange: row.budgetRange || '',
    requirements: row.requirements || '',
    adminNotes: row.adminNotes || '',
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapContact = (row) => {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.authUserId || row.userProfileId || null,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    subject: row.subject,
    message: row.message,
    adminNotes: row.adminNotes || '',
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const mapUserProfile = (row, role = 'customer') => {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    customerId: row.id,
    authUserId: row.authUserId || null,
    name: row.fullName,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone || '',
    address: {
      street: row.street || '',
      city: row.city || '',
      state: row.state || '',
      zipcode: row.zipcode || '',
      country: row.country || 'India',
    },
    role,
    isActive: row.isActive !== false,
    status: row.isActive !== false ? 'active' : 'suspended',
    emailVerified: Boolean(row.emailVerified),
    createdAt: row.createdAt,
    lastLoginAt: row.lastLoginAt || null,
  };
};
