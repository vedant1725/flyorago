import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Platform,
  Dimensions,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { showAppToast } from '../../components/TopToast';
import { SkeletonList } from '../../components/SkeletonShimmer';
import { LinearGradient } from 'expo-linear-gradient';
import { FlyoraColors, Shadows, BorderRadius } from '../../constants/theme';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { TripDetailsScreen } from './TripDetailsScreen';
import { CreateTripScreen } from './CreateTripScreen';
import { AllTravelerTripsScreen } from './AllTravelerTripsScreen';
import { AppAlert as Alert } from '../../components/AppAlertModal';
import { KycValidationModal } from '../../components/KycValidationModal';
import { getSafeHeaderPaddingTop, scale, fontScale } from '../../constants/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Global cache for traveler dashboard so tab switching never shows wrong or flickering values
let cachedTravelerData: {
  trips: any[];
  totalEarnings: number;
  completedCount: number;
  deliveredCount: number;
} | null = null;

interface TripsScreenProps {
  onOpenChat?: (target?: { userId?: number; userName?: string }) => void;
  onOpenProfile?: () => void;
  onOpenTripDetails?: (tripId: number | string) => void;
  onNavigateToKyc?: () => void;
  launchAction?: { mode: 'create' | 'all'; nonce: number } | null;
  onReturnHome?: () => void;
}

