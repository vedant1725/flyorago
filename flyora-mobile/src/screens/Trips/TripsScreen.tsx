import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FlyoraColors, Shadows, BorderRadius } from '../../constants/theme';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { TripDetailsScreen } from './TripDetailsScreen';
import { CreateTripScreen } from './CreateTripScreen';
import { AllTravelerTripsScreen } from './AllTravelerTripsScreen';
import { AppAlert as Alert } from '../../components/AppAlertModal';
import { KycValidationModal } from '../../components/KycValidationModal';
import { getSafeHeaderPaddingTop, scale, verticalScale, fontScale } from '../../constants/responsive';

let cachedTravelerData: {
  trips: any[];
  totalEarnings: number;
  completedCount: number;
  deliveredCount: number;
} | null = null;

interface TripsScreenProps {
  onOpenChat?: () => void;
  onOpenProfile?: () => void;
  onOpenTripDetails?: (tripId: number | string) => void;
  onNavigateToKyc?: () => void;
}

const ACTIVE_TRIP_STATUSES = new Set(['ACTIVE', 'IN_TRANSIT', 'CONFIRMED', 'REQUEST_CREATED', 'SCHEDULED']);

const getAirportCode = (loc: string, fallback: string): string => {
  if (!loc) return fallback;
  const match = loc.match(/\(([A-Z]{3})\)/);
  if (match) return match[1];
  return loc.trim().substring(0, 3).toUpperCase();
};

const getCityName = (loc: string, fallback: string): string => {
  if (!loc) return fallback;
  return loc.replace(/\s*\([A-Z]{3}\)/, '').split(',')[0].trim() || fallback;
};

