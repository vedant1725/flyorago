import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  Image,
  Dimensions,
  Platform,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { showAppToast } from '../../components/TopToast';
import { SkeletonList } from '../../components/SkeletonShimmer';
import * as ImagePicker from 'expo-image-picker';
import { FlyoraColors, BorderRadius, Shadows } from '../../constants/theme';
import { apiFetch, extractParcelImages } from '../../services/api';
import { SenderDetailsScreen } from './SenderDetailsScreen';
import { CreateSenderRequestScreen } from './CreateSenderRequestScreen';
import { FindTravelerScreen } from './FindTravelerScreen';
import { AllSenderShipmentsScreen } from './AllSenderShipmentsScreen';
import { LocationAutocompleteInput } from '../../components/LocationAutocompleteInput';
import { DatePickerModal } from '../../components/DatePickerModal';
import { KycValidationModal } from '../../components/KycValidationModal';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { AppAlert as Alert } from '../../components/AppAlertModal';
import { getSafeHeaderPaddingTop, scale, fontScale } from '../../constants/responsive';

const { width } = Dimensions.get('window');

interface ShipmentsScreenProps {
  onOpenChat?: (target?: { userId?: number; userName?: string }) => void;
  onOpenNotifications?: () => void;
  onNavigateToKyc?: () => void;
  launchAction?: { mode: 'create' | 'all'; nonce: number } | null;
  onReturnHome?: () => void;
}

