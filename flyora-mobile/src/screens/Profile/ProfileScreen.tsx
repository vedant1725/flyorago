import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  Switch,
  Animated,
  Easing,
  Linking,
  Share,
  Dimensions,
  KeyboardAvoidingView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getSafeHeaderPaddingTop,
  getSafeBottomPadding,
  fontScale,
  scale,
  verticalScale,
  moderateScale,
  SCREEN,
} from '../../constants/responsive';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { showAppToast } from '../../components/TopToast';
import * as ImagePicker from 'expo-image-picker';
import { FlyoraColors, BorderRadius, Shadows } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, resolveMediaUrl } from '../../services/api';
import { COUNTRY_CODES } from '../../constants/countryCodes';
import { AppAlert as Alert } from '../../components/AppAlertModal';
import { ProfileShareModal } from '../../components/ProfileShareModal';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ProfileScreenProps {
  onNavigateTab: (tabName: string) => void;
}

// Sub-screen navigation states: null = Main Menu list (Home page style), or specific sub-screen (Login watercolor style)
type SubScreenType = 'view_profile' | 'edit_profile' | 'notifications' | 'invite' | 'guidelines' | 'support' | null;

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onNavigateTab }) => {
  const insets = useSafeAreaInsets();
  const { user, currentRole, kycStatus, updateUserAvatar, logout } = useAuth();

  // Active Sub-Screen: null means Main Profile Screen (Home-page look with Menu list)
  const [activeSubScreen, setActiveSubScreen] = useState<SubScreenType>(null);

  // Profile Form States
  const defaultNames = (user?.fullName || '').trim().split(/\s+/).filter(Boolean);
  const [firstName, setFirstName] = useState(defaultNames[0] || '');
  const [lastName, setLastName] = useState(defaultNames.slice(1).join(' ') || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState((user as any)?.phone || '');
  const { lockedCountry, localPhoneDigits } = React.useMemo(() => {
    const raw = (phone || '').trim();
    const sorted = [...COUNTRY_CODES].sort((a, b) => b.dialCode.length - a.dialCode.length);
    const matched = raw.startsWith('+')
      ? sorted.find((c) => raw.startsWith(c.dialCode))
      : undefined;
    const country = matched || COUNTRY_CODES.find((c) => c.code === 'IN') || COUNTRY_CODES[0];
    const rest = matched ? raw.slice(matched.dialCode.length).replace(/\D/g, '') : raw.replace(/\D/g, '');
    return { lockedCountry: country, localPhoneDigits: rest };
  }, [phone]);
  const [avatarUri, setAvatarUri] = useState<string>(user?.avatarUrl || '');
  const [pendingAvatarPayload, setPendingAvatarPayload] = useState<string>('');
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [bio, setBio] = useState('Passionate international traveler and tech enthusiast. Happy to carry safe documents and verified items.');
  const [languages, setLanguages] = useState('English, Hindi, Gujarati');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Live Profile Stats
  const [completedTrips, setCompletedTrips] = useState<number>(user?.completedTrips ?? 0);
  const [rating, setRating] = useState<number>(5.0);
  const [trustScore, setTrustScore] = useState<number>(850);

  // Meta-style Sticky Compact Header Scroll Driver
  const mainScrollY = useRef(new Animated.Value(0)).current;
  const [heroHeight, setHeroHeight] = useState(130);
  const compactStart = Math.max(heroHeight - 36, 20);
  const compactEnd = Math.max(heroHeight - 4, 30);

  // Notification Preferences (Web Settings Image 2)
  const [pushNotify, setPushNotify] = useState(true);
  const [emailTripNotify, setEmailTripNotify] = useState(true);
  const [escrowNotify, setEscrowNotify] = useState(true);

  // Invite & Referral (Web Settings Image 3)
  const [copiedLink, setCopiedLink] = useState(false);
  const referralLink = `https://flyorago.me/signup?ref=${firstName.toLowerCase() || 'member'}`;
  const inviteFloatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (activeSubScreen !== 'invite' && activeSubScreen !== 'notifications' && activeSubScreen !== 'support') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(inviteFloatAnim, {
          toValue: -5,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(inviteFloatAnim, {
          toValue: 4,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [activeSubScreen, inviteFloatAnim]);

  // Delete Account Request States
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [deletionRequested, setDeletionRequested] = useState(false);
  const [isShareProfileOpen, setIsShareProfileOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Clean, glitch-free sub-screen open/close (no side-flicker unmount)
  const openSubScreen = (screen: SubScreenType) => {
    if (activeSubScreen === screen) return;
    setActiveSubScreen(screen);
  };

  const goBackToMenu = () => {
    if (activeSubScreen === null) return;
    if (activeSubScreen === 'edit_profile') {
      setActiveSubScreen('view_profile');
      return;
    }
    setActiveSubScreen(null);
  };

  useEffect(() => {
    fetchProfileData();
  }, [user?.id]);

  const fetchProfileData = async () => {
    try {
      const [res, overviewRes, trustRes] = await Promise.all([
        apiFetch('/api/profiles/me'),
        apiFetch('/api/users/dashboard-overview').catch(() => ({ success: false, data: null } as any)),
        apiFetch('/api/trust/profile/').catch(() => ({ success: false, data: null } as any)),
      ]);
      if (trustRes?.success && trustRes?.data?.score !== undefined && trustRes?.data?.score !== null) {
        const parsedScore = Number(trustRes.data.score);
        if (!Number.isNaN(parsedScore)) setTrustScore(parsedScore);
      }
      let profileTripsCount = 0;
      if (res.success && res.data) {
        const d = res.data;
        if (d.first_name) setFirstName(d.first_name);
        if (d.last_name) setLastName(d.last_name);
        if (d.email) setEmail(d.email);
        if (d.phone_number) setPhone(d.phone_number);
        const remoteAvatar = resolveMediaUrl(d.avatar || d.avatar_url) || '';
        setAvatarUri(remoteAvatar);
        setAvatarLoadError(false);
        updateUserAvatar(remoteAvatar);
        if (d.bio) setBio(d.bio);
        if (d.languages) setLanguages(d.languages);
        if (typeof d.pref_fragile === 'boolean') setPushNotify(d.pref_fragile);
        if (typeof d.pref_electronics === 'boolean') setEmailTripNotify(d.pref_electronics);
        if (typeof d.pref_documents === 'boolean') setEscrowNotify(d.pref_documents);
        if (typeof d.deletion_requested === 'boolean') setDeletionRequested(d.deletion_requested);
        if (d.rating !== undefined && d.rating !== null && !Number.isNaN(Number(d.rating))) {
          setRating(Number(d.rating));
        }
        if (d.completed_trips !== undefined && d.completed_trips !== null && !Number.isNaN(Number(d.completed_trips))) {
          profileTripsCount = Number(d.completed_trips);
        }
      }
      const liveOverviewTrips =
        overviewRes?.success && overviewRes?.data?.completed_trips !== undefined && overviewRes?.data?.completed_trips !== null
          ? Number(overviewRes.data.completed_trips)
          : 0;
      setCompletedTrips(Math.max(profileTripsCount, Number.isNaN(liveOverviewTrips) ? 0 : liveOverviewTrips));
    } catch {
      // Fallback
    }
  };

  // Pick Image from Camera Roll
  const handlePickAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera roll access is needed to update your profile photo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const previewUri = asset.uri;
        const mime = asset.mimeType || 'image/jpeg';
        const uploadPayload = asset.base64
          ? `data:${mime};base64,${asset.base64}`
          : '';

        if (previewUri) {
          setAvatarUri(previewUri);
          setAvatarLoadError(false);
        }

        if (uploadPayload) {
          setPendingAvatarPayload(uploadPayload);
          try {
            const res = await apiFetch('/api/profiles/me', {
              method: 'PATCH',
              body: JSON.stringify({ avatar: uploadPayload, avatar_url: uploadPayload }),
            });
            if (res.success && res.data) {
              const savedAvatar = resolveMediaUrl(res.data.avatar || res.data.avatar_url) || '';
              if (savedAvatar) {
                setAvatarUri(savedAvatar);
                setPendingAvatarPayload('');
                await updateUserAvatar(savedAvatar);
              }
              setSaveSuccessMsg('Profile photo saved successfully!');
              setTimeout(() => setSaveSuccessMsg(''), 3500);
              showAppToast('success', 'Photo Updated', 'Your profile photo has been saved to your account.');
              return;
            }
          } catch {
            // Keep pendingAvatarPayload so "Save Profile Changes" can retry
          }
          Alert.alert('Photo Selected', 'Photo ready. Tap "Save Profile Changes" below to sync.');
        } else {
          Alert.alert('Upload Issue', 'Could not read image data. Please pick a JPG or PNG image.');
        }
      }
    } catch {
      Alert.alert('Error', 'Could not open image library.');
    }
  };

  // Save Profile Changes
  const handleToggleNotificationPref = async (
    key: 'push' | 'email' | 'escrow',
    nextVal: boolean
  ) => {
    const updatedPush = key === 'push' ? nextVal : pushNotify;
    const updatedEmail = key === 'email' ? nextVal : emailTripNotify;
    const updatedEscrow = key === 'escrow' ? nextVal : escrowNotify;

    if (key === 'push') setPushNotify(nextVal);
    if (key === 'email') setEmailTripNotify(nextVal);
    if (key === 'escrow') setEscrowNotify(nextVal);

    const label =
      key === 'push'
        ? 'Push Notifications'
        : key === 'email'
        ? 'Email Flight Summaries'
        : 'Escrow & Payout Alerts';

    try {
      await AsyncStorage.setItem(
        '@flyora_notification_prefs',
        JSON.stringify({
          push: updatedPush,
          email: updatedEmail,
          escrow: updatedEscrow,
        })
      );
      await apiFetch('/api/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({
          pref_fragile: updatedPush,
          pref_electronics: updatedEmail,
          pref_documents: updatedEscrow,
        }),
      });
      showAppToast(
        nextVal ? 'success' : 'info',
        label,
        `${label} ${nextVal ? 'enabled' : 'turned off'}.`
      );
    } catch {
      showAppToast(
        'info',
        label,
        `${label} ${nextVal ? 'enabled' : 'turned off'} locally.`
      );
    }
  };

  const handleSaveNotificationPrefs = async () => {
    setIsSavingProfile(true);
    try {
      await AsyncStorage.setItem(
        '@flyora_notification_prefs',
        JSON.stringify({
          push: pushNotify,
          email: emailTripNotify,
          escrow: escrowNotify,
        })
      );
      const res = await apiFetch('/api/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({
          pref_fragile: pushNotify,
          pref_electronics: emailTripNotify,
          pref_documents: escrowNotify,
        }),
      });
      if (res.success) {
        showAppToast('success', 'Preferences Saved', 'Notification settings updated.');
      } else {
        showAppToast('error', 'Save Failed', res.message || 'Could not save preferences.');
      }
    } catch {
      showAppToast('success', 'Preferences Saved', 'Saved locally on this device.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setSaveSuccessMsg('');
    try {
      const payload: Record<string, any> = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim(),
        bio: bio.trim(),
        languages: languages.trim(),
        pref_fragile: pushNotify,
        pref_electronics: emailTripNotify,
        pref_documents: escrowNotify,
      };
      const avatarToSync =
        pendingAvatarPayload ||
        (avatarUri && !avatarUri.startsWith('file://') ? avatarUri : '');
      if (avatarToSync) {
        payload.avatar = avatarToSync;
        payload.avatar_url = avatarToSync;
      }

      const res = await apiFetch('/api/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      if (res.success) {
        const savedAvatar = resolveMediaUrl(res.data?.avatar || res.data?.avatar_url) || '';
        if (savedAvatar) {
          setAvatarUri(savedAvatar);
          setAvatarLoadError(false);
          setPendingAvatarPayload('');
          await updateUserAvatar(savedAvatar);
        }
        setSaveSuccessMsg('Profile updated successfully!');
        showAppToast('success', 'Profile Saved', 'Profile changes saved successfully.');
        setTimeout(() => setSaveSuccessMsg(''), 4000);
      } else {
        Alert.alert('Save Failed', res.message || 'Could not update profile info.');
      }
    } catch (e: any) {
      Alert.alert('Connection Error', e.message || 'Could not connect to server.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Copy Referral Link
  const handleCopyInvite = () => {
    setCopiedLink(true);
    Share.share({
      message: `Join me on FlyoraGo — trusted peer-to-peer travel & parcel delivery! Sign up using my invite link: ${referralLink}`,
      title: 'Join FlyoraGo',
      url: referralLink,
    }).catch(() => {});
    setTimeout(() => setCopiedLink(false), 3000);
  };

  // Share via WhatsApp
  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `Hey! Join FlyoraGo using my invite link to connect with verified travelers & senders and grow your Trust Score: ${referralLink}`
    );
    Linking.openURL(`whatsapp://send?text=${text}`).catch(() => {
      Alert.alert('WhatsApp Not Installed', 'Could not open WhatsApp on this device.');
    });
  };

  // Share via Telegram
  const handleShareTelegram = () => {
    const text = encodeURIComponent(
      `Hey! Join FlyoraGo using my invite link to connect with verified travelers & senders and grow your Trust Score: ${referralLink}`
    );
    Linking.openURL(`tg://msg?text=${text}`).catch(() => {
      Alert.alert('Telegram Not Installed', 'Could not open Telegram on this device.');
    });
  };

  // Share via Email
  const handleShareEmail = () => {
    const subject = encodeURIComponent('Join me on FlyoraGo - Trusted Travel Logistics');
    const body = encodeURIComponent(
      `Hi,\n\nI invite you to join FlyoraGo to monetize spare luggage space or send verified packages securely.\n\nSign up using my invite link:\n${referralLink}\n\nBest regards,\n${firstName}`
    );
    Linking.openURL(`mailto:?subject=${subject}&body=${body}`).catch(() => {
      Alert.alert('Email Client Error', 'Could not open email application.');
    });
  };

  // Delete Account Request
  const handleSubmitDelete = async () => {
    if (!deleteReason.trim()) {
      Alert.alert('Reason Required', 'Please provide a brief reason for account deletion.');
      return;
    }
    setIsSubmittingDelete(true);
    try {
      const res = await apiFetch('/api/profiles/delete-request/', {
        method: 'POST',
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });
      if (res.success || (res as any).status === 'success') {
        setDeletionRequested(true);
        setShowDeleteModal(false);
        Alert.alert(
          'Request Submitted',
          'Your account deletion request has been submitted to FlyoraGo administration team for review.'
        );
      } else {
        Alert.alert('Notice', res.message || 'Deletion request submitted.');
        setDeletionRequested(true);
        setShowDeleteModal(false);
      }
    } catch (e: any) {
      Alert.alert('Network Error', e.message || 'Could not submit request.');
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  const handleCancelDelete = async () => {
    Alert.alert(
      'Cancel Deletion',
      'Do you want to cancel your account deletion request and keep your FlyoraGo account?',
      [
        { text: 'Keep Request', style: 'cancel' },
        {
          text: 'Cancel Deletion',
          onPress: async () => {
            try {
              await apiFetch('/api/profiles/delete-request/', { method: 'DELETE' });
              setDeletionRequested(false);
              setDeleteReason('');
              showAppToast('success', 'Cancelled', 'Account deletion request has been cancelled.');
            } catch {
              setDeletionRequested(false);
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await logout();
  };

  const initials = `${firstName[0] || 'A'}${lastName[0] || 'P'}`.toUpperCase();

  // Responsive Sub-Screen Header with Liquid Theme
  const renderSubScreenHeader = (title: string, subtitle?: string) => (
    <View style={styles.subScreenHeader}>
      <TouchableOpacity
        style={styles.backButtonCircle}
        onPress={goBackToMenu}
        activeOpacity={0.7}
      >
        <Ionicons name="arrow-back" size={scale(22)} color="#0D9488" />
      </TouchableOpacity>
      <View style={{ flex: 1, minWidth: 0, marginLeft: scale(14) }}>
        <Text style={[styles.subScreenHeaderTitle, { fontSize: fontScale(20) }]}>{title}</Text>
        {!!subtitle && (
          <Text style={[styles.subScreenHeaderSub, { fontSize: fontScale(12) }]} numberOfLines={1}>{subtitle}</Text>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={{ flex: 1 }}>
        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 1. MAIN PROFILE PAGE (iOS WHATSAPP COLLAPSING NAVBAR)          */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <View style={{ flex: 1 }}>
          {/* Fixed Top Navbar (Never overlapped by scroll content!) */}
          <View
            style={[
              styles.whatsappTopBar,
              { paddingTop: getSafeHeaderPaddingTop(insets.top) },
            ]}
          >
            <View style={styles.whatsappTopInner}>
              {/* At y=0: Clean "Profile" title (zero extra blank space above) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.whatsappEyebrowWrap,
                  {
                    opacity: mainScrollY.interpolate({
                      inputRange: [0, Math.min(40, compactStart)],
                      outputRange: [1, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                ]}
              >
                <Text style={[styles.homeUserNameText, { fontSize: fontScale(24) }]} numberOfLines={1}>
                  Profile
                </Text>
              </Animated.View>

              {/* Appears ONLY once big hero card has scrolled away (zero duplication, zero gap) */}
              <Animated.View
                style={[
                  styles.whatsappCompactCenter,
                  {
                    opacity: mainScrollY.interpolate({
                      inputRange: [compactStart, compactEnd],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
                    transform: [
                      {
                        translateY: mainScrollY.interpolate({
                          inputRange: [compactStart, compactEnd],
                          outputRange: [6, 0],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.compactAvatarCircle}>
                  {avatarUri && !avatarLoadError ? (
                    <ExpoImage
                      source={{ uri: resolveMediaUrl(avatarUri) || avatarUri }}
                      style={styles.compactAvatarImg}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <Text style={[styles.compactAvatarInitials, { fontSize: fontScale(12) }]}>
                      {initials}
                    </Text>
                  )}
                </View>

                <View style={{ flex: 1, minWidth: 0, marginLeft: scale(10) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={[styles.compactNameText, { fontSize: fontScale(15) }]} numberOfLines={1}>
                      {firstName} {lastName}
                    </Text>
                    <Ionicons name="checkmark-circle" size={scale(14)} color="#2DD4BF" />
                  </View>
                  <Text style={[styles.compactSubText, { fontSize: fontScale(11) }]} numberOfLines={1}>
                    {completedTrips} {completedTrips === 1 ? 'Trip' : 'Trips'} • ★ {rating.toFixed(1)} • {currentRole === 'sender' ? 'Sender' : 'Traveler'}
                  </Text>
                </View>
              </Animated.View>
            </View>
          </View>

          {/* Clipped Scroll Area Below Top Navbar (0% overlap, 0% white gap) */}
          <View style={{ flex: 1, overflow: 'hidden' }}>
            <Animated.ScrollView
              contentContainerStyle={styles.mainScrollContent}
              showsVerticalScrollIndicator={false}
              scrollEventThrottle={16}
              snapToOffsets={[0, heroHeight]}
              snapToEnd={false}
              decelerationRate="fast"
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: mainScrollY } } }],
                { useNativeDriver: true }
              )}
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
                style={styles.homeHeaderWrap}
                onLayout={(e) => {
                  const h = Math.round(e.nativeEvent.layout.height);
                  if (h > 40 && Math.abs(h - heroHeight) > 2) setHeroHeight(h);
                }}
              >
                <LinearGradient
                  colors={['#033D37', '#065F56', '#089A8D']}
                  locations={[0, 0.45, 1]}
                  style={[styles.homeHeaderGradient, { paddingTop: scale(4), paddingBottom: scale(18) }]}
                >
                  {/* Airplane Watermark Background Art */}
                  <View style={styles.homeHeaderPlaneArtWrap} pointerEvents="none">
                    <ExpoImage
                      source={require('../../../assets/images/home-header-plane.png')}
                      style={styles.homeHeaderPlaneArt}
                      contentFit="contain"
                      priority="high"
                    />
                  </View>

                {/* Medium Horizontal Meta-Style Profile Row */}
                <TouchableOpacity
                  style={styles.metaProfileRowCard}
                  onPress={() => openSubScreen('view_profile')}
                  activeOpacity={0.9}
                >
                  {/* Left: Gradient Ring Avatar */}
                  <View style={styles.metaRowAvatarOuter}>
                    <LinearGradient
                      colors={['#5EEAD4', '#2DD4BF', '#0D9488']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.metaRowAvatarRing}
                    >
                      <View style={styles.metaAvatarInner}>
                        {avatarUri && !avatarLoadError ? (
                          <ExpoImage
                            source={{ uri: resolveMediaUrl(avatarUri) || avatarUri }}
                            style={styles.metaAvatarImage}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                            onError={() => setAvatarLoadError(true)}
                          />
                        ) : (
                          <Text style={[styles.homeAvatarInitials, { fontSize: fontScale(20) }]}>{initials}</Text>
                        )}
                      </View>
                    </LinearGradient>
                  </View>

                  {/* Middle: Name + Verified + Email + Short Meta Pill */}
                  <View style={styles.metaRowInfoCol}>
                    <View style={styles.metaRowNameLine}>
                      <Text style={[styles.metaNameText, { fontSize: fontScale(18) }]} numberOfLines={1}>
                        {firstName} {lastName}
                      </Text>
                      <Ionicons name="checkmark-circle" size={scale(17)} color="#2DD4BF" />
                    </View>
                    <Text style={[styles.metaRowEmail, { fontSize: fontScale(12) }]} numberOfLines={1}>
                      {email}
                    </Text>
                    <Text style={[styles.metaRowSubMeta, { fontSize: fontScale(11) }]} numberOfLines={1}>
                      ★ {rating.toFixed(1)} • Trust {trustScore}
                    </Text>
                  </View>

                  {/* Right: Meta Chevron */}
                  <View style={styles.metaRowChevronWrap}>
                    <Ionicons name="chevron-forward" size={scale(18)} color="#CCFBF1" />
                  </View>
                </TouchableOpacity>
              </LinearGradient>
            </View>

            {/* Main Content Area under Header */}
            <View
              style={[
                styles.homeBodyContent,
                {
                  paddingBottom: getSafeBottomPadding(insets.bottom, 96),
                  width: '100%',
                  maxWidth: 640,
                  alignSelf: 'center',
                },
              ]}
            >
              {/* KYC Status Strip */}
              <TouchableOpacity
                style={[
                  styles.kycBannerCard,
                  kycStatus === 'APPROVED' ? styles.kycBannerApproved : styles.kycBannerPending,
                ]}
                onPress={() => onNavigateTab('kyc')}
                activeOpacity={0.85}
              >
                <View style={styles.kycLeftRow}>
                  <View
                    style={[
                      styles.kycIconBox,
                      { backgroundColor: kycStatus === 'APPROVED' ? '#E6FAF6' : '#FEF3C7' },
                    ]}
                  >
                    <Ionicons
                      name={kycStatus === 'APPROVED' ? 'shield-checkmark' : 'alert-circle'}
                      size={scale(20)}
                      color={kycStatus === 'APPROVED' ? '#089A8D' : '#D97706'}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, paddingRight: scale(8) }}>
                    <Text style={[styles.kycTitle, { fontSize: fontScale(13.5) }]} numberOfLines={1}>
                      {kycStatus === 'APPROVED' ? 'Identity KYC Verified' : 'Identity Verification Required'}
                    </Text>
                    <Text style={[styles.kycSub, { fontSize: fontScale(11.5) }]} numberOfLines={1}>
                      {kycStatus === 'APPROVED'
                        ? 'Passport & National ID verified'
                        : 'Verify ID to unlock all features'}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
              </TouchableOpacity>

              {/* Menu Section Title */}
              <Text style={[styles.menuSectionHeader, { fontSize: fontScale(11) }]}>ACCOUNT & SETTINGS</Text>

              {/* Clean Menu List in Single Stack */}
              <View style={styles.menuStackCard}>
                {/* Menu Item 1: My Profile */}
                <TouchableOpacity
                  style={styles.menuActionItem}
                  onPress={() => openSubScreen('view_profile')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.menuIconContainer, { backgroundColor: '#E6FAF6' }]}>
                    <Ionicons name="person-outline" size={scale(19)} color="#089A8D" />
                  </View>
                  <View style={styles.menuContentCol}>
                    <Text style={[styles.menuTitleText, { fontSize: fontScale(14.5) }]} numberOfLines={1}>My Profile</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                </TouchableOpacity>

                <View style={styles.menuDividerLine} />

                {/* Menu Item 2: Notifications */}
                <TouchableOpacity
                  style={styles.menuActionItem}
                  onPress={() => openSubScreen('notifications')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.menuIconContainer, { backgroundColor: '#EFF6FF' }]}>
                    <Ionicons name="notifications-outline" size={scale(19)} color="#2563EB" />
                  </View>
                  <View style={styles.menuContentCol}>
                    <Text style={[styles.menuTitleText, { fontSize: fontScale(14.5) }]} numberOfLines={1}>Notifications</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                </TouchableOpacity>

                <View style={styles.menuDividerLine} />

                {/* Menu Item 3: Invite Friends */}
                <TouchableOpacity
                  style={styles.menuActionItem}
                  onPress={() => openSubScreen('invite')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.menuIconContainer, { backgroundColor: '#FDF4FF' }]}>
                    <Ionicons name="gift-outline" size={scale(19)} color="#A855F7" />
                  </View>
                  <View style={styles.menuContentCol}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={[styles.menuTitleText, { fontSize: fontScale(14.5) }]} numberOfLines={1}>Invite Friends</Text>
                      <View style={styles.earnBadge}>
                        <Text style={[styles.earnBadgeText, { fontSize: fontScale(9) }]}>BOOST TRUST</Text>
                      </View>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                </TouchableOpacity>

                <View style={styles.menuDividerLine} />

                {/* Menu Item 4: Community Guidelines */}
                <TouchableOpacity
                  style={styles.menuActionItem}
                  onPress={() => openSubScreen('guidelines')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.menuIconContainer, { backgroundColor: '#F0FDF4' }]}>
                    <Ionicons name="shield-checkmark-outline" size={scale(19)} color="#16A34A" />
                  </View>
                  <View style={styles.menuContentCol}>
                    <Text style={[styles.menuTitleText, { fontSize: fontScale(14.5) }]} numberOfLines={1}>Community Guidelines</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                </TouchableOpacity>

                <View style={styles.menuDividerLine} />

                {/* Menu Item 5: Help & Support */}
                <TouchableOpacity
                  style={styles.menuActionItem}
                  onPress={() => openSubScreen('support')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.menuIconContainer, { backgroundColor: '#FFFBEB' }]}>
                    <Ionicons name="headset-outline" size={scale(19)} color="#D97706" />
                  </View>
                  <View style={styles.menuContentCol}>
                    <Text style={[styles.menuTitleText, { fontSize: fontScale(14.5) }]} numberOfLines={1}>Help & Support</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              {/* Logout Button */}
              <TouchableOpacity
                style={styles.homeLogoutBtn}
                onPress={handleLogout}
                activeOpacity={0.8}
              >
                <Ionicons name="log-out-outline" size={scale(18)} color="#EF4444" style={{ marginRight: 8 }} />
                <Text style={[styles.homeLogoutText, { fontSize: fontScale(14) }]}>Log Out</Text>
              </TouchableOpacity>

              <Text style={[styles.homeVersionFooter, { fontSize: fontScale(11) }]}>FlyoraGo Mobile v2.4.0 • Build 8081</Text>
            </View>
          </Animated.ScrollView>
          </View>
        </View>
      </View>

      {/* ═════════════════════════════════════════════════════════════ */}
      {/* 2. SILKY SLIDE-UP SUB-SCREEN MODAL (ORIGINAL WATERCOLOR UI)   */}
      {/* ═════════════════════════════════════════════════════════════ */}
      <Modal
        visible={activeSubScreen !== null}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          if (isShareProfileOpen) {
            setIsShareProfileOpen(false);
            return;
          }
          goBackToMenu();
        }}
      >
        <View style={{ flex: 1, backgroundColor: '#A7F3D0' }}>
          <StatusBar style="dark" />
          {/* Liquid Watercolor Gradient Background: Soft Mint to Crystal White */}
          <LinearGradient
            colors={['#A7F3D0', '#CCFBF1', '#E6FAF6', '#F4FBF9', '#FFFFFF', '#FFFFFF']}
            locations={[0, 0.18, 0.38, 0.6, 0.85, 1]}
            style={StyleSheet.absoluteFill}
          />

          {/* Glowing Water Wave & Plane Watermark (Login Screen Signature) */}
          <View style={styles.waterGlowCircle} pointerEvents="none" />
          <View style={styles.planeArtWrap} pointerEvents="none">
            <ExpoImage
              source={require('../../../assets/images/home-header-plane.png')}
              style={styles.planeArt}
              contentFit="contain"
              priority="high"
            />
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              contentContainerStyle={[
                styles.subScrollContent,
                {
                  paddingTop: getSafeHeaderPaddingTop(insets.top) + 6,
                  paddingBottom: getSafeBottomPadding(insets.bottom, 36),
                  width: '100%',
                  maxWidth: 640,
                  alignSelf: 'center',
                },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            {/* SUB-SCREEN 0: ADVANCED META-STYLE PROFILE DETAILS VIEW */}
            {activeSubScreen === 'view_profile' && (
              <View>
                {renderSubScreenHeader('My Profile')}

                {/* Meta Hero Identity Card */}
                <View style={styles.metaDetailHeroCard}>
                  <LinearGradient
                    colors={['#033D37', '#065F56', '#089A8D']}
                    locations={[0, 0.5, 1]}
                    style={styles.metaDetailHeroGrad}
                  >
                    <LinearGradient
                      colors={['#5EEAD4', '#2DD4BF', '#0D9488']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.metaAvatarRing}
                    >
                      <View style={styles.metaAvatarInner}>
                        {avatarUri && !avatarLoadError ? (
                          <ExpoImage
                            source={{ uri: resolveMediaUrl(avatarUri) || avatarUri }}
                            style={styles.metaAvatarImage}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                          />
                        ) : (
                          <Text style={[styles.homeAvatarInitials, { fontSize: fontScale(24) }]}>{initials}</Text>
                        )}
                      </View>
                    </LinearGradient>

                    <View style={[styles.metaNameRow, { marginTop: scale(10) }]}>
                      <Text style={[styles.metaNameText, { fontSize: fontScale(21) }]} numberOfLines={1}>
                        {firstName} {lastName}
                      </Text>
                      <Ionicons name="checkmark-circle" size={scale(19)} color="#5EEAD4" />
                    </View>

                    <Text style={[styles.metaDetailRoleText, { fontSize: fontScale(12) }]} numberOfLines={1}>
                      Verified FlyoraGo Member • {currentRole === 'sender' ? 'Sender' : 'Traveler'}
                    </Text>

                    {/* 3-Column Meta Stats Bar */}
                    <View style={styles.embeddedStatsRow}>
                      <View style={styles.embeddedStatItem}>
                        <Text style={[styles.embeddedStatVal, { fontSize: fontScale(16) }]} numberOfLines={1}>
                          {completedTrips}
                        </Text>
                        <Text style={[styles.embeddedStatLabel, { fontSize: fontScale(10) }]} numberOfLines={1}>
                          {completedTrips === 1 ? 'TRIP' : 'TRIPS'}
                        </Text>
                      </View>
                      <View style={styles.embeddedStatDivider} />
                      <View style={styles.embeddedStatItem}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Ionicons name="star" size={scale(14)} color="#FBBF24" style={{ marginRight: 3 }} />
                          <Text style={[styles.embeddedStatVal, { fontSize: fontScale(16) }]} numberOfLines={1}>
                            {rating.toFixed(1)}
                          </Text>
                        </View>
                        <Text style={[styles.embeddedStatLabel, { fontSize: fontScale(10) }]} numberOfLines={1}>RATING</Text>
                      </View>
                      <View style={styles.embeddedStatDivider} />
                      <View style={styles.embeddedStatItem}>
                        <Text style={[styles.embeddedStatVal, { fontSize: fontScale(16), color: '#5EEAD4' }]} numberOfLines={1}>
                          {trustScore}
                        </Text>
                        <Text style={[styles.embeddedStatLabel, { fontSize: fontScale(10) }]} numberOfLines={1}>TRUST SCORE</Text>
                      </View>
                    </View>

                    {/* Action Pills: Edit Profile + Share Profile */}
                    <View style={styles.metaActionRow}>
                      <TouchableOpacity
                        style={styles.metaPrimaryPill}
                        onPress={() => openSubScreen('edit_profile')}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="create-outline" size={scale(15)} color="#033D37" style={{ marginRight: 6 }} />
                        <Text style={[styles.metaPrimaryPillText, { fontSize: fontScale(12.5) }]} numberOfLines={1}>
                          Edit Profile
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.metaSecondaryPill}
                        onPress={() => setIsShareProfileOpen(true)}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="share-social-outline" size={scale(15)} color="#FFFFFF" style={{ marginRight: 6 }} />
                        <Text style={[styles.metaSecondaryPillText, { fontSize: fontScale(12.5) }]} numberOfLines={1}>
                          Share Profile
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </LinearGradient>
                </View>

                {/* About Card */}
                <View style={styles.waterFormCard}>
                  <Text style={[styles.waterCardHeaderTag, { fontSize: fontScale(10.5) }]}>ABOUT</Text>
                  <Text style={[styles.metaAboutText, { fontSize: fontScale(13) }]}>
                    {bio || 'Verified FlyoraGo community member.'}
                  </Text>
                </View>

                {/* Profile Details Card */}
                <View style={styles.waterFormCard}>
                  <Text style={[styles.waterCardHeaderTag, { fontSize: fontScale(10.5), marginBottom: scale(10) }]}>
                    PROFILE DETAILS
                  </Text>

                  <View style={styles.metaDetailRow}>
                    <View style={[styles.metaDetailIconBox, { backgroundColor: '#E6FAF6' }]}>
                      <Ionicons name="mail-outline" size={scale(18)} color="#089A8D" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.metaDetailLabel, { fontSize: fontScale(10.5) }]}>Email Address</Text>
                      <Text style={[styles.metaDetailVal, { fontSize: fontScale(13) }]} numberOfLines={1}>
                        {email}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaDetailDivider} />

                  <View style={styles.metaDetailRow}>
                    <View style={[styles.metaDetailIconBox, { backgroundColor: '#EFF6FF' }]}>
                      <Ionicons name="call-outline" size={scale(18)} color="#2563EB" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.metaDetailLabel, { fontSize: fontScale(10.5) }]}>Phone Number</Text>
                      <Text style={[styles.metaDetailVal, { fontSize: fontScale(13) }]} numberOfLines={1}>
                        {phone}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaDetailDivider} />

                  <View style={styles.metaDetailRow}>
                    <View style={[styles.metaDetailIconBox, { backgroundColor: kycStatus === 'APPROVED' ? '#ECFDF5' : '#FEF3C7' }]}>
                      <Ionicons
                        name={kycStatus === 'APPROVED' ? 'shield-checkmark-outline' : 'alert-circle-outline'}
                        size={scale(18)}
                        color={kycStatus === 'APPROVED' ? '#10B981' : '#D97706'}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.metaDetailLabel, { fontSize: fontScale(10.5) }]}>Identity & KYC</Text>
                      <Text style={[styles.metaDetailVal, { fontSize: fontScale(13) }]} numberOfLines={1}>
                        {kycStatus === 'APPROVED' ? 'Government ID & Selfie Verified' : 'Verification Pending'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaDetailDivider} />

                  <View style={styles.metaDetailRow}>
                    <View style={[styles.metaDetailIconBox, { backgroundColor: '#FFFBEB' }]}>
                      <Ionicons name="language-outline" size={scale(18)} color="#D97706" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.metaDetailLabel, { fontSize: fontScale(10.5) }]}>Languages</Text>
                      <Text style={[styles.metaDetailVal, { fontSize: fontScale(13) }]} numberOfLines={1}>
                        {languages || 'English'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* SUB-SCREEN 1: EDIT PROFILE */}
            {activeSubScreen === 'edit_profile' && (
              <View>
                {renderSubScreenHeader('Edit Profile')}

                  <View style={styles.waterFormCard}>
                    {/* Centered Avatar Picker with Meta-style Edit Picture */}
                    <View style={styles.avatarPickerCenter}>
                      <TouchableOpacity
                        style={styles.largeAvatarCircle}
                        onPress={handlePickAvatar}
                        activeOpacity={0.85}
                      >
                        {avatarUri && !avatarLoadError ? (
                          <ExpoImage
                            source={{ uri: resolveMediaUrl(avatarUri) || avatarUri }}
                            style={styles.largeAvatarImage}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                            onError={() => setAvatarLoadError(true)}
                          />
                        ) : (
                          <Text style={[styles.largeAvatarInitials, { fontSize: fontScale(28) }]}>{initials}</Text>
                        )}
                        <View style={styles.largeAvatarCameraBadge}>
                          <Ionicons name="camera" size={scale(15)} color="#FFFFFF" />
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={handlePickAvatar} activeOpacity={0.7}>
                        <Text style={[styles.editPictureLink, { fontSize: fontScale(13) }]}>
                          Edit picture
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Success Message Banner */}
                    {!!saveSuccessMsg && (
                      <View style={styles.waterSuccessBanner}>
                        <Ionicons name="checkmark-circle" size={scale(18)} color="#0D9488" />
                        <Text style={[styles.waterSuccessText, { fontSize: fontScale(12) }]}>{saveSuccessMsg}</Text>
                      </View>
                    )}

                    {/* First Name & Last Name (2-Column Meta/Google Row) */}
                    <View style={{ flexDirection: 'row', gap: scale(10) }}>
                      <View style={[styles.waterInputGroup, { flex: 1, minWidth: 0 }]}>
                        <Text style={[styles.waterInputLabel, { fontSize: fontScale(10) }]}>FIRST NAME</Text>
                        <View style={styles.waterInputWrap}>
                          <TextInput
                            style={[styles.waterTextInput, { fontSize: fontScale(13) }]}
                            value={firstName}
                            onChangeText={setFirstName}
                            placeholder="First name"
                            placeholderTextColor="#94A3B8"
                          />
                        </View>
                      </View>

                      <View style={[styles.waterInputGroup, { flex: 1, minWidth: 0 }]}>
                        <Text style={[styles.waterInputLabel, { fontSize: fontScale(10) }]}>LAST NAME</Text>
                        <View style={styles.waterInputWrap}>
                          <TextInput
                            style={[styles.waterTextInput, { fontSize: fontScale(13) }]}
                            value={lastName}
                            onChangeText={setLastName}
                            placeholder="Last name"
                            placeholderTextColor="#94A3B8"
                          />
                        </View>
                      </View>
                    </View>

                    {/* Email */}
                    <View style={styles.waterInputGroup}>
                      <Text style={[styles.waterInputLabel, { fontSize: fontScale(10) }]}>EMAIL ADDRESS</Text>
                      <View style={styles.waterInputWrap}>
                        <Ionicons name="mail-outline" size={scale(18)} color="#0D9488" style={{ marginRight: 10 }} />
                        <TextInput
                          style={[styles.waterTextInput, { fontSize: fontScale(13) }]}
                          value={email}
                          onChangeText={setEmail}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          placeholder="name@flyorago.me"
                          placeholderTextColor="#94A3B8"
                        />
                      </View>
                    </View>

                    {/* Phone (Country code locked, only local number editable) */}
                    <View style={styles.waterInputGroup}>
                      <Text style={[styles.waterInputLabel, { fontSize: fontScale(10) }]}>PHONE NUMBER (COUNTRY CODE LOCKED)</Text>
                      <View style={styles.waterInputWrap}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            backgroundColor: '#F1F5F9',
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: '#CBD5E1',
                            marginRight: 10,
                          }}
                        >
                          <Text style={{ fontSize: fontScale(13) }}>{lockedCountry.flag}</Text>
                          <Text style={{ fontSize: fontScale(12.5), fontWeight: '700', color: '#475569' }}>
                            {lockedCountry.dialCode}
                          </Text>
                          <Ionicons name="lock-closed" size={scale(11)} color="#64748B" />
                        </View>
                        <TextInput
                          style={[styles.waterTextInput, { fontSize: fontScale(13) }]}
                          value={localPhoneDigits}
                          maxLength={lockedCountry.maxLen}
                          onChangeText={(text) => {
                            const digitsOnly = text.replace(/\D/g, '').slice(0, lockedCountry.maxLen);
                            setPhone(`${lockedCountry.dialCode}${digitsOnly}`);
                          }}
                          keyboardType="phone-pad"
                          placeholder={lockedCountry.sample}
                          placeholderTextColor="#94A3B8"
                        />
                      </View>
                    </View>

                    {/* Languages */}
                    <View style={styles.waterInputGroup}>
                      <Text style={[styles.waterInputLabel, { fontSize: fontScale(10) }]}>LANGUAGES SPOKEN</Text>
                      <View style={styles.waterInputWrap}>
                        <Ionicons name="globe-outline" size={scale(18)} color="#0D9488" style={{ marginRight: 10 }} />
                        <TextInput
                          style={[styles.waterTextInput, { fontSize: fontScale(13) }]}
                          value={languages}
                          onChangeText={setLanguages}
                          placeholder="e.g. English, Hindi, Gujarati"
                          placeholderTextColor="#94A3B8"
                        />
                      </View>
                    </View>

                    {/* Bio */}
                    <View style={styles.waterInputGroup}>
                      <Text style={[styles.waterInputLabel, { fontSize: fontScale(10) }]}>BIO DETAILS</Text>
                      <View style={[styles.waterInputWrap, { height: scale(80), alignItems: 'flex-start', paddingTop: 10 }]}>
                        <TextInput
                          style={[styles.waterTextInput, { height: scale(60), fontSize: fontScale(13) }]}
                          value={bio}
                          onChangeText={setBio}
                          multiline
                          placeholder="Describe your travel frequency, preferred item types, etc."
                          placeholderTextColor="#94A3B8"
                        />
                      </View>
                    </View>

                    {/* Save Button */}
                    <TouchableOpacity
                      style={[styles.waterActionBtn, isSavingProfile && { opacity: 0.7 }]}
                      onPress={handleSaveProfile}
                      disabled={isSavingProfile}
                      activeOpacity={0.85}
                    >
                      <LinearGradient
                        colors={['#0D9488', '#089A8D', '#065F56']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.waterBtnGradient}
                      >
                        <Ionicons name="save-outline" size={scale(18)} color="#FFFFFF" style={{ marginRight: 8 }} />
                        <Text style={[styles.waterBtnText, { fontSize: fontScale(13) }]}>
                          {isSavingProfile ? 'SAVING CHANGES...' : 'SAVE PROFILE CHANGES'}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>

                  {/* Compact Account Deletion Row (no long warning paragraph) */}
                  <View style={styles.waterDangerCard}>
                    {deletionRequested ? (
                      <View style={styles.waterPendingDeleteWrap}>
                        <Text style={[styles.waterPendingDeleteText, { fontSize: fontScale(12) }]}>
                          Deletion request pending review
                        </Text>
                        <TouchableOpacity
                          style={styles.waterCancelDeleteBtn}
                          onPress={handleCancelDelete}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.waterCancelDeleteText, { fontSize: fontScale(11.5) }]}>Cancel Request</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.waterDeleteBtn}
                        onPress={() => setShowDeleteModal(true)}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="trash-outline" size={scale(17)} color="#DC2626" style={{ marginRight: 8 }} />
                        <Text style={[styles.waterDeleteBtnText, { fontSize: fontScale(12) }]}>Request Account Deletion</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

              {/* SUB-SCREEN 2: NOTIFICATIONS (META / GOOGLE CLEAN TOGGLES) */}
              {activeSubScreen === 'notifications' && (
                <View>
                  {renderSubScreenHeader('Notifications')}

                  {/* 1. Floating 3D Notification Bell Hero (Clean, no badge, no text, no green circle) */}
                  <View style={styles.inviteHeroCard}>
                    <LinearGradient
                      colors={['#ECFDF5', '#F0FDFA', '#FFFFFF']}
                      locations={[0, 0.55, 1]}
                      style={styles.inviteHeroGradient}
                    >
                      <View style={[styles.invite3DStage, { height: scale(155) }]}>
                        <Animated.View style={{ transform: [{ translateY: inviteFloatAnim }] }}>
                          <ExpoImage
                            source={require('../../../assets/images/notifications-3d.png')}
                            style={{ width: scale(155), height: scale(145) }}
                            contentFit="contain"
                            priority="high"
                          />
                        </Animated.View>
                      </View>
                    </LinearGradient>
                  </View>

                  <View style={styles.waterFormCard}>
                    <Text style={[styles.waterCardHeaderTag, { fontSize: fontScale(10.5), marginBottom: scale(6) }]}>
                      ALERT CHANNELS
                    </Text>

                    {/* Preference 1 */}
                    <TouchableOpacity
                      style={styles.waterPrefRow}
                      onPress={() => handleToggleNotificationPref('push', !pushNotify)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.waterPrefIconWrap, { backgroundColor: '#E6FAF6' }]}>
                        <Ionicons name="notifications" size={scale(20)} color="#0D9488" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <Text style={[styles.waterPrefTitle, { fontSize: fontScale(14) }]} numberOfLines={1}>
                          Push Notifications
                        </Text>
                      </View>
                      <Switch
                        value={pushNotify}
                        onValueChange={(val) => handleToggleNotificationPref('push', val)}
                        trackColor={{ false: '#E2E8F0', true: '#99F6E4' }}
                        thumbColor={pushNotify ? '#0D9488' : '#FFFFFF'}
                      />
                    </TouchableOpacity>

                    <View style={styles.waterPrefDivider} />

                    {/* Preference 2 */}
                    <TouchableOpacity
                      style={styles.waterPrefRow}
                      onPress={() => handleToggleNotificationPref('email', !emailTripNotify)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.waterPrefIconWrap, { backgroundColor: '#EFF6FF' }]}>
                        <Ionicons name="mail" size={scale(20)} color="#2563EB" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <Text style={[styles.waterPrefTitle, { fontSize: fontScale(14) }]} numberOfLines={1}>
                          Email Flight Summaries
                        </Text>
                      </View>
                      <Switch
                        value={emailTripNotify}
                        onValueChange={(val) => handleToggleNotificationPref('email', val)}
                        trackColor={{ false: '#E2E8F0', true: '#99F6E4' }}
                        thumbColor={emailTripNotify ? '#0D9488' : '#FFFFFF'}
                      />
                    </TouchableOpacity>

                    <View style={styles.waterPrefDivider} />

                    {/* Preference 3 */}
                    <TouchableOpacity
                      style={styles.waterPrefRow}
                      onPress={() => handleToggleNotificationPref('escrow', !escrowNotify)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.waterPrefIconWrap, { backgroundColor: '#ECFDF5' }]}>
                        <Ionicons name="shield-checkmark" size={scale(20)} color="#10B981" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                        <Text style={[styles.waterPrefTitle, { fontSize: fontScale(14) }]} numberOfLines={1}>
                          Escrow & Payout Alerts
                        </Text>
                      </View>
                      <Switch
                        value={escrowNotify}
                        onValueChange={(val) => handleToggleNotificationPref('escrow', val)}
                        trackColor={{ false: '#E2E8F0', true: '#99F6E4' }}
                        thumbColor={escrowNotify ? '#0D9488' : '#FFFFFF'}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.waterActionBtn, { marginTop: scale(18) }, isSavingProfile && { opacity: 0.7 }]}
                      onPress={handleSaveNotificationPrefs}
                      disabled={isSavingProfile}
                      activeOpacity={0.85}
                    >
                      <LinearGradient
                        colors={['#0D9488', '#089A8D', '#065F56']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.waterBtnGradient}
                      >
                        <Text style={[styles.waterBtnText, { fontSize: fontScale(13) }]}>
                          {isSavingProfile ? 'SAVING...' : 'SAVE PREFERENCES'}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* SUB-SCREEN 3: INVITE FRIENDS (CLEAN META / GOOGLE STYLE) */}
              {activeSubScreen === 'invite' && (
                <View>
                  {renderSubScreenHeader('Invite Friends')}

                  {/* 1. Floating 3D Friends Hero Card (clean, no badge, no paragraph, no green circle) */}
                  <View style={styles.inviteHeroCard}>
                    <LinearGradient
                      colors={['#ECFDF5', '#F0FDFA', '#FFFFFF']}
                      locations={[0, 0.55, 1]}
                      style={styles.inviteHeroGradient}
                    >
                      <View style={styles.invite3DStage}>
                        <Animated.View style={{ transform: [{ translateY: inviteFloatAnim }] }}>
                          <ExpoImage
                            source={require('../../../assets/images/invite-friends-3d.png')}
                            style={styles.invite3DImage}
                            contentFit="contain"
                            priority="high"
                          />
                        </Animated.View>
                      </View>

                      {/* 3-Step Visual Journey */}
                      <View style={[styles.inviteStepsRow, { marginTop: scale(6) }]}>
                        <View style={styles.inviteStepCol}>
                          <View style={styles.inviteStepIcon}>
                            <Ionicons name="share-social" size={scale(16)} color="#089A8D" />
                          </View>
                          <Text style={styles.inviteStepText} numberOfLines={1}>Share Link</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={scale(14)} color="#94A3B8" />
                        <View style={styles.inviteStepCol}>
                          <View style={styles.inviteStepIcon}>
                            <Ionicons name="person-add" size={scale(16)} color="#089A8D" />
                          </View>
                          <Text style={styles.inviteStepText} numberOfLines={1}>Friend Joins</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={scale(14)} color="#94A3B8" />
                        <View style={styles.inviteStepCol}>
                          <View style={[styles.inviteStepIcon, { backgroundColor: '#FEF3C7' }]}>
                            <Ionicons name="trending-up" size={scale(16)} color="#D97706" />
                          </View>
                          <Text style={styles.inviteStepText} numberOfLines={1}>Boost Trust</Text>
                        </View>
                      </View>
                    </LinearGradient>
                  </View>

                  {/* 2. Copy Link & Quick Share Dock */}
                  <View style={styles.waterFormCard}>
                    <Text style={[styles.waterShareHeading, { fontSize: fontScale(10.5) }]}>YOUR INVITE LINK</Text>
                    <View style={styles.inviteLinkPill}>
                      <Ionicons name="link" size={scale(16)} color="#089A8D" style={{ marginRight: 8 }} />
                      <Text style={[styles.waterReferralLinkText, { fontSize: fontScale(12) }]} numberOfLines={1}>
                        {referralLink}
                      </Text>
                      <TouchableOpacity
                        style={styles.waterCopyLinkBtn}
                        onPress={handleCopyInvite}
                        activeOpacity={0.85}
                      >
                        <Ionicons
                          name={copiedLink ? 'checkmark' : 'copy-outline'}
                          size={scale(14)}
                          color="#FFFFFF"
                          style={{ marginRight: 4 }}
                        />
                        <Text style={[styles.waterCopyLinkBtnText, { fontSize: fontScale(11.5) }]}>
                          {copiedLink ? 'Copied' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.waterShareHeading, { fontSize: fontScale(10.5), marginTop: scale(14) }]}>
                      QUICK SHARE
                    </Text>
                    <View style={styles.inviteDockRow}>
                      <TouchableOpacity style={styles.inviteDockItem} onPress={handleShareWhatsApp} activeOpacity={0.8}>
                        <View style={[styles.inviteDockCircle, { backgroundColor: '#25D366' }]}>
                          <Ionicons name="logo-whatsapp" size={scale(20)} color="#FFFFFF" />
                        </View>
                        <Text style={styles.inviteDockLabel}>WhatsApp</Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={styles.inviteDockItem} onPress={handleShareTelegram} activeOpacity={0.8}>
                        <View style={[styles.inviteDockCircle, { backgroundColor: '#0088CC' }]}>
                          <Ionicons name="paper-plane" size={scale(19)} color="#FFFFFF" />
                        </View>
                        <Text style={styles.inviteDockLabel}>Telegram</Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={styles.inviteDockItem} onPress={handleShareEmail} activeOpacity={0.8}>
                        <View style={[styles.inviteDockCircle, { backgroundColor: '#EA4335' }]}>
                          <Ionicons name="mail" size={scale(19)} color="#FFFFFF" />
                        </View>
                        <Text style={styles.inviteDockLabel}>Email</Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={styles.inviteDockItem} onPress={handleCopyInvite} activeOpacity={0.8}>
                        <View style={[styles.inviteDockCircle, { backgroundColor: '#089A8D' }]}>
                          <Ionicons name="share-social" size={scale(19)} color="#FFFFFF" />
                        </View>
                        <Text style={styles.inviteDockLabel}>More</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}

              {/* SUB-SCREEN 4: GUIDELINES */}
              {activeSubScreen === 'guidelines' && (
                <View>
                  {renderSubScreenHeader('Community Guidelines', 'Policies for safe, verified and trusted shipping')}

                  <View style={styles.waterFormCard}>
                    <Text style={[styles.waterCardHeaderTag, { fontSize: fontScale(11) }]}>OFFICIAL SAFETY PROTOCOLS</Text>
                    <Text style={[styles.waterCardSubDesc, { fontSize: fontScale(12) }]}>
                      To keep FlyoraGo safe, trusted, and respectful for travelers and senders, all users must adhere to these policies:
                    </Text>

                    {[
                      {
                        title: 'Physical Inspection Required',
                        desc: 'Travelers must physically inspect all contents before accepting any parcel for travel.',
                        icon: 'eye-outline',
                      },
                      {
                        title: 'Strictly Prohibited Goods',
                        desc: 'Never carry hazardous substances, contraband, unpackaged perishables, or illegal materials.',
                        icon: 'ban-outline',
                      },
                      {
                        title: 'Secure Escrow Only',
                        desc: 'Never exchange off-platform cash. All payments must stay secured in Flyora Escrow.',
                        icon: 'lock-closed-outline',
                      },
                      {
                        title: 'OTP Handover Verification',
                        desc: 'Only release package at dropoff upon matching the secure receiver OTP code.',
                        icon: 'keypad-outline',
                      },
                      {
                        title: 'Honest Space & Weight',
                        desc: 'Accurately declare parcel weight and dimensions to avoid airline overweight baggage penalties.',
                        icon: 'scale-outline',
                      },
                      {
                        title: 'Respect & Communication',
                        desc: 'Maintain respectful, prompt communication between travelers and senders at all times.',
                        icon: 'chatbubbles-outline',
                      },
                    ].map((guide, idx) => (
                      <View key={idx} style={styles.waterGuideItem}>
                        <View style={styles.waterGuideIconWrap}>
                          <Ionicons name={guide.icon as any} size={scale(18)} color="#0D9488" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.waterGuideTitle, { fontSize: fontScale(13) }]}>{guide.title}</Text>
                          <Text style={[styles.waterGuideDesc, { fontSize: fontScale(11) }]}>{guide.desc}</Text>
                        </View>
                      </View>
                    ))}

                    <View style={styles.waterWarningBox}>
                      <Ionicons name="information-circle" size={scale(20)} color="#D97706" style={{ marginRight: 10 }} />
                      <Text style={[styles.waterWarningText, { fontSize: fontScale(11) }]}>
                        Failure to follow community guidelines may result in trust score deduction, payout freeze, or account termination.
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {/* SUB-SCREEN 5: HELP & SUPPORT (CLEAN META / GOOGLE STYLE) */}
              {activeSubScreen === 'support' && (
                <View>
                  {renderSubScreenHeader('Help & Support')}

                  {/* 1. Floating 3D Support Specialist Hero (clean, no badge, no paragraph, no green circle) */}
                  <View style={styles.inviteHeroCard}>
                    <LinearGradient
                      colors={['#ECFDF5', '#F0FDFA', '#FFFFFF']}
                      locations={[0, 0.55, 1]}
                      style={styles.inviteHeroGradient}
                    >
                      <View style={[styles.invite3DStage, { height: scale(165) }]}>
                        <Animated.View style={{ transform: [{ translateY: inviteFloatAnim }] }}>
                          <ExpoImage
                            source={require('../../../assets/images/support-3d.png')}
                            style={{ width: scale(165), height: scale(160) }}
                            contentFit="contain"
                            priority="high"
                          />
                        </Animated.View>
                      </View>
                    </LinearGradient>
                  </View>

                  <View style={styles.waterFormCard}>
                    <Text style={[styles.waterShareHeading, { fontSize: fontScale(10.5) }]}>DIRECT CHANNELS</Text>

                    {/* Email Card */}
                    <TouchableOpacity
                      style={styles.waterSupportCardLink}
                      onPress={() => Linking.openURL('mailto:support@flyorago.me')}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.waterSupportIconWrap, { backgroundColor: '#E6FAF6' }]}>
                        <Ionicons name="mail" size={scale(21)} color="#0D9488" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.waterSupportCardTitle, { fontSize: fontScale(14) }]} numberOfLines={1}>Email Support</Text>
                        <Text style={[styles.waterSupportCardAction, { fontSize: fontScale(12) }]} numberOfLines={1}>support@flyorago.me</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                    </TouchableOpacity>

                    {/* Helpline Card */}
                    <TouchableOpacity
                      style={styles.waterSupportCardLink}
                      onPress={() => Linking.openURL('tel:+9118002004567')}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.waterSupportIconWrap, { backgroundColor: '#EFF6FF' }]}>
                        <Ionicons name="call" size={scale(21)} color="#2563EB" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.waterSupportCardTitle, { fontSize: fontScale(14) }]} numberOfLines={1}>Toll-Free Helpline</Text>
                        <Text style={[styles.waterSupportCardAction, { color: '#2563EB', fontSize: fontScale(12) }]} numberOfLines={1}>+91 1800 200 4567</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                    </TouchableOpacity>

                    {/* WhatsApp Card */}
                    <TouchableOpacity
                      style={[styles.waterSupportCardLink, { marginBottom: 0 }]}
                      onPress={() => Linking.openURL('https://wa.me/919427700297?text=Hi%20FlyoraGo%20Support')}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.waterSupportIconWrap, { backgroundColor: '#ECFDF5' }]}>
                        <Ionicons name="logo-whatsapp" size={scale(21)} color="#16A34A" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.waterSupportCardTitle, { fontSize: fontScale(14) }]} numberOfLines={1}>WhatsApp Live Chat</Text>
                        <Text style={[styles.waterSupportCardAction, { color: '#16A34A', fontSize: fontScale(12) }]} numberOfLines={1}>Chat on WhatsApp</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>

          {/* Story / Status Shareable Meta Profile Card Overlay (zero nested Modal bug) */}
          <ProfileShareModal
            visible={isShareProfileOpen}
            onClose={() => setIsShareProfileOpen(false)}
            fullName={`${firstName} ${lastName}`.trim()}
            initials={initials}
            avatarUri={avatarUri && !avatarLoadError ? (resolveMediaUrl(avatarUri) || avatarUri) : undefined}
            completedTrips={completedTrips}
            rating={rating}
            trustScore={trustScore}
            referralLink={referralLink}
            isKycVerified={kycStatus === 'APPROVED'}
          />
        </View>
      </Modal>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* DELETE ACCOUNT MODAL                                          */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.dangerIconCircle}>
                <Ionicons name="trash" size={scale(22)} color="#DC2626" />
              </View>
              <Text style={[styles.modalTitle, { fontSize: fontScale(17) }]}>Delete FlyoraGo Account</Text>
            </View>
            <Text style={[styles.modalSub, { fontSize: fontScale(12) }]}>
              Are you sure you want to request account deletion? Please let us know the reason so we can process your request:
            </Text>

            <TextInput
              style={[styles.modalTextInput, { fontSize: fontScale(13) }]}
              value={deleteReason}
              onChangeText={setDeleteReason}
              placeholder="E.g. No longer traveling, moving to another service..."
              placeholderTextColor="#94A3B8"
              multiline
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowDeleteModal(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalCancelBtnText, { fontSize: fontScale(13) }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, isSubmittingDelete && { opacity: 0.6 }]}
                onPress={handleSubmitDelete}
                disabled={isSubmittingDelete}
                activeOpacity={0.85}
              >
                <Text style={[styles.modalConfirmBtnText, { fontSize: fontScale(13) }]}>
                  {isSubmittingDelete ? 'Submitting...' : 'Submit Request'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* META / GOOGLE-STYLE LOG OUT CONFIRMATION MODAL                */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.logoutModalOverlay}>
          <View style={styles.logoutModalCard}>
            <View style={styles.logoutIconRing}>
              <Ionicons name="log-out-outline" size={scale(26)} color="#EF4444" />
            </View>

            <Text style={[styles.logoutModalTitle, { fontSize: fontScale(19) }]}>
              Log Out?
            </Text>

            <View style={styles.logoutUserChip}>
              <View style={styles.logoutUserMiniAvatar}>
                {avatarUri && !avatarLoadError ? (
                  <ExpoImage
                    source={{ uri: resolveMediaUrl(avatarUri) || avatarUri }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: fontScale(10) }}>
                    {initials}
                  </Text>
                )}
              </View>
              <Text style={[styles.logoutUserChipText, { fontSize: fontScale(12) }]} numberOfLines={1}>
                {firstName} {lastName}
              </Text>
            </View>

            <Text style={[styles.logoutModalSub, { fontSize: fontScale(13) }]}>
              Are you sure you want to log out of your account?
            </Text>

            <View style={styles.logoutBtnRow}>
              <TouchableOpacity
                style={styles.logoutCancelBtn}
                onPress={() => setShowLogoutModal(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.logoutCancelText, { fontSize: fontScale(14) }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutConfirmBtn}
                onPress={confirmLogout}
                activeOpacity={0.85}
              >
                <Text style={[styles.logoutConfirmText, { fontSize: fontScale(14) }]}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FCFB',
  },

  // ═══════════════════════════════════════════════════════════════
  // 1. MAIN PROFILE PAGE (EXACT SAME AS HOME / DASHBOARD SCREEN)
  // ═══════════════════════════════════════════════════════════════
  mainScrollContent: {
    paddingBottom: 20,
  },
  homeHeaderWrap: {
    borderBottomLeftRadius: scale(36),
    borderBottomRightRadius: scale(36),
    overflow: 'hidden',
    backgroundColor: '#033D37',
    ...Shadows.card,
  },
  homeHeaderGradient: {
    paddingHorizontal: scale(20),
    paddingBottom: scale(24),
    position: 'relative',
  },
  homeHeaderPlaneArtWrap: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 24 : 12,
    right: -25,
    width: scale(250),
    height: scale(190),
    opacity: 0.22,
    zIndex: 1,
  },
  homeHeaderPlaneArt: {
    width: '100%',
    height: '100%',
  },
  homeTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(16),
    zIndex: 2,
  },
  homeGreetingText: {
    color: '#A7D9D3',
    fontWeight: '500',
  },
  homeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  homeUserNameText: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  homeHeaderIconBtn: {
    width: scale(42),
    height: scale(42),
    borderRadius: scale(21),
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Medium Horizontal Meta-Style Profile Row (zero side space, balanced height)
  metaProfileRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: scale(4),
    zIndex: 2,
  },
  metaRowAvatarOuter: {
    position: 'relative',
    flexShrink: 0,
  },
  metaRowAvatarRing: {
    width: scale(64),
    height: scale(64),
    borderRadius: scale(32),
    padding: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRowCameraBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    backgroundColor: '#089A8D',
    width: scale(22),
    height: scale(22),
    borderRadius: scale(11),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  metaRowInfoCol: {
    flex: 1,
    minWidth: 0,
    marginLeft: scale(14),
    paddingRight: scale(8),
  },
  metaRowNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaRowEmail: {
    color: '#CCFBF1',
    fontWeight: '500',
    marginTop: 2,
  },
  metaRowSubMeta: {
    color: '#5EEAD4',
    fontWeight: '700',
    marginTop: 2,
  },
  metaRowChevronWrap: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(16),
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  // Meta-Style Advanced Profile Card (seamless on header, no outer box strip)
  metaProfileCard: {
    paddingTop: scale(6),
    paddingBottom: scale(6),
    paddingHorizontal: scale(4),
    alignItems: 'center',
    zIndex: 2,
  },
  metaAvatarOuter: {
    position: 'relative',
    marginBottom: scale(10),
  },
  metaAvatarRing: {
    width: scale(84),
    height: scale(84),
    borderRadius: scale(42),
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaAvatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: scale(40),
    backgroundColor: '#065F56',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#033D37',
  },
  metaAvatarImage: {
    width: '100%',
    height: '100%',
  },
  metaCameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#089A8D',
    width: scale(26),
    height: scale(26),
    borderRadius: scale(13),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  metaNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  metaNameText: {
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  metaShortSub: {
    color: '#CCFBF1',
    fontWeight: '500',
    marginTop: scale(3),
  },
  metaDetailHeroCard: {
    borderRadius: scale(26),
    overflow: 'hidden',
    marginBottom: scale(16),
    ...Shadows.card,
  },
  metaDetailHeroGrad: {
    paddingVertical: scale(20),
    paddingHorizontal: scale(16),
    alignItems: 'center',
  },
  metaDetailRoleText: {
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: scale(4),
  },
  metaAboutText: {
    color: '#1E293B',
    lineHeight: scale(20),
    fontWeight: '500',
  },
  metaDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: scale(6),
  },
  metaDetailIconBox: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(12),
    flexShrink: 0,
  },
  metaDetailLabel: {
    color: '#64748B',
    fontWeight: '600',
  },
  metaDetailVal: {
    color: '#0F172A',
    fontWeight: '700',
    marginTop: 1,
  },
  metaDetailDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: scale(8),
    marginLeft: scale(50),
  },
  metaContactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: scale(5),
    paddingHorizontal: scale(10),
    paddingVertical: scale(4),
    borderRadius: scale(14),
    backgroundColor: 'rgba(0, 0, 0, 0.16)',
    maxWidth: '100%',
  },
  metaContactText: {
    color: '#CCFBF1',
    fontWeight: '500',
    flexShrink: 1,
  },
  metaContactDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(153, 246, 228, 0.6)',
    marginHorizontal: scale(7),
  },
  metaActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
    width: '100%',
    marginTop: scale(12),
  },
  metaPrimaryPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5EEAD4',
    paddingVertical: scale(9),
    paddingHorizontal: scale(12),
    borderRadius: scale(14),
  },
  metaPrimaryPillText: {
    color: '#033D37',
    fontWeight: '800',
  },
  metaSecondaryPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingVertical: scale(9),
    paddingHorizontal: scale(12),
    borderRadius: scale(14),
  },
  metaSecondaryPillText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Profile Identity Card embedded inside Emerald Header
  embeddedProfileCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: scale(22),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    padding: scale(16),
    zIndex: 2,
  },
  embeddedAvatarZone: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  homeAvatarCircle: {
    width: scale(64),
    height: scale(64),
    borderRadius: scale(32),
    backgroundColor: '#089A8D',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  homeAvatarImage: {
    width: scale(60),
    height: scale(60),
    borderRadius: scale(30),
  },
  homeAvatarInitials: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
  homeAvatarCameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#065F56',
    width: scale(22),
    height: scale(22),
    borderRadius: scale(11),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  embeddedInfoCol: {
    flex: 1,
    minWidth: 0,
    marginLeft: scale(14),
  },
  embeddedNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  embeddedNameText: {
    fontWeight: '800',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  embeddedEmailText: {
    color: '#CCFBF1',
    marginTop: 2,
  },
  embeddedPhoneText: {
    color: '#99F6E4',
    fontWeight: '600',
    marginTop: 1,
  },
  embeddedStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    borderRadius: scale(14),
    paddingVertical: scale(10),
    paddingHorizontal: scale(8),
    marginTop: scale(14),
  },
  embeddedStatItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: scale(4),
  },
  embeddedStatLabel: {
    fontWeight: '700',
    color: '#A7D9D3',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  embeddedStatVal: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
  embeddedStatDivider: {
    width: 1,
    height: scale(20),
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },

  // Main Body Content under Header
  homeBodyContent: {
    paddingHorizontal: scale(18),
    paddingTop: scale(16),
  },
  kycBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: scale(18),
    padding: scale(14),
    marginBottom: scale(18),
    borderWidth: 1,
    ...Shadows.sm,
  },
  kycBannerApproved: {
    borderColor: '#A7F3D0',
  },
  kycBannerPending: {
    borderColor: '#FDE68A',
  },
  kycLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  kycIconBox: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(19),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(10),
  },
  kycTitle: {
    fontWeight: '700',
    color: '#0F172A',
  },
  kycSub: {
    color: '#64748B',
    marginTop: 1,
  },

  menuSectionHeader: {
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: scale(8),
    marginLeft: scale(4),
  },
  menuStackCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(22),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginBottom: scale(20),
    ...Shadows.card,
  },
  menuActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: scale(14),
    paddingHorizontal: scale(16),
  },
  menuIconContainer: {
    width: scale(40),
    height: scale(40),
    borderRadius: scale(14),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(14),
  },
  menuContentCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: scale(6),
  },
  menuTitleText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  menuSubText: {
    color: '#64748B',
    marginTop: 2,
  },
  menuDividerLine: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: scale(70),
  },
  earnBadge: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: scale(6),
    paddingVertical: scale(2),
    borderRadius: scale(8),
    marginLeft: scale(6),
  },
  earnBadgeText: {
    fontWeight: '800',
    color: '#A855F7',
  },

  homeLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: scale(16),
    paddingVertical: scale(14),
    marginBottom: scale(16),
  },
  homeLogoutText: {
    fontWeight: '700',
    color: '#EF4444',
  },
  logoutModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 16, 15, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(24),
  },
  logoutModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: scale(28),
    paddingHorizontal: scale(22),
    paddingTop: scale(24),
    paddingBottom: scale(20),
    alignItems: 'center',
    ...Shadows.card,
  },
  logoutIconRing: {
    width: scale(56),
    height: scale(56),
    borderRadius: scale(28),
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scale(14),
  },
  logoutModalTitle: {
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  logoutUserChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: scale(20),
    paddingVertical: scale(5),
    paddingLeft: scale(5),
    paddingRight: scale(12),
    marginTop: scale(10),
    maxWidth: '90%',
  },
  logoutUserMiniAvatar: {
    width: scale(22),
    height: scale(22),
    borderRadius: scale(11),
    backgroundColor: '#089A8D',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: scale(7),
  },
  logoutUserChipText: {
    color: '#334155',
    fontWeight: '700',
    flexShrink: 1,
  },
  logoutModalSub: {
    color: '#64748B',
    textAlign: 'center',
    lineHeight: scale(19),
    marginTop: scale(12),
    marginBottom: scale(20),
  },
  logoutBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
    width: '100%',
  },
  logoutCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: scale(16),
    paddingVertical: scale(13),
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutCancelText: {
    color: '#334155',
    fontWeight: '700',
  },
  logoutConfirmBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: scale(16),
    paddingVertical: scale(13),
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutConfirmText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  homeVersionFooter: {
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: scale(20),
  },

  // ═══════════════════════════════════════════════════════════════
  // 2. INNER SUB-PAGES (EXACT LOGIN LIQUID WATERCOLOR THEME)
  // ═══════════════════════════════════════════════════════════════
  subScrollContent: {
    paddingHorizontal: scale(14),
  },
  waterGlowCircle: {
    position: 'absolute',
    top: -scale(120),
    right: -scale(100),
    width: scale(320),
    height: scale(320),
    borderRadius: scale(160),
    backgroundColor: 'rgba(45, 212, 191, 0.28)',
  },
  planeArtWrap: {
    position: 'absolute',
    top: scale(50),
    right: -scale(30),
    width: scale(240),
    height: scale(200),
    opacity: 0.16,
  },
  planeArt: {
    width: '100%',
    height: '100%',
  },

  subScreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: scale(16),
  },
  backButtonCircle: {
    width: scale(42),
    height: scale(42),
    borderRadius: scale(21),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    ...Shadows.sm,
  },
  subScreenHeaderTitle: {
    fontWeight: '900',
    color: '#062738',
  },
  subScreenHeaderSub: {
    color: '#64748B',
    marginTop: 2,
  },

  waterFormCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: scale(24),
    padding: scale(16),
    borderWidth: 1,
    borderColor: 'rgba(204, 251, 241, 0.8)',
    marginBottom: scale(18),
    ...Shadows.card,
  },
  waterCardHeaderTag: {
    fontWeight: '800',
    color: '#0D9488',
    letterSpacing: 0.8,
    marginBottom: scale(4),
  },
  waterCardSubDesc: {
    color: '#64748B',
    lineHeight: scale(18),
    marginBottom: scale(16),
  },

  avatarPickerCenter: {
    alignItems: 'center',
    marginBottom: scale(18),
  },
  largeAvatarCircle: {
    width: scale(90),
    height: scale(90),
    borderRadius: scale(45),
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Shadows.sm,
  },
  largeAvatarImage: {
    width: scale(90),
    height: scale(90),
    borderRadius: scale(45),
  },
  largeAvatarInitials: {
    fontWeight: '900',
    color: '#FFFFFF',
  },
  largeAvatarCameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#065F56',
    width: scale(28),
    height: scale(28),
    borderRadius: scale(14),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarHintText: {
    color: '#64748B',
    marginTop: scale(8),
  },
  editPictureLink: {
    color: '#0D9488',
    fontWeight: '700',
    marginTop: scale(10),
  },

  waterSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: scale(12),
    padding: scale(10),
    marginBottom: scale(14),
  },
  waterSuccessText: {
    color: '#065F56',
    fontWeight: '700',
    marginLeft: scale(8),
  },

  waterInputGroup: {
    marginBottom: scale(14),
  },
  waterInputLabel: {
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.6,
    marginBottom: scale(6),
  },
  waterInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: scale(12),
    height: scale(48),
  },
  waterTextInput: {
    flex: 1,
    color: '#0F172A',
    fontWeight: '500',
  },

  waterActionBtn: {
    borderRadius: scale(16),
    overflow: 'hidden',
    marginTop: scale(10),
    ...Shadows.sm,
  },
  waterBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(14),
  },
  waterBtnText: {
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  waterDangerCard: {
    backgroundColor: '#FFF1F2',
    borderRadius: scale(20),
    padding: scale(18),
    borderWidth: 1,
    borderColor: '#FECDD3',
    marginBottom: scale(20),
  },
  waterDangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: scale(6),
  },
  waterDangerTitle: {
    fontWeight: '800',
    color: '#DC2626',
    marginLeft: scale(6),
  },
  waterDangerSub: {
    color: '#991B1B',
    lineHeight: scale(16),
    marginBottom: scale(12),
  },
  waterDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F87171',
    borderRadius: scale(12),
    paddingVertical: scale(10),
  },
  waterDeleteBtnText: {
    fontWeight: '700',
    color: '#DC2626',
  },
  waterPendingDeleteWrap: {
    backgroundColor: '#FEF2F2',
    padding: scale(12),
    borderRadius: scale(12),
  },
  waterPendingDeleteText: {
    color: '#991B1B',
    fontWeight: '600',
    marginBottom: scale(8),
  },
  waterCancelDeleteBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: scale(8),
    borderRadius: scale(10),
    alignItems: 'center',
  },
  waterCancelDeleteText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Notification Preferences
  waterPrefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: scale(12),
  },
  waterPrefIconWrap: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(12),
  },
  waterPrefTitle: {
    fontWeight: '700',
    color: '#0F172A',
  },
  waterPrefSub: {
    color: '#64748B',
    marginTop: scale(2),
    lineHeight: scale(15),
  },
  waterPrefDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },

  // Invite Friends Sub-Screen
  waterReferralBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E6FAF6',
    paddingHorizontal: scale(10),
    paddingVertical: scale(4),
    borderRadius: scale(20),
    marginBottom: scale(8),
  },
  waterReferralBadgeText: {
    fontWeight: '800',
    color: '#0D9488',
  },
  waterReferralHeroTitle: {
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.3,
    marginBottom: scale(6),
  },
  waterReferralHeroSub: {
    color: '#64748B',
    lineHeight: scale(18),
    marginBottom: scale(16),
  },
  waterReferralLinkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingLeft: scale(12),
    paddingRight: scale(6),
    height: scale(48),
    marginBottom: scale(20),
  },
  waterReferralLinkText: {
    flex: 1,
    color: '#0D9488',
    fontWeight: '600',
    marginRight: scale(6),
  },
  waterCopyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D9488',
    borderRadius: scale(10),
    paddingHorizontal: scale(12),
    paddingVertical: scale(8),
  },
  waterCopyLinkBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  waterShareHeading: {
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: scale(10),
  },
  waterShareRow: {
    flexDirection: 'row',
    gap: scale(8),
    marginBottom: scale(12),
  },
  waterPlatformBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: scale(12),
    paddingVertical: scale(10),
    gap: scale(6),
  },
  waterPlatformBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  waterDirectShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6FAF6',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: scale(14),
    paddingVertical: scale(12),
  },
  waterDirectShareBtnText: {
    fontWeight: '700',
    color: '#0D9488',
  },

  // Guidelines Sub-Screen
  waterGuideItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderRadius: scale(16),
    padding: scale(12),
    marginBottom: scale(10),
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  waterGuideIconWrap: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(10),
    backgroundColor: '#E6FAF6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(10),
    marginTop: scale(2),
  },
  waterGuideTitle: {
    fontWeight: '700',
    color: '#0F172A',
  },
  waterGuideDesc: {
    color: '#64748B',
    lineHeight: scale(16),
    marginTop: scale(2),
  },
  waterWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: scale(14),
    padding: scale(12),
    marginTop: scale(10),
  },
  waterWarningText: {
    flex: 1,
    color: '#92400E',
    lineHeight: scale(16),
  },

  // Support Sub-Screen
  waterSupportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#E6FAF6',
    paddingHorizontal: scale(10),
    paddingVertical: scale(4),
    borderRadius: scale(20),
    marginBottom: scale(8),
  },
  waterSupportBadgeText: {
    fontWeight: '800',
    color: '#0D9488',
    marginLeft: scale(4),
  },
  waterSupportHeroTitle: {
    fontWeight: '900',
    color: '#062738',
    marginBottom: scale(6),
  },
  waterSupportHeroSub: {
    color: '#64748B',
    lineHeight: scale(18),
    marginBottom: scale(18),
  },
  waterSupportCardLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: scale(16),
    padding: scale(14),
    marginBottom: scale(10),
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  waterSupportIconWrap: {
    width: scale(44),
    height: scale(44),
    borderRadius: scale(14),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(12),
  },
  waterSupportCardTitle: {
    fontWeight: '700',
    color: '#0F172A',
  },
  waterSupportCardSub: {
    color: '#64748B',
    marginTop: scale(2),
  },
  waterSupportCardAction: {
    fontWeight: '700',
    color: '#0D9488',
    marginTop: scale(4),
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: scale(20),
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(24),
    padding: scale(22),
    ...Shadows.card,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: scale(10),
  },
  dangerIconCircle: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(10),
  },
  modalTitle: {
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    color: '#64748B',
    lineHeight: scale(17),
    marginBottom: scale(14),
  },
  modalTextInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: scale(12),
    color: '#0F172A',
    height: scale(80),
    textAlignVertical: 'top',
    marginBottom: scale(16),
  },
  serverInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: scale(12),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: scale(12),
    color: '#0F172A',
    marginBottom: scale(16),
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: scale(10),
  },
  modalCancelBtn: {
    paddingHorizontal: scale(16),
    paddingVertical: scale(10),
    borderRadius: scale(12),
    backgroundColor: '#F1F5F9',
  },
  modalCancelBtnText: {
    fontWeight: '700',
    color: '#64748B',
  },
  modalConfirmBtn: {
    paddingHorizontal: scale(16),
    paddingVertical: scale(10),
    borderRadius: scale(12),
    backgroundColor: '#DC2626',
  },
  modalConfirmBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalSaveBtn: {
    paddingHorizontal: scale(18),
    paddingVertical: scale(10),
    borderRadius: scale(12),
    backgroundColor: '#0D9488',
  },
  modalSaveBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  inviteHeroCard: {
    width: '100%',
    borderRadius: scale(24),
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    marginBottom: scale(14),
    ...Shadows.card,
  },
  inviteHeroGradient: {
    padding: scale(18),
    alignItems: 'center',
  },
  invite3DStage: {
    width: scale(210),
    height: scale(190),
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginTop: scale(6),
    marginBottom: scale(4),
  },
  invite3DGlow: {
    position: 'absolute',
    width: scale(165),
    height: scale(165),
    borderRadius: scale(85),
    backgroundColor: 'rgba(45, 212, 191, 0.22)',
  },
  invite3DImage: {
    width: scale(195),
    height: scale(185),
  },
  inviteHeroTitle: {
    fontWeight: '900',
    color: '#033D37',
    textAlign: 'center',
    marginTop: scale(6),
  },
  inviteHeroSub: {
    color: '#475569',
    textAlign: 'center',
    lineHeight: scale(18),
    marginTop: scale(6),
    paddingHorizontal: scale(8),
  },
  inviteStepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: scale(16),
    paddingTop: scale(14),
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  inviteStepCol: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  inviteStepIcon: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(12),
    backgroundColor: '#E6FAF6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: scale(5),
  },
  inviteStepText: {
    fontSize: fontScale(11),
    fontWeight: '700',
    color: '#0F172A',
  },
  inviteLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#14B8A6',
    borderRadius: scale(14),
    paddingLeft: scale(12),
    paddingRight: scale(6),
    paddingVertical: scale(6),
  },
  inviteDockRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: scale(8),
    marginTop: scale(4),
  },
  inviteDockItem: {
    alignItems: 'center',
    flex: 1,
    gap: scale(6),
  },
  inviteDockCircle: {
    width: scale(46),
    height: scale(46),
    borderRadius: scale(16),
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },
  inviteDockLabel: {
    fontSize: fontScale(11.5),
    fontWeight: '700',
    color: '#334155',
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
    right: scale(48),
    justifyContent: 'center',
  },
  whatsappCompactCenter: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: scale(8),
  },
  compactAvatarCircle: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: '#2DD4BF',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  compactAvatarImg: {
    width: '100%',
    height: '100%',
  },
  compactAvatarInitials: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  compactNameText: {
    color: '#FFFFFF',
    fontWeight: '800',
    flexShrink: 1,
  },
  compactSubText: {
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: 1,
  },
  compactSettingsBtn: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