const formatDateLabel = (rawDate?: string): string => {
  if (!rawDate) return 'Date TBD';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatWeightLabel = (val: any): string => {
  const num = parseFloat(val);
  if (!Number.isFinite(num) || num <= 0) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
};

const formatInrCompact = (val: number): string => {
  if (!Number.isFinite(val) || val === 0) return '₹0';
  return Number.isInteger(val) ? `₹${val.toLocaleString('en-IN')}` : `₹${val.toFixed(2)}`;
};

export const TripsScreen: React.FC<TripsScreenProps> = ({
  onOpenChat,
  onNavigateToKyc,
}) => {
  const { user, kycStatus } = useAuth();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<any[]>(cachedTravelerData?.trips || []);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Completed'>('All');

  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const isKycApproved = (kycStatus || user?.kycStatus || '').toUpperCase() === 'APPROVED';

  const [totalEarnings, setTotalEarnings] = useState<number>(
    cachedTravelerData?.totalEarnings ?? 0
  );
  const [completedCount, setCompletedCount] = useState<number>(
    cachedTravelerData?.completedCount ?? 0
  );
  const [deliveredCount, setDeliveredCount] = useState<number>(
    cachedTravelerData?.deliveredCount ?? 0
  );

  const [selectedTripId, setSelectedTripId] = useState<number | string | null>(null);
  const [selectedTripItem, setSelectedTripItem] = useState<any | null>(null);
  const [isCreatingTrip, setIsCreatingTrip] = useState(false);
  const [isViewAllOpen, setIsViewAllOpen] = useState(false);

  const handleStartCreateTrip = () => {
    if (!isKycApproved) {
      setIsKycModalOpen(true);
      return;
    }
    setIsCreatingTrip(true);
  };

  const fetchTripsAndStats = useCallback(async () => {
    try {
      const overviewRes = await apiFetch('/api/traveler/dashboard-overview/');
      let tripList: any[] = [];
      let earnings = 0;
      let delivered = 0;
      let completed = 0;

      if (overviewRes.success && overviewRes.data) {
        const rawTrips = Array.isArray(overviewRes.data.trips) ? overviewRes.data.trips : [];
        tripList = rawTrips.filter((t: any) => t.airline !== 'SENDER_REQUEST');
        setTrips(tripList);

        if (typeof overviewRes.data.total_earnings === 'number') {
          earnings = overviewRes.data.total_earnings;
        } else if (overviewRes.data.total_earnings) {
          earnings = parseFloat(overviewRes.data.total_earnings) || 0;
        }
        if (typeof overviewRes.data.completed_trips === 'number') {
          completed = overviewRes.data.completed_trips;
        }
        if (typeof overviewRes.data.delivered_packages === 'number') {
          delivered = overviewRes.data.delivered_packages;
        }
      } else {
        const tripsRes = await apiFetch('/api/trips/?user_only=true&page_size=100');
        if (tripsRes.success && tripsRes.data) {
          const raw = Array.isArray(tripsRes.data.results)
            ? tripsRes.data.results
            : Array.isArray(tripsRes.data)
              ? tripsRes.data
              : [];
          tripList = raw.filter((t: any) => t.airline !== 'SENDER_REQUEST');
          setTrips(tripList);
        }
      }

      setTotalEarnings(earnings);
      setCompletedCount(completed);
      setDeliveredCount(delivered);

      cachedTravelerData = {
        trips: tripList,
        totalEarnings: earnings,
        completedCount: completed,
        deliveredCount: delivered,
      };
    } catch {
      // Offline fallback keeps cached state
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchTripsAndStats();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchTripsAndStats]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTripsAndStats();
    setRefreshing(false);
  };

  const handleDeleteTrip = (tripId: number | string) => {
    Alert.alert(
      'Delete Trip',
      'Are you sure you want to delete this trip route?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiFetch(`/api/trips/${tripId}/`, { method: 'DELETE' });
              if (res.success) {
                setTrips((prev) => prev.filter((t) => t.id !== tripId));
                Alert.alert('Deleted', 'Trip deleted successfully');
              }
            } catch {
              Alert.alert('Error', 'Failed to delete trip');
            }
          },
        },
      ]
    );
  };

  const { activeRoutesCount, totalAvailableKg } = useMemo(() => {
    let activeCount = 0;
    let spareKg = 0;

    trips.forEach((t) => {
      const status = String(t?.status || 'Active').toUpperCase().trim();
      if (ACTIVE_TRIP_STATUSES.has(status)) {
        activeCount += 1;
        spareKg += parseFloat(t?.available_weight ?? t?.capacity_weight) || 0;
      }
    });

    return {
      activeRoutesCount: activeCount,
      totalAvailableKg: spareKg,
    };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return trips.filter((t) => {
      const matchesSearch =
        !q ||
        (t.from_location && t.from_location.toLowerCase().includes(q)) ||
        (t.to_location && t.to_location.toLowerCase().includes(q)) ||
        (t.airline && t.airline.toLowerCase().includes(q)) ||
        (t.available_weight && String(t.available_weight).includes(q));

      const rawStatus = String(t.status || 'Active').toUpperCase().trim();
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Active' && ACTIVE_TRIP_STATUSES.has(rawStatus)) ||
        (statusFilter === 'Completed' &&
          (rawStatus === 'COMPLETED' || rawStatus === 'PAYMENT_RELEASED'));

      return matchesSearch && matchesStatus;
    });
  }, [trips, searchQuery, statusFilter]);

  const displayedTrips = useMemo(() => {
    if (searchQuery.trim().length > 0 || statusFilter !== 'All') {
      return filteredTrips;
    }
    return filteredTrips.slice(0, 5);
  }, [filteredTrips, searchQuery, statusFilter]);

  if (isViewAllOpen) {
    return (
      <AllTravelerTripsScreen
        trips={trips}
        onBack={() => setIsViewAllOpen(false)}
        onSelectTrip={(trip) => {
          setIsViewAllOpen(false);
          setSelectedTripItem(trip);
          setSelectedTripId(trip.id || trip.trip_id || null);
        }}
        onDeleteTrip={handleDeleteTrip}
        onRefresh={fetchTripsAndStats}
        refreshing={refreshing}
        onOpenChat={onOpenChat}
      />
    );
  }

  if (selectedTripId) {
    return (
      <TripDetailsScreen
        tripId={selectedTripId}
        initialTrip={selectedTripItem}
        onBack={() => {
          setSelectedTripId(null);
          setSelectedTripItem(null);
        }}
        onOpenChat={onOpenChat}
      />
    );
  }

  if (isCreatingTrip) {
    return (
      <CreateTripScreen
        onBack={() => setIsCreatingTrip(false)}
        onTripCreated={() => {
          setIsCreatingTrip(false);
          fetchTripsAndStats();
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* Fixed Header */}
      <View style={styles.header}>
        <LinearGradient
          colors={['#033D37', '#065F56', '#089A8D']}
          locations={[0, 0.5, 1]}
          style={[styles.headerGradient, { paddingTop: getSafeHeaderPaddingTop(insets.top) }]}
        >
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={styles.titleBlock}>
              <Text style={styles.headerTitle}>My Trips</Text>
              <Text style={styles.headerSub}>Manage routes & spare baggage</Text>
            </View>

            <TouchableOpacity
              style={styles.headerPostTripBtn}
              onPress={handleStartCreateTrip}
              activeOpacity={0.86}
            >
              <Ionicons name="add" size={17} color="#033D37" />
              <Text style={styles.headerPostTripText}>Post Trip</Text>
            </TouchableOpacity>
          </View>

          {/* Earnings & Spare Capacity Strip (Clean, no "Live Rates") */}
          <View style={styles.earningsBanner}>
            <View style={styles.earningsCol}>
              <Text style={styles.earningsLabel}>Total Earnings</Text>
              <Text style={styles.earningsValue} numberOfLines={1}>
                {formatInrCompact(totalEarnings)}
              </Text>
            </View>

            <View style={styles.earningsDivider} />

            <View style={styles.earningsColRight}>
              <Text style={styles.earningsLabel}>Available Space</Text>
              <Text style={styles.earningsValue} numberOfLines={1}>
                {formatWeightLabel(totalAvailableKg)} kg
              </Text>
            </View>
          </View>

          {/* 3 Clean Header KPI Cards (No dots, no zero-padding) */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <View style={styles.statIconBox}>
                <Ionicons name="airplane" size={16} color="#5EEAD4" />
              </View>
              <Text style={styles.statValue}>{activeRoutesCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Active Routes
              </Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIconBox}>
                <Ionicons name="cube-outline" size={16} color="#FDE68A" />
              </View>
              <Text style={styles.statValue}>{deliveredCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Delivered
              </Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIconBox}>
                <Ionicons name="checkmark-done-circle-outline" size={16} color="#6EE7B7" />
              </View>
              <Text style={styles.statValue}>{completedCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Completed
              </Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Scrollable Trips List */}
      <FlatList
        data={displayedTrips}
        keyExtractor={(item) => `trip-${item.id}`}
        contentContainerStyle={styles.tripsListContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[FlyoraColors.primary]}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.searchSection}>
              <View style={styles.searchBar}>
                <Ionicons name="search" size={17} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search city, airport, or airline..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.segmentedBar}>
                {(['All', 'Active', 'Completed'] as const).map((f) => {
                  const isActive = statusFilter === f;
                  return (
                    <TouchableOpacity
                      key={f}
                      style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                      onPress={() => setStatusFilter(f)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                        {f}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithBar}>
                <View style={styles.tealAccentBar} />
                <Text style={styles.sectionTitle}>
                  Listed Routes ({filteredTrips.length})
                </Text>
              </View>

              {trips.length > 0 && (
                <TouchableOpacity
                  onPress={() => setIsViewAllOpen(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
                >
                  <Text style={styles.viewAllLink}>View All ({trips.length}) &gt;</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyTripsCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="airplane-outline" size={26} color="#089A8D" />
            </View>
            <Text style={styles.emptyTripsTitle}>
              {searchQuery || statusFilter !== 'All' ? 'No matching trips' : 'No trips listed yet'}
            </Text>
            <Text style={styles.emptyTripsSubtitle}>
              {searchQuery || statusFilter !== 'All'
                ? 'Try clearing your search or switching the status filter.'
                : 'List your upcoming flight or route to share spare luggage space and earn.'}
            </Text>
            {!searchQuery && statusFilter === 'All' && (
              <TouchableOpacity
                style={styles.emptyCreateBtn}
                onPress={handleStartCreateTrip}
                activeOpacity={0.85}
              >
                <Ionicons name="add" size={17} color="#FFFFFF" />
                <Text style={styles.emptyCreateBtnText}>Post a Trip</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        ListFooterComponent={
          filteredTrips.length > displayedTrips.length ? (
            <TouchableOpacity
              style={styles.showAllFooterBtn}
              onPress={() => setIsViewAllOpen(true)}
              activeOpacity={0.82}
            >
              <Text style={styles.showAllFooterText}>
                View all {filteredTrips.length} routes
              </Text>
              <Ionicons name="arrow-forward" size={15} color="#089A8D" />
            </TouchableOpacity>
          ) : undefined
        }
        renderItem={({ item: trip }) => {
          const tripId = trip.id;
          const fromLoc = trip.from_location || 'Origin';
          const toLoc = trip.to_location || 'Destination';
          const fromCode = getAirportCode(fromLoc, 'ORG');
          const fromCity = getCityName(fromLoc, fromLoc);
          const toCode = getAirportCode(toLoc, 'DST');
          const toCity = getCityName(toLoc, toLoc);

          const depDate = formatDateLabel(trip.departure_date);
          const space = formatWeightLabel(trip.available_weight ?? trip.capacity_weight ?? 0);
          const rate = trip.price_per_kg ? formatWeightLabel(trip.price_per_kg) : '0';
          const airlineName =
            trip.airline && trip.airline !== 'SENDER_REQUEST' ? String(trip.airline) : '';
          const flightNo = trip.flight_number ? String(trip.flight_number) : '';

          const rawStatus = String(trip.status || 'Active').trim();
          const displayStatus = rawStatus.toUpperCase();
          const isCompleted = displayStatus === 'COMPLETED' || displayStatus === 'PAYMENT_RELEASED';
          const isPending = displayStatus === 'PENDING' || displayStatus === 'REQUEST_CREATED';
          const isCancelled = displayStatus === 'CANCELLED' || displayStatus === 'REJECTED';

          const bookingsCount =
            typeof trip.bookings_count === 'number'
              ? trip.bookings_count
              : Array.isArray(trip.bookings)
                ? trip.bookings.length
                : 0;

          return (
            <TouchableOpacity
              style={styles.tripCard}
              onPress={() => {
                setSelectedTripItem(trip);
                setSelectedTripId(tripId);
              }}
              activeOpacity={0.9}
            >
              {/* Card Top Meta Row */}
              <View style={styles.tripCardHeader}>
                <View style={styles.tripMetaLeft}>
                  <Ionicons name="calendar-outline" size={13} color="#089A8D" />
                  <Text style={styles.dateText}>{depDate}</Text>
                  {(airlineName || flightNo) ? (
                    <Text style={styles.airlineText} numberOfLines={1}>
                      · {[airlineName, flightNo].filter(Boolean).join(' ')}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.tripStatusBadge,
                    isCompleted && styles.tripStatusBadgeCompleted,
                    isPending && styles.tripStatusBadgePending,
                    isCancelled && styles.tripStatusBadgeCancelled,
                  ]}
                >
                  <Text
                    style={[
                      styles.tripStatusText,
                      isCompleted && styles.tripStatusTextCompleted,
                      isPending && styles.tripStatusTextPending,
                      isCancelled && styles.tripStatusTextCancelled,
                    ]}
                  >
                    {rawStatus}
                  </Text>
                </View>
              </View>

              {/* Boarding-Pass Style Route Display */}
              <View style={styles.routeDisplayRow}>
                <View style={styles.routeEndpoint}>
                  <Text style={styles.airportCode}>{fromCode}</Text>
                  <Text style={styles.cityName} numberOfLines={1}>
                    {fromCity}
                  </Text>
                </View>

                <View style={styles.flightTrackCenter}>
                  <View style={styles.trackDot} />
                  <View style={styles.trackLine} />
                  <View style={styles.routePlaneIconBox}>
                    <Ionicons name="airplane" size={14} color="#089A8D" />
                  </View>
                  <View style={styles.trackLine} />
                  <View style={styles.trackDot} />
                </View>

                <View style={[styles.routeEndpoint, { alignItems: 'flex-end' }]}>
                  <Text style={styles.airportCode}>{toCode}</Text>
                  <Text style={[styles.cityName, { textAlign: 'right' }]} numberOfLines={1}>
                    {toCity}
                  </Text>
                </View>
              </View>

              <View style={styles.cardDivider} />

              {/* Footer: Clean Stats + Action Controls */}
              <View style={styles.cardFooterRow}>
                <View style={styles.footerMetrics}>
                  <View style={styles.footerMetricItem}>
                    <Text style={styles.metricLabel}>Available</Text>
                    <Text style={styles.metricValue}>{space} kg</Text>
                  </View>
                  <View style={styles.footerMetricDivider} />
                  <View style={styles.footerMetricItem}>
                    <Text style={styles.metricLabel}>Rate</Text>
                    <Text style={[styles.metricValue, { color: '#089A8D' }]}>₹{rate}/kg</Text>
                  </View>
                </View>

                <View style={styles.footerActions}>
                  <TouchableOpacity
                    style={styles.viewRequestsBtn}
                    onPress={() => {
                      setSelectedTripItem(trip);
                      setSelectedTripId(tripId);
                    }}
                    activeOpacity={0.82}
                  >
                    <Text style={styles.viewRequestsBtnText}>
                      {bookingsCount > 0 ? `Requests (${bookingsCount})` : 'Manage'}
                    </Text>
                    <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteTripBtn}
                    onPress={() => handleDeleteTrip(tripId)}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="trash-outline" size={16} color="#E11D48" />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <KycValidationModal
        isOpen={isKycModalOpen}
        onClose={() => setIsKycModalOpen(false)}
        kycStatus={kycStatus}
        actionTitle="Posting a flight and sharing luggage"
        onNavigateToKyc={() => {
          setIsKycModalOpen(false);
          if (onNavigateToKyc) onNavigateToKyc();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6FBF9',
  },
  tripsListContent: {
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(100),
  },
  header: {
    backgroundColor: '#033D37',
    borderBottomLeftRadius: scale(28),
    borderBottomRightRadius: scale(28),
    overflow: 'hidden',
    ...Shadows.cardHover,
  },
  headerGradient: {
    paddingHorizontal: scale(18),
    paddingBottom: verticalScale(18),
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(14),
    gap: scale(12),
  },
  titleBlock: {
    flex: 1,
  },
  headerTitle: {
    fontSize: fontScale(24),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: fontScale(12),
    fontWeight: '500',
    color: '#A7D9D3',
    marginTop: verticalScale(2),
  },
  headerPostTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    backgroundColor: '#CCF5EF',
    paddingHorizontal: scale(13),
    paddingVertical: verticalScale(8),
    borderRadius: BorderRadius.full,
  },
  headerPostTripText: {
    color: '#033D37',
    fontSize: fontScale(12.5),
    fontWeight: '800',
  },
  earningsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: scale(16),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(11),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    marginBottom: verticalScale(12),
  },
  earningsCol: {
    flex: 1,
  },
  earningsColRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  earningsDivider: {
    width: 1,
    height: verticalScale(28),
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginHorizontal: scale(12),
  },
  earningsLabel: {
    fontSize: fontScale(10.5),
    fontWeight: '600',
    color: '#A7D9D3',
  },
  earningsValue: {
    fontSize: fontScale(19),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginTop: verticalScale(2),
  },
  statsGrid: {
    flexDirection: 'row',
    gap: scale(9),
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: scale(16),
    paddingVertical: verticalScale(10),
    paddingHorizontal: scale(8),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
  },
  statIconBox: {
    width: scale(28),
    height: scale(28),
    borderRadius: scale(14),
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  statValue: {
    fontSize: fontScale(18),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  statLabel: {
    fontSize: fontScale(10.5),
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: verticalScale(2),
  },
  searchSection: {
    paddingHorizontal: scale(16),
    marginTop: verticalScale(14),
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4F2EC',
    borderRadius: scale(14),
    paddingHorizontal: scale(12),
    height: verticalScale(44),
    ...Shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: fontScale(13),
    fontWeight: '600',
    color: '#062738',
    marginLeft: scale(8),
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: '#E6F2EF',
    borderRadius: scale(12),
    padding: scale(3),
    marginTop: verticalScale(10),
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: verticalScale(7),
    borderRadius: scale(9),
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    ...Shadows.sm,
  },
  segmentText: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#062738',
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    marginTop: verticalScale(18),
    marginBottom: verticalScale(10),
  },
  sectionTitleWithBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  tealAccentBar: {
    width: scale(3.5),
    height: verticalScale(17),
    backgroundColor: '#089A8D',
    borderRadius: scale(2),
  },
  sectionTitle: {
    fontSize: fontScale(16),
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -0.3,
  },
  viewAllLink: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#089A8D',
  },
  emptyTripsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(20),
    marginHorizontal: scale(16),
    padding: scale(26),
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: '#D4F2EC',
    ...Shadows.card,
  },
  emptyIconCircle: {
    width: scale(50),
    height: scale(50),
    borderRadius: scale(25),
    backgroundColor: '#E6FAF6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(10),
  },
  emptyTripsTitle: {
    fontSize: fontScale(15),
    fontWeight: '800',
    color: '#062738',
  },
  emptyTripsSubtitle: {
    fontSize: fontScale(12),
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    marginTop: verticalScale(5),
    marginBottom: verticalScale(14),
    lineHeight: fontScale(17),
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    backgroundColor: '#089A8D',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(9),
    borderRadius: scale(12),
  },
  emptyCreateBtnText: {
    fontSize: fontScale(12.5),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  showAllFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(6),
    marginHorizontal: scale(16),
    marginTop: verticalScale(4),
    paddingVertical: verticalScale(12),
    backgroundColor: '#FFFFFF',
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: '#D4F2EC',
  },
  showAllFooterText: {
    fontSize: fontScale(13),
    fontWeight: '800',
    color: '#089A8D',
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(20),
    marginHorizontal: scale(16),
    marginBottom: verticalScale(12),
    padding: scale(16),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    ...Shadows.card,
  },
  tripCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
    gap: scale(8),
  },
  tripMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    flex: 1,
  },
  dateText: {
    fontSize: fontScale(11.5),
    fontWeight: '700',
    color: '#334155',
  },
  airlineText: {
    fontSize: fontScale(11),
    fontWeight: '600',
    color: '#64748B',
    flexShrink: 1,
  },
  tripStatusBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(3),
    borderRadius: BorderRadius.full,
  },
  tripStatusBadgeCompleted: {
    backgroundColor: '#EFF6FF',
  },
  tripStatusBadgePending: {
    backgroundColor: '#FFFBEB',
  },
  tripStatusBadgeCancelled: {
    backgroundColor: '#FFF1F2',
  },
  tripStatusText: {
    fontSize: fontScale(10),
    fontWeight: '800',
    color: '#059669',
    textTransform: 'capitalize',
  },
  tripStatusTextCompleted: {
    color: '#2563EB',
  },
  tripStatusTextPending: {
    color: '#D97706',
  },
  tripStatusTextCancelled: {
    color: '#E11D48',
  },
  routeDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routeEndpoint: {
    minWidth: scale(72),
    maxWidth: scale(110),
  },
  airportCode: {
    fontSize: fontScale(21),
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.5,
  },
  cityName: {
    fontSize: fontScale(11.5),
    fontWeight: '600',
    color: '#64748B',
    marginTop: verticalScale(1),
  },
  flightTrackCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(8),
  },
  trackDot: {
    width: scale(5),
    height: scale(5),
    borderRadius: scale(2.5),
    backgroundColor: '#99F6E4',
  },
  trackLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#D4F2EC',
  },
  routePlaneIconBox: {
    width: scale(28),
    height: scale(28),
    borderRadius: scale(14),
    backgroundColor: '#E6FAF6',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: scale(4),
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#EEF5F3',
    marginVertical: verticalScale(12),
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(10),
  },
  footerMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  footerMetricItem: {
    paddingRight: scale(10),
  },
  footerMetricDivider: {
    width: 1,
    height: verticalScale(24),
    backgroundColor: '#E2E8F0',
    marginRight: scale(10),
  },
  metricLabel: {
    fontSize: fontScale(10),
    fontWeight: '600',
    color: '#64748B',
  },
  metricValue: {
    fontSize: fontScale(13.5),
    fontWeight: '900',
    color: '#062738',
    marginTop: verticalScale(1),
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(7),
  },
  viewRequestsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    backgroundColor: '#065F56',
    paddingHorizontal: scale(12),
    height: verticalScale(34),
    borderRadius: scale(10),
  },
  viewRequestsBtnText: {
    fontSize: fontScale(12),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  deleteTripBtn: {
    width: scale(34),
    height: verticalScale(34),
    borderRadius: scale(10),
    backgroundColor: '#FFF1F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