export const TripsScreen: React.FC<TripsScreenProps> = ({
  onOpenChat,
  onOpenProfile,
  onOpenTripDetails,
  onNavigateToKyc,
  launchAction,
  onReturnHome,
}) => {
  const { user, kycStatus } = useAuth();
  const { symbol: currencySymbol, convertAmount, formatPrice } = useCurrency();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<any[]>(cachedTravelerData?.trips || []);
  const [loading, setLoading] = useState(!cachedTravelerData?.trips?.length);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Completed'>('All');

  // KYC validation modal
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const isKycApproved = (kycStatus || user?.kycStatus || '').toUpperCase() === 'APPROVED';

  const handleStartCreateTrip = () => {
    if (!isKycApproved) {
      setIsKycModalOpen(true);
      return;
    }
    setIsCreatingTrip(true);
  };

  // Stats from backend / bookings (Uses cached data first to eliminate any flashing)
  const [totalEarnings, setTotalEarnings] = useState<number>(
    cachedTravelerData?.totalEarnings !== undefined ? cachedTravelerData.totalEarnings : 0.0
  );
  const [completedCount, setCompletedCount] = useState<number>(
    cachedTravelerData?.completedCount !== undefined ? cachedTravelerData.completedCount : 0
  );
  const [deliveredCount, setDeliveredCount] = useState<number>(
    cachedTravelerData?.deliveredCount !== undefined ? cachedTravelerData.deliveredCount : 0
  );

  // Pulse animation for header Create button
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const travelerScrollY = useRef(new Animated.Value(0)).current;
  const [showFilters, setShowFilters] = useState(false);
  const [heroHeight, setHeroHeight] = useState(230);
  const compactStart = Math.max(heroHeight - 36, 20);
  const compactEnd = Math.max(heroHeight - 4, 30);
  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [pulseAnim]);

  // Subscreens state inside Trips tab
  const [selectedTripId, setSelectedTripId] = useState<number | string | null>(null);
  const [selectedTripItem, setSelectedTripItem] = useState<any | null>(null);
  const [isCreatingTrip, setIsCreatingTrip] = useState(launchAction?.mode === 'create' && isKycApproved);
  const [isViewAllOpen, setIsViewAllOpen] = useState(launchAction?.mode === 'all');
  const launchedFromHomeRef = useRef<'create' | 'all' | null>(launchAction?.mode === 'all' ? 'all' : null);
  const lastLaunchNonceRef = useRef<number | null>(launchAction?.mode === 'all' ? launchAction.nonce : null);

  useEffect(() => {
    if (!launchAction || launchAction.nonce === lastLaunchNonceRef.current) return;
    lastLaunchNonceRef.current = launchAction.nonce;

    if (launchAction.mode === 'create') {
      if (!isKycApproved) {
        setIsKycModalOpen(true);
        return;
      }
      launchedFromHomeRef.current = 'create';
      setSelectedTripId(null);
      setIsViewAllOpen(false);
      setIsCreatingTrip(true);
    } else if (launchAction.mode === 'all') {
      launchedFromHomeRef.current = 'all';
      setSelectedTripId(null);
      setIsCreatingTrip(false);
      setIsViewAllOpen(true);
    }
  }, [launchAction, isKycApproved]);

  const fetchTripsAndStats = useCallback(async () => {
    try {
      // 1. Fetch dashboard overview matching Web Traveler page
      const overviewRes = await apiFetch('/api/traveler/dashboard-overview/');
      let tripList: any[] = [];
      let earnings = 0.0;
      let delivered = 0;
      let completed = 0;

      if (overviewRes.success && overviewRes.data) {
        const rawTrips = Array.isArray(overviewRes.data.trips) ? overviewRes.data.trips : [];
        tripList = rawTrips.filter((t: any) => t.airline !== 'SENDER_REQUEST');
        setTrips(tripList);

        if (typeof overviewRes.data.total_earnings === 'number') {
          earnings = overviewRes.data.total_earnings;
        }
        if (typeof overviewRes.data.completed_trips === 'number') {
          completed = overviewRes.data.completed_trips;
        }
        if (typeof overviewRes.data.delivered_packages === 'number') {
          delivered = overviewRes.data.delivered_packages;
        }
      } else {
        // Fallback: direct trips endpoint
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

      // Update cache
      cachedTravelerData = {
        trips: tripList,
        totalEarnings: earnings,
        completedCount: completed,
        deliveredCount: delivered,
      };
    } catch (e) {
      console.log('Error fetching traveler trips:', e);
    }
  }, []);

  useEffect(() => {
    fetchTripsAndStats().finally(() => setLoading(false));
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
                showAppToast('success', 'Trip Deleted', 'Trip deleted successfully.');
              }
            } catch {
              Alert.alert('Error', 'Failed to delete trip');
            }
          },
        },
      ]
    );
  };

  // Filtered trips list matching web
  const filteredTrips = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return trips.filter((t) => {
      const matchesSearch =
        !q ||
        (t.from_location && t.from_location.toLowerCase().includes(q)) ||
        (t.to_location && t.to_location.toLowerCase().includes(q)) ||
        (t.available_weight && String(t.available_weight).includes(q));

      const matchesStatus =
        statusFilter === 'All' ||
        (t.status || 'Active').toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [trips, searchQuery, statusFilter]);

  // Top 3 Active Trips for Main Screen (as requested by user)
  const topActiveTrips = useMemo(() => {
    const activeOnly = filteredTrips.filter((t) => {
      const s = (t.status || 'Active').toUpperCase();
      return s === 'ACTIVE' || s === 'IN_TRANSIT';
    });
    // If not enough active trips, fallback to first 3 of filtered trips
    const sourceList = activeOnly.length > 0 ? activeOnly : filteredTrips;
    return sourceList.slice(0, 3);
  }, [filteredTrips]);

  // If viewing all trips in dedicated screen
  if (isViewAllOpen) {
    return (
      <AllTravelerTripsScreen
        trips={trips}
        onBack={() => {
          setIsViewAllOpen(false);
          if (launchedFromHomeRef.current === 'all' && onReturnHome) {
            launchedFromHomeRef.current = null;
            onReturnHome();
          }
        }}
        onSelectTrip={(trip) => {
          launchedFromHomeRef.current = null;
          setIsViewAllOpen(false);
          setSelectedTripItem(trip);
          setSelectedTripId(trip.id || trip.trip_id || null);
        }}
        onDeleteTrip={handleDeleteTrip}
        onRefresh={fetchTripsAndStats}
        refreshing={loading || refreshing}
        onOpenChat={onOpenChat}
      />
    );
  }

  // If viewing details of a specific trip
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

  // If creating a new trip
  if (isCreatingTrip) {
    return (
      <CreateTripScreen
        onBack={() => {
          setIsCreatingTrip(false);
          if (launchedFromHomeRef.current === 'create' && onReturnHome) {
            launchedFromHomeRef.current = null;
            onReturnHome();
          }
        }}
        onTripCreated={() => {
          launchedFromHomeRef.current = null;
          setIsCreatingTrip(false);
          fetchTripsAndStats();
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* Fixed Top Navbar (iOS WhatsApp style: 0% overlap, ultra-sensitive 12->48px transition) */}
      <View
        style={[
          styles.whatsappTopBar,
          { paddingTop: getSafeHeaderPaddingTop(insets.top) },
        ]}
      >
        <View style={styles.whatsappTopInner}>
          {/* At y=0: Clean "Trip & Earn" title (zero extra blank space or double text) */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.whatsappEyebrowWrap,
              {
                opacity: travelerScrollY.interpolate({
                  inputRange: [0, Math.min(40, compactStart)],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.headerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                Trip & Earn
              </Text>
              <Ionicons name="airplane" size={18} color="#2DD4BF" style={{ marginLeft: 6 }} />
            </View>
          </Animated.View>

          {/* Appears ONLY once big hero card has scrolled away (zero duplication, zero gap) */}
          <Animated.View
            style={[
              styles.whatsappCompactCenter,
              {
                opacity: travelerScrollY.interpolate({
                  inputRange: [compactStart, compactEnd],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateY: travelerScrollY.interpolate({
                      inputRange: [compactStart, compactEnd],
                      outputRange: [6, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.compactBadgeIcon}>
              <Ionicons name="airplane" size={scale(17)} color="#2DD4BF" />
            </View>

            <View style={{ flex: 1, minWidth: 0, marginLeft: scale(10) }}>
              <Text style={[styles.compactTitleText, { fontSize: fontScale(15) }]} numberOfLines={1}>
                Trip & Earn
              </Text>
              <Text style={[styles.compactSubText, { fontSize: fontScale(11) }]} numberOfLines={1}>
                {formatPrice(totalEarnings, 'INR', 0)} Earned • {trips.length} Routes • {deliveredCount} Delivered
              </Text>
            </View>
          </Animated.View>

          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              style={styles.headerPostTripBtn}
              onPress={handleStartCreateTrip}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#2DD4BF', '#089A8D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.headerPostTripGradient}
              >
                <Ionicons name="add-circle" size={scale(16)} color="#FFFFFF" />
                <Text style={styles.headerPostTripText}>Post Trip</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>

      {/* Clipped Scroll Area Below Top Navbar (0% overlap, 0% white gap) */}
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.FlatList
          data={loading || refreshing ? [] : topActiveTrips}
          keyExtractor={(item) => `trip-${item.id}`}
          contentContainerStyle={[
            styles.tripsListContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 92 },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          snapToOffsets={[0, heroHeight]}
          snapToEnd={false}
          decelerationRate="fast"
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: travelerScrollY } } }],
            { useNativeDriver: true }
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[FlyoraColors.primary]}
            />
          }
          ListHeaderComponent={
            <View>
              {/* Seamless #033D37 Overscroll Shield (Prevents any white line flash on bounce) */}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: -260,
                  left: 0,
                  right: 0,
                  height: 264,
                  backgroundColor: '#033D37',
                }}
              />
              {/* Seamless Emerald Hero Card */}
              <View
                style={styles.header}
                onLayout={(e) => {
                  const h = Math.round(e.nativeEvent.layout.height);
                  if (h > 40 && Math.abs(h - heroHeight) > 2) setHeroHeight(h);
                }}
              >
                <LinearGradient
                  colors={['#033D37', '#065F56', '#089A8D']}
                  locations={[0, 0.45, 1]}
                  style={[styles.headerGradient, { paddingTop: scale(8) }]}
                >
                {/* Dark Emerald Glass Earnings Card with Transparent 3D Airplane */}
                <View style={styles.earningsBanner}>
                  <View style={styles.earningsLeft}>
                    <View style={styles.earningsLabelRow}>
                      <View style={styles.earningsLiveDot} />
                      <Text style={styles.earningsLabel}>Total Traveler Earnings</Text>
                    </View>
                    <View style={styles.earningsAmountRow}>
                      <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                      <Text style={styles.earningsMain}>{Math.floor(convertAmount(totalEarnings)).toLocaleString()}</Text>
                      <Text style={styles.earningsDecimal}>.{(convertAmount(totalEarnings) % 1).toFixed(2).substring(2)}</Text>
                    </View>
                  </View>

                  <View style={styles.hero3dWrap}>
                    <ExpoImage
                      source={require('../../../assets/images/flight-3d-transparent.png')}
                      style={styles.hero3dImage}
                      contentFit="contain"
                    />
                  </View>
                </View>

                {/* 3 Sleek Dark Glass Stat Cards */}
                <View style={styles.statsGrid}>
                  <View style={[styles.statCard, { minWidth: 0 }]}>
                    <View style={styles.statTopRow}>
                      <Ionicons name="navigate" size={14} color="#5EEAD4" />
                      <Text style={styles.statValue} numberOfLines={1}>{String(trips.length).padStart(2, '0')}</Text>
                    </View>
                    <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Active Routes</Text>
                  </View>

                  <View style={[styles.statCard, { minWidth: 0 }]}>
                    <View style={styles.statTopRow}>
                      <Ionicons name="checkmark-done" size={14} color="#5EEAD4" />
                      <Text style={styles.statValue} numberOfLines={1}>{String(deliveredCount).padStart(2, '0')}</Text>
                    </View>
                    <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Delivered</Text>
                  </View>

                  <View style={[styles.statCard, { minWidth: 0 }]}>
                    <View style={styles.statTopRow}>
                      <Ionicons name="ribbon" size={14} color="#5EEAD4" />
                      <Text style={styles.statValue} numberOfLines={1}>{String(completedCount).padStart(2, '0')}</Text>
                    </View>
                    <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Completed</Text>
                  </View>
                </View>
              </LinearGradient>
            </View>

            {/* Search & Filter Icon Row */}
            <View style={styles.searchSection}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.searchBar, { flex: 1, marginBottom: 0 }]}>
                  <Ionicons name="search" size={18} color="#94A3B8" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search by city, airport (AMD, Surat, Idar)..."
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

                <TouchableOpacity
                  onPress={() => setShowFilters((p) => !p)}
                  activeOpacity={0.8}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    backgroundColor: showFilters || statusFilter !== 'All' ? '#089A8D' : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: showFilters || statusFilter !== 'All' ? '#089A8D' : '#E2E8F0',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Ionicons
                    name="options-outline"
                    size={20}
                    color={showFilters || statusFilter !== 'All' ? '#FFFFFF' : '#0F172A'}
                  />
                  {statusFilter !== 'All' && !showFilters && (
                    <View
                      style={{
                        position: 'absolute',
                        top: 7,
                        right: 7,
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        backgroundColor: '#FDE047',
                      }}
                    />
                  )}
                </TouchableOpacity>
              </View>

              {/* Filter Pills (Hidden until Filter icon is tapped) */}
              {showFilters && (
                <View style={[styles.filterPillsRow, { marginTop: 10 }]}>
                  {(['All', 'Active', 'Completed'] as const).map((f) => (
                    <TouchableOpacity
                      key={f}
                      style={[styles.filterPill, statusFilter === f && styles.filterPillActive]}
                      onPress={() => setStatusFilter(f)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          statusFilter === f && styles.filterPillTextActive,
                        ]}
                      >
                        {f}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* Section Heading: My Listed Routes with View All button on the right */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithBar}>
                <View style={styles.tealAccentBar} />
                <Text style={styles.sectionTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                  My Listed Routes ({topActiveTrips.length}{trips.length > 3 ? ` of ${trips.length}` : ''})
                </Text>
              </View>

              {/* View All Button on Right Side */}
              <TouchableOpacity
                style={styles.viewAllBtn}
                onPress={() => setIsViewAllOpen(true)}
                activeOpacity={0.75}
              >
                <Text style={styles.viewAllBtnText}>View All</Text>
                <Ionicons name="chevron-forward" size={14} color="#089A8D" />
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          (loading || refreshing) ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
              <SkeletonList count={3} />
            </View>
          ) : (
          <View style={styles.emptyTripsCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="airplane-outline" size={28} color="#94A3B8" />
            </View>
            <Text style={styles.emptyTripsTitle}>No trips listed</Text>
            <Text style={styles.emptyTripsSubtitle}>
              Monetize your unused luggage space by listing your upcoming flight, train, or road route.
            </Text>
            <TouchableOpacity
              style={styles.emptyCreateBtn}
              onPress={handleStartCreateTrip}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={17} color="#FFFFFF" />
              <Text style={styles.emptyCreateBtnText}>Post a Trip</Text>
            </TouchableOpacity>
          </View>
        )}
        renderItem={({ item: trip }) => {
          const tripId = trip.id;
          const fromLoc = trip.from_location || 'Ahmedabad (AMD)';
          const toLoc = trip.to_location || 'Surat (STV)';
          const depDate = trip.departure_date || '2026-11-18';
          const space = trip.available_weight || trip.capacity_weight || '15.00';
          const rate = trip.price_per_kg || '10.00';
          const rawStatus = (trip.status || 'Active').trim();
          const displayStatus = rawStatus.toUpperCase();
          const tripBookings = Array.isArray(trip.bookings) ? trip.bookings : [];
          const hasDeliveredBooking = tripBookings.some((b: any) =>
            ['DELIVERED', 'PAYMENT_RELEASED', 'COMPLETED'].includes((b?.status || '').toUpperCase())
          );
          const allBookingsDone =
            tripBookings.length > 0 &&
            tripBookings.every((b: any) =>
              ['DELIVERED', 'PAYMENT_RELEASED', 'COMPLETED', 'CANCELLED', 'REJECTED'].includes((b?.status || '').toUpperCase())
            );

          // Dynamic status colors based on actual backend status or completed bookings
          const isCompleted =
            displayStatus === 'COMPLETED' ||
            displayStatus === 'PAYMENT_RELEASED' ||
            displayStatus === 'DELIVERED' ||
            (hasDeliveredBooking && allBookingsDone);
          const isPending = displayStatus === 'PENDING' || displayStatus === 'REQUEST_CREATED';
          const isCancelled = displayStatus === 'CANCELLED' || displayStatus === 'REJECTED';

          const bookingsCount = typeof trip.bookings_count === 'number'
            ? trip.bookings_count
            : Array.isArray(trip.bookings)
              ? trip.bookings.length
              : 0;

          return (
            <TouchableOpacity
              style={styles.tripCard}
              onPress={() => setSelectedTripId(tripId)}
              activeOpacity={0.88}
            >
              {/* Trip Card Top Row: TRIP # + Green Vertical Line + Plain Green Status | Top-Right Delete */}
              <View style={styles.tripCardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                  <View style={styles.tripNumberPill}>
                    <Ionicons name="navigate-circle" size={14} color="#089A8D" />
                    <Text style={styles.tripNumberText}>TRIP #{tripId}</Text>
                  </View>
                  <View
                    style={{
                      width: 1.5,
                      height: 13,
                      borderRadius: 1,
                      backgroundColor: isCancelled ? '#DC2626' : isPending ? '#D97706' : '#10B981',
                    }}
                  />
                  <Text
                    style={{
                      fontSize: fontScale(12),
                      fontWeight: '800',
                      color: isCancelled ? '#DC2626' : isPending ? '#D97706' : '#059669',
                    }}
                    numberOfLines={1}
                  >
                    {isCompleted ? 'Completed' : rawStatus}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.deleteTripBtn}
                  onPress={() => handleDeleteTrip(tripId)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="trash-outline" size={16} color="#F43F5E" />
                </TouchableOpacity>
              </View>

              {/* Date Row */}
              <View style={styles.dateRow}>
                <Ionicons name="calendar-outline" size={13} color="#089A8D" />
                <Text style={styles.dateText}>{depDate}</Text>
              </View>

              {/* Route: From -> To (Clean Mobile Alignment) */}
              <View style={styles.routeBox}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.routeHeader}>FROM</Text>
                  <Text style={styles.cityName} numberOfLines={1}>
                    {fromLoc}
                  </Text>
                </View>

                <View style={styles.routePlaneIconBox}>
                  <Ionicons name="airplane" size={16} color="#089A8D" />
                </View>

                <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                  <Text style={styles.routeHeader}>TO</Text>
                  <Text style={[styles.cityName, { textAlign: 'right' }]} numberOfLines={1}>
                    {toLoc}
                  </Text>
                </View>
              </View>

              {/* Space & Rate Metrics */}
              <View style={styles.metricsRow}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>AVAILABLE SPACE</Text>
                  <Text style={styles.metricValue}>{space} KG</Text>
                </View>
                <View style={[styles.metricItem, { alignItems: 'flex-end' }]}>
                  <Text style={styles.metricLabel}>EARNING RATE</Text>
                  <Text style={[styles.metricValue, { color: '#089A8D' }]}>{formatPrice(Number(rate || 0), 'INR', 0)}/kg</Text>
                </View>
              </View>

              {/* Bottom Action Button: Full-Width View Requests */}
              <View style={styles.cardActionsRow}>
                <TouchableOpacity
                  style={[styles.viewRequestsBtn, { flex: 1, width: '100%' }]}
                  onPress={() => {
                    setSelectedTripItem(trip);
                    setSelectedTripId(tripId);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="eye" size={15} color="#FFFFFF" />
                  <Text style={styles.viewRequestsBtnText}>View Requests</Text>
                  {bookingsCount > 0 && (
                    <View style={styles.reqCountBadge}>
                      <Text style={styles.reqCountBadgeText}>{bookingsCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      </View>

      {/* KYC Validation Modal */}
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
    backgroundColor: '#F8FCFB',
  },
  tripsListContent: {
    paddingTop: 0,
    paddingBottom: 90,
  },
  whatsappTopBar: {
    backgroundColor: '#033D37',
    paddingHorizontal: scale(16),
    paddingBottom: scale(10),
    zIndex: 50,
  },
  whatsappTopInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: scale(38),
    position: 'relative',
  },
  whatsappEyebrowWrap: {
    position: 'absolute',
    left: 0,
    right: scale(125),
    justifyContent: 'center',
  },
  whatsappCompactCenter: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: scale(8),
  },
  compactBadgeIcon: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(12),
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactTitleText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  compactSubText: {
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: 1,
  },
  compactPostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2DD4BF',
    paddingHorizontal: scale(12),
    paddingVertical: scale(7),
    borderRadius: scale(14),
    gap: scale(4),
  },
  compactPostBtnText: {
    color: '#033D37',
    fontWeight: '800',
  },
  header: {
    backgroundColor: '#033D37',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
    ...Shadows.card,
  },
  headerGradient: {
    paddingTop: Platform.OS === 'ios' ? 52 : 40,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerSubtitle: {
    fontSize: fontScale(10),
    fontWeight: '800',
    color: '#99F6E4',
    letterSpacing: 1.2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  headerTitle: {
    fontSize: fontScale(22),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  headerIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  headerPostTripBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  headerPostTripGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  headerPostTripText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  floatingAddBtn: {
    position: 'absolute',
    bottom: 24,
    right: 18,
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#033D37',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 99,
  },
  floatingAddGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
  },
  floatingAddText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  earningsBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 10,
  },
  earningsLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  earningsLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#2DD4BF',
  },
  hero3dWrap: {
    width: 54,
    height: 54,
    borderRadius: 15,
    backgroundColor: 'rgba(45, 212, 191, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  hero3dImage: {
    width: 46,
    height: 46,
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  earningsLeft: {
    flex: 1,
    minWidth: 0,
  },
  earningsLabel: {
    fontSize: fontScale(11),
    fontWeight: '700',
    color: 'rgba(204, 251, 241, 0.9)',
    letterSpacing: 0.2,
  },
  earningsAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 3,
  },
  currencySymbol: {
    fontSize: fontScale(18),
    fontWeight: '800',
    color: '#2DD4BF',
    marginRight: 2,
  },
  earningsMain: {
    fontSize: fontScale(27),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  earningsDecimal: {
    fontSize: fontScale(15),
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  statusPills: {
    alignItems: 'flex-end',
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(45, 212, 191, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2DD4BF',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
  },
  statValue: {
    fontSize: fontScale(18),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statSub: {
    fontSize: fontScale(10.5),
    fontWeight: '700',
    color: '#CCFBF1',
    marginTop: 3,
    textAlign: 'center',
  },
  searchSection: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    ...Shadows.card,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginLeft: 8,
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#089A8D',
    borderColor: '#089A8D',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: scale(8),
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 12,
  },
  sectionTitleWithBar: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tealAccentBar: {
    width: 4,
    height: 18,
    backgroundColor: '#089A8D',
    borderRadius: 2,
    flexShrink: 0,
  },
  sectionTitle: {
    fontSize: fontScale(16),
    fontWeight: '900',
    color: '#0F172A',
    flexShrink: 1,
  },
  viewAllBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#E6FAF6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 3,
  },
  viewAllBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#089A8D',
  },
  newTripLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#089A8D',
  },
  emptyTripsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    marginHorizontal: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.card,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F0FDFA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTripsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyTripsSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 18,
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#089A8D',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
  },
  emptyCreateBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.card,
  },
  tripCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  tripNumberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    gap: 4,
  },
  tripNumberText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
  },
  tripStatusBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tripStatusBadgeCompleted: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  tripStatusBadgePending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  tripStatusBadgeCancelled: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  tripStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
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
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 12,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  routeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 12,
  },
  routeHeader: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  cityName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  routePlaneIconBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E6FAF6',
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '45deg' }],
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 14,
  },
  metricItem: {
    alignItems: 'flex-start',
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  viewRequestsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#033D37',
    borderRadius: 12,
    height: 40,
  },
  viewRequestsBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  reqCountBadge: {
    backgroundColor: '#2DD4BF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  reqCountBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#033D37',
  },
  deleteTripBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FFE4E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
