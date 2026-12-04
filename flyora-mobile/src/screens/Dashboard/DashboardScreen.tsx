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
  trustScore: number;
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
  onOpenTrust,
  onPostTrip,
  onPostShipment,
  unreadNotificationsCount = 2,
}) => {
  const { user, kycStatus } = useAuth();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  // Instantly initialize state from memory cache so there is ZERO delay & ZERO blank state upon login/render
  const [trips, setTrips] = useState<Trip[]>(() => cachedDashboardData?.trips || []);
  const [shipments, setShipments] = useState<Shipment[]>(() => cachedDashboardData?.shipments || []);
  const [trustScore, setTrustScore] = useState<number>(() => cachedDashboardData?.trustScore || 850);
  const [deliverySuccessRate, setDeliverySuccessRate] = useState<number>(() => cachedDashboardData?.deliverySuccessRate ?? 100);
  const [walletBalance, setWalletBalance] = useState<number>(() => cachedDashboardData?.walletBalance ?? 0);
  const [escrowBalance, setEscrowBalance] = useState<number>(() => cachedDashboardData?.escrowBalance ?? 0);
  const [totalEarnings, setTotalEarnings] = useState<number>(() => cachedDashboardData?.totalEarnings ?? 0);
  const [activeTrip, setActiveTrip] = useState<any>(() => cachedDashboardData?.activeTrip || null);
  const [activeSenderRequest, setActiveSenderRequest] = useState<any>(() => cachedDashboardData?.activeSenderRequest || null);
  const [pendingCount, setPendingCount] = useState<number>(() => cachedDashboardData?.pendingCount || 0);
  const [activeTripCount, setActiveTripCount] = useState<number>(() => cachedDashboardData?.activeTripCount || 0);

  // KYC Guard Modal state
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

  const firstName = user?.fullName ? user.fullName.split(' ')[0] : 'Akash';

  const loadData = useCallback(async () => {
    try {
      // Fetch dashboard overview, live trust profile, and wallet summary concurrently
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
      let parsedTrustScore = cachedDashboardData?.trustScore || 850;
      let parsedDeliverySuccessRate = cachedDashboardData?.deliverySuccessRate ?? 100;
      let parsedWalletBalance = cachedDashboardData?.walletBalance ?? 0;
      let parsedEscrowBalance = cachedDashboardData?.escrowBalance ?? 0;
      let parsedTotalEarnings = cachedDashboardData?.totalEarnings ?? 0;

      if (overviewRes?.success && overviewRes.data) {
        const data = overviewRes.data;

        // Trips & Sender Requests separation
        if (Array.isArray(data.trips)) {
          parsedTrips = data.trips;
          setTrips(data.trips);

          // 1. Genuine Traveler Trip (excluding SENDER_REQUEST)
          parsedActiveTrip = data.trips.find(
            (t: any) =>
              t.airline !== 'SENDER_REQUEST' &&
              ['ACTIVE', 'IN_TRANSIT', 'CONFIRMED', 'REQUEST_CREATED'].includes(String(t.status || '').toUpperCase().trim())
          ) || null;
          setActiveTrip(parsedActiveTrip);

          // 2. Sender Package Request
          parsedActiveSenderRequest = data.trips.find(
            (t: any) =>
              t.airline === 'SENDER_REQUEST' &&
              ['ACTIVE', 'IN_TRANSIT', 'CONFIRMED', 'REQUEST_CREATED'].includes(String(t.status || '').toUpperCase().trim())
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

        // Trust Score & metrics from overview
        if (data.trustProfile) {
          if (typeof data.trustProfile.score === 'number') {
            parsedTrustScore = data.trustProfile.score;
            setTrustScore(parsedTrustScore);
          }
          if (typeof data.trustProfile.delivery_success_rate === 'number') {
            parsedDeliverySuccessRate = data.trustProfile.delivery_success_rate;
            setDeliverySuccessRate(parsedDeliverySuccessRate);
          }
        }

        // Bookings / Shipments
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

      // 2. Live Trust Profile from /api/trust/profile/
      if (trustRes?.success && trustRes.data) {
        const tData = trustRes.data?.data ? trustRes.data.data : trustRes.data;
        if (typeof tData.score === 'number') {
          parsedTrustScore = tData.score;
          setTrustScore(tData.score);
        }
        if (typeof tData.delivery_success_rate === 'number') {
          parsedDeliverySuccessRate = tData.delivery_success_rate;
          setDeliverySuccessRate(parsedDeliverySuccessRate);
        }
      }

      // 3. Live Wallet & Earnings summary from /api/wallet/summary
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

      // Save into persistent memory cache for instant-load on subsequent opens
      cachedDashboardData = {
        trips: parsedTrips,
        shipments: parsedShipments,
        trustScore: parsedTrustScore,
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

  // Compute live user statistics across trips, bookings, parcels, and trust profile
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
    const trustProgressPct = Math.min(100, Math.max(0, Math.round((trustScore / 1000) * 100)));

    return {
      totalTrips: travelerTrips.length,
      completedTrips,
      totalSenderRequests: senderRequests.length,
      totalBookings: shipments.length,
      totalParcelsAndRequests,
      completedDeliveries,
      inTransitBookings,
      pendingBookings,
      cancelledBookings,
      totalWeightHandledKg,
      totalLuggageCapacityKg,
      trustProgressPct,
    };
  }, [trips, shipments, trustScore]);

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

  // Helper to extract clean airport code
  const getAirportCode = (loc: string, fallback: string) => {
    if (!loc) return fallback;
    const match = loc.match(/\(([A-Z]{3})\)/);
    if (match) return match[1];
    return loc.substring(0, 3).toUpperCase();
  };

  // Helper to extract clean city name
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

  // Active Sender Request Display helpers
  const senderFromCode = activeSenderRequest ? getAirportCode(activeSenderRequest.from_location, 'AMD') : '';
  const senderFromCity = activeSenderRequest ? getCityName(activeSenderRequest.from_location, '') : '';
  const senderToCode = activeSenderRequest ? getAirportCode(activeSenderRequest.to_location, 'STV') : '';
  const senderToCity = activeSenderRequest ? getCityName(activeSenderRequest.to_location, '') : '';
  const senderWeight = activeSenderRequest?.capacity_weight || '1.0';
  const senderDate = activeSenderRequest?.departure_date || 'Flexible';

  return (
    <View style={styles.container}>
      {/* Top Header Card matching Reference Image Exactly (Fixed above ScrollView like Wallet) */}
      <View style={styles.header}>
          <LinearGradient
            colors={['#033D37', '#065F56', '#089A8D']}
            locations={[0, 0.45, 1]}
            style={[styles.headerGradient, { paddingTop: getSafeHeaderPaddingTop(insets.top) }]}
          >
            {/* Background Airplane & Globe Art */}
            <View style={styles.headerPlaneArtWrap} pointerEvents="none">
              <ExpoImage
                source={require('../../../assets/images/home-header-plane.png')}
                style={styles.headerPlaneArt}
                contentFit="contain"
                priority="high"
                cachePolicy="memory-disk"
              />
            </View>

            {/* Top Utility Bar: Brand Pill on Left & Unified Notification + Chat Dock on Right */}
            <View style={styles.topUtilityBar}>
              <View style={styles.brandPill}>
                <Ionicons name="paper-plane" size={12} color="#2DD4BF" />
                <Text style={styles.brandPillText}>FlyoraGo</Text>
              </View>

              <View style={styles.headerActionDock}>
                <TouchableOpacity
                  style={styles.dockActionBtn}
                  onPress={onOpenNotifications || (() => onNavigateTab('notifications'))}
                  activeOpacity={0.75}
                >
                  <Ionicons name="notifications-outline" size={18} color="#FFFFFF" />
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
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Hero Greeting Row (Full width, clean spacing away from top-right icons) */}
            <View style={styles.greetingBlock}>
              <Text style={styles.welcomeGreeting}>Welcome Back,</Text>
              <View style={styles.nameRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {firstName}!
                </Text>
                <Ionicons name="checkmark-circle" size={20} color="#2DD4BF" />
              </View>
            </View>

            {/* Status Badges: KYC Status & Rating (Tap on Trust Score opens Trust Screen) */}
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
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.ratingPill}
                onPress={onOpenTrust || (() => onNavigateTab('trust'))}
                activeOpacity={0.8}
              >
                <Ionicons name="star" size={13} color="#FBBF24" />
                <Text style={styles.ratingText}>Trust Score: {trustScore}/1000</Text>
                <Ionicons name="chevron-forward" size={11} color="rgba(255, 255, 255, 0.7)" />
              </TouchableOpacity>
            </View>

            {/* 3 Glassmorphism Stat Cards (Connected with Local DB Stats) */}
            <View style={styles.statsGrid}>
              {/* Stat 1: Active Trips */}
              <TouchableOpacity
                style={styles.statCard}
                onPress={() => onNavigateTab('trips')}
                activeOpacity={0.85}
              >
                <View style={styles.statIconBox}>
                  <Ionicons name="airplane" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.statValue}>
                  {String(activeTripCount).padStart(2, '0')}
                </Text>
                <Text style={styles.statSub}>• {activeTripCount} Active</Text>
              </TouchableOpacity>

              {/* Stat 2: Pending Bookings / Shipments */}
              <TouchableOpacity
                style={styles.statCard}
                onPress={() => onNavigateTab('shipments')}
                activeOpacity={0.85}
              >
                <View style={styles.statIconBox}>
                  <Ionicons name="cube-outline" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.statValue}>
                  {String(pendingCount).padStart(2, '0')}
                </Text>
                <Text style={styles.statSub}>• {pendingCount} Pending</Text>
              </TouchableOpacity>

              {/* Stat 3: AI Trust Live (Tap opens Trust Score Screen) */}
              <TouchableOpacity
                style={styles.statCard}
                onPress={onOpenTrust || (() => onNavigateTab('trust'))}
                activeOpacity={0.85}
              >
                <View style={styles.statIconBox}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.statValue}>{trustScore}</Text>
                <Text style={styles.statSub}>AI Live Score</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>

        {/* ── Scrollable Body: User Statistics, Traveler Journey & Sender Parcels (Header stays Fixed) ── */}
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
        {/* Section 1: User Statistics (Moved to top, no section header text or Trust & Insights link) */}
        <View style={styles.sectionContainer}>
          {/* 2x2 User Statistics KPI Grid */}
          <View style={styles.userStatsGrid}>
            {/* KPI 1: Total Earnings & Wallet */}
            <TouchableOpacity
              style={styles.userStatCard}
              onPress={() => onNavigateTab('wallet')}
              activeOpacity={0.86}
            >
              <View style={styles.userStatTopRow}>
                <View style={[styles.userStatIconWrap, { backgroundColor: '#CCFBF1' }]}>
                  <Ionicons name="wallet-outline" size={17} color="#0F766E" />
                </View>
                <Text style={styles.userStatBadgeText}>WALLET</Text>
              </View>
              <Text style={styles.userStatValue} numberOfLines={1}>
                {formatCurrencyCompact(totalEarnings)}
              </Text>
              <Text style={styles.userStatLabel}>Total Earnings</Text>
              <Text style={styles.userStatMeta} numberOfLines={1}>
                Avail: {formatCurrencyCompact(walletBalance)} • Escrow: {formatCurrencyCompact(escrowBalance)}
              </Text>
            </TouchableOpacity>

            {/* KPI 2: Trips Summary */}
            <TouchableOpacity
              style={styles.userStatCard}
              onPress={() => onNavigateTab('trips')}
              activeOpacity={0.86}
            >
              <View style={styles.userStatTopRow}>
                <View style={[styles.userStatIconWrap, { backgroundColor: '#E0F2FE' }]}>
                  <Ionicons name="airplane-outline" size={17} color="#0369A1" />
                </View>
                <Text style={[styles.userStatBadgeText, { color: '#0369A1' }]}>TRIPS</Text>
              </View>
              <Text style={styles.userStatValue}>{userStats.totalTrips}</Text>
              <Text style={styles.userStatLabel}>Total Trips</Text>
              <Text style={styles.userStatMeta} numberOfLines={1}>
                {activeTripCount} Active • {userStats.completedTrips} Done
              </Text>
            </TouchableOpacity>

            {/* KPI 3: Bookings & Parcels */}
            <TouchableOpacity
              style={styles.userStatCard}
              onPress={() => onNavigateTab('shipments')}
              activeOpacity={0.86}
            >
              <View style={styles.userStatTopRow}>
                <View style={[styles.userStatIconWrap, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="cube-outline" size={17} color="#B45309" />
                </View>
                <Text style={[styles.userStatBadgeText, { color: '#B45309' }]}>PARCELS</Text>
              </View>
              <Text style={styles.userStatValue}>{userStats.totalParcelsAndRequests}</Text>
              <Text style={styles.userStatLabel}>Bookings & Requests</Text>
              <Text style={styles.userStatMeta} numberOfLines={1}>
                {userStats.completedDeliveries} Delivered • {userStats.inTransitBookings} Transit
              </Text>
            </TouchableOpacity>

            {/* KPI 4: Weight Handled & Success Rate */}
            <TouchableOpacity
              style={styles.userStatCard}
              onPress={() => onNavigateTab('shipments')}
              activeOpacity={0.86}
            >
              <View style={styles.userStatTopRow}>
                <View style={[styles.userStatIconWrap, { backgroundColor: '#EDE9FE' }]}>
                  <Ionicons name="analytics-outline" size={17} color="#6D28D9" />
                </View>
                <Text style={[styles.userStatBadgeText, { color: '#6D28D9' }]}>SUCCESS</Text>
              </View>
              <Text style={styles.userStatValue}>
                {Math.round(deliverySuccessRate)}%
              </Text>
              <Text style={styles.userStatLabel}>Delivery Success</Text>
              <Text style={styles.userStatMeta} numberOfLines={1}>
                {formatWeightKg(userStats.totalWeightHandledKg)} KG Handled
              </Text>
            </TouchableOpacity>
          </View>

          {/* 4-Column Booking Activity Breakdown */}
          <View style={styles.statsSummaryCard}>
            <View style={[styles.breakdownRow, { marginBottom: 0 }]}>
              <View style={styles.breakdownItem}>
                <Text style={[styles.breakdownCount, { color: '#059669' }]}>
                  {userStats.completedDeliveries}
                </Text>
                <Text style={styles.breakdownLabel}>Completed</Text>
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

        {/* Section 2: Active Traveler Journey Overview (Only Traveler Trips - Clean Background without duplicate overlap) */}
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

          {/* Traveler Route Card populated with real backend journey or clean empty state */}
          {activeTrip ? (
            <TouchableOpacity
              style={styles.routeCard}
              onPress={() => onNavigateTab('trips')}
              activeOpacity={0.9}
            >
              {/* Subtle Elegant Gradient Accent */}
              <LinearGradient
                colors={['rgba(240, 253, 250, 0.95)', 'rgba(255, 255, 255, 1)']}
                style={StyleSheet.absoluteFill}
              />

              {/* Top Journey Badge & Available Space */}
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
                {/* Origin City */}
                <View style={styles.routeStationCol}>
                  <Text style={styles.airportCodeText}>{displayFromCode}</Text>
                  <Text style={styles.cityNameText} numberOfLines={1}>
                    {displayFromCity}
                  </Text>
                </View>

                {/* Center Flight Graphic with Teal Circle Plane */}
                <View style={styles.flightGraphicCenter}>
                  <Text style={styles.dottedPath}>• • • • •</Text>
                  <View style={styles.planeCircleBadge}>
                    <Ionicons name="airplane" size={16} color="#089A8D" />
                  </View>
                  <Text style={styles.dottedPath}>• • • • •</Text>
                </View>

                {/* Destination City */}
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
                <Ionicons name="airplane-outline" size={26} color="#0D9488" />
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

        {/* Section 3: Active Sender Parcel Requests (Only Sender Packages) */}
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

              {/* Top Badge & Weight */}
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
                {/* Pickup City */}
                <View style={styles.routeStationCol}>
                  <Text style={styles.airportCodeText}>{senderFromCode}</Text>
                  <Text style={styles.cityNameText} numberOfLines={1}>
                    {senderFromCity}
                  </Text>
                </View>

                {/* Center Graphic with Parcel Box */}
                <View style={styles.flightGraphicCenter}>
                  <Text style={styles.dottedPath}>• • • • •</Text>
                  <View style={[styles.planeCircleBadge, { backgroundColor: '#FEF3C7' }]}>
                    <Ionicons name="cube" size={16} color="#D97706" />
                  </View>
                  <Text style={styles.dottedPath}>• • • • •</Text>
                </View>

                {/* Dropoff City */}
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
                <Ionicons name="cube-outline" size={26} color="#D97706" />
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

      {/* KYC Validation Modal */}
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
    backgroundColor: '#F8FCFB',
  },
  scrollContent: {
    paddingBottom: verticalScale(110),
  },
  header: {
    borderBottomLeftRadius: scale(32),
    borderBottomRightRadius: scale(32),
    overflow: 'hidden',
    backgroundColor: '#033D37',
    ...Shadows.cardHover,
  },
  headerGradient: {
    paddingHorizontal: scale(18),
    paddingBottom: verticalScale(22),
    position: 'relative',
  },
  headerPlaneArtWrap: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? verticalScale(52) : verticalScale(44),
    right: scale(-28),
    width: scale(220),
    height: verticalScale(165),
    opacity: 0.14,
    zIndex: 1,
  },
  headerPlaneArt: {
    width: '100%',
    height: '100%',
  },
  topUtilityBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
    zIndex: 3,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: verticalScale(5),
    paddingHorizontal: scale(11),
    borderRadius: BorderRadius.full,
  },
  brandPillText: {
    fontSize: fontScale(11.5),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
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
  },
  dockActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(4),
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
  greetingBlock: {
    marginBottom: verticalScale(10),
    zIndex: 2,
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
  statusBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    marginBottom: verticalScale(16),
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
    fontSize: fontScale(10.5),
    fontWeight: '700',
    color: '#2DD4BF',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    paddingVertical: verticalScale(4),
    paddingHorizontal: scale(10),
    borderRadius: BorderRadius.full,
    gap: scale(5),
  },
  ratingText: {
    fontSize: fontScale(10.5),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: scale(8),
    zIndex: 2,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: scale(16),
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: verticalScale(11),
    paddingHorizontal: scale(6),
    alignItems: 'center',
  },
  statIconBox: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  statValue: {
    fontSize: fontScale(18),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statSub: {
    fontSize: fontScale(9.5),
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    marginTop: verticalScale(2),
  },
  sectionContainer: {
    marginTop: verticalScale(18),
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
    fontSize: fontScale(16.5),
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -0.3,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: scale(10),
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: scale(20),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    overflow: 'hidden',
    ...Shadows.card,
  },
  actionArtBox: {
    height: verticalScale(78),
    backgroundColor: '#F3FCFA',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E6FAF6',
  },
  actionArtImage: {
    width: '90%',
    height: '80%',
  },
  actionCardContent: {
    padding: scale(10),
    alignItems: 'center',
  },
  actionCardTitle: {
    fontSize: fontScale(14),
    fontWeight: '800',
    color: '#062738',
    marginBottom: verticalScale(3),
    textAlign: 'center',
  },
  actionCardSubtitle: {
    fontSize: fontScale(10.5),
    color: '#64748B',
    textAlign: 'center',
    lineHeight: fontScale(14.5),
    marginBottom: verticalScale(10),
    minHeight: verticalScale(42),
  },
  actionSolidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#089A8D',
    paddingVertical: verticalScale(9),
    paddingHorizontal: scale(10),
    borderRadius: scale(12),
    width: '100%',
    gap: scale(5),
    ...Shadows.card,
  },
  actionSolidBtnText: {
    color: '#FFFFFF',
    fontSize: fontScale(11.5),
    fontWeight: '800',
  },
  actionOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#CCF5EF',
    paddingVertical: verticalScale(9),
    paddingHorizontal: scale(10),
    borderRadius: scale(12),
    width: '100%',
    gap: scale(5),
  },
  actionOutlineBtnText: {
    color: '#034C45',
    fontSize: fontScale(11.5),
    fontWeight: '800',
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
    padding: scale(20),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  emptyIconCircle: {
    width: scale(48),
    height: scale(48),
    borderRadius: scale(24),
    backgroundColor: '#E6FAF6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(8),
  },
  emptyJourneyTitle: {
    fontSize: fontScale(15),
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
  routeBgArtWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: verticalScale(65),
    opacity: 0.12,
  },
  routeBgArt: {
    width: '100%',
    height: '100%',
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
    letterSpacing: 2,
    fontSize: fontScale(9),
  },
  planeCircleBadge: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(16),
    backgroundColor: '#CCF5EF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: scale(10),
  },
  userStatCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    padding: scale(13),
    ...Shadows.card,
  },
  userStatTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(8),
  },
  userStatIconWrap: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(10),
    justifyContent: 'center',
    alignItems: 'center',
  },
  userStatBadgeText: {
    fontSize: fontScale(9.5),
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.4,
  },
  userStatValue: {
    fontSize: fontScale(21),
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.4,
  },
  userStatLabel: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#334155',
    marginTop: verticalScale(2),
  },
  userStatMeta: {
    fontSize: fontScale(10.5),
    fontWeight: '600',
    color: '#64748B',
    marginTop: verticalScale(2),
  },
  statsSummaryCard: {
    marginTop: verticalScale(10),
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    padding: scale(14),
    ...Shadows.card,
  },
  statsSummaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(8),
  },
  trustTierChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(3),
    borderRadius: scale(8),
    gap: scale(4),
  },
  trustTierChipText: {
    fontSize: fontScale(10),
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.3,
  },
  trustScoreRatioText: {
    fontSize: fontScale(11.5),
    fontWeight: '600',
    color: '#64748B',
  },
  trustProgressTrack: {
    height: verticalScale(7),
    backgroundColor: '#E2E8F0',
    borderRadius: scale(4),
    overflow: 'hidden',
    marginBottom: verticalScale(12),
  },
  trustProgressFill: {
    height: '100%',
    backgroundColor: '#089A8D',
    borderRadius: scale(4),
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: scale(12),
    paddingVertical: verticalScale(9),
    paddingHorizontal: scale(6),
    marginBottom: verticalScale(10),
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
    backgroundColor: '#E2E8F0',
  },
  statsFooterMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: scale(6),
  },
  statsFooterMetaText: {
    fontSize: fontScale(10.5),
    fontWeight: '600',
    color: '#475569',
  },
  statsFooterDot: {
    fontSize: fontScale(10.5),
    color: '#CBD5E1',
  },
});
