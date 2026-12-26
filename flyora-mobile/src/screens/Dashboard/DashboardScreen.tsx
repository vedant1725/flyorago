import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FlyoraColors, BorderRadius, Shadows } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, Trip, Shipment } from '../../services/api';
import { getSafeHeaderPaddingTop, scale, verticalScale, fontScale } from '../../constants/responsive';
import { KycValidationModal } from '../../components/KycValidationModal';

interface DashboardScreenProps {
  onNavigateTab: (tabName: string) => void;
  onOpenChat?: () => void;
  onOpenNotifications?: () => void;
  onOpenTrust?: () => void;
  onPostTrip?: () => void;
  onPostShipment?: () => void;
  unreadNotificationsCount?: number;
}

interface DashboardCache {
  trips: Trip[];
  shipments: Shipment[];
  deliverySuccessRate: number;
  walletBalance: number;
  escrowBalance: number;
  totalEarnings: number;
  activeTrip: any;
  activeSenderRequest: any;
  pendingCount: number;
  activeTripCount: number;
}

const PENDING_BOOKING_STATUSES = new Set([
  'PENDING',
  'REQUEST_CREATED',
  'REQUEST_SENT',
  'REQUEST_RECEIVED',
  'MATCH_FOUND',
  'WAITING TRAVELLER',
  'BOOKING REQUESTED',
  'PAYMENT PENDING',
]);

const COMPLETED_BOOKING_STATUSES = new Set([
  'DELIVERED',
  'PAYMENT_RELEASED',
  'RATED',
  'COMPLETED',
]);

const IN_TRANSIT_BOOKING_STATUSES = new Set([
  'ACCEPTED',
  'PAID',
  'PARCEL_VERIFIED',
  'IN_TRANSIT',
  'IN TRANSIT',
  'ARRIVED',
  'OUT_FOR_DELIVERY',
  'OUT FOR DELIVERY',
  'OTP_GENERATED',
  'TRAVELLER ACCEPTED',
  'PAYMENT COMPLETED',
  'PICKUP SCHEDULED',
  'PARCEL VERIFICATION',
  'RISK ANALYSIS',
  'READY FOR TRANSIT',
  'FLIGHT LANDED',
]);

const CANCELLED_BOOKING_STATUSES = new Set([
  'REJECTED',
  'CANCELLED',
  'DISPUTE_REJECTED',
]);

