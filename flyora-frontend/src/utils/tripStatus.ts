export interface EffectiveTripStatus {
  rawStatus: string;
  label: string;
  isCompleted: boolean;
  isInProgress: boolean;
  isCancelled: boolean;
  totalEarned: number;
  activeBookingsCount: number;
  completedBookingsCount: number;
  badgeClass: string;
  progressPercent: number;
}

const COMPLETED_BOOKING_STATUSES = new Set([
  'DELIVERED',
  'COMPLETED',
  'PAYMENT_RELEASED',
]);

const CANCELLED_BOOKING_STATUSES = new Set(['CANCELLED', 'REJECTED']);

export function getLinkedBookingsForTrip(trip: any, allBookings: any[] = []): any[] {
  if (!trip) return [];
  const direct = Array.isArray(trip.bookings) && trip.bookings.length > 0 ? trip.bookings : [];
  const matched = Array.isArray(allBookings)
    ? allBookings.filter((r: any) => {
        if (!r) return false;
        const rTripId = typeof r.trip === 'object' ? r.trip?.id : r.trip;
        return rTripId !== undefined && rTripId !== null && String(rTripId) === String(trip.id);
      })
    : [];

  if (direct.length === 0) return matched;
  const seen = new Set(direct.map((b: any) => String(b?.id)));
  return [...direct, ...matched.filter((b: any) => !seen.has(String(b?.id)))];
}

export function getTripStatusBadgeClasses(rawStatus: string): string {
  const s = (rawStatus || '').toUpperCase();
  if (s === 'COMPLETED' || s === 'PAYMENT_RELEASED' || s === 'DELIVERED') {
    return 'bg-emerald-500/15 text-emerald-700 border-emerald-300';
  }
  if (s === 'OUT_FOR_DELIVERY' || s === 'ARRIVED') {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  }
  if (s === 'IN_TRANSIT') {
    return 'bg-sky-50 text-sky-700 border-sky-200';
  }
  if (s === 'PARCEL_VERIFIED') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (s === 'PAID') {
    return 'bg-teal-50 text-teal-700 border-teal-200';
  }
  if (s === 'ACCEPTED') {
    return 'bg-cyan-50 text-cyan-700 border-cyan-200';
  }
  if (s === 'REQUEST_RECEIVED' || s === 'REQUEST_SENT' || s === 'PENDING') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (s === 'CANCELLED' || s === 'REJECTED') {
    return 'bg-rose-50 text-rose-600 border-rose-200';
  }
  return 'bg-emerald-50 text-emerald-600 border-emerald-200';
}

export function deriveEffectiveTripStatus(trip: any, linkedBookings: any[] = []): EffectiveTripStatus {
  const baseStatus = String(trip?.status || 'ACTIVE').toUpperCase().trim();
  const nonCancelled = (linkedBookings || []).filter(
    (b: any) => b && !CANCELLED_BOOKING_STATUSES.has(String(b.status || '').toUpperCase())
  );

  const completedBookings = nonCancelled.filter((b: any) =>
    COMPLETED_BOOKING_STATUSES.has(String(b.status || '').toUpperCase())
  );

  const totalEarned = completedBookings.reduce(
    (sum: number, b: any) => sum + (parseFloat(b?.reward || b?.agreed_price || 0) || 0),
    0
  );

  const isAllBookingsCompleted =
    nonCancelled.length > 0 && completedBookings.length === nonCancelled.length;

  if (baseStatus === 'COMPLETED' || baseStatus === 'PAYMENT_RELEASED' || isAllBookingsCompleted) {
    return {
      rawStatus: 'COMPLETED',
      label: 'COMPLETED',
      isCompleted: true,
      isInProgress: false,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('COMPLETED'),
      progressPercent: 100,
    };
  }

  if (baseStatus === 'CANCELLED' || baseStatus === 'ARCHIVED') {
    return {
      rawStatus: baseStatus,
      label: baseStatus,
      isCompleted: false,
      isInProgress: false,
      isCancelled: true,
      totalEarned: 0,
      activeBookingsCount: 0,
      completedBookingsCount: 0,
      badgeClass: getTripStatusBadgeClasses('CANCELLED'),
      progressPercent: 0,
    };
  }

  const statuses = nonCancelled.map((b: any) => ({
    status: String(b.status || '').toUpperCase(),
    payStatus: String(b.payment_status || '').toUpperCase(),
  }));

  if (statuses.some((x) => x.status === 'OUT_FOR_DELIVERY' || x.status === 'ARRIVED')) {
    return {
      rawStatus: 'OUT_FOR_DELIVERY',
      label: 'OUT FOR DELIVERY',
      isCompleted: false,
      isInProgress: true,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('OUT_FOR_DELIVERY'),
      progressPercent: 85,
    };
  }

  if (statuses.some((x) => x.status === 'IN_TRANSIT')) {
    return {
      rawStatus: 'IN_TRANSIT',
      label: 'IN TRANSIT',
      isCompleted: false,
      isInProgress: true,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('IN_TRANSIT'),
      progressPercent: 70,
    };
  }

  if (statuses.some((x) => x.status === 'PARCEL_VERIFIED')) {
    return {
      rawStatus: 'PARCEL_VERIFIED',
      label: 'PARCEL VERIFIED',
      isCompleted: false,
      isInProgress: true,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('PARCEL_VERIFIED'),
      progressPercent: 55,
    };
  }

  if (statuses.some((x) => x.status === 'PAID' || x.payStatus === 'PAID' || x.payStatus === 'ESCROW HOLD')) {
    return {
      rawStatus: 'PAID',
      label: 'PAID (ESCROW)',
      isCompleted: false,
      isInProgress: true,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('PAID'),
      progressPercent: 40,
    };
  }

  if (statuses.some((x) => x.status === 'ACCEPTED')) {
    return {
      rawStatus: 'ACCEPTED',
      label: 'ACCEPTED',
      isCompleted: false,
      isInProgress: true,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('ACCEPTED'),
      progressPercent: 25,
    };
  }

  if (statuses.some((x) => ['REQUEST_SENT', 'REQUEST_CREATED', 'PENDING'].includes(x.status))) {
    return {
      rawStatus: 'REQUEST_RECEIVED',
      label: 'REQUEST RECEIVED',
      isCompleted: false,
      isInProgress: true,
      isCancelled: false,
      totalEarned,
      activeBookingsCount: nonCancelled.length,
      completedBookingsCount: completedBookings.length,
      badgeClass: getTripStatusBadgeClasses('REQUEST_RECEIVED'),
      progressPercent: 15,
    };
  }

  return {
    rawStatus: 'ACTIVE',
    label: 'ACTIVE',
    isCompleted: false,
    isInProgress: false,
    isCancelled: false,
    totalEarned,
    activeBookingsCount: nonCancelled.length,
    completedBookingsCount: completedBookings.length,
    badgeClass: getTripStatusBadgeClasses('ACTIVE'),
    progressPercent: 0,
  };
}