export const ShipmentsScreen: React.FC<ShipmentsScreenProps> = ({
  onOpenChat,
  onOpenNotifications,
  onNavigateToKyc,
  launchAction,
  onReturnHome,
}) => {
  const { user, kycStatus } = useAuth();
  const { symbol: currencySymbol, convertAmount } = useCurrency();
  const insets = useSafeAreaInsets();
  const [requests, setRequests] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [allAvailableTrips, setAllAvailableTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'ACTIVE' | 'IN_TRANSIT' | 'DELIVERED'>('ALL');

  // KYC guard modal
  const [isKycModalOpen, setIsKycModalOpen] = useState<boolean>(false);
  const isKycApproved = (kycStatus || user?.kycStatus || '').toUpperCase() === 'APPROVED';

  const handleStartCreateRequest = () => {
    if (!isKycApproved) {
      setIsKycModalOpen(true);
      return;
    }
    setIsCreateModalOpen(true);
  };

  // Pulse animation for header Create button
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const senderScrollY = useRef(new Animated.Value(0)).current;
  const [showFilters, setShowFilters] = useState(false);
  const [heroHeight, setHeroHeight] = useState(215);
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

  // Subscreen navigation to Parcel Request Details Screen
  const [selectedRequestId, setSelectedRequestId] = useState<number | string | null>(null);
  const [selectedRequestItem, setSelectedRequestItem] = useState<any | null>(null);

  // Full-screen View All Shipments State
  const [isViewAllOpen, setIsViewAllOpen] = useState<boolean>(launchAction?.mode === 'all');

  // Create Request Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(launchAction?.mode === 'create' && isKycApproved);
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
      setSelectedRequestId(null);
      setIsViewAllOpen(false);
      setIsCreateModalOpen(true);
    } else if (launchAction.mode === 'all') {
      launchedFromHomeRef.current = 'all';
      setSelectedRequestId(null);
      setIsCreateModalOpen(false);
      setIsViewAllOpen(true);
    }
  }, [launchAction, isKycApproved]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formPickup, setFormPickup] = useState('');
  const [formDropoff, setFormDropoff] = useState('');
  const [formDeliveryDate, setFormDeliveryDate] = useState('');
  const [formWeight, setFormWeight] = useState('');
  const [formCategory, setFormCategory] = useState('General');
  const [formDescription, setFormDescription] = useState('');
  const [formReceiverName, setFormReceiverName] = useState('');
  const [formReceiverPhone, setFormReceiverPhone] = useState('');
  const [formReceiverAddress, setFormReceiverAddress] = useState('');
  const [packageImages, setPackageImages] = useState<string[]>([]);
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  // Find Matching Traveler Modal State
  const [matchingModalOpen, setMatchingModalOpen] = useState<boolean>(false);
  const [activeRequestToMatch, setActiveRequestToMatch] = useState<any | null>(null);
  const [isSendingMatchRequest, setIsSendingMatchRequest] = useState<boolean>(false);

  // Load Real Data from Backend
  const fetchData = useCallback(async () => {
    try {
      const overviewRes = await apiFetch('/api/sender/dashboard-overview/');
      const data = (overviewRes as any)?.data || {};

      const tripsData = data.trips || [];
      const senderReqs = tripsData.filter((t: any) => t.airline === 'SENDER_REQUEST');
      setRequests(senderReqs);

      const bookingsData = data.bookings || [];
      setBookings(bookingsData);

      if (data.availableTravelers && Array.isArray(data.availableTravelers)) {
        setAllAvailableTrips(data.availableTravelers);
      } else {
        try {
          const tripsRes = await apiFetch('/api/trips/');
          const rawTrips = (tripsRes as any)?.data || tripsRes || [];
          setAllAvailableTrips(Array.isArray(rawTrips) ? rawTrips.filter((t: any) => t.airline !== 'SENDER_REQUEST') : []);
        } catch { }
      }
    } catch (err: any) {
      console.error('Failed to fetch sender data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // Image Picker for Create Request
  const pickImage = async () => {
    if (packageImages.length >= 5) {
      Alert.alert('Limit Reached', 'You can upload maximum 5 photos.');
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera roll permissions are required to upload parcel photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      const base64Uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      setPackageImages(prev => [...prev, base64Uri].slice(0, 5));
    }
  };

  const removeImage = (index: number) => {
    setPackageImages(prev => prev.filter((_, i) => i !== index));
  };

  // Submit New Sender Request
  const handleCreateRequest = async () => {
    if (!formPickup.trim() || !formDropoff.trim() || !formDeliveryDate.trim() || !formWeight.trim()) {
      Alert.alert('Missing Fields', 'Please fill in Pickup Location, Drop-off Location, Delivery Date, and Weight.');
      return;
    }
    if (packageImages.length === 0) {
      Alert.alert('Photo Required', 'Please upload at least 1 photo of the package.');
      return;
    }

    setIsSubmitting(true);
    try {
      const weightNum = parseFloat(formWeight) || 1.0;
      const payload = {
        flight_number: 'REQ',
        airline: 'SENDER_REQUEST',
        aircraft: formCategory,
        from_location: formPickup.trim(),
        to_location: formDropoff.trim(),
        from_airport: (formDescription || 'Parcel').slice(0, 150),
        to_airport: 'N/A',
        departure_date: formDeliveryDate.trim(),
        departure_time: '12:00:00',
        arrival_date: formDeliveryDate.trim(),
        arrival_time: '12:00:00',
        duration: 'N/A',
        terminal_from: (formReceiverName.trim() || 'Receiver').slice(0, 20),
        terminal_to: formReceiverPhone.trim().slice(0, 20),
        receiver_name: formReceiverName.trim(),
        receiver_phone: formReceiverPhone.trim(),
        receiver_address: (formReceiverAddress || formDropoff).trim(),
        notes: JSON.stringify({
          receiver_name: formReceiverName.trim(),
          receiver_phone: formReceiverPhone.trim(),
          receiver_address: (formReceiverAddress || formDropoff).trim(),
        }),
        seats: '1',
        capacity_weight: weightNum,
        accepted_parcel_types: packageImages,
      };

      const res = await apiFetch('/api/trips/', { method: 'POST', body: JSON.stringify(payload) });

      try {
        await apiFetch('/api/bookings/', {
          method: 'POST',
          body: JSON.stringify({
            sender_trip: res.data?.id,
            package_name: `${formCategory || 'General'} Parcel`,
            package_category: formCategory || 'General',
            weight: weightNum,
            reward: 50.0,
            receiver_name: formReceiverName || 'Receiver',
            receiver_phone: formReceiverPhone || '',
            receiver_address: formReceiverAddress || formDropoff.trim(),
          }),
        });
      } catch (e) { }

      showAppToast('success', 'Request Created', 'Parcel request posted successfully!');
      setIsCreateModalOpen(false);
      setFormPickup('');
      setFormDropoff('');
      setFormDeliveryDate('');
      setFormWeight('');
      setFormCategory('General');
      setFormDescription('');
      setFormReceiverName('');
      setFormReceiverPhone('');
      setFormReceiverAddress('');
      setPackageImages([]);
      fetchData();
    } catch (err: any) {
      Alert.alert('Submission Error', err.message || 'Failed to create parcel request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Request
  const handleDeleteRequest = (id: number) => {
    Alert.alert(
      'Cancel Parcel Request',
      'Are you sure you want to cancel this parcel request?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiFetch(`/api/trips/${id}/`, { method: 'DELETE' });
              showAppToast('success', 'Request Cancelled', 'Package request cancelled successfully.');
              setRequests(prev => prev.filter(r => r.id !== id));
              fetchData();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to cancel request.');
            }
          },
        },
      ]
    );
  };

  // Open Matching Traveler Modal
  const handleOpenFindTraveler = async (req: any) => {
    setActiveRequestToMatch(req);
    setMatchingModalOpen(true);
    // Refresh available travelers list from backend when opening modal (just like Web SenderPage fetchTravelers())
    try {
      const tripsRes = await apiFetch('/api/trips/');
      const rawTrips = (tripsRes as any)?.data?.results || (tripsRes as any)?.data || (tripsRes as any)?.results || tripsRes || [];
      if (Array.isArray(rawTrips)) {
        setAllAvailableTrips(rawTrips.filter((t: any) => t.airline !== 'SENDER_REQUEST'));
      }
    } catch (e) {
      console.warn('Could not refresh available travelers:', e);
    }
  };

  // Fuzzy Match Algorithm (same as Web SenderPage)
  const fuzzyMatch = (locA: any, locB: any): boolean => {
    if (!locA || !locB) return false;
    const a = String(locA).toLowerCase().replace(/[().,]/g, ' ').trim();
    const b = String(locB).toLowerCase().replace(/[().,]/g, ' ').trim();
    if (!a || !b) return false;
    if (a === b || a.includes(b) || b.includes(a)) return true;
    const tokensA = a.split(/\s+/).filter((w: string) => w.length >= 3);
    const tokensB = b.split(/\s+/).filter((w: string) => w.length >= 3);
    return tokensA.some((ta: string) => tokensB.some((tb: string) => ta === tb || ta.includes(tb) || tb.includes(ta)));
  };

  // Compute Matching Travelers (EXACT MATCH WITH WEB SENDERPAGE)
  const matchingTravelers = useMemo(() => {
    if (!activeRequestToMatch) return [];
    const reqFrom = String(activeRequestToMatch?.from_location || '').toLowerCase().trim();
    const reqTo = String(activeRequestToMatch?.to_location || '').toLowerCase().trim();
    const reqWeight = parseFloat(activeRequestToMatch?.capacity_weight) || 1.0;

    const currentUserId = user?.id ? String(user.id) : '';
    const currentUserEmail = user?.email ? user.email.toLowerCase().trim() : '';

    const trips = Array.isArray(allAvailableTrips) ? allAvailableTrips : [];
    return trips.filter((t: any) => {
      if (!t || t.airline === 'SENDER_REQUEST') return false;

      // 1. Exclude trips belonging to current user (own requests/trips)
      const tripUserId = t.user ? (typeof t.user === 'object' ? String(t.user.id || '') : String(t.user)) : '';
      if (currentUserId && tripUserId && currentUserId === tripUserId) return false;

      const travelerEmail = (t.traveler_email || (typeof t.user === 'object' ? t.user.email : '') || '').toLowerCase().trim();
      if (currentUserEmail && travelerEmail && currentUserEmail === travelerEmail) return false;

      // 2. Strict matching location check (must match both FROM and TO)
      const fromMatch = fuzzyMatch(t?.from_location || '', reqFrom) || fuzzyMatch(t?.from_airport || '', reqFrom);
      const toMatch = fuzzyMatch(t?.to_location || '', reqTo) || fuzzyMatch(t?.to_airport || '', reqTo);
      if (!fromMatch || !toMatch) return false;

      // 3. Sufficient available baggage space check
      const hasSpace = (parseFloat(t?.available_weight) || 0) >= reqWeight;
      return hasSpace;
    });
  }, [activeRequestToMatch, allAvailableTrips, user]);

  // Send Match Request to Traveler
  const handleSendRequestToTraveler = async (travelerTrip: any) => {
    if (!activeRequestToMatch || isSendingMatchRequest) return;
    setIsSendingMatchRequest(true);
    try {
      const reqWeight = parseFloat(activeRequestToMatch.capacity_weight) || 1;
      const availWeight = parseFloat(travelerTrip.available_weight) || 0;
      const safeWeight = reqWeight > availWeight ? availWeight : reqWeight;

      let recName = '';
      let recPhone = '';
      let recAddr = '';
      try {
        if (activeRequestToMatch.notes) {
          const parsed = typeof activeRequestToMatch.notes === 'string'
            ? JSON.parse(activeRequestToMatch.notes)
            : activeRequestToMatch.notes;
          if (parsed?.receiver_name) recName = String(parsed.receiver_name).trim();
          if (parsed?.receiver_phone) recPhone = String(parsed.receiver_phone).trim();
          if (parsed?.receiver_address) recAddr = String(parsed.receiver_address).trim();
        }
      } catch (e) { }

      const directName = String(activeRequestToMatch.receiver_name || '').trim();
      if (!recName && directName && directName.toLowerCase() !== 'receiver') recName = directName;
      if (!recPhone && activeRequestToMatch.receiver_phone) recPhone = String(activeRequestToMatch.receiver_phone).trim();
      if (!recAddr && activeRequestToMatch.receiver_address) recAddr = String(activeRequestToMatch.receiver_address).trim();

      if (!recName && activeRequestToMatch.terminal_from && !['N/A', 'Receiver'].includes(activeRequestToMatch.terminal_from)) {
        recName = activeRequestToMatch.terminal_from;
      }
      if (!recPhone && activeRequestToMatch.terminal_to && activeRequestToMatch.terminal_to !== 'N/A') {
        recPhone = activeRequestToMatch.terminal_to;
      }
      if (!recAddr) {
        recAddr = activeRequestToMatch.to_location || '';
      }

      const matchImgs = extractParcelImages(
        activeRequestToMatch.parcel_images,
        activeRequestToMatch.accepted_parcel_types
      );

      const payload = {
        trip: travelerTrip.id,
        sender_trip: activeRequestToMatch.id,
        package_name: activeRequestToMatch.aircraft || activeRequestToMatch.package_name || 'Parcel',
        package_category: activeRequestToMatch.aircraft || 'General',
        package_image: matchImgs.length > 0 ? JSON.stringify(matchImgs) : '📦',
        package_images: matchImgs,
        weight: safeWeight > 0 ? safeWeight : 0.1,
        reward: Number((safeWeight * (parseFloat(travelerTrip.price_per_kg) || 10.0)).toFixed(2)),
        receiver_name: recName || 'Receiver',
        receiver_phone: recPhone || '',
        receiver_address: recAddr || '',
      };

      await apiFetch('/api/bookings/', { method: 'POST', body: JSON.stringify(payload) });

      showAppToast('success', 'Request Sent', 'Delivery request sent to traveler successfully!');
      setMatchingModalOpen(false);
      setActiveRequestToMatch(null);
      fetchData();
    } catch (err: any) {
      Alert.alert('Error', 'Failed to send request: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSendingMatchRequest(false);
    }
  };

  // Metrics computation (100% matched with Web SenderPage)
  const inTransitCount = useMemo(() => {
    return bookings.filter((b: any) =>
      b.status === 'IN_TRANSIT' || b.status === 'OUT_FOR_DELIVERY' || b.status === 'ARRIVED'
    ).length;
  }, [bookings]);

  const deliveredCount = useMemo(() => {
    return bookings.filter((b: any) =>
      b.status === 'DELIVERED' || b.status === 'PAYMENT_RELEASED'
    ).length;
  }, [bookings]);

  const pendingCount = useMemo(() => {
    return requests.filter((r: any) => {
      const linkedBk = bookings.find(b =>
        (b.sender_trip && String(b.sender_trip) === String(r.id)) ||
        (b.trip && String(b.trip) === String(r.id)) ||
        (b.trip_details && String(b.trip_details.id) === String(r.id))
      );
      if (!linkedBk) return r.status === 'Active' || !r.status;
      return linkedBk.status === 'PENDING' || linkedBk.status === 'REQUESTED' || r.status === 'Active';
    }).length;
  }, [requests, bookings]);

  const totalSenderSpent = useMemo(() => {
    return bookings.reduce((sum: number, b: any) => {
      const st = String(b?.status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'REJECTED') return sum;
      const amt = Number(b?.total_price ?? b?.amount ?? b?.price ?? 0);
      return sum + (Number.isFinite(amt) ? amt : 0);
    }, 0);
  }, [bookings]);

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    return requests.filter((r: any) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        (r.from_location && r.from_location.toLowerCase().includes(q)) ||
        (r.to_location && r.to_location.toLowerCase().includes(q)) ||
        (r.aircraft && r.aircraft.toLowerCase().includes(q)) ||
        String(r.id).includes(q);

      if (!matchSearch) return false;

      const linkedBk = bookings.find(b =>
        (b.sender_trip && String(b.sender_trip) === String(r.id)) ||
        (b.trip && String(b.trip) === String(r.id)) ||
        (b.trip_details && String(b.trip_details.id) === String(r.id))
      );
      const bStatus = linkedBk?.status || 'PENDING';

      if (selectedFilter === 'ACTIVE') {
        return bStatus === 'PENDING' || bStatus === 'REQUESTED' || bStatus === 'ACCEPTED' || bStatus === 'PAID';
      }
      if (selectedFilter === 'IN_TRANSIT') {
        return bStatus === 'IN_TRANSIT' || bStatus === 'OUT_FOR_DELIVERY' || bStatus === 'PARCEL_VERIFIED';
      }
      if (selectedFilter === 'DELIVERED') {
        return bStatus === 'DELIVERED' || bStatus === 'PAYMENT_RELEASED';
      }
      return true;
    });
  }, [requests, bookings, searchQuery, selectedFilter]);

  // Top 3 active requests for the main screen
  const topActiveRequests = useMemo(() => {
    return filteredRequests.slice(0, 3);
  }, [filteredRequests]);

  // If Create Request view is active, render full-screen CreateSenderRequestScreen matching Traveler UI
  if (isCreateModalOpen) {
    return (
      <CreateSenderRequestScreen
        onBack={() => {
          setIsCreateModalOpen(false);
          if (launchedFromHomeRef.current === 'create' && onReturnHome) {
            launchedFromHomeRef.current = null;
            onReturnHome();
          }
        }}
        onRequestCreated={() => {
          launchedFromHomeRef.current = null;
          setIsCreateModalOpen(false);
          fetchData();
        }}
      />
    );
  }

  // If View All Shipments screen is active, render full-screen AllSenderShipmentsScreen
  if (isViewAllOpen) {
    return (
      <AllSenderShipmentsScreen
        requests={requests}
        bookings={bookings}
        onBack={() => {
          setIsViewAllOpen(false);
          if (launchedFromHomeRef.current === 'all' && onReturnHome) {
            launchedFromHomeRef.current = null;
            onReturnHome();
          }
        }}
        onSelectRequest={(req) => {
          launchedFromHomeRef.current = null;
          setIsViewAllOpen(false);
          setSelectedRequestItem(req);
          setSelectedRequestId(req.id);
        }}
        onFindTraveler={(req) => {
          launchedFromHomeRef.current = null;
          setIsViewAllOpen(false);
          handleOpenFindTraveler(req);
        }}
        onDeleteRequest={handleDeleteRequest}
        onRefresh={fetchData}
        refreshing={loading || refreshing}
        onOpenChat={onOpenChat}
        onCreateRequest={handleStartCreateRequest}
      />
    );
  }

  // If a Parcel Details view is active, render SenderDetailsScreen
  if (selectedRequestId !== null) {
    return (
      <SenderDetailsScreen
        requestId={selectedRequestId}
        initialRequest={selectedRequestItem}
        onBack={() => {
          setSelectedRequestId(null);
          setSelectedRequestItem(null);
          fetchData();
        }}
        onOpenChat={onOpenChat}
      />
    );
  }

  // If Find Matching Traveler view is active, render advanced full-screen FindTravelerScreen with liquid watercolor theme
  if (matchingModalOpen && activeRequestToMatch) {
    return (
        <FindTravelerScreen
          request={activeRequestToMatch}
          matchingTravelers={matchingTravelers}
          bookings={bookings}
          onBack={() => {
            setMatchingModalOpen(false);
            setActiveRequestToMatch(null);
          }}
          onSendRequest={handleSendRequestToTraveler}
          isSendingRequest={isSendingMatchRequest}
        />
    );
  }

  return (
    <View style={styles.container}>
      {/* Native Light Content Status Bar to match Home Page Header */}
      <StatusBar style="light" />

      {/* Fixed Top Navbar (iOS WhatsApp style: 0% overlap, ultra-sensitive 12->48px transition) */}
      <View
        style={[
          styles.whatsappTopBar,
          { paddingTop: getSafeHeaderPaddingTop(insets.top) },
        ]}
      >
        <View style={styles.whatsappTopInner}>
          {/* At y=0: Clean "My Packages" title (zero extra blank space or double text) */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.whatsappEyebrowWrap,
              {
                opacity: senderScrollY.interpolate({
                  inputRange: [0, Math.min(40, compactStart)],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Text style={styles.portalTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                My Packages
              </Text>
              <Ionicons name="cube" size={20} color="#2DD4BF" />
            </View>
          </Animated.View>

          {/* Appears ONLY once big hero card has scrolled away (zero duplication, zero gap) */}
          <Animated.View
            style={[
              styles.whatsappCompactCenter,
              {
                opacity: senderScrollY.interpolate({
                  inputRange: [compactStart, compactEnd],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateY: senderScrollY.interpolate({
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
              <Ionicons name="cube" size={scale(17)} color="#2DD4BF" />
            </View>

            <View style={{ flex: 1, minWidth: 0, marginLeft: scale(10) }}>
              <Text style={[styles.compactTitleText, { fontSize: fontScale(15) }]} numberOfLines={1}>
                My Packages
              </Text>
              <Text style={[styles.compactSubText, { fontSize: fontScale(11) }]} numberOfLines={1}>
                {requests.length} Total • {inTransitCount} Transit • {deliveredCount} Delivered
              </Text>
            </View>
          </Animated.View>

          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              style={styles.createHeaderBtn}
              onPress={handleStartCreateRequest}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#2DD4BF', '#089A8D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.createHeaderGradient}
              >
                <Ionicons name="add-circle" size={scale(16)} color="#FFFFFF" />
                <Text style={styles.createHeaderBtnText}>Post Parcel</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>

      {/* Clipped Scroll Area Below Top Navbar (0% overlap, 0% white gap) */}
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 92 },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          snapToOffsets={[0, heroHeight]}
          snapToEnd={false}
          decelerationRate="fast"
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: senderScrollY } } }],
            { useNativeDriver: true }
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[FlyoraColors.primary]}
            />
          }
        >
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
          {/* Dark Emerald Glass Spend Card with Transparent 3D Parcel */}
          <View style={styles.earningsBanner}>
            <View style={styles.earningsLeft}>
              <View style={styles.earningsLabelRow}>
                <View style={styles.earningsLiveDot} />
                <Text style={styles.earningsLabel}>Total Sender Spend</Text>
              </View>
              <View style={styles.earningsAmountRow}>
                <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                <Text style={styles.earningsMain}>{Math.floor(convertAmount(totalSenderSpent)).toLocaleString()}</Text>
                <Text style={styles.earningsDecimal}>.{(convertAmount(totalSenderSpent) % 1).toFixed(2).substring(2)}</Text>
              </View>
            </View>

            <View style={styles.hero3dWrap}>
              <ExpoImage
                source={require('../../../assets/images/parcel-3d-transparent.png')}
                style={styles.hero3dImage}
                contentFit="contain"
              />
            </View>
          </View>

          {/* 3 Sleek Dark Glass Stat Cards */}
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={[styles.statCard, { minWidth: 0 }, selectedFilter === 'ALL' && styles.statCardActive]}
              onPress={() => setSelectedFilter('ALL')}
              activeOpacity={0.85}
            >
              <View style={styles.statTopRow}>
                <Ionicons name="cube" size={14} color="#5EEAD4" />
                <Text style={styles.statValue} numberOfLines={1}>
                  {String(requests.length).padStart(2, '0')}
                </Text>
              </View>
              <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Total Parcels</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statCard, { minWidth: 0 }, selectedFilter === 'IN_TRANSIT' && styles.statCardActive]}
              onPress={() => setSelectedFilter('IN_TRANSIT')}
              activeOpacity={0.85}
            >
              <View style={styles.statTopRow}>
                <Ionicons name="airplane" size={14} color="#5EEAD4" />
                <Text style={styles.statValue} numberOfLines={1}>
                  {String(inTransitCount).padStart(2, '0')}
                </Text>
              </View>
              <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>In Transit</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statCard, { minWidth: 0 }, selectedFilter === 'DELIVERED' && styles.statCardActive]}
              onPress={() => setSelectedFilter('DELIVERED')}
              activeOpacity={0.85}
            >
              <View style={styles.statTopRow}>
                <Ionicons name="checkmark-circle" size={14} color="#5EEAD4" />
                <Text style={styles.statValue} numberOfLines={1}>
                  {String(deliveredCount).padStart(2, '0')}
                </Text>
              </View>
              <Text style={styles.statSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Delivered</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>

        {/* Section 2: Search & Filter Icon Row */}
        <View style={[styles.searchSection, { marginTop: 14 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.searchBar, { flex: 1, marginBottom: 0 }]}>
              <Ionicons name="search" size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search parcels, city (e.g. Himatnagar, Idar)..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color="#94A3B8" />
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
                backgroundColor: showFilters || selectedFilter !== 'ALL' ? '#089A8D' : '#FFFFFF',
                borderWidth: 1,
                borderColor: showFilters || selectedFilter !== 'ALL' ? '#089A8D' : '#E2E8F0',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Ionicons
                name="options-outline"
                size={20}
                color={showFilters || selectedFilter !== 'ALL' ? '#FFFFFF' : '#0F172A'}
              />
              {selectedFilter !== 'ALL' && !showFilters && (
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
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.filterPillsScroll, { marginTop: 10 }]}>
              {[
                { id: 'ALL', label: 'All Packages' },
                { id: 'ACTIVE', label: 'Active & Paid' },
                { id: 'IN_TRANSIT', label: 'In Transit' },
                { id: 'DELIVERED', label: 'Delivered' },
              ].map((f) => {
                const active = selectedFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setSelectedFilter(f.id as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Section 3: Parcel Requests List */}
        <View style={styles.requestsContainer}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.sectionHeader, { flex: 1, minWidth: 0, marginBottom: 0 }]}>
              <View style={styles.tealAccentBar} />
              <Text style={styles.sectionTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>My Package Requests ({requests.length})</Text>
            </View>

            {requests.length > 0 && (
              <TouchableOpacity
                style={styles.viewAllBtn}
                onPress={() => setIsViewAllOpen(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.viewAllBtnText}>View All</Text>
                <Ionicons name="chevron-forward" size={13} color="#089A8D" />
              </TouchableOpacity>
            )}
          </View>

          {loading || refreshing ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
              <SkeletonList count={4} />
            </View>
          ) : filteredRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="cube-outline" size={38} color={FlyoraColors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No Package Requests Found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery
                  ? 'No packages match your search filter.'
                  : 'You have not created any package requests yet. Tap "Post Parcel" to start sending packages across India!'}
              </Text>
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={handleStartCreateRequest}
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={styles.emptyActionBtnText}>Post First Parcel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            topActiveRequests.map((req) => {
              const linkedBk = bookings.find(b =>
                (b.sender_trip && String(b.sender_trip) === String(req.id)) ||
                (b.trip && String(b.trip) === String(req.id)) ||
                (b.trip_details && String(b.trip_details.id) === String(req.id))
              );

              const bkStatus = (linkedBk?.status || '').toUpperCase();
              const isRejected = bkStatus === 'REJECTED';
              const isCancelled = bkStatus === 'CANCELLED';
              const hasTraveler = Boolean(linkedBk && !isRejected && !isCancelled && (linkedBk.traveler || linkedBk.traveler_name));
              const isDelivered = bkStatus === 'DELIVERED' || bkStatus === 'PAYMENT_RELEASED';
              const isInTransit = ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'ARRIVED', 'PARCEL_VERIFIED'].includes(bkStatus);
              const isPaid = !isRejected && !isCancelled && (linkedBk?.payment_status === 'Escrow Hold' || linkedBk?.payment_status === 'PAID');

              let statusLabel = 'ACTIVE';
              let badgeBg = '#E0F2FE';
              let badgeColor = '#0369A1';

              if (isRejected) {
                statusLabel = 'REJECTED';
                badgeBg = '#FEE2E2';
                badgeColor = '#DC2626';
              } else if (isDelivered) {
                statusLabel = 'DELIVERED';
                badgeBg = '#DCFCE7';
                badgeColor = '#15803D';
              } else if (isInTransit) {
                statusLabel = linkedBk?.status === 'PARCEL_VERIFIED' ? 'PARCEL VERIFIED' : 'IN TRANSIT';
                badgeBg = '#FEF3C7';
                badgeColor = '#B45309';
              } else if (isPaid) {
                statusLabel = 'PAID (ESCROW)';
                badgeBg = '#ECFDF5';
                badgeColor = '#047857';
              } else if (hasTraveler) {
                statusLabel = 'TRAVELER ASSIGNED';
                badgeBg = '#F3E8FF';
                badgeColor = '#7E22CE';
              }

              return (
                <TouchableOpacity
                  key={req.id}
                  style={styles.requestCard}
                  activeOpacity={0.88}
                  onPress={() => {
                    setSelectedRequestItem(req);
                    setSelectedRequestId(req.id);
                  }}
                >
                  {/* Top Row: PARCEL # + Vertical Green Line + Plain Status | Top-Right Delete */}
                  <View style={styles.cardHeader}>
                    <View style={[styles.cardHeaderLeft, { flex: 1, minWidth: 0 }]}>
                      <View style={styles.parcelIconWrap}>
                        <Ionicons name="cube" size={17} color="#089A8D" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <Text style={styles.cardParcelId} numberOfLines={1}>PARCEL #{req.id}</Text>
                          <View
                            style={{
                              width: 1.5,
                              height: 12,
                              borderRadius: 1,
                              backgroundColor: isRejected ? '#DC2626' : '#10B981',
                            }}
                          />
                          <Text
                            style={{
                              fontSize: fontScale(11),
                              fontWeight: '800',
                              color: isRejected ? '#DC2626' : '#059669',
                            }}
                            numberOfLines={1}
                          >
                            {statusLabel}
                          </Text>
                        </View>
                        <Text style={styles.cardCategory} numberOfLines={1}>{req.aircraft || 'General Parcel'}</Text>
                      </View>
                    </View>

                    {!isDelivered && (
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDeleteRequest(req.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Route & Date Visual */}
                  <View style={styles.routeContainer}>
                    <View style={styles.routeCol}>
                      <Text style={styles.routeLabel}>PICKUP</Text>
                      <Text style={styles.routeLocation} numberOfLines={1}>
                        {req.from_location || 'Origin'}
                      </Text>
                    </View>

                    <View style={styles.flightArrowCol}>
                      <Text style={styles.routeDateText}>
                        {req.departure_date || 'Flexible'}
                      </Text>
                      <View style={styles.arrowLineRow}>
                        <View style={styles.dotStart} />
                        <View style={styles.dashLine} />
                        <Ionicons name="airplane" size={14} color="#089A8D" style={{ marginHorizontal: 2 }} />
                        <View style={styles.dashLine} />
                        <View style={styles.dotEnd} />
                      </View>
                    </View>

                    <View style={[styles.routeCol, { alignItems: 'flex-end' }]}>
                      <Text style={styles.routeLabel}>DROPOFF</Text>
                      <Text style={styles.routeLocation} numberOfLines={1}>
                        {req.to_location || 'Destination'}
                      </Text>
                    </View>
                  </View>

                  {/* Specifications Row */}
                  <View style={styles.specsRow}>
                    <View style={styles.specItem}>
                      <Ionicons name="scale-outline" size={14} color="#089A8D" />
                      <Text style={styles.specText}>{parseFloat(req.capacity_weight || 1).toFixed(2)} kg</Text>
                    </View>
                    <View style={styles.specItem}>
                      <Ionicons name="pricetag-outline" size={14} color="#089A8D" />
                      <Text style={styles.specText}>Category: {req.aircraft || 'General'}</Text>
                    </View>
                  </View>

                  {/* Actions Row (Full-width Find Traveler; whole card opens Details) */}
                  {!isDelivered && (
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={[styles.findTravelerBtn, { flex: 1, width: '100%' }]}
                        onPress={() => handleOpenFindTraveler(req)}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="search-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.findTravelerBtnText}>Find Traveler</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </Animated.ScrollView>
      </View>

      {/* ─── Create Request Modal ─── */}
      <Modal
        visible={isCreateModalOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <View style={styles.modalContainer}>
          <StatusBar style="dark" />
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalHeaderTitle}>Create Sender Request</Text>
              <Text style={styles.modalHeaderSubtitle}>
                Post a parcel delivery request to match with verified travelers
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIsCreateModalOpen(false)}
              style={styles.modalCloseBtn}
            >
              <Ionicons name="close" size={24} color="#334155" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            {/* Section 1: Route Details */}
            <View style={styles.formSection}>
              <View style={styles.formSectionHeader}>
                <Ionicons name="location" size={18} color="#089A8D" />
                <Text style={styles.formSectionTitle}>Route Details (All India Search)</Text>
              </View>

              <LocationAutocompleteInput
                label="PICKUP LOCATION *"
                value={formPickup}
                onChange={setFormPickup}
                placeholder="e.g. Ahmedabad, Surat, Mumbai, Himatnagar..."
                iconName="airplane-outline"
              />

              <View style={{ marginTop: 10 }}>
                <LocationAutocompleteInput
                  label="DROP-OFF LOCATION *"
                  value={formDropoff}
                  onChange={setFormDropoff}
                  placeholder="e.g. Delhi, Bangalore, Pune, Vadodara, Idar..."
                  iconName="location-outline"
                />
              </View>

              <Text style={styles.inputLabel}>DELIVERY BY DATE (YYYY-MM-DD) *</Text>
              <TouchableOpacity
                style={[styles.formInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="calendar-outline" size={17} color="#089A8D" />
                  <Text style={{ fontSize: 13, color: formDeliveryDate ? '#0F172A' : '#94A3B8', fontWeight: formDeliveryDate ? '700' : '400' }}>
                    {formDeliveryDate || 'Select Delivery Date (YYYY-MM-DD)'}
                  </Text>
                </View>
                <Ionicons name="chevron-down" size={16} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* Section 2: Package Details */}
            <View style={styles.formSection}>
              <View style={styles.formSectionHeader}>
                <Ionicons name="cube" size={18} color="#089A8D" />
                <Text style={styles.formSectionTitle}>Package Details</Text>
              </View>

              <Text style={styles.inputLabel}>WEIGHT (KG) *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. 5"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={formWeight}
                onChangeText={setFormWeight}
              />

              <Text style={styles.inputLabel}>CATEGORY *</Text>
              <View style={styles.categoryPillsRow}>
                {['General', 'Electronics', 'Documents', 'Apparel', 'Medicine'].map((cat) => {
                  const selected = formCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.categoryPill, selected && styles.categoryPillSelected]}
                      onPress={() => setFormCategory(cat)}
                    >
                      <Text style={[styles.categoryPillText, selected && styles.categoryPillTextSelected]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>DESCRIPTION</Text>
              <TextInput
                style={[styles.formInput, { height: 75, textAlignVertical: 'top' }]}
                placeholder="Brief description of package contents..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={formDescription}
                onChangeText={setFormDescription}
              />

              {/* Package Photos Upload */}
              <Text style={styles.inputLabel}>UPLOAD PACKAGE PHOTOS * (At least 1 required)</Text>
              <View style={styles.photoUploadRow}>
                {packageImages.map((uri, idx) => (
                  <View key={idx} style={styles.photoThumbWrap}>
                    <Image source={{ uri }} style={styles.photoThumb} />
                    <TouchableOpacity
                      style={styles.photoRemoveBtn}
                      onPress={() => removeImage(idx)}
                    >
                      <Ionicons name="close" size={12} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}

                {packageImages.length < 5 && (
                  <TouchableOpacity style={styles.photoAddBtn} onPress={pickImage}>
                    <Ionicons name="camera" size={24} color="#089A8D" />
                    <Text style={styles.photoAddText}>Add Photo</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Section 3: Receiver Information */}
            <View style={styles.formSection}>
              <View style={styles.formSectionHeader}>
                <Ionicons name="person" size={18} color="#089A8D" />
                <Text style={styles.formSectionTitle}>Receiver Information</Text>
              </View>

              <Text style={styles.inputLabel}>RECEIVER NAME</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Rahul Sharma"
                placeholderTextColor="#94A3B8"
                value={formReceiverName}
                onChangeText={setFormReceiverName}
              />

              <Text style={styles.inputLabel}>RECEIVER PHONE</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. +91 98765 43210"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                value={formReceiverPhone}
                onChangeText={setFormReceiverPhone}
              />

              <Text style={styles.inputLabel}>DELIVERY ADDRESS</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Apartment, Street, Landmark"
                placeholderTextColor="#94A3B8"
                value={formReceiverAddress}
                onChangeText={setFormReceiverAddress}
              />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={styles.submitFormBtn}
              onPress={handleCreateRequest}
              disabled={isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.submitFormBtnText}>Post Request</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Interactive Calendar Date Picker Modal for Sender */}
        <DatePickerModal
          visible={showDatePicker}
          onClose={() => setShowDatePicker(false)}
          selectedDate={formDeliveryDate}
          onSelectDate={(d) => setFormDeliveryDate(d)}
          title="Select Delivery Date"
        />
      </Modal>

      {/* KYC Validation Modal */}
      <KycValidationModal
        isOpen={isKycModalOpen}
        onClose={() => setIsKycModalOpen(false)}
        kycStatus={kycStatus}
        actionTitle="Posting a package delivery request"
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
  scrollContent: {
    paddingTop: 0,
    paddingBottom: 110,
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
    right: scale(130),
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
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
    backgroundColor: '#033D37',
    ...Shadows.cardHover,
  },
  headerGradient: {
    paddingTop: Platform.OS === 'ios' ? 52 : 40,
    paddingHorizontal: 16,
    paddingBottom: 16,
    position: 'relative',
  },
  headerPlaneArtWrap: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 24 : 12,
    right: -25,
    width: 250,
    height: 190,
    opacity: 0.22,
    zIndex: 1,
  },
  headerPlaneArt: {
    width: '100%',
    height: '100%',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    zIndex: 2,
  },
  welcomeGreeting: {
    fontSize: fontScale(13),
    color: '#A7D9D3',
    fontWeight: '500',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  portalTitle: {
    fontSize: fontScale(25),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  headerIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  createHeaderBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  createHeaderGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  createHeaderBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  headerIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  messengerBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#2DD4BF',
    width: 17,
    height: 17,
    borderRadius: 8.5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#033D37',
  },
  messengerBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#033D37',
  },
  statusBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
    zIndex: 2,
  },
  badgeDivider: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
  },
  kycVerifiedText: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#2DD4BF',
  },
  ratingText: {
    fontSize: fontScale(12),
    fontWeight: '700',
    color: '#FFFFFF',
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
    zIndex: 2,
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
    gap: 8,
    zIndex: 2,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statCardActive: {
    backgroundColor: 'rgba(45, 212, 191, 0.24)',
    borderColor: '#2DD4BF',
    borderWidth: 1.5,
  },
  statValue: {
    fontSize: fontScale(18),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statSub: {
    fontSize: fontScale(10.5),
    color: '#CCFBF1',
    fontWeight: '700',
    marginTop: 3,
    textAlign: 'center',
  },
  sectionContainer: {
    marginTop: 22,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  tealAccentBar: {
    width: 4,
    height: 18,
    backgroundColor: FlyoraColors.primary,
    borderRadius: 2,
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: fontScale(16.5),
    fontWeight: '800',
    color: '#032D28',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  actionsGrid: {
    gap: 12,
  },
  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(8, 154, 141, 0.12)',
    ...Shadows.card,
  },
  actionArtBox: {
    width: 78,
    height: 78,
    borderRadius: 18,
    backgroundColor: '#F0FDFA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionArtImage: {
    width: 58,
    height: 58,
  },
  actionCardContent: {
    flex: 1,
  },
  actionCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#062738',
    marginBottom: 3,
  },
  actionCardSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
    marginBottom: 10,
  },
  actionSolidBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#089A8D',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 5,
  },
  actionSolidBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  actionOutlineBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#089A8D',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 5,
  },
  actionOutlineBtnText: {
    color: '#034C45',
    fontSize: 11,
    fontWeight: '700',
  },
  searchSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 12 : 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.sm,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  filterPillsScroll: {
    flexDirection: 'row',
    marginTop: 12,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  filterPillActive: {
    backgroundColor: '#089A8D',
    borderColor: '#089A8D',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  requestsContainer: {
    paddingHorizontal: 20,
    marginTop: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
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
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 10,
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
    ...Shadows.sm,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
    marginBottom: 16,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#089A8D',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 14,
    gap: 6,
  },
  emptyActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  cardHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  parcelIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    flexShrink: 0,
  },
  cardParcelId: {
    fontSize: fontScale(11),
    fontWeight: '800',
    color: '#089A8D',
    letterSpacing: 0.5,
  },
  cardCategory: {
    fontSize: fontScale(14),
    fontWeight: '800',
    color: '#0F172A',
  },
  statusBadge: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: fontScale(9.5),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  routeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  routeCol: {
    flex: 1,
    minWidth: 0,
  },
  routeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  routeLocation: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 2,
  },
  flightArrowCol: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  routeDateText: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 3,
  },
  arrowLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dotStart: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#089A8D',
  },
  dashLine: {
    width: 14,
    height: 1,
    backgroundColor: '#CBD5E1',
  },
  dotEnd: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#089A8D',
  },
  specsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 12,
  },
  specItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 5,
  },
  specText: {
    fontSize: fontScale(11),
    color: '#475569',
    fontWeight: '600',
    flexShrink: 1,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  detailsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 4,
  },
  detailsBtnText: {
    color: '#089A8D',
    fontSize: 12,
    fontWeight: '700',
  },
  findTravelerBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    gap: 4,
  },
  findTravelerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 52 : 24,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalHeaderSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    maxWidth: width * 0.75,
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalScroll: {
    flex: 1,
    padding: 16,
  },
  formSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.sm,
  },
  formSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  formSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 8,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: 13,
    color: '#0F172A',
  },
  categoryPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillSelected: {
    backgroundColor: '#089A8D',
    borderColor: '#089A8D',
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  categoryPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  photoUploadRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  photoThumbWrap: {
    position: 'relative',
    width: 68,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    backgroundColor: 'rgba(239, 68, 68, 0.85)',
    borderRadius: 10,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddBtn: {
    width: 68,
    height: 68,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#089A8D',
    borderStyle: 'dashed',
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#089A8D',
    marginTop: 2,
  },
  submitFormBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#089A8D',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 6,
    marginBottom: 40,
    gap: 8,
    ...Shadows.card,
  },
  submitFormBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  dialogCard: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxHeight: '85%',
    borderRadius: 24,
    overflow: 'hidden',
    ...Shadows.cardHover,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  dialogTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  dialogSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  dialogCloseBtn: {
    padding: 6,
  },
  dialogContent: {
    padding: 16,
  },
  noTravelersBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  noTravelersIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  noTravelersTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  noTravelersDesc: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  noteBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 14,
  },
  noteText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  travelerMatchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    ...Shadows.sm,
  },
  matchingBannerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  matchingBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  matchingBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  matchingCountBadge: {
    backgroundColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  matchingCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  travelerCardHeader: {
    flexDirection: 'column',
    gap: 12,
  },
  travelerInfoLeft: {
    flex: 1,
  },
  travelerHeaderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  travelerAvatarSmall: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  travelerAvatarSmallText: {
    color: '#0F766E',
    fontSize: 11,
    fontWeight: '800',
  },
  travelerNameText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  dotSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94A3B8',
    marginHorizontal: 8,
  },
  travelerDateText: {
    fontSize: 12,
    color: '#64748B',
  },
  travelerRouteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  travelerRouteLoc: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  travelerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  travelerMetaText: {
    fontSize: 11,
    color: '#64748B',
  },
  travelerMetaHighlight: {
    fontWeight: '700',
    color: '#047857',
  },
  travelerMetaDark: {
    fontWeight: '700',
    color: '#334155',
  },
  travelerActionWrap: {
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  sendRequestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#089A8D',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 16,
    gap: 6,
  },
  sendRequestBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  requestSentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  requestSentBadgeText: {
    color: '#047857',
    fontSize: 12,
    fontWeight: '700',
  },
});
