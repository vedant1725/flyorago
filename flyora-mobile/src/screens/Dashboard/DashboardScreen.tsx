import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Animated,
  Easing,
  Pressable,
  StyleProp,
  ViewStyle,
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
  onViewAllTrips?: () => void;
  onViewAllShipments?: () => void;
  unreadNotificationsCount?: number;
  unreadMessagesCount?: number;
}

interface RecentTxPreview {
  id: string;
  description: string;
  date: string;
  type: 'credit' | 'debit';
  category: string;
  amount: number;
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
  deliveredCount: number;
  walletBalance: number;
  escrowBalance: number;
  totalEarnings: number;
  recentTxs: RecentTxPreview[];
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

/**
 * Tactile MNC-grade Spring Pressable for crisp Google/Meta micro-interactions
 */
const SpringButton: React.FC<{
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ onPress, style, children }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      tension: 260,
      friction: 16,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 220,
      friction: 12,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTab,
  onOpenChat,
  onOpenNotifications,
  onOpenTrust,
  onPostTrip,
  onPostShipment,
  onViewAllTrips,
  onViewAllShipments,
  unreadNotificationsCount = 2,
  unreadMessagesCount = 0,
}) => {
  const { user, kycStatus } = useAuth();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);

  // Instantly initialize state from memory cache so there is ZERO delay upon login/tab switch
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
  const [deliveredCount, setDeliveredCount] = useState<number>(() => cachedDashboardData?.deliveredCount || 0);

  // Live Wallet Metrics (compact strip at bottom of Home)
  const [walletBalance, setWalletBalance] = useState<number>(() => cachedDashboardData?.walletBalance || 0);
  const [escrowBalance, setEscrowBalance] = useState<number>(() => cachedDashboardData?.escrowBalance || 0);
  const [totalEarnings, setTotalEarnings] = useState<number>(() => cachedDashboardData?.totalEarnings || 0);
  const [recentTxs, setRecentTxs] = useState<RecentTxPreview[]>(() => cachedDashboardData?.recentTxs || []);

  // KYC Guard Modal state
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [kycActionTitle, setKycActionTitle] = useState('This feature');

  const isKycApproved = (kycStatus || user?.kycStatus || '').toUpperCase() === 'APPROVED';

  // ── 60FPS Native Driver MNC Animations ──────────────────────────────────────
  const enterAnim1 = useRef(new Animated.Value(0)).current;
  const enterAnim2 = useRef(new Animated.Value(0)).current;
  const enterAnim3 = useRef(new Animated.Value(0)).current;
  const enterAnim4 = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const planeGlideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Staggered spring entrance for Home sections
    Animated.stagger(75, [
      Animated.spring(enterAnim1, { toValue: 1, tension: 70, friction: 10, useNativeDriver: true }),
      Animated.spring(enterAnim2, { toValue: 1, tension: 70, friction: 10, useNativeDriver: true }),
      Animated.spring(enterAnim3, { toValue: 1, tension: 70, friction: 10, useNativeDriver: true }),
      Animated.spring(enterAnim4, { toValue: 1, tension: 70, friction: 10, useNativeDriver: true }),
    ]).start();

    // Continuous subtle shimmer sweep across primary CTA & Wallet bar
    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(1400),
      ])
    );

    // Live radar dot heartbeat pulse
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.55,
          duration: 950,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 950,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    // Smooth plane flight glide
    const planeLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(planeGlideAnim, {
          toValue: 4,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(planeGlideAnim, {
          toValue: -4,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    shimmerLoop.start();
    pulseLoop.start();
    planeLoop.start();

    return () => {
      shimmerLoop.stop();
      pulseLoop.stop();
      planeLoop.stop();
    };
  }, [enterAnim1, enterAnim2, enterAnim3, enterAnim4, shimmerAnim, pulseAnim, planeGlideAnim]);

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 320],
  });

  const makeSectionStyle = (anim: Animated.Value) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0],
        }),
      },
    ],
  });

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
      const [overviewRes, trustRes, walletRes, txRes] = await Promise.all([
        apiFetch('/api/user/dashboard-overview/'),
        apiFetch('/api/trust/profile/'),
        apiFetch('/api/wallet/summary'),
        apiFetch('/api/wallet/transactions'),
      ]);

      let parsedTrips: Trip[] = cachedDashboardData?.trips || [];
      let parsedActiveTrip: any = cachedDashboardData?.activeTrip || null;
      let parsedActiveSenderRequest: any = cachedDashboardData?.activeSenderRequest || null;
      let parsedActiveTripCount = cachedDashboardData?.activeTripCount || 0;
      let parsedShipments: Shipment[] = cachedDashboardData?.shipments || [];
      let parsedPendingCount = cachedDashboardData?.pendingCount || 0;
      let parsedDeliveredCount = cachedDashboardData?.deliveredCount || 0;
      let parsedTrustScore = cachedDashboardData?.trustScore || 850;
      let parsedWalletBal = cachedDashboardData?.walletBalance || 0;
      let parsedEscrowBal = cachedDashboardData?.escrowBalance || 0;
      let parsedTotalEarnings = cachedDashboardData?.totalEarnings || 0;
      let parsedRecentTxs: RecentTxPreview[] = cachedDashboardData?.recentTxs || [];

      if (overviewRes.success && overviewRes.data) {
        const data = overviewRes.data;

        if (Array.isArray(data.trips)) {
          parsedTrips = data.trips;
          setTrips(data.trips);

          parsedActiveTrip = data.trips.find(
            (t: any) =>
              t.airline !== 'SENDER_REQUEST' &&
              ['ACTIVE', 'IN_TRANSIT', 'CONFIRMED', 'REQUEST_CREATED'].includes(String(t.status || '').toUpperCase().trim())
          ) || null;
          setActiveTrip(parsedActiveTrip);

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

        if (data.trustProfile?.score) {
          parsedTrustScore = data.trustProfile.score;
          setTrustScore(data.trustProfile.score);
        }

        if (Array.isArray(data.bookings)) {
          parsedShipments = data.bookings;
          setShipments(data.bookings);
          parsedPendingCount = data.bookings.filter(
            (b: any) => b.status === 'Pending' || b.status === 'REQUEST_CREATED' || b.status === 'REQUEST_SENT'
          ).length;
          setPendingCount(parsedPendingCount);

          parsedDeliveredCount = data.bookings.filter(
            (b: any) => b.status === 'DELIVERED' || b.status === 'PAYMENT_RELEASED'
          ).length;
          setDeliveredCount(parsedDeliveredCount);
        } else {
          parsedShipments = [];
          parsedPendingCount = 0;
          parsedDeliveredCount = 0;
          setShipments([]);
          setPendingCount(0);
          setDeliveredCount(0);
        }
      }

      if (trustRes?.success && trustRes.data) {
        const tData = trustRes.data?.data ? trustRes.data.data : trustRes.data;
        if (typeof tData.score === 'number') {
          parsedTrustScore = tData.score;
          setTrustScore(tData.score);
        }
      }

      if (walletRes?.success && walletRes.data) {
        parsedWalletBal = parseFloat(walletRes.data.balance_available) || 0;
        parsedEscrowBal = parseFloat(walletRes.data.balance_escrow) || 0;
        parsedTotalEarnings = typeof walletRes.data.total_earnings === 'number'
          ? walletRes.data.total_earnings
          : (parseFloat(walletRes.data.total_earnings) || 0);
        setWalletBalance(parsedWalletBal);
        setEscrowBalance(parsedEscrowBal);
        setTotalEarnings(parsedTotalEarnings);
      }

      const rawTxs = Array.isArray((txRes as any)?.results)
        ? (txRes as any).results
        : (Array.isArray((txRes as any)?.data?.results)
          ? (txRes as any).data.results
          : (Array.isArray((txRes as any)?.data) ? (txRes as any).data : []));

      if (Array.isArray(rawTxs)) {
        parsedRecentTxs = rawTxs.slice(0, 1).map((t: any) => {
          const typeStr = (t.type || '').trim();
          const isCredit = ['Deposit', 'Payment Received', 'Refund', 'Escrow Release'].includes(typeStr);
          return {
            id: `#TXN${t.id}`,
            description: t.description || 'Wallet transaction',
            date: t.createdAt || 'Recent',
            category: typeStr || 'Transaction',
            type: isCredit ? 'credit' : 'debit',
            amount: parseFloat(t.amount) || 0,
          };
        });
        setRecentTxs(parsedRecentTxs);
      }

      cachedDashboardData = {
        trips: parsedTrips,
        shipments: parsedShipments,
        trustScore: parsedTrustScore,
        activeTrip: parsedActiveTrip,
        activeSenderRequest: parsedActiveSenderRequest,
        pendingCount: parsedPendingCount,
        activeTripCount: parsedActiveTripCount,
        deliveredCount: parsedDeliveredCount,
        walletBalance: parsedWalletBal,
        escrowBalance: parsedEscrowBal,
        totalEarnings: parsedTotalEarnings,
        recentTxs: parsedRecentTxs,
      };
    } catch {
      // Keep cached state safely when offline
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
  const tripRate = activeTrip?.price_per_kg || '10';
  const journeyDate = activeTrip?.departure_date || '';

  const senderFromCode = activeSenderRequest ? getAirportCode(activeSenderRequest.from_location, 'AMD') : '';
  const senderFromCity = activeSenderRequest ? getCityName(activeSenderRequest.from_location, '') : '';
  const senderToCode = activeSenderRequest ? getAirportCode(activeSenderRequest.to_location, 'STV') : '';
  const senderToCity = activeSenderRequest ? getCityName(activeSenderRequest.to_location, '') : '';
  const senderWeight = activeSenderRequest?.capacity_weight || '1.0';
  const senderDate = activeSenderRequest?.departure_date || 'Flexible';

  const formatMoney = (val: number) =>
    hideBalance
      ? '••••••'
      : `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const latestTx = recentTxs[0];

  return (
    <View style={styles.container}>
      {/* ── Fixed Top MNC Command Header ── */}
      <View style={styles.header}>
        <LinearGradient
          colors={['#022C28', '#054F47', '#089A8D']}
          locations={[0, 0.5, 1]}
          style={[styles.headerGradient, { paddingTop: getSafeHeaderPaddingTop(insets.top) }]}
        >
          <View style={styles.headerPlaneArtWrap} pointerEvents="none">
            <ExpoImage
              source={require('../../../assets/images/home-header-plane.png')}
              style={styles.headerPlaneArt}
              contentFit="contain"
              priority="high"
              cachePolicy="memory-disk"
            />
          </View>

          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={styles.topGreetingCol}>
              <Text style={styles.welcomeGreeting} numberOfLines={1}>
                Welcome Back,
              </Text>
              <View style={styles.nameRow}>
                <Text
                  style={styles.userName}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {firstName}!
                </Text>
                <Ionicons name="checkmark-circle" size={19} color="#2DD4BF" />
              </View>
            </View>

            <View style={styles.headerIconsRow}>
              <TouchableOpacity
                style={styles.headerIconButton}
                onPress={onOpenNotifications || (() => onNavigateTab('notifications'))}
                activeOpacity={0.8}
              >
                <Ionicons name="notifications" size={19} color="#FFFFFF" />
                {unreadNotificationsCount > 0 && (
                  <View style={styles.notifBadge}>
                    <Text style={styles.notifBadgeText}>
                      {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerIconButton}
                onPress={onOpenChat || (() => onNavigateTab('chat'))}
                activeOpacity={0.8}
              >
                <Ionicons name="chatbubble-ellipses" size={19} color="#FFFFFF" />
                {unreadMessagesCount > 0 && (
                  <View style={styles.messengerBadge}>
                    <Text style={styles.messengerBadgeText}>
                      {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Status Strip: KYC + Trust Score */}
          <View style={styles.statusBadgesRow}>
            <TouchableOpacity
              style={styles.kycVerifiedPill}
              onPress={() => onNavigateTab('kyc')}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isKycApproved ? 'shield-checkmark' : 'alert-circle'}
                size={13}
                color={isKycApproved ? '#2DD4BF' : '#FBBF24'}
              />
              <Text style={styles.kycVerifiedText} numberOfLines={1}>
                {isKycApproved ? 'KYC Verified' : 'Verify KYC'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ratingPill}
              onPress={onOpenTrust || (() => onNavigateTab('trust'))}
              activeOpacity={0.8}
            >
              <Ionicons name="star" size={12} color="#FBBF24" />
              <Text style={styles.ratingText} numberOfLines={1}>
                Trust Score: {trustScore}/1000
              </Text>
              <Ionicons name="chevron-forward" size={11} color="rgba(255, 255, 255, 0.7)" />
            </TouchableOpacity>
          </View>

          {/* Compact 3-Metric Header KPI Strip */}
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={styles.statCard}
              onPress={onViewAllTrips || (() => onNavigateTab('trips'))}
              activeOpacity={0.85}
            >
              <View style={styles.statTopRow}>
                <Ionicons name="airplane" size={14} color="#5EEAD4" />
                <Text style={styles.statValue} numberOfLines={1}>
                  {String(activeTripCount).padStart(2, '0')}
                </Text>
              </View>
              <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                Active Trips
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.statCard}
              onPress={onViewAllShipments || (() => onNavigateTab('shipments'))}
              activeOpacity={0.85}
            >
              <View style={styles.statTopRow}>
                <Ionicons name="cube" size={14} color="#FCD34D" />
                <Text style={styles.statValue} numberOfLines={1}>
                  {String(pendingCount).padStart(2, '0')}
                </Text>
              </View>
              <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                Pending Orders
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.statCard}
              onPress={onOpenTrust || (() => onNavigateTab('trust'))}
              activeOpacity={0.85}
            >
              <View style={styles.statTopRow}>
                <Ionicons name="shield-checkmark" size={14} color="#34D399" />
                <Text style={styles.statValue} numberOfLines={1}>
                  {trustScore}
                </Text>
              </View>
              <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                AI Live Score
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>

      {/* ── Scrollable Body ── */}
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
        {/* 1. QUICK ACTIONS (DIRECTLY AT TOP — Opens Exact Create Parcel / Create Trip / All Trips / All Parcels Pages) */}
        <Animated.View style={[styles.sectionContainer, makeSectionStyle(enterAnim1)]}>
          <View style={styles.sectionHeader}>
            <View style={styles.tealAccentBar} />
            <Text style={styles.sectionTitle} numberOfLines={1}>
              Quick Actions
            </Text>
          </View>

          {/* Compact Primary Split Action Buttons with Spring & Shimmer */}
          <View style={styles.compactActionsRow}>
            {/* Direct -> CreateSenderRequestScreen */}
            <SpringButton
              style={styles.compactActionWrap}
              onPress={() => handleGuardedAction('shipment')}
            >
              <View style={styles.primaryActionBtn}>
                <LinearGradient
                  colors={['#089A8D', '#056F65']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.primaryActionGrad}
                >
                  {/* Animated Specular Shimmer Sweep */}
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.shimmerBeam,
                      { transform: [{ translateX: shimmerTranslate }, { rotate: '22deg' }] },
                    ]}
                  />
                  <View style={styles.compactIconBubbleDark}>
                    <Ionicons name="paper-plane" size={16} color="#FFFFFF" />
                  </View>
                  <View style={styles.compactBtnTextCol}>
                    <Text
                      style={styles.compactPrimaryTitle}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                    >
                      Send Parcel
                    </Text>
                    <Text style={styles.compactPrimarySub} numberOfLines={1}>
                      Create parcel
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward" size={14} color="rgba(255,255,255,0.9)" />
                </LinearGradient>
              </View>
            </SpringButton>

            {/* Direct -> CreateTripScreen */}
            <SpringButton
              style={styles.compactActionWrap}
              onPress={() => handleGuardedAction('trip')}
            >
              <View style={styles.secondaryActionBtn}>
                <View style={styles.compactIconBubbleMint}>
                  <Ionicons name="airplane" size={16} color="#089A8D" />
                </View>
                <View style={styles.compactBtnTextCol}>
                  <Text
                    style={styles.compactSecondaryTitle}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    Create Trip
                  </Text>
                  <Text style={styles.compactSecondarySub} numberOfLines={1}>
                    Share luggage
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={14} color="#089A8D" />
              </View>
            </SpringButton>
          </View>

          {/* 4-Pill Direct Shortcut Dock */}
          <View style={styles.shortcutStrip}>
            <SpringButton
              style={styles.shortcutChip}
              onPress={onViewAllTrips || (() => onNavigateTab('trips'))}
            >
              <View style={styles.shortcutInner}>
                <View style={[styles.shortcutCircle, { backgroundColor: '#E6FAF6' }]}>
                  <Ionicons name="compass" size={17} color="#089A8D" />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                  My Trips
                </Text>
              </View>
            </SpringButton>

            <SpringButton
              style={styles.shortcutChip}
              onPress={onViewAllShipments || (() => onNavigateTab('shipments'))}
            >
              <View style={styles.shortcutInner}>
                <View style={[styles.shortcutCircle, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="cube" size={17} color="#D97706" />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                  My Parcels
                </Text>
              </View>
            </SpringButton>

            <SpringButton
              style={styles.shortcutChip}
              onPress={onOpenChat || (() => onNavigateTab('chat'))}
            >
              <View style={styles.shortcutInner}>
                <View style={[styles.shortcutCircle, { backgroundColor: '#EDE9FE' }]}>
                  <Ionicons name="chatbubbles" size={16} color="#6D28D9" />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                  Messages
                </Text>
              </View>
            </SpringButton>

            <SpringButton
              style={styles.shortcutChip}
              onPress={onOpenTrust || (() => onNavigateTab('trust'))}
            >
              <View style={styles.shortcutInner}>
                <View style={[styles.shortcutCircle, { backgroundColor: '#DBEAFE' }]}>
                  <Ionicons name="ribbon" size={17} color="#2563EB" />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                  AI Trust
                </Text>
              </View>
            </SpringButton>
          </View>
        </Animated.View>

        {/* 2. ACTIVE TRAVELER JOURNEY (View All opens AllTravelerTripsScreen directly) */}
        <Animated.View style={[styles.sectionContainer, makeSectionStyle(enterAnim2)]}>
          <View style={styles.routesHeaderRow}>
            <View style={styles.routesHeaderLeft}>
              <View style={styles.tealAccentBar} />
              <Text
                style={styles.sectionTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                Active Traveler Journey
              </Text>
            </View>

            <TouchableOpacity
              style={styles.viewAllTouchable}
              onPress={onViewAllTrips || (() => onNavigateTab('trips'))}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={styles.viewAllText} numberOfLines={1}>
                View All ({activeTripCount}) &gt;
              </Text>
            </TouchableOpacity>
          </View>

          {activeTrip ? (
            <SpringButton onPress={onViewAllTrips || (() => onNavigateTab('trips'))}>
              <View style={styles.routeCard}>
                <LinearGradient
                  colors={['rgba(240, 253, 250, 0.96)', 'rgba(255, 255, 255, 1)']}
                  style={StyleSheet.absoluteFill}
                />

                <View style={styles.journeyTopBadgeRow}>
                  <View style={styles.journeyStatusBadge}>
                    <Animated.View
                      style={[
                        styles.greenPulseDot,
                        { transform: [{ scale: pulseAnim }] },
                      ]}
                    />
                    <Text style={styles.journeyBadgeText} numberOfLines={1} ellipsizeMode="tail">
                      TRAVELER ROUTE • {journeyDate || 'UPCOMING'}
                    </Text>
                  </View>

                  <View style={styles.availableSpacePill}>
                    <Text style={styles.spaceLabel} numberOfLines={1}>
                      AVAILABLE
                    </Text>
                    <Text style={styles.spaceValue} numberOfLines={1}>
                      {availableCapacity} KG
                    </Text>
                  </View>
                </View>

                <View style={styles.routeContentRow}>
                  <View style={styles.routeStationCol}>
                    <Text style={styles.airportCodeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {displayFromCode}
                    </Text>
                    <Text style={styles.cityNameText} numberOfLines={1}>
                      {displayFromCity}
                    </Text>
                  </View>

                  <View style={styles.flightGraphicCenter}>
                    <Text style={styles.dottedPath}>• • •</Text>
                    <Animated.View
                      style={[
                        styles.planeCircleBadge,
                        { transform: [{ translateX: planeGlideAnim }] },
                      ]}
                    >
                      <Ionicons name="airplane" size={16} color="#089A8D" />
                    </Animated.View>
                    <Text style={styles.dottedPath}>• • •</Text>
                  </View>

                  <View style={[styles.routeStationCol, { alignItems: 'flex-end' }]}>
                    <Text style={styles.airportCodeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {displayToCode}
                    </Text>
                    <Text style={styles.cityNameText} numberOfLines={1}>
                      {displayToCity}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooterStrip}>
                  <Text style={styles.cardFooterRate} numberOfLines={1}>
                    Rate: ₹{tripRate}/kg • {deliveredCount} Delivered
                  </Text>
                  <Text style={styles.cardFooterAction} numberOfLines={1}>
                    All Trips &gt;
                  </Text>
                </View>
              </View>
            </SpringButton>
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
        </Animated.View>

        {/* 3. ACTIVE SENDER PARCEL REQUEST (View All opens AllSenderShipmentsScreen directly) */}
        <Animated.View style={[styles.sectionContainer, makeSectionStyle(enterAnim3)]}>
          <View style={styles.routesHeaderRow}>
            <View style={styles.routesHeaderLeft}>
              <View style={[styles.tealAccentBar, { backgroundColor: '#F59E0B' }]} />
              <Text
                style={styles.sectionTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                Active Sender Parcel Request
              </Text>
            </View>

            <TouchableOpacity
              style={styles.viewAllTouchable}
              onPress={onViewAllShipments || (() => onNavigateTab('shipments'))}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={styles.viewAllText} numberOfLines={1}>
                View All &gt;
              </Text>
            </TouchableOpacity>
          </View>

          {activeSenderRequest ? (
            <SpringButton onPress={onViewAllShipments || (() => onNavigateTab('shipments'))}>
              <View style={styles.routeCard}>
                <LinearGradient
                  colors={['rgba(255, 251, 235, 0.96)', 'rgba(255, 255, 255, 1)']}
                  style={StyleSheet.absoluteFill}
                />

                <View style={styles.journeyTopBadgeRow}>
                  <View style={[styles.journeyStatusBadge, { backgroundColor: '#FEF3C7' }]}>
                    <Animated.View
                      style={[
                        styles.greenPulseDot,
                        { backgroundColor: '#F59E0B', transform: [{ scale: pulseAnim }] },
                      ]}
                    />
                    <Text
                      style={[styles.journeyBadgeText, { color: '#B45309' }]}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      SENDER PARCEL • {senderDate}
                    </Text>
                  </View>

                  <View style={[styles.availableSpacePill, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                    <Text style={styles.spaceLabel} numberOfLines={1}>
                      PARCEL WT
                    </Text>
                    <Text style={[styles.spaceValue, { color: '#D97706' }]} numberOfLines={1}>
                      {senderWeight} KG
                    </Text>
                  </View>
                </View>

                <View style={styles.routeContentRow}>
                  <View style={styles.routeStationCol}>
                    <Text style={styles.airportCodeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {senderFromCode}
                    </Text>
                    <Text style={styles.cityNameText} numberOfLines={1}>
                      {senderFromCity}
                    </Text>
                  </View>

                  <View style={styles.flightGraphicCenter}>
                    <Text style={styles.dottedPath}>• • •</Text>
                    <View style={[styles.planeCircleBadge, { backgroundColor: '#FEF3C7' }]}>
                      <Ionicons name="cube" size={16} color="#D97706" />
                    </View>
                    <Text style={styles.dottedPath}>• • •</Text>
                  </View>

                  <View style={[styles.routeStationCol, { alignItems: 'flex-end' }]}>
                    <Text style={styles.airportCodeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {senderToCode}
                    </Text>
                    <Text style={styles.cityNameText} numberOfLines={1}>
                      {senderToCity}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooterStrip}>
                  <Text style={[styles.cardFooterRate, { color: '#B45309' }]} numberOfLines={1}>
                    Escrow Protected Match
                  </Text>
                  <Text style={[styles.cardFooterAction, { color: '#D97706' }]} numberOfLines={1}>
                    Find Traveler &gt;
                  </Text>
                </View>
              </View>
            </SpringButton>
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
        </Animated.View>

        {/* 4. LAST SECTION: COMPACT SLEEK MNC WALLET & ESCROW STRIP */}
        <Animated.View style={[styles.sectionContainer, makeSectionStyle(enterAnim4)]}>
          <SpringButton onPress={() => onNavigateTab('wallet')}>
            <View style={styles.compactWalletCard}>
              <LinearGradient
                colors={['#071E2E', '#083D44', '#0B5E58']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.compactWalletGradient}
              >
                {/* Animated Shimmer Sweep */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.shimmerBeam,
                    { transform: [{ translateX: shimmerTranslate }, { rotate: '20deg' }] },
                  ]}
                />

                <View style={styles.compactWalletRow}>
                  <View style={styles.compactWalletIcon}>
                    <Ionicons name="wallet" size={18} color="#2DD4BF" />
                  </View>

                  <View style={styles.compactWalletInfo}>
                    <View style={styles.compactWalletLabelRow}>
                      <Text style={styles.compactWalletTitle} numberOfLines={1}>
                        Flyora Wallet
                      </Text>
                      <TouchableOpacity
                        onPress={() => setHideBalance((prev) => !prev)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name={hideBalance ? 'eye-off-outline' : 'eye-outline'}
                          size={13}
                          color="#99F6E4"
                        />
                      </TouchableOpacity>
                    </View>
                    <Text
                      style={styles.compactWalletBalance}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                    >
                      {formatMoney(walletBalance)}
                    </Text>
                  </View>

                  <View style={styles.compactWalletRight}>
                    <View style={styles.compactEscrowBadge}>
                      <Text style={styles.compactEscrowText} numberOfLines={1}>
                        Escrow {hideBalance ? '••' : `₹${Math.round(escrowBalance)}`}
                      </Text>
                    </View>
                    <View style={styles.compactOpenPill}>
                      <Text style={styles.compactOpenText} numberOfLines={1}>
                        Wallet
                      </Text>
                      <Ionicons name="arrow-forward" size={11} color="#062738" />
                    </View>
                  </View>
                </View>

                {latestTx ? (
                  <View style={styles.compactWalletTicker}>
                    <Ionicons
                      name={latestTx.type === 'credit' ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={12}
                      color={latestTx.type === 'credit' ? '#34D399' : '#FCD34D'}
                    />
                    <Text style={styles.compactTickerText} numberOfLines={1}>
                      Last: {latestTx.description} ({latestTx.type === 'credit' ? '+' : '-'}₹{latestTx.amount.toFixed(0)})
                    </Text>
                    <Text style={styles.compactEarnedInline} numberOfLines={1}>
                      Earned {hideBalance ? '••' : `₹${Math.round(totalEarnings)}`}
                    </Text>
                  </View>
                ) : null}
              </LinearGradient>
            </View>
          </SpringButton>
        </Animated.View>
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
    backgroundColor: '#F4F8F7',
  },
  scrollContent: {
    paddingBottom: verticalScale(108),
  },
  header: {
    borderBottomLeftRadius: scale(28),
    borderBottomRightRadius: scale(28),
    overflow: 'hidden',
    backgroundColor: '#022C28',
    ...Shadows.cardHover,
  },
  headerGradient: {
    paddingHorizontal: scale(16),
    paddingBottom: verticalScale(16),
    position: 'relative',
  },
  headerPlaneArtWrap: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? verticalScale(16) : verticalScale(8),
    right: scale(-24),
    width: scale(220),
    height: verticalScale(160),
    opacity: 0.18,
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
    gap: scale(8),
    marginBottom: verticalScale(10),
    zIndex: 2,
  },
  topGreetingCol: {
    flex: 1,
    minWidth: 0,
  },
  welcomeGreeting: {
    fontSize: fontScale(12),
    color: '#A7D9D3',
    fontWeight: '600',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    marginTop: verticalScale(1),
  },
  userName: {
    fontSize: fontScale(22),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  headerIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    flexShrink: 0,
  },
  headerIconButton: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(19),
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    minWidth: scale(16),
    height: scale(16),
    borderRadius: scale(8),
    paddingHorizontal: 3,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#022C28',
  },
  notifBadgeText: {
    fontSize: fontScale(8.5),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  messengerBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#2DD4BF',
    width: scale(16),
    height: scale(16),
    borderRadius: scale(8),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#022C28',
  },
  messengerBadgeText: {
    fontSize: fontScale(8.5),
    fontWeight: '900',
    color: '#022C28',
  },
  statusBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: scale(8),
    marginBottom: verticalScale(12),
    zIndex: 2,
  },
  kycVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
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
    flexShrink: 1,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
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
    flexShrink: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: scale(8),
    zIndex: 2,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: verticalScale(8),
    paddingHorizontal: scale(6),
    alignItems: 'center',
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
  },
  statValue: {
    fontSize: fontScale(16),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statSub: {
    fontSize: fontScale(9.5),
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    marginTop: verticalScale(2),
    textAlign: 'center',
  },

  sectionContainer: {
    marginTop: verticalScale(14),
    paddingHorizontal: scale(16),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    marginBottom: verticalScale(9),
  },
  tealAccentBar: {
    width: scale(3.5),
    height: verticalScale(16),
    backgroundColor: '#089A8D',
    borderRadius: scale(2),
    flexShrink: 0,
  },
  sectionTitle: {
    fontSize: fontScale(15.5),
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -0.3,
    flexShrink: 1,
  },

  // Compact MNC Quick Action Buttons + Shimmer
  compactActionsRow: {
    flexDirection: 'row',
    gap: scale(10),
  },
  compactActionWrap: {
    flex: 1,
    minWidth: 0,
  },
  primaryActionBtn: {
    borderRadius: scale(16),
    overflow: 'hidden',
    ...Shadows.card,
  },
  primaryActionGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(11),
    gap: scale(8),
    position: 'relative',
    overflow: 'hidden',
  },
  shimmerBeam: {
    position: 'absolute',
    top: -30,
    bottom: -30,
    width: scale(46),
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  compactIconBubbleDark: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(11),
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  compactBtnTextCol: {
    flex: 1,
    minWidth: 0,
  },
  compactPrimaryTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  compactPrimarySub: {
    fontSize: fontScale(9.5),
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: 1,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: scale(16),
    borderWidth: 1.3,
    borderColor: '#99F6E4',
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(11),
    gap: scale(8),
    ...Shadows.card,
  },
  compactIconBubbleMint: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(11),
    backgroundColor: '#E6FAF6',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  compactSecondaryTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
    color: '#062738',
  },
  compactSecondarySub: {
    fontSize: fontScale(9.5),
    color: '#0F766E',
    fontWeight: '600',
    marginTop: 1,
  },

  // 4-Pill Utility Shortcut Dock
  shortcutStrip: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: scale(16),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: verticalScale(10),
    paddingHorizontal: scale(6),
    marginTop: verticalScale(10),
    ...Shadows.sm,
  },
  shortcutChip: {
    flex: 1,
    minWidth: 0,
  },
  shortcutInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: verticalScale(4),
  },
  shortcutCircle: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: {
    fontSize: fontScale(10.5),
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
  },

  // Route & Parcel Overview Cards
  routesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: scale(8),
    marginBottom: verticalScale(9),
  },
  routesHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  viewAllTouchable: {
    flexShrink: 0,
  },
  viewAllText: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#089A8D',
  },
  routeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
    borderWidth: 1.2,
    borderColor: '#D8F3ED',
    padding: scale(14),
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.card,
  },
  emptyJourneyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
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
    fontSize: fontScale(11),
    color: '#64748B',
    textAlign: 'center',
    lineHeight: fontScale(15.5),
    maxWidth: scale(280),
    marginBottom: verticalScale(10),
  },
  emptyActionBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1.2,
    borderColor: '#99F6E4',
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(7),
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
    gap: scale(8),
    marginBottom: verticalScale(10),
    paddingBottom: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  journeyStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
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
    flexShrink: 0,
  },
  journeyBadgeText: {
    fontSize: fontScale(9.5),
    fontWeight: '800',
    color: '#065F56',
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  availableSpacePill: {
    flexShrink: 0,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCF5EF',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(3),
    borderRadius: scale(8),
    alignItems: 'flex-end',
  },
  spaceLabel: {
    fontSize: fontScale(7.5),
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
    gap: scale(6),
  },
  routeStationCol: {
    flex: 1,
    minWidth: 0,
  },
  airportCodeText: {
    fontSize: fontScale(19),
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.5,
  },
  cityNameText: {
    fontSize: fontScale(11),
    color: '#64748B',
    fontWeight: '600',
    marginTop: verticalScale(1),
  },
  flightGraphicCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    flex: 1,
    justifyContent: 'center',
  },
  dottedPath: {
    color: '#CBD5E1',
    letterSpacing: 1.5,
    fontSize: fontScale(9),
  },
  planeCircleBadge: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    backgroundColor: '#CCF5EF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardFooterStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: scale(8),
    marginTop: verticalScale(10),
    paddingTop: verticalScale(8),
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.06)',
  },
  cardFooterRate: {
    fontSize: fontScale(11),
    fontWeight: '700',
    color: '#0F766E',
    flexShrink: 1,
  },
  cardFooterAction: {
    fontSize: fontScale(11),
    fontWeight: '800',
    color: '#089A8D',
    flexShrink: 0,
  },

  // Compact Last-Section Wallet Pill Bar
  compactWalletCard: {
    borderRadius: scale(18),
    overflow: 'hidden',
    ...Shadows.cardHover,
  },
  compactWalletGradient: {
    paddingHorizontal: scale(13),
    paddingVertical: verticalScale(11),
    position: 'relative',
    overflow: 'hidden',
  },
  compactWalletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
  },
  compactWalletIcon: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(11),
    backgroundColor: 'rgba(45, 212, 191, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  compactWalletInfo: {
    flex: 1,
    minWidth: 0,
  },
  compactWalletLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
  },
  compactWalletTitle: {
    fontSize: fontScale(10),
    fontWeight: '700',
    color: '#99F6E4',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  compactWalletBalance: {
    fontSize: fontScale(19),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginTop: 1,
  },
  compactWalletRight: {
    alignItems: 'flex-end',
    gap: verticalScale(4),
    flexShrink: 0,
  },
  compactEscrowBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: scale(8),
    paddingHorizontal: scale(7),
    paddingVertical: verticalScale(2),
  },
  compactEscrowText: {
    fontSize: fontScale(9.5),
    fontWeight: '700',
    color: '#CCFBF1',
  },
  compactOpenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(3),
    backgroundColor: '#2DD4BF',
    paddingHorizontal: scale(9),
    paddingVertical: verticalScale(4),
    borderRadius: BorderRadius.full,
  },
  compactOpenText: {
    fontSize: fontScale(10.5),
    fontWeight: '800',
    color: '#062738',
  },
  compactWalletTicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    marginTop: verticalScale(8),
    paddingTop: verticalScale(7),
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  compactTickerText: {
    flex: 1,
    minWidth: 0,
    fontSize: fontScale(10),
    color: '#CBD5E1',
    fontWeight: '600',
  },
  compactEarnedInline: {
    fontSize: fontScale(10),
    fontWeight: '800',
    color: '#FCD34D',
    flexShrink: 0,
  },
});
