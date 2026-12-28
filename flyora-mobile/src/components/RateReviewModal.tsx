import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from '../services/api';
import { showAppToast } from './TopToast';

const REVIEWED_STORAGE_KEY = '@flyora_reviewed_bookings_v1';

export async function getReviewedBookingsMap(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(REVIEWED_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function markBookingReviewed(bookingId: string | number, rating: number): Promise<void> {
  try {
    const map = await getReviewedBookingsMap();
    map[String(bookingId)] = rating;
    await AsyncStorage.setItem(REVIEWED_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

interface RateReviewModalProps {
  visible: boolean;
  bookingId: string | number | null;
  partnerName?: string;
  partnerRole: 'traveler' | 'sender';
  routeLabel?: string;
  onClose: () => void;
  onSuccess?: (bookingId: string | number, rating: number) => void;
}

const RATING_META: Record<number, { label: string; color: string; bg: string; emoji: string }> = {
  1: { label: 'Needs Improvement', color: '#DC2626', bg: '#FEF2F2', emoji: '😕' },
  2: { label: 'Fair Experience', color: '#EA580C', bg: '#FFF7ED', emoji: '🙂' },
  3: { label: 'Good Experience', color: '#D97706', bg: '#FFFBEB', emoji: '👍' },
  4: { label: 'Great Delivery!', color: '#0D9488', bg: '#F0FDFA', emoji: '🌟' },
  5: { label: 'Outstanding!', color: '#059669', bg: '#ECFDF5', emoji: '🏆' },
};

const QUICK_TAGS: Record<'traveler' | 'sender', string[]> = {
  traveler: [
    'On-time handover',
    'Great communication',
    'Careful handling',
    'Polite & trustworthy',
    'Smooth OTP/QR check',
  ],
  sender: [
    'Clear instructions',
    'Accurate parcel details',
    'Punctual pickup/drop',
    'Friendly & respectful',
    'Fast OTP confirmation',
  ],
};

export const RateReviewModal: React.FC<RateReviewModalProps> = ({
  visible,
  bookingId,
  partnerName = 'Flyora Member',
  partnerRole,
  routeLabel,
  onClose,
  onSuccess,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['On-time handover']);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(false);

  // Animations
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(80)).current;
  const sheetScale = useRef(new Animated.Value(0.94)).current;
  const starScales = useRef([1, 2, 3, 4, 5].map(() => new Animated.Value(1))).current;
  const starRotates = useRef([1, 2, 3, 4, 5].map(() => new Animated.Value(0))).current;
  const glowPulse = useRef(new Animated.Value(1)).current;
  const successScale = useRef(new Animated.Value(0.4)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setRating(5);
    setSelectedTags(partnerRole === 'traveler' ? ['On-time handover'] : ['Clear instructions']);
    setComment('');
    setSubmitting(false);
    setSubmittedSuccess(false);

    backdropOpacity.setValue(0);
    sheetTranslateY.setValue(80);
    sheetScale.setValue(0.94);

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(sheetTranslateY, {
        toValue: 0,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.spring(sheetScale, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }),
    ]).start();

    // Cascade pop for stars on open
    starScales.forEach((s, idx) => {
      s.setValue(0.5);
      Animated.sequence([
        Animated.delay(90 + idx * 55),
        Animated.spring(s, {
          toValue: 1,
          friction: 4,
          tension: 120,
          useNativeDriver: true,
        }),
      ]).start();
    });

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1.08,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    return () => pulseLoop.stop();
  }, [visible, partnerRole, backdropOpacity, sheetTranslateY, sheetScale, starScales, glowPulse]);

  const handleSelectStar = useCallback(
    (star: number) => {
      setRating(star);
      starScales.forEach((anim, i) => {
        if (i < star) {
          anim.setValue(0.75);
          starRotates[i].setValue(-1);
          Animated.parallel([
            Animated.sequence([
              Animated.delay(i * 35),
              Animated.spring(anim, {
                toValue: i === star - 1 ? 1.22 : 1.06,
                friction: 4,
                tension: 140,
                useNativeDriver: true,
              }),
              Animated.spring(anim, {
                toValue: 1,
                friction: 6,
                tension: 90,
                useNativeDriver: true,
              }),
            ]),
            Animated.timing(starRotates[i], {
              toValue: 0,
              duration: 260,
              easing: Easing.out(Easing.back(1.5)),
              useNativeDriver: true,
            }),
          ]).start();
        }
      });
    },
    [starScales, starRotates]
  );

  const toggleTag = useCallback((tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }, []);

  const triggerSuccessCelebration = useCallback(
    (savedBookingId: string | number, savedRating: number) => {
      setSubmittedSuccess(true);
      successScale.setValue(0.4);
      successOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(successScale, {
          toValue: 1,
          friction: 5,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.timing(successOpacity, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        onSuccess?.(savedBookingId, savedRating);
        onClose();
      }, 1500);
    },
    [successScale, successOpacity, onSuccess, onClose]
  );

  const handleSubmit = async () => {
    if (!bookingId || submitting) return;

    const tagsText = selectedTags.join(' • ');
    const trimmedComment = comment.trim();
    const finalComment =
      trimmedComment && tagsText
        ? `${tagsText} — ${trimmedComment}`
        : trimmedComment || tagsText || `${RATING_META[rating]?.label || 'Great'} experience`;

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/reviews/', {
        method: 'POST',
        body: JSON.stringify({
          booking: Number(bookingId),
          rating,
          comment: finalComment,
        }),
      });

      if (res.success) {
        await markBookingReviewed(bookingId, rating);
        triggerSuccessCelebration(bookingId, rating);
        return;
      }

      const errText = JSON.stringify(res.errors || res.message || '').toLowerCase();
      if (errText.includes('unique') || errText.includes('already')) {
        await markBookingReviewed(bookingId, rating);
        showAppToast('info', 'Already Reviewed', 'You have already submitted a review for this delivery.');
        onSuccess?.(bookingId, rating);
        onClose();
        return;
      }

      const detailErr =
        res.errors?.non_field_errors?.[0] ||
        res.errors?.booking?.[0] ||
        res.errors?.detail ||
        (typeof res.errors === 'string' ? res.errors : '') ||
        res.message;
      showAppToast('error', 'Review Failed', detailErr || 'Could not submit review.');
    } catch (e: any) {
      showAppToast('error', 'Connection Error', e?.message || 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  const meta = RATING_META[rating] || RATING_META[5];
  const tags = QUICK_TAGS[partnerRole] || QUICK_TAGS.traveler;
  const roleTitle = partnerRole === 'traveler' ? 'Rate Traveler' : 'Rate Sender';

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            {
              transform: [{ translateY: sheetTranslateY }, { scale: sheetScale }],
            },
          ]}
        >
          {submittedSuccess ? (
            <Animated.View
              style={[
                styles.successWrap,
                { opacity: successOpacity, transform: [{ scale: successScale }] },
              ]}
            >
              <LinearGradient
                colors={['#059669', '#0D9488']}
                style={styles.successIconCircle}
              >
                <Ionicons name="star" size={38} color="#FDE047" />
              </LinearGradient>
              <Text style={styles.successTitle}>Thank You for Rating! 🎉</Text>
              <Text style={styles.successSub}>
                Your {rating}.0★ review for {partnerName} has been published and updates their Flyora Trust Rating.
              </Text>
            </Animated.View>
          ) : (
            <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
              {/* Header */}
              <LinearGradient
                colors={['#033D37', '#065F56', '#089A8D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.header}
              >
                <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.75}>
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
                <Animated.View style={[styles.headerBadge, { transform: [{ scale: glowPulse }] }]}>
                  <Ionicons name="sparkles" size={22} color="#FDE047" />
                </Animated.View>
                <Text style={styles.headerTitle}>{roleTitle}</Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  How was your experience with {partnerName}?
                </Text>
                {routeLabel ? (
                  <View style={styles.routeChip}>
                    <Ionicons name="airplane" size={12} color="#2DD4BF" />
                    <Text style={styles.routeChipText} numberOfLines={1}>
                      {routeLabel}
                    </Text>
                  </View>
                ) : null}
              </LinearGradient>

              {/* Star Selector */}
              <View style={styles.body}>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star, idx) => {
                    const active = star <= rating;
                    const rotate = starRotates[idx].interpolate({
                      inputRange: [-1, 0],
                      outputRange: ['-16deg', '0deg'],
                    });
                    return (
                      <TouchableOpacity
                        key={star}
                        activeOpacity={0.8}
                        onPress={() => handleSelectStar(star)}
                        style={styles.starTap}
                      >
                        <Animated.View
                          style={{
                            transform: [{ scale: starScales[idx] }, { rotate }],
                          }}
                        >
                          <Ionicons
                            name={active ? 'star' : 'star-outline'}
                            size={40}
                            color={active ? '#F59E0B' : '#CBD5E1'}
                          />
                        </Animated.View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={[styles.moodPill, { backgroundColor: meta.bg }]}>
                  <Text style={styles.moodEmoji}>{meta.emoji}</Text>
                  <Text style={[styles.moodText, { color: meta.color }]}>
                    {rating}.0 • {meta.label}
                  </Text>
                </View>

                {/* Quick Tags */}
                <Text style={styles.sectionLabel}>WHAT WENT WELL?</Text>
                <View style={styles.tagsWrap}>
                  {tags.map((tag) => {
                    const isSelected = selectedTags.includes(tag);
                    return (
                      <TouchableOpacity
                        key={tag}
                        activeOpacity={0.8}
                        onPress={() => toggleTag(tag)}
                        style={[styles.tagChip, isSelected && styles.tagChipActive]}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={14} color="#0D9488" style={{ marginRight: 4 }} />
                        )}
                        <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                          {tag}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Optional Written Comment */}
                <Text style={styles.sectionLabel}>WRITE A REVIEW (OPTIONAL)</Text>
                <TextInput
                  style={styles.input}
                  placeholder={`Share feedback about ${partnerName}...`}
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={3}
                  value={comment}
                  onChangeText={setComment}
                  maxLength={400}
                />

                {/* Submit CTA */}
                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={handleSubmit}
                  disabled={submitting}
                  style={styles.submitBtnWrap}
                >
                  <LinearGradient
                    colors={['#089A8D', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitBtn}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="send" size={17} color="#FFFFFF" />
                        <Text style={styles.submitBtnText}>Submit {rating}★ Review</Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    maxHeight: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.25,
    shadowRadius: 22,
    elevation: 20,
  },
  header: {
    paddingTop: 24,
    paddingBottom: 20,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(253, 224, 71, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  headerSub: {
    color: '#CCFBF1',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  routeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: 'rgba(4, 47, 46, 0.6)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  routeChipText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '600',
  },
  body: {
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  starTap: {
    padding: 4,
  },
  moodPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 18,
  },
  moodEmoji: {
    fontSize: 15,
  },
  moodText: {
    fontSize: 13,
    fontWeight: '800',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tagChipActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#14B8A6',
  },
  tagText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  tagTextActive: {
    color: '#0F766E',
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    color: '#0F172A',
    minHeight: 78,
    textAlignVertical: 'top',
    marginBottom: 18,
  },
  submitBtnWrap: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  submitBtn: {
    height: 52,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  successWrap: {
    paddingVertical: 46,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  successTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  successSub: {
    fontSize: 14,
    lineHeight: 20,
    color: '#64748B',
    textAlign: 'center',
  },
});