const formatCurrencyCompact = (value: number): string => {
  if (!Number.isFinite(value)) return '₹0';
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 1000).toFixed(1)}k`;
  }
  return Number.isInteger(value) ? `₹${value.toLocaleString('en-IN')}` : `₹${value.toFixed(2)}`;
};

const formatWeightKg = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
};

let cachedDashboardData: DashboardCache | null = null;

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTab,
  onOpenChat,
  onOpenNotifications,
  onPostTrip,
  onPostShipment,
  unreadNotificationsCount = 0,
}) => {
  const { user, kycStatus } = useAuth();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const [trips, setTrips] = useState<Trip[]>(() => cachedDashboardData?.trips || []);
  const [shipments, setShipments] = useState<Shipment[]>(() => cachedDashboardData?.shipments || []);
  const [deliverySuccessRate, setDeliverySuccessRate] = useState<number>(
    () => cachedDashboardData?.deliverySuccessRate ?? 100
  );
  const [walletBalance, setWalletBalance] = useState<number>(() => cachedDashboardData?.walletBalance ?? 0);
  const [escrowBalance, setEscrowBalance] = useState<number>(() => cachedDashboardData?.escrowBalance ?? 0);
  const [totalEarnings, setTotalEarnings] = useState<number>(() => cachedDashboardData?.totalEarnings ?? 0);
  const [activeTrip, setActiveTrip] = useState<any>(() => cachedDashboardData?.activeTrip || null);
  const [activeSenderRequest, setActiveSenderRequest] = useState<any>(
    () => cachedDashboardData?.activeSenderRequest || null
  );
  const [pendingCount, setPendingCount] = useState<number>(() => cachedDashboardData?.pendingCount || 0);
  const [activeTripCount, setActiveTripCount] = useState<number>(() => cachedDashboardData?.activeTripCount || 0);

  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [kycActionTitle, setKycActionTitle] = useState('This feature');

  const isKycApproved = (kycStatus || user?.kycStatus || '').toUpperCase() === 'APPROVED';

  const handleGuardedAction = (actionType: 'trip' | 'shipment') => {
    if (!isKycApproved) {
      setKycActionTitle(actionType === 'trip' ? 'Listing a Flight & Luggage' : 'Sending a Package Request');
      setIsKycModalOpen(true);
      return;
    }
    if (actionType === 'trip') {
      if (onPostTrip) onPostTrip();
      else onNavigateTab('trips');
    } else {
      if (onPostShipment) onPostShipment();
      else onNavigateTab('shipments');
    }
  };

  const firstName = user?.fullName ? user.fullName.split(' ')[0] : 'Traveler';

  const loadData = useCallback(async () => {
    try {
      const [overviewOutcome, trustOutcome, walletOutcome] = await Promise.allSettled([
        apiFetch('/api/user/dashboard-overview/'),
        apiFetch('/api/trust/profile/'),
        apiFetch('/api/wallet/summary'),
      ]);

      const overviewRes = overviewOutcome.status === 'fulfilled' ? overviewOutcome.value : null;
      const trustRes = trustOutcome.status === 'fulfilled' ? trustOutcome.value : null;
      const walletRes = walletOutcome.status === 'fulfilled' ? walletOutcome.value : null;

      let parsedTrips: Trip[] = cachedDashboardData?.trips || [];
      let parsedActiveTrip: any = cachedDashboardData?.activeTrip || null;
      let parsedActiveSenderRequest: any = cachedDashboardData?.activeSenderRequest || null;
      let parsedActiveTripCount = cachedDashboardData?.activeTripCount || 0;
      let parsedShipments: Shipment[] = cachedDashboardData?.shipments || [];
      let parsedPendingCount = cachedDashboardData?.pendingCount || 0;
      let parsedDeliverySuccessRate = cachedDashboardData?.deliverySuccessRate ?? 100;
      let parsedWalletBalance = cachedDashboardData?.walletBalance ?? 0;
      let parsedEscrowBalance = cachedDashboardData?.escrowBalance ?? 0;
      let parsedTotalEarnings = cachedDashboardData?.totalEarnings ?? 0;

      if (overviewRes?.success && overviewRes.data) {
        const data = overviewRes.data;

        if (Array.isArray(data.trips)) {
          parsedTrips = data.trips;
          setTrips(data.trips);

          parsedActiveTrip =
            data.trips.find(
              (t: any) =>
                t.airline !== 'SENDER_REQUEST' &&
                ['ACTIVE', 'IN_TRANSIT', 'CONFIRMED', 'REQUEST_CREATED'].includes(
                  String(t.status || '').toUpperCase().trim()
                )
            ) || null;
          setActiveTrip(parsedActiveTrip);

          parsedActiveSenderRequest =
            data.trips.find(
              (t: any) =>
                t.airline === 'SENDER_REQUEST' &&
                ['ACTIVE', 'IN_TRANSIT', 'CONFIRMED', 'REQUEST_CREATED'].includes(
                  String(t.status || '').toUpperCase().trim()
                )
            ) || null;
          setActiveSenderRequest(parsedActiveSenderRequest);

          parsedActiveTripCount = data.trips.filter(
            (t: any) =>
              t.airline !== 'SENDER_REQUEST' &&
              ['ACTIVE', 'IN_TRANSIT', 'CONFIRMED'].includes(String(t.status || '').toUpperCase().trim())
          ).length;
          setActiveTripCount(parsedActiveTripCount);
        } else {
          parsedTrips = [];
          parsedActiveTrip = null;
          parsedActiveSenderRequest = null;
          parsedActiveTripCount = 0;
          setTrips([]);
          setActiveTrip(null);
          setActiveSenderRequest(null);
          setActiveTripCount(0);
        }

        if (typeof data.trustProfile?.delivery_success_rate === 'number') {
          parsedDeliverySuccessRate = data.trustProfile.delivery_success_rate;
          setDeliverySuccessRate(parsedDeliverySuccessRate);
        }

        if (Array.isArray(data.bookings)) {
          parsedShipments = data.bookings;
          setShipments(data.bookings);
          parsedPendingCount = data.bookings.filter((b: any) =>
            PENDING_BOOKING_STATUSES.has(String(b.status || '').toUpperCase().trim())
          ).length;
          setPendingCount(parsedPendingCount);
        } else {
          parsedShipments = [];
          parsedPendingCount = 0;
          setShipments([]);
          setPendingCount(0);
        }
      } else if (overviewRes && !overviewRes.success) {
        setTrips([]);
        setShipments([]);
        setActiveTrip(null);
        setActiveSenderRequest(null);
        setActiveTripCount(0);
        setPendingCount(0);
      }

      if (trustRes?.success && trustRes.data) {
        const tData = trustRes.data?.data ? trustRes.data.data : trustRes.data;
        if (typeof tData.delivery_success_rate === 'number') {
          parsedDeliverySuccessRate = tData.delivery_success_rate;
          setDeliverySuccessRate(parsedDeliverySuccessRate);
        }
      }

      if (walletRes?.success && walletRes.data) {
        const wData = walletRes.data;
        parsedWalletBalance = parseFloat(wData.balance_available) || 0;
        parsedEscrowBalance = parseFloat(wData.balance_escrow) || 0;
        parsedTotalEarnings =
          typeof wData.total_earnings === 'number'
            ? wData.total_earnings
            : parseFloat(wData.total_earnings) || 0;
        setWalletBalance(parsedWalletBalance);
        setEscrowBalance(parsedEscrowBalance);
        setTotalEarnings(parsedTotalEarnings);
      }

      cachedDashboardData = {
        trips: parsedTrips,
        shipments: parsedShipments,
        deliverySuccessRate: parsedDeliverySuccessRate,
        walletBalance: parsedWalletBalance,
        escrowBalance: parsedEscrowBalance,
        totalEarnings: parsedTotalEarnings,
        activeTrip: parsedActiveTrip,
        activeSenderRequest: parsedActiveSenderRequest,
        pendingCount: parsedPendingCount,
        activeTripCount: parsedActiveTripCount,
      };
    } catch {
      // Offline fallback
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const userStats = useMemo(() => {
    const travelerTrips = trips.filter((t: any) => t?.airline !== 'SENDER_REQUEST');
    const senderRequests = trips.filter((t: any) => t?.airline === 'SENDER_REQUEST');

    const completedTrips = travelerTrips.filter(
      (t: any) => String(t?.status || '').toUpperCase().trim() === 'COMPLETED'
    ).length;

    const totalLuggageCapacityKg = travelerTrips.reduce(
      (sum: number, t: any) => sum + (parseFloat(t?.capacity_weight) || 0),
      0
    );

    let completedDeliveries = 0;
    let inTransitBookings = 0;
    let pendingBookings = 0;
    let cancelledBookings = 0;
    let totalParcelWeightKg = 0;

    shipments.forEach((b: any) => {
      const status = String(b?.status || '').toUpperCase().trim();
      if (COMPLETED_BOOKING_STATUSES.has(status)) {
        completedDeliveries += 1;
      } else if (IN_TRANSIT_BOOKING_STATUSES.has(status)) {
        inTransitBookings += 1;
      } else if (CANCELLED_BOOKING_STATUSES.has(status)) {
        cancelledBookings += 1;
      } else if (PENDING_BOOKING_STATUSES.has(status)) {
        pendingBookings += 1;
      } else {
        pendingBookings += 1;
      }
      totalParcelWeightKg += parseFloat(b?.weight) || 0;
    });

    const totalParcelsAndRequests = shipments.length + senderRequests.length;
    const totalWeightHandledKg = totalParcelWeightKg > 0 ? totalParcelWeightKg : totalLuggageCapacityKg;
    const totalCompleted = completedDeliveries + completedTrips;

    return {
      totalTrips: travelerTrips.length,
      completedTrips,
      totalSenderRequests: senderRequests.length,
      totalBookings: shipments.length,
      totalParcelsAndRequests,
      completedDeliveries,
      totalCompleted,
      inTransitBookings,
      pendingBookings,
      cancelledBookings,
      totalWeightHandledKg,
      totalLuggageCapacityKg,
    };
  }, [trips, shipments]);

  const normalizedKycStatus = (kycStatus || user?.kycStatus || '').toUpperCase();
  const kycBadgeLabel = isKycApproved
    ? 'KYC Verified'
    : normalizedKycStatus === 'PENDING' || normalizedKycStatus === 'UNDER_REVIEW'
      ? 'KYC Pending'
      : 'Verify KYC';
  const kycBadgeColor = isKycApproved
    ? '#2DD4BF'
    : normalizedKycStatus === 'PENDING' || normalizedKycStatus === 'UNDER_REVIEW'
      ? '#FBBF24'
      : '#FDA4AF';

  const getAirportCode = (loc: string, fallback: string) => {
    if (!loc) return fallback;
    const match = loc.match(/\(([A-Z]{3})\)/);
    if (match) return match[1];
    return loc.substring(0, 3).toUpperCase();
  };

  const getCityName = (loc: string, fallback: string) => {
    if (!loc) return fallback;
    return loc.replace(/\s*\([A-Z]{3}\)/, '').split(',')[0].trim();
  };

  const displayFromCode = activeTrip ? getAirportCode(activeTrip.from_location, 'AMD') : '';
  const displayFromCity = activeTrip ? getCityName(activeTrip.from_location, '') : '';
  const displayToCode = activeTrip ? getAirportCode(activeTrip.to_location, 'STV') : '';
  const displayToCity = activeTrip ? getCityName(activeTrip.to_location, '') : '';
  const availableCapacity = activeTrip?.available_weight || activeTrip?.capacity_weight || '0';
  const journeyDate = activeTrip?.departure_date || '';

  const senderFromCode = activeSenderRequest ? getAirportCode(activeSenderRequest.from_location, 'AMD') : '';
  const senderFromCity = activeSenderRequest ? getCityName(activeSenderRequest.from_location, '') : '';
  const senderToCode = activeSenderRequest ? getAirportCode(activeSenderRequest.to_location, 'STV') : '';
  const senderToCity = activeSenderRequest ? getCityName(activeSenderRequest.to_location, '') : '';
  const senderWeight = activeSenderRequest?.capacity_weight || '1.0';
  const senderDate = activeSenderRequest?.departure_date || 'Flexible';

  return (
    <View style={styles.container}>
      {/* Fixed Hero Header */}
      <View style={styles.header}>
        <LinearGradient
          colors={['#033D37', '#065F56', '#089A8D']}
          locations={[0, 0.5, 1]}
          style={[styles.headerGradient, { paddingTop: getSafeHeaderPaddingTop(insets.top) }]}
        >
          {/* Background Airplane Art */}
          <View style={styles.headerPlaneArtWrap} pointerEvents="none">
            <ExpoImage
              source={require('../../../assets/images/home-header-plane.png')}
              style={styles.headerPlaneArt}
              contentFit="contain"
              priority="high"
              cachePolicy="memory-disk"
            />
          </View>

          {/* Top Row: Greeting on Left + Notification & Chat Dock on Right */}
          <View style={styles.topHeaderRow}>
            <View style={styles.greetingBlock}>
              <Text style={styles.welcomeGreeting}>Welcome Back,</Text>
              <View style={styles.nameRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {firstName}!
                </Text>
                {isKycApproved && <Ionicons name="checkmark-circle" size={20} color="#2DD4BF" />}
              </View>
            </View>

            <View style={styles.headerActionDock}>
              <TouchableOpacity
                style={styles.dockActionBtn}
                onPress={onOpenNotifications || (() => onNavigateTab('notifications'))}
                activeOpacity={0.75}
              >
                <Ionicons name="notifications-outline" size={19} color="#FFFFFF" />
                {unreadNotificationsCount > 0 && (
                  <View style={styles.dockNotifPill}>
                    <Text style={styles.dockNotifText}>
                      {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.dockDivider} />

              <TouchableOpacity
                style={styles.dockActionBtn}
                onPress={onOpenChat || (() => onNavigateTab('chat'))}
                activeOpacity={0.75}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={19} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* KYC Status Pill (No Trust Score) */}
          <View style={styles.statusBadgesRow}>
            <TouchableOpacity
              style={[styles.kycVerifiedPill, { borderColor: `${kycBadgeColor}73` }]}
              onPress={() => onNavigateTab('kyc')}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isKycApproved ? 'shield-checkmark' : 'alert-circle'}
                size={13}
                color={kycBadgeColor}
              />
              <Text style={[styles.kycVerifiedText, { color: kycBadgeColor }]}>{kycBadgeLabel}</Text>
              {!isKycApproved && (
                <Ionicons name="chevron-forward" size={11} color={kycBadgeColor} />
              )}
            </TouchableOpacity>
          </View>

          {/* 3 Clean Header KPI Cards: Active Trips | Pending | Completed */}
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={styles.statCard}
              onPress={() => onNavigateTab('trips')}
              activeOpacity={0.85}
            >
              <View style={styles.statIconBox}>
                <Ionicons name="airplane" size={17} color="#5EEAD4" />
              </View>
              <Text style={styles.statValue}>{activeTripCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Active Trips
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.statCard}
              onPress={() => onNavigateTab('shipments')}
              activeOpacity={0.85}
            >
              <View style={styles.statIconBox}>
                <Ionicons name="time-outline" size={17} color="#FDE68A" />
              </View>
              <Text style={styles.statValue}>{pendingCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Pending
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.statCard}
              onPress={() => onNavigateTab('shipments')}
              activeOpacity={0.85}
            >
              <View style={styles.statIconBox}>
                <Ionicons name="checkmark-done-circle-outline" size={17} color="#6EE7B7" />
              </View>
              <Text style={styles.statValue}>{userStats.totalCompleted}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Completed
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>

      {/* Scrollable Body */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[FlyoraColors.primary]}
          />
        }
      >
        {/* Section 1: Quick Actions (Always visible) */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <View style={styles.tealAccentBar} />
            <Text style={styles.sectionTitle}>Quick Actions</Text>
          </View>

          <View style={styles.quickActionsRow}>
            <TouchableOpacity
              style={[styles.quickActionCard, styles.quickActionPrimary]}
              onPress={() => handleGuardedAction('shipment')}
              activeOpacity={0.88}
            >
              <LinearGradient
                colors={['#065F56', '#089A8D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.quickActionIconCircle}>
                <Ionicons name="cube" size={20} color="#065F56" />
              </View>
              <Text style={styles.quickActionTitleWhite}>Send a Parcel</Text>
              <Text style={styles.quickActionSubWhite} numberOfLines={1}>
                Match with flyers
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickActionCard, styles.quickActionSecondary]}
              onPress={() => handleGuardedAction('trip')}
              activeOpacity={0.88}
            >
              <View style={[styles.quickActionIconCircle, { backgroundColor: '#CCF5EF' }]}>
                <Ionicons name="airplane" size={20} color="#089A8D" />
              </View>
              <Text style={styles.quickActionTitleDark}>List Your Flight</Text>
              <Text style={styles.quickActionSubDark} numberOfLines={1}>
                Earn from spare kg
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Section 2: Wallet & Activity Overview */}
        <View style={styles.sectionContainer}>
          <View style={styles.routesHeaderRow}>
            <View style={styles.sectionHeader}>
              <View style={styles.tealAccentBar} />
              <Text style={styles.sectionTitle}>Wallet & Activity</Text>
            </View>
            <TouchableOpacity
              onPress={() => onNavigateTab('wallet')}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={styles.viewAllText}>Open Wallet &gt;</Text>
            </TouchableOpacity>
          </View>

          {/* Wallet Spotlight Card (Clean box-free Available & Escrow layout) */}
          <TouchableOpacity
            style={styles.walletSpotlightCard}
            onPress={() => onNavigateTab('wallet')}
            activeOpacity={0.88}
          >
            <LinearGradient
              colors={['#F3FCFA', '#FFFFFF']}
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.walletTopRow}>
              <View style={styles.walletTitleGroup}>
                <View style={styles.walletIconWrap}>
                  <Ionicons name="wallet-outline" size={18} color="#0F766E" />
                </View>
                <View>
                  <Text style={styles.walletTitle}>Total Earnings</Text>
                  <Text style={styles.walletMainAmount} numberOfLines={1}>
                    {formatCurrencyCompact(totalEarnings)}
                  </Text>
                </View>
              </View>

              <View style={styles.walletArrowCircle}>
                <Ionicons name="chevron-forward" size={16} color="#089A8D" />
              </View>
            </View>

            <View style={styles.walletHorizontalDivider} />

            <View style={styles.walletSplitRow}>
              <View style={styles.walletSplitItem}>
                <View style={styles.walletDotLabelRow}>
                  <View style={[styles.walletStatusDot, { backgroundColor: '#10B981' }]} />
                  <Text style={styles.walletSplitLabel}>Available</Text>
                </View>
                <Text style={styles.walletSplitValue} numberOfLines={1}>
                  {formatCurrencyCompact(walletBalance)}
                </Text>
              </View>

              <View style={styles.walletVerticalDivider} />

              <View style={styles.walletSplitItem}>
                <View style={styles.walletDotLabelRow}>
                  <View style={[styles.walletStatusDot, { backgroundColor: '#F59E0B' }]} />
                  <Text style={styles.walletSplitLabel}>In Escrow</Text>
                </View>
                <Text style={[styles.walletSplitValue, { color: '#B45309' }]} numberOfLines={1}>
                  {formatCurrencyCompact(escrowBalance)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Activity Breakdown & Performance Metrics Card (Clean borderless layout) */}
          <View style={styles.statsSummaryCard}>
            <View style={styles.metricsStrip}>
              <View style={styles.metricItem}>
                <Ionicons name="airplane-outline" size={15} color="#0369A1" />
                <Text style={styles.metricValue}>{userStats.totalTrips}</Text>
                <Text style={styles.metricLabel}>Trips</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Ionicons name="cube-outline" size={15} color="#B45309" />
                <Text style={styles.metricValue}>{userStats.totalParcelsAndRequests}</Text>
                <Text style={styles.metricLabel}>Parcels</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Ionicons name="scale-outline" size={15} color="#0F766E" />
                <Text style={styles.metricValue}>{formatWeightKg(userStats.totalWeightHandledKg)}kg</Text>
                <Text style={styles.metricLabel}>Handled</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Ionicons name="trending-up-outline" size={15} color="#6D28D9" />
                <Text style={styles.metricValue}>{Math.round(deliverySuccessRate)}%</Text>
                <Text style={styles.metricLabel}>Success</Text>
              </View>
            </View>

            <View style={styles.activityHorizontalDivider} />

            <View style={styles.breakdownRow}>
              <View style={styles.breakdownItem}>
                <Text style={[styles.breakdownCount, { color: '#059669' }]}>
                  {userStats.completedDeliveries}
                </Text>
                <Text style={styles.breakdownLabel}>Delivered</Text>
              </View>
              <View style={styles.breakdownDivider} />
              <View style={styles.breakdownItem}>
                <Text style={[styles.breakdownCount, { color: '#0284C7' }]}>
                  {userStats.inTransitBookings}
                </Text>
                <Text style={styles.breakdownLabel}>In Transit</Text>
              </View>
              <View style={styles.breakdownDivider} />
              <View style={styles.breakdownItem}>
                <Text style={[styles.breakdownCount, { color: '#D97706' }]}>
                  {userStats.pendingBookings}
                </Text>
                <Text style={styles.breakdownLabel}>Pending</Text>
              </View>
              <View style={styles.breakdownDivider} />
              <View style={styles.breakdownItem}>
                <Text style={[styles.breakdownCount, { color: '#E11D48' }]}>
                  {userStats.cancelledBookings}
                </Text>
                <Text style={styles.breakdownLabel}>Cancelled</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section 3: Active Traveler Journey */}
        <View style={styles.sectionContainer}>
          <View style={styles.routesHeaderRow}>
            <View style={styles.sectionHeader}>
              <View style={styles.tealAccentBar} />
              <Text style={styles.sectionTitle}>Active Traveler Journey</Text>
            </View>

            <TouchableOpacity
              onPress={() => onNavigateTab('trips')}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={styles.viewAllText}>View All ({activeTripCount}) &gt;</Text>
            </TouchableOpacity>
          </View>

          {activeTrip ? (
            <TouchableOpacity
              style={styles.routeCard}
              onPress={() => onNavigateTab('trips')}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={['rgba(240, 253, 250, 0.95)', 'rgba(255, 255, 255, 1)']}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.journeyTopBadgeRow}>
                <View style={styles.journeyStatusBadge}>
                  <View style={styles.greenPulseDot} />
                  <Text style={styles.journeyBadgeText}>
                    TRAVELER ROUTE • {journeyDate || 'UPCOMING'}
                  </Text>
                </View>

                <View style={styles.availableSpacePill}>
                  <Text style={styles.spaceLabel}>AVAILABLE</Text>
                  <Text style={styles.spaceValue}>{availableCapacity} KG</Text>
                </View>
              </View>

              <View style={styles.routeContentRow}>
                <View style={styles.routeStationCol}>
                  <Text style={styles.airportCodeText}>{displayFromCode}</Text>
                  <Text style={styles.cityNameText} numberOfLines={1}>
                    {displayFromCity}
                  </Text>
                </View>

                <View style={styles.flightGraphicCenter}>
                  <Text style={styles.dottedPath}>- - -</Text>
                  <View style={styles.planeCircleBadge}>
                    <Ionicons name="airplane" size={16} color="#089A8D" />
                  </View>
                  <Text style={styles.dottedPath}>- - -</Text>
                </View>

                <View style={[styles.routeStationCol, { alignItems: 'flex-end' }]}>
                  <Text style={styles.airportCodeText}>{displayToCode}</Text>
                  <Text style={styles.cityNameText} numberOfLines={1}>
                    {displayToCity}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.emptyJourneyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="airplane-outline" size={24} color="#0D9488" />
              </View>
              <Text style={styles.emptyJourneyTitle}>No Active Traveler Journey</Text>
              <Text style={styles.emptyJourneySub}>
                List your upcoming flight to share baggage and earn on your travel.
              </Text>
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={() => handleGuardedAction('trip')}
                activeOpacity={0.88}
              >
                <Text style={styles.emptyActionBtnText}>+ Create New Trip</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Section 4: Active Sender Parcel Request */}
        <View style={styles.sectionContainer}>
          <View style={styles.routesHeaderRow}>
            <View style={styles.sectionHeader}>
              <View style={[styles.tealAccentBar, { backgroundColor: '#F59E0B' }]} />
              <Text style={styles.sectionTitle}>Active Sender Parcel Request</Text>
            </View>

            <TouchableOpacity
              onPress={() => onNavigateTab('shipments')}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={styles.viewAllText}>View All &gt;</Text>
            </TouchableOpacity>
          </View>

          {activeSenderRequest ? (
            <TouchableOpacity
              style={styles.routeCard}
              onPress={() => onNavigateTab('shipments')}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={['rgba(255, 251, 235, 0.95)', 'rgba(255, 255, 255, 1)']}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.journeyTopBadgeRow}>
                <View style={[styles.journeyStatusBadge, { backgroundColor: '#FEF3C7' }]}>
                  <View style={[styles.greenPulseDot, { backgroundColor: '#F59E0B' }]} />
                  <Text style={[styles.journeyBadgeText, { color: '#B45309' }]}>
                    SENDER PARCEL • {senderDate}
                  </Text>
                </View>

                <View style={[styles.availableSpacePill, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                  <Text style={styles.spaceLabel}>PARCEL WT</Text>
                  <Text style={[styles.spaceValue, { color: '#D97706' }]}>{senderWeight} KG</Text>
                </View>
              </View>

              <View style={styles.routeContentRow}>
                <View style={styles.routeStationCol}>
                  <Text style={styles.airportCodeText}>{senderFromCode}</Text>
                  <Text style={styles.cityNameText} numberOfLines={1}>
                    {senderFromCity}
                  </Text>
                </View>

                <View style={styles.flightGraphicCenter}>
                  <Text style={styles.dottedPath}>- - -</Text>
                  <View style={[styles.planeCircleBadge, { backgroundColor: '#FEF3C7' }]}>
                    <Ionicons name="cube" size={16} color="#D97706" />
                  </View>
                  <Text style={styles.dottedPath}>- - -</Text>
                </View>

                <View style={[styles.routeStationCol, { alignItems: 'flex-end' }]}>
                  <Text style={styles.airportCodeText}>{senderToCode}</Text>
                  <Text style={styles.cityNameText} numberOfLines={1}>
                    {senderToCity}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.emptyJourneyCard}>
              <View style={[styles.emptyIconCircle, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="cube-outline" size={24} color="#D97706" />
              </View>
              <Text style={styles.emptyJourneyTitle}>No Active Parcel Request</Text>
              <Text style={styles.emptyJourneySub}>
                Have a package to deliver? Post a parcel request to match with verified travelers.
              </Text>
              <TouchableOpacity
                style={[styles.emptyActionBtn, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}
                onPress={() => handleGuardedAction('shipment')}
                activeOpacity={0.88}
              >
                <Text style={[styles.emptyActionBtnText, { color: '#D97706' }]}>+ Post New Parcel</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      <KycValidationModal
        isOpen={isKycModalOpen}
        onClose={() => setIsKycModalOpen(false)}
        kycStatus={kycStatus}
        actionTitle={kycActionTitle}
        onNavigateToKyc={() => {
          setIsKycModalOpen(false);
          onNavigateTab('kyc');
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
  scrollContent: {
    paddingBottom: verticalScale(110),
  },
  header: {
    borderBottomLeftRadius: scale(28),
    borderBottomRightRadius: scale(28),
    overflow: 'hidden',
    backgroundColor: '#033D37',
    ...Shadows.cardHover,
  },
  headerGradient: {
    paddingHorizontal: scale(18),
    paddingBottom: verticalScale(18),
    position: 'relative',
  },
  headerPlaneArtWrap: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? verticalScale(46) : verticalScale(38),
    right: scale(-28),
    width: scale(210),
    height: verticalScale(155),
    opacity: 0.13,
    zIndex: 1,
  },
  headerPlaneArt: {
    width: '100%',
    height: '100%',
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: scale(12),
    marginBottom: verticalScale(10),
    zIndex: 3,
  },
  greetingBlock: {
    flex: 1,
  },
  welcomeGreeting: {
    fontSize: fontScale(12.5),
    color: '#A7D9D3',
    fontWeight: '500',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    marginTop: verticalScale(2),
  },
  userName: {
    fontSize: fontScale(24),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  headerActionDock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: scale(6),
    paddingVertical: verticalScale(4),
    marginTop: verticalScale(2),
  },
  dockActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(5),
    gap: scale(5),
  },
  dockDivider: {
    width: 1,
    height: verticalScale(16),
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  dockNotifPill: {
    backgroundColor: '#EF4444',
    minWidth: scale(16),
    height: scale(16),
    borderRadius: scale(8),
    paddingHorizontal: scale(4),
    justifyContent: 'center',
    alignItems: 'center',
  },
  dockNotifText: {
    fontSize: fontScale(9.5),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statusBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(14),
    zIndex: 2,
  },
  kycVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.45)',
    paddingVertical: verticalScale(4),
    paddingHorizontal: scale(10),
    borderRadius: BorderRadius.full,
    gap: scale(5),
  },
  kycVerifiedText: {
    fontSize: fontScale(11),
    fontWeight: '700',
    color: '#2DD4BF',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: scale(9),
    zIndex: 2,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: scale(16),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: verticalScale(10),
    paddingHorizontal: scale(8),
    alignItems: 'center',
  },
  statIconBox: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  statValue: {
    fontSize: fontScale(19),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  statLabel: {
    fontSize: fontScale(10.5),
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '700',
    marginTop: verticalScale(2),
  },
  sectionContainer: {
    marginTop: verticalScale(16),
    paddingHorizontal: scale(16),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    marginBottom: verticalScale(10),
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
  routesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#089A8D',
    marginBottom: verticalScale(10),
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: scale(10),
  },
  quickActionCard: {
    flex: 1,
    borderRadius: scale(18),
    paddingVertical: verticalScale(14),
    paddingHorizontal: scale(14),
    overflow: 'hidden',
    ...Shadows.card,
  },
  quickActionPrimary: {
    backgroundColor: '#089A8D',
  },
  quickActionSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#D4F2EC',
  },
  quickActionIconCircle: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(12),
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  quickActionTitleWhite: {
    fontSize: fontScale(14),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  quickActionSubWhite: {
    fontSize: fontScale(11),
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: verticalScale(2),
  },
  quickActionTitleDark: {
    fontSize: fontScale(14),
    fontWeight: '800',
    color: '#062738',
  },
  quickActionSubDark: {
    fontSize: fontScale(11),
    fontWeight: '600',
    color: '#64748B',
    marginTop: verticalScale(2),
  },
  walletSpotlightCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
    borderWidth: 1.2,
    borderColor: '#D4F2EC',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(14),
    overflow: 'hidden',
    ...Shadows.card,
  },
  walletTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(11),
    flex: 1,
  },
  walletIconWrap: {
    width: scale(40),
    height: scale(40),
    borderRadius: scale(13),
    backgroundColor: '#CCFBF1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  walletTitle: {
    fontSize: fontScale(11.5),
    fontWeight: '700',
    color: '#64748B',
  },
  walletMainAmount: {
    fontSize: fontScale(22),
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.5,
    marginTop: verticalScale(1),
  },
  walletArrowCircle: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    backgroundColor: '#E6FAF6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  walletHorizontalDivider: {
    height: 1,
    backgroundColor: '#E6F2EF',
    marginVertical: verticalScale(12),
  },
  walletSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  walletSplitItem: {
    flex: 1,
    paddingHorizontal: scale(4),
  },
  walletDotLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    marginBottom: verticalScale(3),
  },
  walletStatusDot: {
    width: scale(7),
    height: scale(7),
    borderRadius: scale(3.5),
  },
  walletSplitLabel: {
    fontSize: fontScale(11),
    fontWeight: '700',
    color: '#64748B',
  },
  walletSplitValue: {
    fontSize: fontScale(16),
    fontWeight: '900',
    color: '#0F766E',
    letterSpacing: -0.2,
  },
  walletVerticalDivider: {
    width: 1,
    height: verticalScale(32),
    backgroundColor: '#E2E8F0',
    marginHorizontal: scale(12),
  },
  statsSummaryCard: {
    marginTop: verticalScale(10),
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
    borderWidth: 1.2,
    borderColor: '#D4F2EC',
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(10),
    ...Shadows.card,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: verticalScale(2),
  },
  metricDivider: {
    width: 1,
    height: verticalScale(26),
    backgroundColor: '#EEF2F6',
  },
  metricValue: {
    fontSize: fontScale(14.5),
    fontWeight: '900',
    color: '#062738',
    marginTop: verticalScale(4),
  },
  metricLabel: {
    fontSize: fontScale(9.5),
    fontWeight: '600',
    color: '#64748B',
    marginTop: verticalScale(1),
  },
  activityHorizontalDivider: {
    height: 1,
    backgroundColor: '#EEF2F6',
    marginVertical: verticalScale(10),
    marginHorizontal: scale(6),
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: verticalScale(2),
  },
  breakdownItem: {
    flex: 1,
    alignItems: 'center',
  },
  breakdownCount: {
    fontSize: fontScale(16),
    fontWeight: '900',
  },
  breakdownLabel: {
    fontSize: fontScale(10),
    fontWeight: '600',
    color: '#64748B',
    marginTop: verticalScale(1),
  },
  breakdownDivider: {
    width: 1,
    height: verticalScale(24),
    backgroundColor: '#EEF2F6',
  },
  routeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(20),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    padding: scale(16),
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.card,
  },
  emptyJourneyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(20),
    padding: scale(18),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  emptyIconCircle: {
    width: scale(44),
    height: scale(44),
    borderRadius: scale(22),
    backgroundColor: '#E6FAF6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(8),
  },
  emptyJourneyTitle: {
    fontSize: fontScale(14.5),
    fontWeight: '800',
    color: '#062738',
    marginBottom: verticalScale(3),
  },
  emptyJourneySub: {
    fontSize: fontScale(11.5),
    color: '#64748B',
    textAlign: 'center',
    lineHeight: fontScale(16),
    maxWidth: scale(280),
    marginBottom: verticalScale(12),
  },
  emptyActionBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1.2,
    borderColor: '#99F6E4',
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(8),
    borderRadius: scale(12),
  },
  emptyActionBtnText: {
    fontSize: fontScale(12),
    fontWeight: '800',
    color: '#0D9488',
  },
  journeyTopBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
    paddingBottom: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  journeyStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(3),
    borderRadius: scale(8),
    gap: scale(5),
  },
  greenPulseDot: {
    width: scale(6),
    height: scale(6),
    borderRadius: scale(3),
    backgroundColor: '#10B981',
  },
  journeyBadgeText: {
    fontSize: fontScale(9.5),
    fontWeight: '800',
    color: '#065F56',
    letterSpacing: 0.3,
  },
  availableSpacePill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCF5EF',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(3),
    borderRadius: scale(8),
    alignItems: 'flex-end',
  },
  spaceLabel: {
    fontSize: fontScale(8),
    fontWeight: '800',
    color: '#64748B',
  },
  spaceValue: {
    fontSize: fontScale(10.5),
    fontWeight: '900',
    color: '#089A8D',
  },
  routeContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routeStationCol: {
    minWidth: scale(75),
    maxWidth: scale(100),
  },
  airportCodeText: {
    fontSize: fontScale(20),
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.5,
  },
  cityNameText: {
    fontSize: fontScale(11),
    color: '#64748B',
    fontWeight: '600',
    marginTop: verticalScale(2),
  },
  flightGraphicCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    flex: 1,
    justifyContent: 'center',
  },
  dottedPath: {
    color: '#CBD5E1',
    letterSpacing: 1.5,
    fontSize: fontScale(10),
    fontWeight: '700',
  },
  planeCircleBadge: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(16),
    backgroundColor: '#CCF5EF',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
