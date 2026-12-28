import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Animated,
  Linking,
  KeyboardAvoidingView,
  useWindowDimensions,
  Share,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getSafeHeaderPaddingTop } from '../../constants/responsive';
import { SkeletonList } from '../../components/SkeletonShimmer';

interface BuyCarryScreenProps {
  onBack: () => void;
  onOpenChat?: () => void;
}

interface UserSummary {
  id: number;
  email: string;
  full_name: string;
  kyc_verified: boolean;
}

interface BuyCarryRequest {
  id: string;
  buyer: number;
  buyer_info: UserSummary;
  product_title: string;
  product_url: string;
  category: string;
  quantity: number;
  estimated_item_price: string;
  currency: string;
  estimated_item_price_inr: string;
  delivery_reward_inr: string;
  origin_country: string;
  origin_city: string;
  destination_city: string;
  needed_by_date: string;
  notes: string;
  status: string;
}

interface BuyCarryAvailability {
  id: string;
  traveler: number;
  traveler_info: UserSummary;
  origin_country: string;
  origin_city: string;
  destination_city: string;
  departure_date: string;
  arrival_date: string;
  flight_number: string;
  max_item_budget_inr: string;
  min_reward_inr: string;
  available_weight_kg: string;
  notes: string;
  status: string;
}

interface BuyCarryOffer {
  id: string;
  offer_type: 'TRAVELER_OFFER' | 'BUYER_DIRECT_REQUEST';
  buyer: number;
  traveler: number;
  buyer_info: UserSummary;
  traveler_info: UserSummary;
  product_title: string;
  product_url: string;
  quantity: number;
  quoted_item_price_inr: string;
  delivery_reward_inr: string;
  platform_fee_inr: string;
  total_escrow_inr: string;
  estimated_delivery_date: string;
  flight_number: string;
  message: string;
  status: string;
}

interface BuyCarryOrder {
  id: string;
  order_number: string;
  buyer: number;
  traveler: number;
  buyer_info: UserSummary;
  traveler_info: UserSummary;
  product_title: string;
  product_url: string;
  origin_country: string;
  destination_city: string;
  flight_number: string;
  estimated_delivery_date: string;
  item_amount_inr: string;
  delivery_reward_inr: string;
  platform_fee_inr: string;
  total_escrow_inr: string;
  status: string;
  buyer_handover_otp?: string | null;
}

let cachedBuyCarry: {
  requests: BuyCarryRequest[];
  availabilities: BuyCarryAvailability[];
  offers: BuyCarryOffer[];
  orders: BuyCarryOrder[];
} | null = null;

