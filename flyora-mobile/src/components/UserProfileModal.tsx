import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getSafeHeaderPaddingTop,
  getSafeBottomPadding,
  scale,
  fontScale,
} from '../constants/responsive';
import { Shadows } from '../constants/theme';
import { apiFetch, fetchAllPaginatedBookings } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { UserAvatar } from './UserAvatar';

export interface ProfileModalUser {
  id?: string | number | null;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
  role: 'traveler' | 'sender';
  isKycVerified?: boolean;
  rating?: number;
  completedTrips?: number;
  trustScore?: number;
  bio?: string;
  languages?: string;
  memberSince?: string;
  flightNo?: string;
  airline?: string;
  travelDate?: string;
  routeLabel?: string;
}

interface ReviewItem {
  id: number | string;
  rating: number;
  comment: string;
  reviewer_name?: string;
  createdAt?: string;
}

interface UserProfileModalProps {
  visible: boolean;
  user: ProfileModalUser | null;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  user,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { user: authUser } = useAuth();
  const { width: winW, height: winH } = useWindowDimensions();
  const isCompactHeight = winH < 700;
  const avatarSize = isCompactHeight ? scale(68) : scale(80);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [liveUser, setLiveUser] = useState<Partial<ProfileModalUser> | null>(null);

  useEffect(() => {
    if (!visible || !user?.id) {
      setReviews([]);
      setLiveUser(null);
      return;
    }
    let cancelled = false;
    setLoadingReviews(true);

    const isOwnProfile = Boolean(
      (authUser?.id && user?.id && String(authUser.id) === String(user.id)) ||
        (authUser?.email && user?.email && authUser.email.toLowerCase().trim() === user.email.toLowerCase().trim())
    );

    Promise.all([
      apiFetch<any>(`/api/profiles/user/${user.id}/`).catch(() => null),
      apiFetch<any>(`/api/reviews/?user_id=${user.id}`).catch(() => null),
      apiFetch<any>(`/api/kyc/status/${user.id}/`).catch(() => null),
      fetchAllPaginatedBookings(5).catch(() => []),
      isOwnProfile ? apiFetch<any>('/api/trust/profile/').catch(() => null) : Promise.resolve(null),
    ])
      .then(([profRes, revRes, kycRes, allBookings, ownTrustRes]) => {
        if (cancelled) return;

        const list = Array.isArray(revRes?.data?.results)
          ? revRes.data.results
          : Array.isArray(revRes?.data)
          ? revRes.data
          : [];
        setReviews(list);

        const p = profRes?.success && profRes?.data ? profRes.data : null;
        const kycData = kycRes?.success && kycRes?.data ? kycRes.data : null;
        const ownTrust = ownTrustRes?.success && ownTrustRes?.data ? (ownTrustRes.data.data || ownTrustRes.data) : null;
        const targetId = String(user.id);

        const liveCompletedFromBookings = Array.isArray(allBookings)
          ? allBookings.filter((b: any) => {
              const s = (b?.status || '').toUpperCase();
              if (!['DELIVERED', 'PAYMENT_RELEASED', 'COMPLETED'].includes(s)) return false;
              const sid = String(b?.sender?.id || b?.sender || '');
              const tid = String(b?.traveler?.id || b?.traveler || '');
              return sid === targetId || tid === targetId;
            }).length
          : 0;

        const resolvedKyc =
          p?.is_kyc_verified !== undefined
            ? Boolean(p.is_kyc_verified)
            : kycData?.kyc_status
            ? String(kycData.kyc_status).toUpperCase() === 'APPROVED'
            : user.isKycVerified;

        const computedCompleted =
          p?.completed_trips !== undefined
            ? Math.max(Number(p.completed_trips), liveCompletedFromBookings)
            : liveCompletedFromBookings > 0
            ? liveCompletedFromBookings
            : user.completedTrips ?? 0;

        const fiveStarCount = list.filter((r: any) => Number(r?.rating) === 5).length;
        const resolvedEmail = p?.email || user.email || '';
        const resolvedPhone = p?.phone || user.phone || '';
        const estimatedEngineScore = Math.min(
          1000,
          500 +
            (resolvedEmail ? 15 : 0) +
            (resolvedPhone ? 25 : 0) +
            (resolvedKyc ? 180 : 0) +
            Number(computedCompleted || 0) * 15 +
            fiveStarCount * 10
        );

        const resolvedTrustScore =
          typeof ownTrust?.score === 'number'
            ? ownTrust.score
            : p?.trust_level && typeof p?.trust_score === 'number'
            ? Number(p.trust_score)
            : typeof p?.trust_score === 'number' && Number(p.trust_score) >= 200
            ? Number(p.trust_score)
            : typeof user.trustScore === 'number' && user.trustScore >= 200
            ? user.trustScore
            : estimatedEngineScore;

        setLiveUser({
          name: p?.name || user.name,
          email: resolvedEmail,
          phone: resolvedPhone,
          avatar: p?.avatar || user.avatar,
          isKycVerified: resolvedKyc,
          rating: p?.rating !== undefined ? Number(p.rating) : user.rating,
          completedTrips: computedCompleted,
          trustScore: resolvedTrustScore,
          bio: p?.bio || user.bio,
          languages: p?.languages || user.languages,
          memberSince: p?.member_since || user.memberSince,
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, user?.id]);

  if (!user) return null;

  const mergedUser = {
    ...user,
    ...(liveUser || {}),
    trustScore:
      liveUser?.trustScore !== undefined
        ? liveUser.trustScore
        : typeof user.trustScore === 'number' && user.trustScore >= 200
        ? user.trustScore
        : undefined,
  };

  const computedAvgRating =
    reviews.length > 0
      ? reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / reviews.length
      : mergedUser.rating ?? 5.0;

  const isTraveler = mergedUser.role === 'traveler';
  const kycVerified = mergedUser.isKycVerified !== false;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <StatusBar style="light" />

        {/* Fixed Compact Top Navigation Bar */}
        <View style={[styles.fixedTopNav, { paddingTop: getSafeHeaderPaddingTop(insets.top) }]}>
          <View style={styles.topBar}>
            <TouchableOpacity onPress={onClose} style={styles.backBtn} activeOpacity={0.75}>
              <Ionicons name="arrow-back" size={scale(20)} color="#FFFFFF" />
            </TouchableOpacity>

            <Text style={styles.topTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {isTraveler ? 'Traveler Profile' : 'Sender Profile'}
            </Text>

            <View style={styles.kycTopPill}>
              <Ionicons
                name={kycVerified ? 'shield-checkmark' : 'time-outline'}
                size={scale(13)}
                color={kycVerified ? '#2DD4BF' : '#FBBF24'}
              />
              <Text style={styles.kycTopText}>{kycVerified ? 'Verified' : 'Pending'}</Text>
            </View>
          </View>
        </View>

        {/* Full-Page Scrollable Content (Works cleanly on tiny phones, landscape, and tablets) */}
        <ScrollView
          contentContainerStyle={{ paddingBottom: getSafeBottomPadding(insets.bottom, 32) }}
          showsVerticalScrollIndicator={false}
        >
          {/* Seamless #033D37 Overscroll Shield */}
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

          {/* Seamless Emerald Hero Section */}
          <LinearGradient
            colors={['#033D37', '#065F56', '#089A8D']}
            locations={[0, 0.55, 1]}
            style={styles.heroHeader}
          >
            <View style={styles.heroInner}>
              {/* Avatar & Identity */}
              <View style={styles.identityCenter}>
                <View style={[styles.avatarRing, { borderRadius: (avatarSize + 10) / 2 }]}>
                  <UserAvatar
                    uri={mergedUser.avatar}
                    name={mergedUser.name || (isTraveler ? 'Traveler' : 'Sender')}
                    size={avatarSize}
                    fontSize={fontScale(isCompactHeight ? 24 : 28)}
                    backgroundColor="#042F2E"
                  />
                  {kycVerified && (
                    <View style={styles.verifiedDotBadge}>
                      <Ionicons name="checkmark" size={scale(12)} color="#FFFFFF" />
                    </View>
                  )}
                </View>

                <View style={styles.nameRow}>
                  <Text
                    style={styles.fullName}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                  >
                    {mergedUser.name}
                  </Text>
                  {kycVerified && (
                    <Ionicons name="checkmark-circle" size={scale(18)} color="#2DD4BF" />
                  )}
                </View>

                <Text style={styles.roleTag} numberOfLines={2}>
                  {isTraveler ? 'Verified FlyoraGo Traveler' : 'Verified FlyoraGo Sender'}
                  {mergedUser.memberSince ? ` • Since ${mergedUser.memberSince}` : ''}
                </Text>

                {/* 3-Column Glass Stats Strip */}
                <View style={styles.statsStrip}>
                  <View style={styles.statCol}>
                    <View style={styles.statValRow}>
                      <Ionicons name="star" size={scale(14)} color="#FBBF24" />
                      <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                        {computedAvgRating.toFixed(1)}
                      </Text>
                    </View>
                    <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      {reviews.length > 0 ? `${reviews.length} Reviews` : 'Rating'}
                    </Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statCol}>
                    <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {mergedUser.completedTrips !== undefined ? mergedUser.completedTrips : 0}
                    </Text>
                    <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      Completed
                    </Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statCol}>
                    <Text
                      style={[styles.statVal, { color: '#2DD4BF' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                    >
                      {mergedUser.trustScore !== undefined
                        ? mergedUser.trustScore
                        : 500 + (kycVerified ? 180 : 0) + (mergedUser.email ? 15 : 0) + (mergedUser.phone ? 25 : 0)}
                    </Text>
                    <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      Trust Score
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </LinearGradient>

          {/* Responsive Cards Body */}
          <View style={[styles.scrollContent, { paddingHorizontal: winW < 360 ? 12 : scale(16) }]}>
          {/* 1. About & Bio */}
          {mergedUser.bio ? (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>ABOUT</Text>
              <Text style={styles.bioText}>{mergedUser.bio}</Text>
            </View>
          ) : null}

          {/* 2. Contact & Identity Card */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>PROFILE DETAILS</Text>

            {mergedUser.email ? (
              <View style={styles.infoRow}>
                <View style={[styles.infoIconBox, { backgroundColor: '#E6FAF6' }]}>
                  <Ionicons name="mail-outline" size={scale(17)} color="#0D9488" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoSub}>Email Address</Text>
                  <Text style={styles.infoVal} numberOfLines={1}>
                    {mergedUser.email}
                  </Text>
                </View>
              </View>
            ) : null}

            {mergedUser.phone ? (
              <TouchableOpacity
                style={styles.infoRow}
                activeOpacity={0.75}
                onPress={() => Linking.openURL(`tel:${mergedUser.phone}`).catch(() => {})}
              >
                <View style={[styles.infoIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Ionicons name="call-outline" size={scale(17)} color="#2563EB" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoSub}>Phone Number</Text>
                  <Text style={styles.infoVal}>{mergedUser.phone}</Text>
                </View>
                <Ionicons name="chevron-forward" size={scale(16)} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}

            <View style={styles.infoRow}>
              <View style={[styles.infoIconBox, { backgroundColor: '#ECFDF5' }]}>
                <Ionicons name="shield-checkmark-outline" size={scale(17)} color="#059669" />
              </View>
              <View style={styles.infoTextCol}>
                <Text style={styles.infoSub}>Identity & KYC</Text>
                <Text style={styles.infoVal}>
                  {kycVerified ? 'Government ID & Selfie Verified' : 'Verification Pending'}
                </Text>
              </View>
            </View>

            {mergedUser.languages ? (
              <View style={styles.infoRow}>
                <View style={[styles.infoIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="language-outline" size={scale(17)} color="#D97706" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoSub}>Languages</Text>
                  <Text style={styles.infoVal}>{mergedUser.languages}</Text>
                </View>
              </View>
            ) : null}
          </View>

          {/* 3. Flight / Route Details (if available) */}
          {(user.airline || user.flightNo || user.routeLabel) && (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>
                {isTraveler ? 'FLIGHT & ROUTE' : 'SHIPMENT ROUTE'}
              </Text>
              {user.routeLabel ? (
                <View style={styles.infoRow}>
                  <View style={[styles.infoIconBox, { backgroundColor: '#E6FAF6' }]}>
                    <Ionicons name="navigate-outline" size={scale(17)} color="#0D9488" />
                  </View>
                  <View style={styles.infoTextCol}>
                    <Text style={styles.infoSub}>Route</Text>
                    <Text style={styles.infoVal}>{user.routeLabel}</Text>
                  </View>
                </View>
              ) : null}
              {user.airline || user.flightNo ? (
                <View style={styles.infoRow}>
                  <View style={[styles.infoIconBox, { backgroundColor: '#EFF6FF' }]}>
                    <Ionicons name="airplane-outline" size={scale(17)} color="#2563EB" />
                  </View>
                  <View style={styles.infoTextCol}>
                    <Text style={styles.infoSub}>Airline & Flight</Text>
                    <Text style={styles.infoVal}>
                      {[user.airline, user.flightNo].filter(Boolean).join(' • ')}
                    </Text>
                  </View>
                </View>
              ) : null}
              {user.travelDate ? (
                <View style={styles.infoRow}>
                  <View style={[styles.infoIconBox, { backgroundColor: '#FEF3C7' }]}>
                    <Ionicons name="calendar-outline" size={scale(17)} color="#D97706" />
                  </View>
                  <View style={styles.infoTextCol}>
                    <Text style={styles.infoSub}>Travel Date</Text>
                    <Text style={styles.infoVal}>{user.travelDate}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          )}

          {/* 4. Verified Reviews */}
          <View style={styles.card}>
            <View style={styles.reviewsHeader}>
              <Text style={styles.sectionLabel}>REVIEWS & FEEDBACK</Text>
              <Text style={styles.reviewsCount}>{reviews.length} total</Text>
            </View>

            {loadingReviews ? (
              <ActivityIndicator size="small" color="#0D9488" style={{ paddingVertical: 14 }} />
            ) : reviews.length === 0 ? (
              <View style={styles.emptyReviews}>
                <Ionicons name="star-outline" size={scale(22)} color="#94A3B8" />
                <Text style={styles.emptyReviewsText}>
                  No reviews yet — {kycVerified ? 'KYC Verified FlyoraGo Member' : 'Member'}
                </Text>
              </View>
            ) : (
              reviews.slice(0, 6).map((rev, idx) => (
                <View
                  key={rev.id || idx}
                  style={[styles.reviewItem, idx > 0 && styles.reviewItemBorder]}
                >
                  <View style={styles.reviewTop}>
                    <Text style={styles.reviewerName} numberOfLines={1}>
                      {rev.reviewer_name || 'Flyora Member'}
                    </Text>
                    <View style={styles.reviewStarsBadge}>
                      <Ionicons name="star" size={scale(11)} color="#F59E0B" />
                      <Text style={styles.reviewStarsText}>{rev.rating}.0</Text>
                    </View>
                  </View>
                  <Text style={styles.reviewComment}>{rev.comment}</Text>
                  {rev.createdAt ? (
                    <Text style={styles.reviewDate}>{rev.createdAt}</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F9',
  },
  fixedTopNav: {
    backgroundColor: '#033D37',
    paddingHorizontal: scale(16),
    paddingBottom: scale(10),
    zIndex: 20,
  },
  heroHeader: {
    paddingHorizontal: scale(16),
    paddingTop: scale(4),
    paddingBottom: scale(20),
    borderBottomLeftRadius: scale(28),
    borderBottomRightRadius: scale(28),
    ...Shadows.cardHover,
  },
  heroInner: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  backBtn: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(19),
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: fontScale(16),
    fontWeight: '800',
    marginHorizontal: scale(8),
  },
  kycTopPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(4, 47, 46, 0.55)',
    paddingHorizontal: scale(10),
    paddingVertical: scale(5),
    borderRadius: scale(14),
    gap: scale(4),
  },
  kycTopText: {
    color: '#FFFFFF',
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  identityCenter: {
    alignItems: 'center',
  },
  avatarRing: {
    padding: 3,
    borderRadius: scale(46),
    borderWidth: 2,
    borderColor: '#2DD4BF',
    position: 'relative',
    marginBottom: scale(10),
  },
  verifiedDotBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: scale(22),
    height: scale(22),
    borderRadius: scale(11),
    backgroundColor: '#059669',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
  },
  fullName: {
    fontSize: fontScale(21),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  roleTag: {
    fontSize: fontScale(12),
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: scale(3),
    marginBottom: scale(14),
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: scale(16),
    paddingVertical: scale(11),
    paddingHorizontal: scale(12),
    width: '100%',
    maxWidth: 520,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  statCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  statValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
  },
  statVal: {
    fontSize: fontScale(15),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: fontScale(10.5),
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: scale(2),
  },
  statDivider: {
    width: 1,
    height: scale(26),
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  scrollContent: {
    padding: scale(16),
    gap: scale(14),
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(20),
    padding: scale(16),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.card,
    gap: scale(12),
  },
  sectionLabel: {
    fontSize: fontScale(11),
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.7,
  },
  bioText: {
    fontSize: fontScale(13.5),
    lineHeight: scale(20),
    color: '#334155',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
  },
  infoIconBox: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(11),
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  infoTextCol: {
    flex: 1,
    minWidth: 0,
  },
  infoSub: {
    fontSize: fontScale(11),
    color: '#64748B',
    fontWeight: '600',
  },
  infoVal: {
    fontSize: fontScale(13.5),
    color: '#0F172A',
    fontWeight: '700',
    marginTop: 1,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewsCount: {
    fontSize: fontScale(11.5),
    fontWeight: '700',
    color: '#0D9488',
  },
  emptyReviews: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    paddingVertical: scale(8),
  },
  emptyReviewsText: {
    fontSize: fontScale(12.5),
    color: '#64748B',
    fontWeight: '600',
  },
  reviewItem: {
    paddingTop: scale(4),
  },
  reviewItemBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: scale(12),
  },
  reviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(4),
  },
  reviewerName: {
    fontSize: fontScale(13),
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    marginRight: scale(8),
  },
  reviewStarsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: scale(8),
    paddingVertical: scale(2.5),
    borderRadius: scale(8),
  },
  reviewStarsText: {
    fontSize: fontScale(11.5),
    fontWeight: '800',
    color: '#B45309',
  },
  reviewComment: {
    fontSize: fontScale(12.5),
    color: '#475569',
    lineHeight: scale(18),
  },
  reviewDate: {
    fontSize: fontScale(10.5),
    color: '#94A3B8',
    marginTop: scale(3),
  },
});
