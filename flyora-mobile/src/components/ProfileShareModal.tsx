import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  Share,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { NativeQRCode } from './NativeQRCode';
import { showAppToast } from './TopToast';
import { fontScale, scale } from '../constants/responsive';

const { width } = Dimensions.get('window');
const CARD_WIDTH = Math.min(width - 36, 360);

interface ProfileShareModalProps {
  visible: boolean;
  onClose: () => void;
  fullName: string;
  initials: string;
  avatarUri?: string;
  completedTrips: number;
  rating: number;
  trustScore: number;
  referralLink: string;
  isKycVerified?: boolean;
}

export const ProfileShareModal: React.FC<ProfileShareModalProps> = ({
  visible,
  onClose,
  fullName,
  initials,
  avatarUri,
  completedTrips,
  rating,
  trustScore,
  referralLink,
  isKycVerified = true,
}) => {
  const cardShotRef = useRef<any>(null);
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const [isSharing, setIsSharing] = useState(false);

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0.9);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 85,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, scaleAnim, opacityAnim]);

  const handleShareCardImage = async () => {
    if (isSharing) return;
    setIsSharing(true);
    try {
      if (cardShotRef.current && (await Sharing.isAvailableAsync())) {
        const uri = await captureRef(cardShotRef, {
          format: 'png',
          quality: 1,
          result: 'tmpfile',
        });
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `${fullName} • FlyoraGo Verified Profile`,
          UTI: 'public.png',
        });
        return;
      }
      await Share.share({
        message: `Connect with ${fullName} on FlyoraGo — Trust Score ${trustScore} • ★ ${rating.toFixed(1)} • ${completedTrips} Trips!\nJoin via: ${referralLink}`,
        title: `${fullName} • FlyoraGo Profile`,
      });
    } catch {
      showAppToast('error', 'Share Failed', 'Could not generate profile card.');
    } finally {
      setIsSharing(false);
    }
  };

  const handleShareLinkOnly = async () => {
    try {
      await Share.share({
        message: `Connect with ${fullName} on FlyoraGo — verified peer-to-peer travel & parcel delivery! Join here: ${referralLink}`,
        title: `${fullName} • FlyoraGo`,
        url: referralLink,
      });
    } catch {
      // cancelled
    }
  };

  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="auto">
      <TouchableOpacity
        style={styles.backdropPress}
        activeOpacity={1}
        onPress={onClose}
      >
        <Animated.View style={[styles.backdrop, { opacity: opacityAnim }]} />
      </TouchableOpacity>

      <Animated.View
        style={[
          styles.wrapper,
          {
            opacity: opacityAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
          {/* Top Close Pill */}
          <View style={[styles.modalTopBar, { justifyContent: 'flex-end' }]}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={scale(20)} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* CAPTURABLE META / GOOGLE-STYLE STORY & STATUS CARD */}
          <View ref={cardShotRef} collapsable={false} style={styles.captureFrame}>
            <LinearGradient
              colors={['#022C28', '#054E46', '#089A8D']}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.storyCard}
            >
              {/* Subtle Ambient Glow Circles */}
              <View style={styles.glowOrbTop} pointerEvents="none" />
              <View style={styles.glowOrbBottom} pointerEvents="none" />
              <Image
                source={require('../../assets/images/home-header-plane.png')}
                style={styles.planeWatermark}
                resizeMode="contain"
              />

              {/* Brand Header */}
              <View style={styles.brandRow}>
                <View style={styles.brandLeft}>
                  <Image
                    source={require('../../assets/images/flyorago-original-symbol.png')}
                    style={styles.brandLogo}
                    resizeMode="contain"
                  />
                  <Text style={[styles.brandName, { fontSize: fontScale(17) }]}>FlyoraGo</Text>
                </View>

                <View style={styles.verifiedChip}>
                  <Ionicons name="shield-checkmark" size={scale(12)} color="#022C28" />
                  <Text style={[styles.verifiedChipText, { fontSize: fontScale(10) }]}>
                    {isKycVerified ? 'VERIFIED' : 'MEMBER'}
                  </Text>
                </View>
              </View>

              {/* Center Meta-Style Identity */}
              <View style={styles.identityCenter}>
                <LinearGradient
                  colors={['#5EEAD4', '#2DD4BF', '#FBBF24']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.avatarRing}
                >
                  <View style={styles.avatarInner}>
                    {avatarUri ? (
                      <Image source={{ uri: avatarUri }} style={styles.avatarImg} resizeMode="cover" />
                    ) : (
                      <Text style={[styles.avatarInitials, { fontSize: fontScale(28) }]}>{initials}</Text>
                    )}
                  </View>
                </LinearGradient>

                <View style={styles.nameRow}>
                  <Text style={[styles.fullName, { fontSize: fontScale(22) }]} numberOfLines={1}>
                    {fullName}
                  </Text>
                  <Ionicons name="checkmark-circle" size={scale(19)} color="#5EEAD4" />
                </View>
              </View>

              {/* 3-Column Glass Stats */}
              <View style={styles.statsBar}>
                <View style={styles.statCol}>
                  <Text style={[styles.statVal, { fontSize: fontScale(16) }]}>{completedTrips}</Text>
                  <Text style={[styles.statLabel, { fontSize: fontScale(9.5) }]}>TRIPS</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCol}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="star" size={scale(13)} color="#FBBF24" style={{ marginRight: 3 }} />
                    <Text style={[styles.statVal, { fontSize: fontScale(16) }]}>{rating.toFixed(1)}</Text>
                  </View>
                  <Text style={[styles.statLabel, { fontSize: fontScale(9.5) }]}>RATING</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCol}>
                  <Text style={[styles.statVal, { fontSize: fontScale(16), color: '#5EEAD4' }]}>{trustScore}</Text>
                  <Text style={[styles.statLabel, { fontSize: fontScale(9.5) }]}>TRUST</Text>
                </View>
              </View>

              {/* Clean QR & App Link Footer (zero long paragraphs) */}
              <View style={styles.qrFooter}>
                <View style={styles.qrBox}>
                  <NativeQRCode value={referralLink} size={scale(64)} color="#022C28" backgroundColor="#FFFFFF" />
                </View>
                <View style={styles.qrTextCol}>
                  <Text style={[styles.qrHeadline, { fontSize: fontScale(14) }]} numberOfLines={1}>
                    Scan to Connect
                  </Text>
                  <Text style={[styles.qrDomain, { fontSize: fontScale(12), marginTop: 4 }]} numberOfLines={1}>
                    {referralLink.replace('https://', '')}
                  </Text>
                </View>
              </View>
            </LinearGradient>
          </View>

          {/* Bottom Share Buttons */}
          <View style={styles.actionDock}>
            <TouchableOpacity
              style={styles.primaryShareBtn}
              onPress={handleShareCardImage}
              disabled={isSharing}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#2DD4BF', '#089A8D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryShareGradient}
              >
                {isSharing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="share-social" size={scale(18)} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={[styles.primaryShareText, { fontSize: fontScale(14) }]}>
                      Share to Story / Status
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkBtn}
              onPress={handleShareLinkOnly}
              activeOpacity={0.8}
            >
              <Ionicons name="link-outline" size={scale(16)} color="#CCFBF1" style={{ marginRight: 6 }} />
              <Text style={[styles.linkBtnText, { fontSize: fontScale(12.5) }]}>Share Invite Link</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 50,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  backdropPress: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 16, 15, 0.86)',
  },
  wrapper: {
    width: CARD_WIDTH,
    alignItems: 'center',
  },
  modalTopBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(10),
  },
  previewTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: scale(12),
    paddingVertical: scale(6),
    borderRadius: scale(20),
  },
  previewTagText: {
    color: '#CCFBF1',
    fontWeight: '700',
  },
  closeBtn: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureFrame: {
    width: '100%',
    borderRadius: scale(28),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.35)',
  },
  storyCard: {
    width: '100%',
    paddingHorizontal: scale(18),
    paddingVertical: scale(20),
    position: 'relative',
    overflow: 'hidden',
  },
  glowOrbTop: {
    position: 'absolute',
    top: -50,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(94, 234, 212, 0.16)',
  },
  glowOrbBottom: {
    position: 'absolute',
    bottom: -60,
    left: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
  },
  planeWatermark: {
    position: 'absolute',
    top: 40,
    right: -30,
    width: 210,
    height: 150,
    opacity: 0.12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(16),
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogo: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(8),
  },
  brandName: {
    color: '#FFFFFF',
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  brandSub: {
    color: '#99F6E4',
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#5EEAD4',
    paddingHorizontal: scale(9),
    paddingVertical: scale(4),
    borderRadius: scale(12),
  },
  verifiedChipText: {
    color: '#022C28',
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  identityCenter: {
    alignItems: 'center',
    marginBottom: scale(14),
  },
  avatarRing: {
    width: scale(92),
    height: scale(92),
    borderRadius: scale(46),
    padding: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scale(10),
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: scale(43),
    backgroundColor: '#054E46',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#022C28',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  fullName: {
    color: '#FFFFFF',
    fontWeight: '900',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  tagline: {
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: 4,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: scale(16),
    paddingVertical: scale(10),
    paddingHorizontal: scale(8),
    marginBottom: scale(14),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  statCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  statVal: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  statLabel: {
    color: '#99F6E4',
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: scale(22),
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  qrFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: scale(18),
    padding: scale(10),
    gap: scale(12),
  },
  qrBox: {
    padding: scale(4),
    backgroundColor: '#FFFFFF',
    borderRadius: scale(10),
  },
  qrTextCol: {
    flex: 1,
    minWidth: 0,
  },
  qrHeadline: {
    color: '#022C28',
    fontWeight: '900',
  },
  qrSub: {
    color: '#475569',
    fontWeight: '500',
    marginTop: 2,
    lineHeight: scale(14),
  },
  qrDomain: {
    color: '#089A8D',
    fontWeight: '800',
    marginTop: 4,
  },
  actionDock: {
    width: '100%',
    marginTop: scale(14),
    gap: scale(8),
  },
  primaryShareBtn: {
    width: '100%',
    borderRadius: scale(16),
    overflow: 'hidden',
  },
  primaryShareGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(14),
  },
  primaryShareText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(10),
  },
  linkBtnText: {
    color: '#CCFBF1',
    fontWeight: '700',
  },
});