export const BuyCarryScreen: React.FC<BuyCarryScreenProps> = ({ onBack, onOpenChat }) => {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: winHeight } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState<'requests' | 'flyers' | 'offers' | 'orders'>('requests');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(!cachedBuyCarry);
  const [refreshing, setRefreshing] = useState(false);

  const [requests, setRequests] = useState<BuyCarryRequest[]>(cachedBuyCarry?.requests || []);
  const [availabilities, setAvailabilities] = useState<BuyCarryAvailability[]>(cachedBuyCarry?.availabilities || []);
  const [offers, setOffers] = useState<BuyCarryOffer[]>(cachedBuyCarry?.offers || []);
  const [orders, setOrders] = useState<BuyCarryOrder[]>(cachedBuyCarry?.orders || []);

  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const [showPostRequest, setShowPostRequest] = useState(false);
  const [showPostFlyer, setShowPostFlyer] = useState(false);
  const [offerModalTarget, setOfferModalTarget] = useState<{ type: 'request'; item: BuyCarryRequest } | { type: 'flyer'; item: BuyCarryAvailability } | null>(null);
  const [otpModalOrder, setOtpModalOrder] = useState<BuyCarryOrder | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [detailModal, setDetailModal] = useState<
    | { kind: 'request'; item: BuyCarryRequest }
    | { kind: 'flyer'; item: BuyCarryAvailability }
    | { kind: 'order'; item: BuyCarryOrder }
    | null
  >(null);
  const [receiptOrder, setReceiptOrder] = useState<BuyCarryOrder | null>(null);
  const [datePickerTarget, setDatePickerTarget] = useState<'reqDate' | 'flyDepDate' | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; title: string; message?: string } | null>(null);
  const toastAnim = useRef(new Animated.Value(-100)).current;
  const toastTimer = useRef<any>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', title: string, message?: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, title, message });
    toastAnim.setValue(-100);
    Animated.spring(toastAnim, { toValue: 0, useNativeDriver: true, friction: 8, tension: 70 }).start();
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastAnim, { toValue: -120, duration: 220, useNativeDriver: true }).start(() => setToast(null));
    }, 3200);
  }, [toastAnim]);

  // Post Request Form (clean empty defaults)
  const [reqTitle, setReqTitle] = useState('');
  const [reqUrl, setReqUrl] = useState('');
  const [reqCategory, setReqCategory] = useState('ELECTRONICS');
  const [reqPrice, setReqPrice] = useState('');
  const [reqCurrency, setReqCurrency] = useState('USD');
  const [reqReward, setReqReward] = useState('');
  const [reqOriginCountry, setReqOriginCountry] = useState('');
  const [reqOriginCity, setReqOriginCity] = useState('');
  const [reqDestCity, setReqDestCity] = useState('');
  const [reqDate, setReqDate] = useState('');

  // Post Flyer Form (clean empty defaults)
  const [flyCountry, setFlyCountry] = useState('');
  const [flyOriginCity, setFlyOriginCity] = useState('');
  const [flyDestCity, setFlyDestCity] = useState('');
  const [flyDepDate, setFlyDepDate] = useState('');
  const [flyFlight, setFlyFlight] = useState('');
  const [flyMaxBudget, setFlyMaxBudget] = useState('');
  const [flyMinReward, setFlyMinReward] = useState('');

  // Offer Form
  const [offerPriceInr, setOfferPriceInr] = useState('');
  const [offerRewardInr, setOfferRewardInr] = useState('');
  const [offerMsg, setOfferMsg] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [reqRes, flyRes, offRes, ordRes] = await Promise.all([
        apiFetch('/api/buy-carry/requests/').catch(() => null),
        apiFetch('/api/buy-carry/availabilities/').catch(() => null),
        apiFetch('/api/buy-carry/offers/').catch(() => null),
        apiFetch('/api/buy-carry/orders/').catch(() => null),
      ]);

      const nextReq = reqRes?.success ? (Array.isArray(reqRes.data) ? reqRes.data : reqRes.data?.results || []) : requests;
      const nextFly = flyRes?.success ? (Array.isArray(flyRes.data) ? flyRes.data : flyRes.data?.results || []) : availabilities;
      const nextOff = offRes?.success ? (Array.isArray(offRes.data) ? offRes.data : offRes.data?.results || []) : offers;
      const nextOrd = ordRes?.success ? (Array.isArray(ordRes.data) ? ordRes.data : ordRes.data?.results || []) : orders;

      setRequests(nextReq);
      setAvailabilities(nextFly);
      setOffers(nextOff);
      setOrders(nextOrd);
      cachedBuyCarry = { requests: nextReq, availabilities: nextFly, offers: nextOff, orders: nextOrd };
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAiLookup = async () => {
    if (!aiQuery.trim()) return;
    setAiLoading(true);
    try {
      const res = await apiFetch('/api/buy-carry/ai-lookup/', {
        method: 'POST',
        body: JSON.stringify({ query: aiQuery.trim() }),
      });
      const data = res.data || {};
      if (!res.success) throw new Error(res.message || 'AI lookup failed');
      setReqTitle(data.product_title || aiQuery.trim());
      if (data.product_url) setReqUrl(data.product_url);
      if (data.category) setReqCategory(data.category);
      if (data.estimated_price) setReqPrice(String(data.estimated_price));
      if (data.currency) setReqCurrency(data.currency);
      if (data.suggested_reward_inr) setReqReward(String(data.suggested_reward_inr));
      if (data.origin_country) setReqOriginCountry(data.origin_country);
      setShowPostRequest(true);
    } catch (e: any) {
      showToast('error', 'AI Auto-Fill', e?.message || 'Could not look up product');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateRequest = async () => {
    if (!reqTitle.trim() || !reqPrice || !reqDestCity.trim()) {
      showToast('error', 'Missing Fields', 'Fill product title, price, and destination city.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/buy-carry/requests/', {
        method: 'POST',
        body: JSON.stringify({
          product_title: reqTitle.trim(),
          product_url: reqUrl.trim(),
          category: reqCategory,
          quantity: 1,
          estimated_item_price: Number(reqPrice) || 0,
          currency: reqCurrency,
          delivery_reward_inr: Number(reqReward) || 1000,
          origin_country: reqOriginCountry.trim(),
          origin_city: reqOriginCity.trim(),
          destination_city: reqDestCity.trim(),
          needed_by_date: reqDate.trim() || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        }),
      });
      if (!res.success) throw new Error(res.message || JSON.stringify(res.data));
      setShowPostRequest(false);
      setReqTitle('');
      setReqUrl('');
      setReqPrice('');
      showToast('success', 'Request Posted', 'Your Buy & Carry request is now live!');
      loadData();
    } catch (e: any) {
      showToast('error', 'Failed', e?.message || 'Failed to post request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFlyer = async () => {
    if (!flyOriginCity.trim() || !flyDestCity.trim() || !flyDepDate.trim()) {
      showToast('error', 'Missing Fields', 'Enter origin city, destination city, and departure date.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/buy-carry/availabilities/', {
        method: 'POST',
        body: JSON.stringify({
          origin_country: flyCountry.trim(),
          origin_city: flyOriginCity.trim(),
          destination_city: flyDestCity.trim(),
          departure_date: flyDepDate.trim(),
          arrival_date: flyDepDate.trim(),
          flight_number: flyFlight.trim(),
          max_item_budget_inr: Number(flyMaxBudget) || 50000,
          min_reward_inr: Number(flyMinReward) || 1000,
          available_weight_kg: 5,
          accepted_categories: ['ELECTRONICS', 'COSMETICS', 'FASHION', 'LUXURY'],
        }),
      });
      if (!res.success) throw new Error(res.message || JSON.stringify(res.data));
      setShowPostFlyer(false);
      showToast('success', 'Flyer Posted', 'Your flyer availability is now live!');
      loadData();
    } catch (e: any) {
      showToast('error', 'Failed', e?.message || 'Failed to post availability');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOffer = async () => {
    if (!offerModalTarget) return;
    setSubmitting(true);
    try {
      const isReq = offerModalTarget.type === 'request';
      const endpoint = isReq
        ? `/api/buy-carry/requests/${offerModalTarget.item.id}/offers/`
        : `/api/buy-carry/availabilities/${offerModalTarget.item.id}/request-item/`;
      const payload = isReq
        ? {
            quoted_item_price_inr: Number(offerPriceInr) || Number(offerModalTarget.item.estimated_item_price_inr),
            delivery_reward_inr: Number(offerRewardInr) || Number(offerModalTarget.item.delivery_reward_inr),
            estimated_delivery_date: offerModalTarget.item.needed_by_date,
            message: offerMsg.trim(),
          }
        : {
            product_title: reqTitle.trim() || 'Requested Item',
            product_url: reqUrl.trim(),
            quantity: 1,
            quoted_item_price_inr: Number(offerPriceInr) || 10000,
            delivery_reward_inr: Number(offerRewardInr) || Number(offerModalTarget.item.min_reward_inr),
            estimated_delivery_date: offerModalTarget.item.arrival_date,
            message: offerMsg.trim(),
          };
      const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      if (!res.success) throw new Error(res.message || JSON.stringify(res.data));
      setOfferModalTarget(null);
      showToast('success', 'Offer Sent', 'Your offer has been sent!');
      loadData();
    } catch (e: any) {
      showToast('error', 'Offer Failed', e?.message || 'Failed to send offer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferAction = async (offerId: string, action: 'accept' | 'reject') => {
    try {
      const res = await apiFetch(`/api/buy-carry/offers/${offerId}/${action}/`, { method: 'POST' });
      if (!res.success) throw new Error(res.message || `Failed to ${action} offer`);
      showToast('success', action === 'accept' ? 'Offer Accepted' : 'Offer Rejected', action === 'accept' ? 'Order created! Lock escrow in Orders tab.' : 'Offer rejected.');
      loadData();
    } catch (e: any) {
      showToast('error', 'Action Failed', e?.message || 'Action failed');
    }
  };

  const handlePayEscrowWallet = async (orderId: string) => {
    try {
      const res = await apiFetch(`/api/buy-carry/orders/${orderId}/verify-payment/`, {
        method: 'POST',
        body: JSON.stringify({ payment_reference: `WALLET-${Date.now()}`, use_wallet: true }),
      });
      if (!res.success) throw new Error(res.message || 'Wallet escrow payment failed');
      showToast('success', 'Escrow Locked', 'Escrow locked from wallet! Traveler notified.');
      loadData();
    } catch (e: any) {
      showToast('error', 'Payment Failed', e?.message || 'Wallet escrow payment failed');
    }
  };

  const handleOrderAction = async (orderId: string, action: 'upload-proof' | 'mark-in-transit') => {
    try {
      const opts: any = { method: 'POST' };
      if (action === 'upload-proof') {
        opts.body = JSON.stringify({
          proof_type: 'PURCHASE_RECEIPT',
          external_url: 'https://flyorago.me/receipt-verified',
          caption: 'Item purchased',
        });
      }
      const res = await apiFetch(`/api/buy-carry/orders/${orderId}/${action}/`, opts);
      if (!res.success) throw new Error(res.message || 'Failed to update order');
      showToast('success', 'Order Updated', 'Order status updated!');
      loadData();
    } catch (e: any) {
      showToast('error', 'Update Failed', e?.message || 'Update failed');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpModalOrder || !otpInput.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/buy-carry/orders/${otpModalOrder.id}/complete/`, {
        method: 'POST',
        body: JSON.stringify({ otp: otpInput.trim() }),
      });
      if (!res.success) throw new Error(res.message || 'Invalid OTP');
      setOtpModalOrder(null);
      setOtpInput('');
      showToast('success', 'Delivered!', 'OTP verified and escrow released!');
      loadData();
    } catch (e: any) {
      showToast('error', 'OTP Error', e?.message || 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredRequests = requests.filter(
    (r) => !q || r.product_title.toLowerCase().includes(q) || r.origin_country.toLowerCase().includes(q) || r.destination_city.toLowerCase().includes(q)
  );
  const filteredFlyers = availabilities.filter(
    (f) => !q || f.origin_country.toLowerCase().includes(q) || f.origin_city.toLowerCase().includes(q) || f.destination_city.toLowerCase().includes(q)
  );

  return (
    <View style={styles.container}>
      {toast ? (
        <Animated.View
          style={{
            position: 'absolute',
            top: getSafeHeaderPaddingTop(insets.top) + 6,
            left: 16,
            right: 16,
            zIndex: 9999,
            transform: [{ translateY: toastAnim }],
            backgroundColor: toast.type === 'success' ? '#0F172A' : toast.type === 'error' ? '#991B1B' : '#0F4C46',
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            elevation: 8,
          }}
        >
          <Ionicons
            name={toast.type === 'success' ? 'checkmark-circle' : toast.type === 'error' ? 'alert-circle' : 'information-circle'}
            size={22}
            color={toast.type === 'success' ? '#2DD4BF' : toast.type === 'error' ? '#FCA5A5' : '#5EEAD4'}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '800' }}>{toast.title}</Text>
            {toast.message ? <Text style={{ color: '#E2E8F0', fontSize: 12, marginTop: 1 }}>{toast.message}</Text> : null}
          </View>
        </Animated.View>
      ) : null}

      <LinearGradient
        colors={['#033D37', '#065F56', '#089A8D']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.heroHeader, { paddingTop: getSafeHeaderPaddingTop(insets.top) + 6, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }]}
      >
        <View style={styles.heroTopRow}>
          <TouchableOpacity onPress={onBack} style={styles.heroBackBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.heroTitle} numberOfLines={1}>Buy & Carry</Text>
          </View>
          <TouchableOpacity onPress={() => { setRefreshing(true); loadData(); }} style={styles.heroBackBtn}>
            <Ionicons name="refresh" size={18} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.statsStrip}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{requests.length}</Text>
            <Text style={styles.statLabel}>Requests</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{availabilities.length}</Text>
            <Text style={styles.statLabel}>Flyers</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{orders.length}</Text>
            <Text style={styles.statLabel}>Escrow Orders</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.aiBar}>
        <Ionicons name="sparkles" size={18} color="#0D9488" />
        <TextInput
          style={styles.aiInput}
          placeholder="Paste product link or name (e.g. Dyson, iPhone)"
          placeholderTextColor="#94A3B8"
          value={aiQuery}
          onChangeText={setAiQuery}
        />
        <TouchableOpacity onPress={handleAiLookup} disabled={aiLoading} style={styles.aiBtn}>
          {aiLoading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.aiBtnText}>AI Fill</Text>}
        </TouchableOpacity>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.primaryActionBtn} onPress={() => setShowPostRequest(true)}>
          <Ionicons name="add-circle-outline" size={18} color="#FFF" />
          <Text style={styles.primaryActionText}>Post Item Request</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryActionBtn} onPress={() => setShowPostFlyer(true)}>
          <Ionicons name="airplane-outline" size={18} color="#FFF" />
          <Text style={styles.primaryActionText}>Post Flyer</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color="#94A3B8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search item, country, or city..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsRow} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {[
          { key: 'requests', label: `Requests (${filteredRequests.length})` },
          { key: 'flyers', label: `Flyers (${filteredFlyers.length})` },
          { key: 'offers', label: `Offers (${offers.length})` },
          { key: 'orders', label: `Orders (${orders.length})` },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabPill, activeTab === t.key && styles.tabPillActive]}
            onPress={() => setActiveTab(t.key as any)}
          >
            <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 20) + 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
      >
        {loading || refreshing ? (
          <SkeletonList count={4} />
        ) : activeTab === 'requests' ? (
          filteredRequests.length === 0 ? (
            <Text style={styles.emptyText}>No open Buy & Carry requests yet.</Text>
          ) : (
            filteredRequests.map((req) => (
              <TouchableOpacity key={req.id} activeOpacity={0.92} onPress={() => setDetailModal({ kind: 'request', item: req })} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{req.product_title}</Text>
                  <View style={styles.badge}><Text style={styles.badgeText}>{req.category}</Text></View>
                </View>
                <Text style={styles.cardRoute}>{req.origin_city}, {req.origin_country} → {req.destination_city}</Text>
                <View style={styles.cardMetrics}>
                  <Text style={styles.metricText}>Item: ₹{Number(req.estimated_item_price_inr || 0).toLocaleString()}</Text>
                  <Text style={styles.rewardText}>Reward: ₹{Number(req.delivery_reward_inr || 0).toLocaleString()}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity style={[styles.cardBtn, { flex: 1, marginTop: 0, backgroundColor: '#F1F5F9' }]} onPress={() => setDetailModal({ kind: 'request', item: req })}>
                    <Text style={[styles.cardBtnText, { color: '#0F172A' }]}>View Details</Text>
                  </TouchableOpacity>
                  {String(req.buyer) !== String(user?.id) && (
                    <TouchableOpacity
                      style={[styles.cardBtn, { flex: 1, marginTop: 0 }]}
                      onPress={() => {
                        setOfferPriceInr(String(req.estimated_item_price_inr || ''));
                        setOfferRewardInr(String(req.delivery_reward_inr || ''));
                        setOfferModalTarget({ type: 'request', item: req });
                      }}
                    >
                      <Text style={styles.cardBtnText}>Make Offer</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            ))
          )
        ) : activeTab === 'flyers' ? (
          filteredFlyers.length === 0 ? (
            <Text style={styles.emptyText}>No active flyers available.</Text>
          ) : (
            filteredFlyers.map((fly) => (
              <TouchableOpacity key={fly.id} activeOpacity={0.92} onPress={() => setDetailModal({ kind: 'flyer', item: fly })} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{fly.traveler_info?.full_name || 'Verified Flyer'}</Text>
                  <View style={styles.badge}><Text style={styles.badgeText}>{fly.flight_number || 'Flight'}</Text></View>
                </View>
                <Text style={styles.cardRoute}>{fly.origin_city}, {fly.origin_country} → {fly.destination_city}</Text>
                <View style={styles.cardMetrics}>
                  <Text style={styles.metricText}>Max Budget: ₹{Number(fly.max_item_budget_inr || 0).toLocaleString()}</Text>
                  <Text style={styles.rewardText}>Min Reward: ₹{Number(fly.min_reward_inr || 0).toLocaleString()}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity style={[styles.cardBtn, { flex: 1, marginTop: 0, backgroundColor: '#F1F5F9' }]} onPress={() => setDetailModal({ kind: 'flyer', item: fly })}>
                    <Text style={[styles.cardBtnText, { color: '#0F172A' }]}>View Details</Text>
                  </TouchableOpacity>
                  {String(fly.traveler) !== String(user?.id) && (
                    <TouchableOpacity
                      style={[styles.cardBtn, { flex: 1, marginTop: 0 }]}
                      onPress={() => {
                        setOfferPriceInr('10000');
                        setOfferRewardInr(String(fly.min_reward_inr || '1500'));
                        setOfferModalTarget({ type: 'flyer', item: fly });
                      }}
                    >
                      <Text style={styles.cardBtnText}>Request Item</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            ))
          )
        ) : activeTab === 'offers' ? (
          offers.length === 0 ? (
            <Text style={styles.emptyText}>No offers yet.</Text>
          ) : (
            offers.map((off) => (
              <View key={off.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{off.product_title}</Text>
                  <View style={styles.badge}><Text style={styles.badgeText}>{off.status}</Text></View>
                </View>
                <Text style={styles.cardRoute}>
                  Total Escrow: ₹{Number(off.total_escrow_inr || 0).toLocaleString()} (Reward: ₹{Number(off.delivery_reward_inr || 0).toLocaleString()})
                </Text>
                {off.status === 'PENDING' && String(off.buyer) === String(user?.id) && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <TouchableOpacity style={[styles.cardBtn, { flex: 1, marginTop: 0 }]} onPress={() => handleOfferAction(off.id, 'accept')}>
                      <Text style={styles.cardBtnText}>Accept & Pay</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.cardBtn, { flex: 1, marginTop: 0, backgroundColor: '#EF4444' }]} onPress={() => handleOfferAction(off.id, 'reject')}>
                      <Text style={styles.cardBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )
        ) : orders.length === 0 ? (
          <Text style={styles.emptyText}>No escrow orders yet.</Text>
        ) : (
          orders.map((ord) => (
            <TouchableOpacity key={ord.id} activeOpacity={0.92} onPress={() => setDetailModal({ kind: 'order', item: ord })} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={1}>{ord.product_title}</Text>
                <View style={styles.badge}><Text style={styles.badgeText}>{ord.status.replace(/_/g, ' ')}</Text></View>
              </View>
              <Text style={styles.cardRoute}>#{ord.order_number} • {ord.origin_country} → {ord.destination_city}</Text>
              <View style={styles.cardMetrics}>
                <Text style={styles.metricText}>Total Escrow: ₹{Number(ord.total_escrow_inr || 0).toLocaleString()}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0D9488' }}>View Details →</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Full-Screen Details Page */}
      <Modal visible={!!detailModal} animationType="slide" presentationStyle="fullScreen">
        <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
          <LinearGradient colors={['#0F172A', '#1E293B']} style={{ paddingTop: getSafeHeaderPaddingTop(insets.top) + 8, paddingHorizontal: 16, paddingBottom: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity onPress={() => setDetailModal(null)} style={styles.heroBackBtn}>
                <Ionicons name="arrow-back" size={20} color="#FFF" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: '#FFF' }}>
                  {detailModal?.kind === 'order' ? `Order #${detailModal.item.order_number}` : detailModal?.kind === 'request' ? 'Item Request Details' : 'Flyer Details'}
                </Text>
                <Text style={{ fontSize: 12, color: '#CCFBF1', fontWeight: '600' }}>
                  {detailModal?.kind === 'order' ? detailModal.item.status.replace(/_/g, ' ') : 'Escrow + OTP Protected'}
                </Text>
              </View>
            </View>
          </LinearGradient>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 20) + 20 }}>
            {detailModal?.kind === 'request' ? (
              <View style={styles.card}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>{detailModal.item.product_title}</Text>
                <Text style={{ fontSize: 13, color: '#475569', marginTop: 6 }}>
                  Buyer: {detailModal.item.buyer_info?.full_name || 'Verified User'} {detailModal.item.buyer_info?.kyc_verified ? '✓ KYC Verified' : ''}
                </Text>
                <Text style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                  Route: {detailModal.item.origin_city}, {detailModal.item.origin_country} → {detailModal.item.destination_city}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D9488', marginTop: 8 }}>
                  Item: ₹{Number(detailModal.item.estimated_item_price_inr || 0).toLocaleString()} • Reward: ₹{Number(detailModal.item.delivery_reward_inr || 0).toLocaleString()}
                </Text>
                {detailModal.item.product_url ? (
                  <TouchableOpacity style={[styles.cardBtn, { backgroundColor: '#0F172A' }]} onPress={() => Linking.openURL(detailModal.item.product_url)}>
                    <Text style={styles.cardBtnText}>Open Product Link</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : detailModal?.kind === 'flyer' ? (
              <View style={styles.card}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>
                  {detailModal.item.traveler_info?.full_name || 'Verified Flyer'} {detailModal.item.traveler_info?.kyc_verified ? '✓ KYC Verified' : ''}
                </Text>
                <Text style={{ fontSize: 13, color: '#475569', marginTop: 6 }}>
                  Flight: {detailModal.item.flight_number || 'N/A'} • Departure: {detailModal.item.departure_date}
                </Text>
                <Text style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                  Route: {detailModal.item.origin_city}, {detailModal.item.origin_country} → {detailModal.item.destination_city}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D9488', marginTop: 8 }}>
                  Max Budget: ₹{Number(detailModal.item.max_item_budget_inr || 0).toLocaleString()} • Min Reward: ₹{Number(detailModal.item.min_reward_inr || 0).toLocaleString()}
                </Text>
              </View>
            ) : detailModal?.kind === 'order' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.card}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>{detailModal.item.product_title}</Text>
                  <Text style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                    {detailModal.item.origin_country} → {detailModal.item.destination_city} {detailModal.item.flight_number ? `• ${detailModal.item.flight_number}` : ''}
                  </Text>
                </View>

                {(() => {
                  const st = detailModal.item.status;
                  const stepIdx = st === 'COMPLETED' ? 4 : st === 'IN_TRANSIT' ? 3 : st === 'PURCHASED' ? 2 : (st === 'ESCROW_LOCKED' || st === 'ESCROW_FUNDED') ? 1 : 0;
                  return (
                    <View style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
                      {['Escrow', 'Purchased', 'In Transit', 'Delivered'].map((label, i) => {
                        const done = stepIdx > i;
                        const active = stepIdx === i;
                        return (
                          <View key={label} style={{ flex: 1, alignItems: 'center' }}>
                            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: done ? '#0D9488' : active ? '#0F172A' : '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
                              {done ? <Ionicons name="checkmark" size={13} color="#FFF" /> : <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFF' : '#64748B' }}>{i + 1}</Text>}
                            </View>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: done ? '#0D9488' : active ? '#0F172A' : '#94A3B8', marginTop: 4 }}>{label}</Text>
                          </View>
                        );
                      })}
                    </View>
                  );
                })()}

                <View style={[styles.card, { gap: 6 }]}>
                  <Text style={{ fontSize: 13, color: '#475569' }}>Buyer: <Text style={{ fontWeight: '700', color: '#0F172A' }}>{detailModal.item.buyer_info?.full_name || 'Buyer'}</Text></Text>
                  <Text style={{ fontSize: 13, color: '#475569' }}>Traveler: <Text style={{ fontWeight: '700', color: '#0F172A' }}>{detailModal.item.traveler_info?.full_name || 'Traveler'}</Text></Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D9488', marginTop: 4 }}>
                    Item: ₹{Number(detailModal.item.item_amount_inr || 0).toLocaleString()} + Reward: ₹{Number(detailModal.item.delivery_reward_inr || 0).toLocaleString()} = Total: ₹{Number(detailModal.item.total_escrow_inr || 0).toLocaleString()}
                  </Text>
                </View>

                {String(detailModal.item.buyer) === String(user?.id) && detailModal.item.buyer_handover_otp ? (
                  <View style={styles.otpBox}>
                    <Text style={styles.otpLabel}>Handover OTP (Share with traveler at delivery):</Text>
                    <Text style={styles.otpCode}>{detailModal.item.buyer_handover_otp}</Text>
                  </View>
                ) : null}

                {onOpenChat && ['AWAITING_PAYMENT', 'ESCROW_LOCKED', 'ESCROW_FUNDED', 'PURCHASED', 'IN_TRANSIT'].includes(detailModal.item.status) && (
                  <TouchableOpacity
                    style={[styles.cardBtn, { backgroundColor: '#F1F5F9', flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 0 }]}
                    onPress={() => { setDetailModal(null); onOpenChat(); }}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color="#0F172A" />
                    <Text style={[styles.cardBtnText, { color: '#0F172A' }]}>Message {String(detailModal.item.buyer) === String(user?.id) ? 'Traveler' : 'Buyer'}</Text>
                  </TouchableOpacity>
                )}

                {String(detailModal.item.buyer) === String(user?.id) && detailModal.item.status === 'AWAITING_PAYMENT' && (
                  <TouchableOpacity style={[styles.cardBtn, { backgroundColor: '#0F172A', marginTop: 0 }]} onPress={() => { setDetailModal(null); handlePayEscrowWallet(detailModal.item.id); }}>
                    <Text style={styles.cardBtnText}>Lock ₹{detailModal.item.total_escrow_inr} in Escrow (Wallet)</Text>
                  </TouchableOpacity>
                )}
                {String(detailModal.item.traveler) === String(user?.id) && (detailModal.item.status === 'ESCROW_LOCKED' || detailModal.item.status === 'ESCROW_FUNDED') && (
                  <TouchableOpacity style={[styles.cardBtn, { marginTop: 0 }]} onPress={() => { setDetailModal(null); handleOrderAction(detailModal.item.id, 'upload-proof'); }}>
                    <Text style={styles.cardBtnText}>Mark Purchased</Text>
                  </TouchableOpacity>
                )}
                {String(detailModal.item.traveler) === String(user?.id) && detailModal.item.status === 'PURCHASED' && (
                  <TouchableOpacity style={[styles.cardBtn, { marginTop: 0 }]} onPress={() => { setDetailModal(null); handleOrderAction(detailModal.item.id, 'mark-in-transit'); }}>
                    <Text style={styles.cardBtnText}>Mark In Transit</Text>
                  </TouchableOpacity>
                )}
                {String(detailModal.item.traveler) === String(user?.id) && (detailModal.item.status === 'IN_TRANSIT' || detailModal.item.status === 'PURCHASED') && (
                  <TouchableOpacity style={[styles.cardBtn, { backgroundColor: '#0F172A', marginTop: 0 }]} onPress={() => { const o = detailModal.item; setDetailModal(null); setOtpModalOrder(o); }}>
                    <Text style={styles.cardBtnText}>Verify Delivery OTP</Text>
                  </TouchableOpacity>
                )}
                {detailModal.item.status === 'COMPLETED' && (
                  <TouchableOpacity
                    style={[styles.cardBtn, { backgroundColor: '#0F172A', flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 0 }]}
                    onPress={() => { const o = detailModal.item; setDetailModal(null); setReceiptOrder(o); }}
                  >
                    <Ionicons name="document-text-outline" size={16} color="#5EEAD4" />
                    <Text style={styles.cardBtnText}>View Official Receipt</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>

      {/* Official Branded Receipt Modal */}
      <Modal visible={!!receiptOrder} animationType="slide" presentationStyle="fullScreen">
        <View style={{ flex: 1, backgroundColor: '#F1F5F9' }}>
          <LinearGradient colors={['#0F172A', '#1E293B']} style={{ paddingTop: getSafeHeaderPaddingTop(insets.top) + 8, paddingHorizontal: 16, paddingBottom: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity onPress={() => setReceiptOrder(null)} style={styles.heroBackBtn}>
                <Ionicons name="arrow-back" size={20} color="#FFF" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: '#FFF' }}>Official Escrow Receipt</Text>
                <Text style={{ fontSize: 12, color: '#CCFBF1', fontWeight: '600' }}>FLYORAGO • SHIP SMARTER</Text>
              </View>
            </View>
          </LinearGradient>
          {receiptOrder ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
              <View style={[styles.card, { gap: 14 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingBottom: 12 }}>
                  <View>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#0F172A' }}>FLYORAGO</Text>
                    <Text style={{ fontSize: 11, color: '#0D9488', fontWeight: '700' }}>ORDER #{receiptOrder.order_number}</Text>
                  </View>
                  <View style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#059669' }}>✓ DELIVERED</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>{receiptOrder.product_title}</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, color: '#475569' }}>Item Price</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>₹{Number(receiptOrder.item_amount_inr || 0).toLocaleString()}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, color: '#475569' }}>Delivery Reward</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>₹{Number(receiptOrder.delivery_reward_inr || 0).toLocaleString()}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, color: '#475569' }}>Platform Fee</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>₹{Number(receiptOrder.platform_fee_inr || 0).toLocaleString()}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 8 }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A' }}>Total Settled</Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: '#0D9488' }}>₹{Number(receiptOrder.total_escrow_inr || 0).toLocaleString()}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.cardBtn, { backgroundColor: '#0F172A', flexDirection: 'row', justifyContent: 'center', gap: 8 }]}
                  onPress={() => Share.share({ message: `FLYORAGO RECEIPT #${receiptOrder.order_number}\n${receiptOrder.product_title}\nTotal Settled: ₹${receiptOrder.total_escrow_inr}` })}
                >
                  <Ionicons name="share-outline" size={16} color="#FFF" />
                  <Text style={styles.cardBtnText}>Share Official Receipt</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : null}
        </View>
      </Modal>

      {/* Full-Screen Meta-Style Post Item Request Screen */}
      <Modal visible={showPostRequest} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setShowPostRequest(false)}>
        <View style={{ flex: 1, backgroundColor: '#F4F8F7' }}>
          <LinearGradient
            colors={['#033D37', '#065F56', '#089A8D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingTop: getSafeHeaderPaddingTop(insets.top) + 6,
              paddingHorizontal: 16,
              paddingBottom: 16,
              borderBottomLeftRadius: 24,
              borderBottomRightRadius: 24,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity onPress={() => setShowPostRequest(false)} style={styles.heroBackBtn}>
                <Ionicons name="arrow-back" size={20} color="#FFF" />
              </TouchableOpacity>
              <Text style={{ fontSize: 19, fontWeight: '900', color: '#FFF', flex: 1 }} numberOfLines={1}>
                Post Item Request
              </Text>
            </View>
          </LinearGradient>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 20) + 28, width: '100%', maxWidth: 640, alignSelf: 'center' }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={[styles.card, { gap: 4 }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.6, marginBottom: 6 }}>ITEM DETAILS</Text>
                <TextInput style={styles.input} placeholder="Product Title *" placeholderTextColor="#94A3B8" value={reqTitle} onChangeText={setReqTitle} />
                <TextInput style={styles.input} placeholder="Product URL (optional)" placeholderTextColor="#94A3B8" value={reqUrl} onChangeText={setReqUrl} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput style={[styles.input, { flex: 1, minWidth: 0 }]} placeholder="Price *" placeholderTextColor="#94A3B8" keyboardType="numeric" value={reqPrice} onChangeText={setReqPrice} />
                  <TextInput style={[styles.input, { width: 84 }]} placeholder="USD" placeholderTextColor="#94A3B8" value={reqCurrency} onChangeText={setReqCurrency} />
                </View>
                <TextInput style={styles.input} placeholder="Delivery Reward (INR)" placeholderTextColor="#94A3B8" keyboardType="numeric" value={reqReward} onChangeText={setReqReward} />
              </View>

              <View style={[styles.card, { gap: 4 }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.6, marginBottom: 6 }}>ROUTE & TIMELINE</Text>
                <TextInput style={styles.input} placeholder="Origin Country (e.g. United States)" placeholderTextColor="#94A3B8" value={reqOriginCountry} onChangeText={setReqOriginCountry} />
                <TextInput style={styles.input} placeholder="Origin City (e.g. New York)" placeholderTextColor="#94A3B8" value={reqOriginCity} onChangeText={setReqOriginCity} />
                <TextInput style={styles.input} placeholder="Destination City (e.g. Mumbai) *" placeholderTextColor="#94A3B8" value={reqDestCity} onChangeText={setReqDestCity} />
                <TouchableOpacity
                  style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 0 }]}
                  onPress={() => setDatePickerTarget('reqDate')}
                >
                  <Text style={{ color: reqDate ? '#0F172A' : '#94A3B8', fontSize: 14 }}>{reqDate || 'Needed By Date'}</Text>
                  <Ionicons name="calendar-outline" size={18} color="#0D9488" />
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <TouchableOpacity style={[styles.cardBtn, { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingVertical: 14 }]} onPress={() => setShowPostRequest(false)}>
                  <Text style={[styles.cardBtnText, { color: '#64748B' }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.cardBtn, { flex: 2, backgroundColor: '#089A8D', paddingVertical: 14 }]} onPress={handleCreateRequest} disabled={submitting}>
                  {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.cardBtnText}>Post Request</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>

          {datePickerTarget === 'reqDate' && (
            <View style={[styles.modalOverlay, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }]}>
              <View style={styles.modalCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={styles.modalTitle}>Select Date</Text>
                  <TouchableOpacity onPress={() => setDatePickerTarget(null)}><Ionicons name="close" size={22} color="#64748B" /></TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 280 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {Array.from({ length: 30 }).map((_, idx) => {
                      const d = new Date(Date.now() + (idx + 1) * 86400000);
                      const iso = d.toISOString().slice(0, 10);
                      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
                      const selected = reqDate === iso;
                      return (
                        <TouchableOpacity
                          key={iso}
                          onPress={() => { setReqDate(iso); setDatePickerTarget(null); }}
                          style={{ width: '30%', paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: selected ? '#0D9488' : '#F1F5F9' }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? '#FFF' : '#0F172A' }}>{label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Full-Screen Meta-Style Post Flyer Screen */}
      <Modal visible={showPostFlyer} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setShowPostFlyer(false)}>
        <View style={{ flex: 1, backgroundColor: '#F4F8F7' }}>
          <LinearGradient
            colors={['#033D37', '#065F56', '#089A8D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingTop: getSafeHeaderPaddingTop(insets.top) + 6,
              paddingHorizontal: 16,
              paddingBottom: 16,
              borderBottomLeftRadius: 24,
              borderBottomRightRadius: 24,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TouchableOpacity onPress={() => setShowPostFlyer(false)} style={styles.heroBackBtn}>
                <Ionicons name="arrow-back" size={20} color="#FFF" />
              </TouchableOpacity>
              <Text style={{ fontSize: 19, fontWeight: '900', color: '#FFF', flex: 1 }} numberOfLines={1}>
                Post Flyer Availability
              </Text>
            </View>
          </LinearGradient>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 20) + 28, width: '100%', maxWidth: 640, alignSelf: 'center' }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={[styles.card, { gap: 4 }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.6, marginBottom: 6 }}>FLIGHT ROUTE</Text>
                <TextInput style={styles.input} placeholder="Origin Country *" placeholderTextColor="#94A3B8" value={flyCountry} onChangeText={setFlyCountry} />
                <TextInput style={styles.input} placeholder="Origin City *" placeholderTextColor="#94A3B8" value={flyOriginCity} onChangeText={setFlyOriginCity} />
                <TextInput style={styles.input} placeholder="Destination City *" placeholderTextColor="#94A3B8" value={flyDestCity} onChangeText={setFlyDestCity} />
                <TouchableOpacity
                  style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 0 }]}
                  onPress={() => setDatePickerTarget('flyDepDate')}
                >
                  <Text style={{ color: flyDepDate ? '#0F172A' : '#94A3B8', fontSize: 14 }}>{flyDepDate || 'Departure Date *'}</Text>
                  <Ionicons name="calendar-outline" size={18} color="#0D9488" />
                </TouchableOpacity>
              </View>

              <View style={[styles.card, { gap: 4 }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.6, marginBottom: 6 }}>BUDGET & FLIGHT</Text>
                <TextInput style={styles.input} placeholder="Flight Number (e.g. EK 500)" placeholderTextColor="#94A3B8" value={flyFlight} onChangeText={setFlyFlight} />
                <TextInput style={styles.input} placeholder="Max Budget (INR)" placeholderTextColor="#94A3B8" keyboardType="numeric" value={flyMaxBudget} onChangeText={setFlyMaxBudget} />
                <TextInput style={[styles.input, { marginBottom: 0 }]} placeholder="Min Reward (INR)" placeholderTextColor="#94A3B8" keyboardType="numeric" value={flyMinReward} onChangeText={setFlyMinReward} />
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <TouchableOpacity style={[styles.cardBtn, { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingVertical: 14 }]} onPress={() => setShowPostFlyer(false)}>
                  <Text style={[styles.cardBtnText, { color: '#64748B' }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.cardBtn, { flex: 2, backgroundColor: '#089A8D', paddingVertical: 14 }]} onPress={handleCreateFlyer} disabled={submitting}>
                  {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.cardBtnText}>Post Flyer</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>

          {datePickerTarget === 'flyDepDate' && (
            <View style={[styles.modalOverlay, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }]}>
              <View style={styles.modalCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={styles.modalTitle}>Select Date</Text>
                  <TouchableOpacity onPress={() => setDatePickerTarget(null)}><Ionicons name="close" size={22} color="#64748B" /></TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 280 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {Array.from({ length: 30 }).map((_, idx) => {
                      const d = new Date(Date.now() + (idx + 1) * 86400000);
                      const iso = d.toISOString().slice(0, 10);
                      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
                      const selected = flyDepDate === iso;
                      return (
                        <TouchableOpacity
                          key={iso}
                          onPress={() => { setFlyDepDate(iso); setDatePickerTarget(null); }}
                          style={{ width: '30%', paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: selected ? '#0D9488' : '#F1F5F9' }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? '#FFF' : '#0F172A' }}>{label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Offer Modal */}
      <Modal visible={!!offerModalTarget} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{offerModalTarget?.type === 'request' ? 'Make Offer' : 'Request Item from Flyer'}</Text>
            {offerModalTarget?.type === 'flyer' && <TextInput style={styles.input} placeholder="Product Title *" value={reqTitle} onChangeText={setReqTitle} />}
            <TextInput style={styles.input} placeholder="Item Price (INR)" keyboardType="numeric" value={offerPriceInr} onChangeText={setOfferPriceInr} />
            <TextInput style={styles.input} placeholder="Delivery Reward (INR)" keyboardType="numeric" value={offerRewardInr} onChangeText={setOfferRewardInr} />
            <TextInput style={styles.input} placeholder="Message (optional)" value={offerMsg} onChangeText={setOfferMsg} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity style={[styles.cardBtn, { flex: 1, backgroundColor: '#94A3B8' }]} onPress={() => setOfferModalTarget(null)}><Text style={styles.cardBtnText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.cardBtn, { flex: 1 }]} onPress={handleSubmitOffer} disabled={submitting}>{submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.cardBtnText}>Send Offer</Text>}</TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* OTP Verify Modal */}
      <Modal visible={!!otpModalOrder} animationType="fade" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirm Delivery OTP</Text>
            <Text style={{ color: '#64748B', marginBottom: 12 }}>Ask the buyer for their 6-digit handover OTP to release escrow.</Text>
            <TextInput style={styles.input} placeholder="Enter 6-digit OTP" keyboardType="numeric" value={otpInput} onChangeText={setOtpInput} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity style={[styles.cardBtn, { flex: 1, backgroundColor: '#94A3B8' }]} onPress={() => setOtpModalOrder(null)}><Text style={styles.cardBtnText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.cardBtn, { flex: 1 }]} onPress={handleVerifyOtp} disabled={submitting}>{submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.cardBtnText}>Verify & Release</Text>}</TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Calendar Date Picker Modal */}
      <Modal visible={!!datePickerTarget} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={styles.modalTitle}>Select Date</Text>
              <TouchableOpacity onPress={() => setDatePickerTarget(null)}><Ionicons name="close" size={22} color="#64748B" /></TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 280 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Array.from({ length: 30 }).map((_, idx) => {
                  const d = new Date(Date.now() + (idx + 1) * 86400000);
                  const iso = d.toISOString().slice(0, 10);
                  const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
                  const selected = (datePickerTarget === 'reqDate' ? reqDate : flyDepDate) === iso;
                  return (
                    <TouchableOpacity
                      key={iso}
                      onPress={() => {
                        if (datePickerTarget === 'reqDate') setReqDate(iso);
                        else setFlyDepDate(iso);
                        setDatePickerTarget(null);
                      }}
                      style={{ width: '30%', paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: selected ? '#0D9488' : '#F1F5F9' }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? '#FFF' : '#0F172A' }}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  heroHeader: { paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  heroBackBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#FFF', letterSpacing: -0.3 },
  heroSub: { fontSize: 12, color: '#CCFBF1', fontWeight: '600' },
  statsStrip: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 17, fontWeight: '900', color: '#FFF' },
  statLabel: { fontSize: 11, color: '#CCFBF1', fontWeight: '600', marginTop: 1 },
  statDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.2)' },
  aiBar: { flexDirection: 'row', alignItems: 'center', margin: 16, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 },
  aiInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  aiBtn: { backgroundColor: '#0F172A', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  aiBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  actionRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 10 },
  primaryActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#0F172A', paddingVertical: 11, borderRadius: 12 },
  secondaryActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#0D9488', paddingVertical: 11, borderRadius: 12 },
  primaryActionText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  tabsRow: { maxHeight: 42, marginBottom: 4 },
  tabPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E2E8F0' },
  tabPillActive: { backgroundColor: '#0F172A' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFF' },
  emptyText: { textAlign: 'center', color: '#64748B', marginTop: 40, fontSize: 14 },
  card: { backgroundColor: '#FFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', flex: 1, marginRight: 8 },
  badge: { backgroundColor: '#F0FDFA', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#0D9488' },
  cardRoute: { fontSize: 13, color: '#475569', marginBottom: 8 },
  cardMetrics: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  rewardText: { fontSize: 13, fontWeight: '800', color: '#0D9488' },
  cardBtn: { marginTop: 10, backgroundColor: '#0D9488', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center' },
  cardBtnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  otpBox: { marginTop: 10, padding: 10, backgroundColor: '#F0FDFA', borderRadius: 10, borderWidth: 1, borderColor: '#99F6E4' },
  otpLabel: { fontSize: 11, color: '#0F766E', fontWeight: '600' },
  otpCode: { fontSize: 20, fontWeight: '900', color: '#0F172A', letterSpacing: 3, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginBottom: 14 },
  input: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 9, marginBottom: 10, fontSize: 14, color: '#0F172A' },
});
